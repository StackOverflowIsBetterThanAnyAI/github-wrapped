import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { collectActivity, type Activity } from './activity'
import { summarizeCommits } from './analysis'
import { collectCommits, type Progress } from './commits'
import { PERIOD_END } from './config'
import { getViewer } from './github'
import { buildReport, type Report } from './report'
import type { Session } from './session'

// The analysis clones repositories and runs for minutes, so it needs a long-running Node server
// (next start, a container, a VM), not a serverless function.

export type JobState =
    | {
          status: 'running'
          phase: 'activity' | 'repositories'
          progress: Progress | null
          activity: Activity | null
      }
    | { status: 'done'; report: Report }
    | { status: 'error'; error: string }

const CACHE_DIR = process.env.WRAPPED_CACHE_DIR || join(process.cwd(), '.cache')

// kept on globalThis so hot reloading in development does not lose running jobs
const store = globalThis as typeof globalThis & {
    __wrappedJobs?: Map<string, JobState>
}
const jobs = (store.__wrappedJobs ??= new Map())

// raised when the report gets new fields, so an older cached report is calculated again
const REPORT_VERSION = 3

// the end date is part of the key, so moving it never serves a report of the old period
const keyOf = (session: Session) =>
    `${session.login.toLowerCase()}-${PERIOD_END}-${session.private ? 'all' : 'public'}-v${REPORT_VERSION}`
const cacheFile = (key: string) => join(CACHE_DIR, `${key}.json`)

const readCache = async (key: string) => {
    try {
        return JSON.parse(await readFile(cacheFile(key), 'utf8')) as Report
    } catch {
        return null
    }
}

const runJob = async (key: string, session: Session) => {
    const state: JobState & { status: 'running' } = {
        status: 'running',
        phase: 'activity',
        progress: null,
        activity: null,
    }
    jobs.set(key, state)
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
            (p) => (state.progress = p)
        )
        const report = buildReport(viewer, session.private, state.activity, {
            ...summarizeCommits(commits, repositories),
            repositoriesScanned,
            repositoriesSkipped,
        })
        await mkdir(CACHE_DIR, { recursive: true })
        await writeFile(cacheFile(key), JSON.stringify(report))
        jobs.set(key, { status: 'done', report })
    } catch (e) {
        const message = e instanceof Error ? e.message : String(e)
        jobs.set(key, {
            status: 'error',
            error: message.replaceAll(session.token, '***'),
        })
    }
}

// returns the current state and starts the analysis if there is neither a result nor a running job
export const getOrStartJob = async (
    session: Session,
    { refresh = false } = {}
): Promise<JobState> => {
    const key = keyOf(session)
    const current = jobs.get(key)
    if (current?.status === 'running') {
        return current
    }

    if (refresh) {
        jobs.delete(key)
        await rm(cacheFile(key), { force: true })
    } else {
        if (current) {
            return current
        }
        const cached = await readCache(key)
        if (cached) {
            const done: JobState = { status: 'done', report: cached }
            jobs.set(key, done)
            return done
        }
    }

    void runJob(key, session)
    return jobs.get(key)!
}
