import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { collectActivity, type Activity } from './activity'
import { summarizeCommits } from './analysis'
import { collectCommits, type Progress } from './commits'
import { PERIOD_END, REPORT_DAYS } from './config'
import { getViewer } from './github'
import { buildReport, isOutdated, type Report } from './report'
import type { Session } from './session'

// The analysis clones repositories and runs for minutes, so it needs a long-running Node server
// (next start, a container, a VM), not a serverless function.

export type JobState =
    // position 1 is next
    | { status: 'queued'; position: number }
    | {
          status: 'running'
          phase: 'activity' | 'repositories'
          progress: Progress | null
          activity: Activity | null
      }
    | { status: 'done'; report: Report }
    | { status: 'error'; error: string }

type Job = {
    key: string
    session: Session
    controller: AbortController
    state: Extract<JobState, { status: 'running' }> | null
}

const CACHE_DIR = process.env.WRAPPED_CACHE_DIR || join(process.cwd(), '.cache')
// analyses that run at the same time; everyone else waits in the queue
const MAX_JOBS = Math.max(Number(process.env.WRAPPED_MAX_JOBS) || 2, 1)
const DAY = 24 * 60 * 60 * 1000

type Queue = {
    waiting: Job[]
    running: Set<Job>
    failed: Map<string, string>
}

// kept on globalThis so hot reloading in development does not lose running jobs
const store = globalThis as typeof globalThis & { __wrappedQueue?: Queue }
const queue: Queue = (store.__wrappedQueue ??= {
    waiting: [],
    running: new Set(),
    failed: new Map(),
})

// raised when the report gets new fields, so an older cached report is calculated again
const REPORT_VERSION = 4

// the id instead of the login, because a login can be renamed and then taken by someone else;
// the end date is part of the key, so moving it never serves a report of the old period
const keyOf = (session: Session) =>
    `${session.id}-${PERIOD_END}-${session.private ? 'all' : 'public'}-v${REPORT_VERSION}`
const cacheFile = (key: string) => join(CACHE_DIR, `${key}.json`)
// for the mock report of the accessibility audit
export const cacheFileName = (session: Session) => `${keyOf(session)}.json`

const readCache = async (key: string) => {
    try {
        const report = JSON.parse(
            await readFile(/* turbopackIgnore: true */ cacheFile(key), 'utf8')
        ) as Report
        const age = Date.now() - Date.parse(report.generatedAt)
        return age > REPORT_DAYS * DAY || isOutdated(report) ? null : report
    } catch {
        return null
    }
}

const listReports = async () => {
    const names = await readdir(/* turbopackIgnore: true */ CACHE_DIR).catch(
        () => []
    )
    return names.filter((name) => name.endsWith('.json'))
}

const removeExpiredReports = async () => {
    for (const name of await listReports()) {
        const file = join(/* turbopackIgnore: true */ CACHE_DIR, name)
        const info = await stat(/* turbopackIgnore: true */ file).catch(
            () => null
        )
        if (info && Date.now() - info.mtimeMs > REPORT_DAYS * DAY) {
            await rm(/* turbopackIgnore: true */ file, { force: true })
        }
    }
}

const runJob = async (job: Job) => {
    const { key, session } = job
    const { signal } = job.controller
    const state: JobState & { status: 'running' } = {
        status: 'running',
        phase: 'activity',
        progress: null,
        activity: null,
    }
    job.state = state
    try {
        const viewer = await getViewer(session.token)
        // the GitHub API numbers arrive in seconds, so they can already be shown while repositories are cloned
        state.activity = await collectActivity(session.token, viewer.login)
        state.phase = 'repositories'
        const {
            commits,
            repositories,
            repositoriesScanned,
            repositoriesSkipped,
        } = await collectCommits(
            session.token,
            { login: viewer.login, id: viewer.databaseId },
            (p) => (state.progress = p),
            { signal }
        )
        const report = buildReport(viewer, session.private, state.activity, {
            ...summarizeCommits(commits, repositories),
            repositoriesScanned,
            repositoriesSkipped,
        })
        await mkdir(/* turbopackIgnore: true */ CACHE_DIR, { recursive: true })
        signal.throwIfAborted()
        await writeFile(
            /* turbopackIgnore: true */ cacheFile(key),
            JSON.stringify(report),
            { signal }
        )
    } catch (e) {
        if (signal.aborted) {
            // the user deleted the data while the file was being written
            await rm(/* turbopackIgnore: true */ cacheFile(key), {
                force: true,
            })
            return
        }
        const message = e instanceof Error ? e.message : String(e)
        queue.failed.set(key, message.replaceAll(session.token, '***'))
    }
}

const startNext = () => {
    while (queue.running.size < MAX_JOBS && queue.waiting.length) {
        const job = queue.waiting.shift()!
        queue.running.add(job)
        void runJob(job).finally(() => {
            queue.running.delete(job)
            startNext()
        })
    }
}

const stateOf = (key: string): JobState | null => {
    const running = [...queue.running].find(
        (job) => job.key === key && !job.controller.signal.aborted
    )
    if (running?.state) {
        return running.state
    }
    const index = queue.waiting.findIndex((job) => job.key === key)
    if (index !== -1) {
        return { status: 'queued', position: index + 1 }
    }
    const error = queue.failed.get(key)
    return error === undefined ? null : { status: 'error', error }
}

// returns the current state and queues an analysis if there is neither a result nor a job
export const getOrStartJob = async (
    session: Session,
    { refresh = false } = {}
): Promise<JobState> => {
    const key = keyOf(session)
    if (refresh) {
        const current = stateOf(key)
        if (current && current.status !== 'error') {
            return current
        }
        queue.failed.delete(key)
        await rm(/* turbopackIgnore: true */ cacheFile(key), { force: true })
    } else {
        const current = stateOf(key)
        if (current) {
            return current
        }
        const report = await readCache(key)
        if (report) {
            return { status: 'done', report }
        }
    }

    void removeExpiredReports()
    if (!stateOf(key)) {
        queue.waiting.push({
            key,
            session,
            controller: new AbortController(),
            state: null,
        })
        startNext()
    }
    return stateOf(key)!
}

export const deleteUserData = async (session: Session) => {
    const prefix = `${session.id}-`
    queue.waiting = queue.waiting.filter((job) => !job.key.startsWith(prefix))
    for (const job of queue.running) {
        if (job.key.startsWith(prefix)) {
            job.controller.abort()
        }
    }
    for (const key of queue.failed.keys()) {
        if (key.startsWith(prefix)) {
            queue.failed.delete(key)
        }
    }
    for (const name of await listReports()) {
        if (name.startsWith(prefix)) {
            const file = join(/* turbopackIgnore: true */ CACHE_DIR, name)
            await rm(/* turbopackIgnore: true */ file, { force: true })
        }
    }
}
