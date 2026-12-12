import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { aiToolOf } from './ai-tools'
import {
    IGNORED_BRANCHES,
    MAX_REPO_SIZE_KB,
    PERIOD_END,
    PERIOD_START,
} from './config'
import { graphql, rest, type Connection } from './github'
import { languageOf, newPath } from './languages'

const run = promisify(execFile)

export type CommitRecord = {
    sha: string
    repo: string
    private: boolean
    date: string
    subject: string
    aiTools: string[]
    added: number
    deleted: number
    languages: Record<string, { added: number; deleted: number }>
    merge: boolean
}

export type Progress = { done: number; total: number }

export type Repo = {
    nameWithOwner: string
    isPrivate: boolean
    diskUsage: number | null
    pushedAt: string | null
    description: string | null
    homepageUrl: string | null
    topics: string[]
}

type RepoNode = Omit<Repo, 'topics'> & {
    repositoryTopics: { nodes: { topic: { name: string } }[] }
}

const CONCURRENCY = Math.max(Number(process.env.WRAPPED_CONCURRENCY) || 4, 1)
const FROM = `${PERIOD_START}T00:00:00Z`
// December 1 of the previous year
const CLONE_SINCE = `${Number(PERIOD_START.slice(0, 4)) - 1}-12-01`

// separators that do not appear in commit subjects
const RS = '\x1e'
const US = '\x1f'
const GS = '\x1d'

const REPO_FIELDS =
    'nameWithOwner isPrivate diskUsage pushedAt description homepageUrl repositoryTopics(first: 20) { nodes { topic { name } } }'

const listRepositories = async (token: string) => {
    const repos = new Map<string, Repo>()
    const sources = [
        // own repositories including forks, because work for pull requests often happens in a fork
        [
            'repositories',
            'affiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER], ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]',
        ],
        [
            'repositoriesContributedTo',
            'contributionTypes: [COMMIT, PULL_REQUEST], includeUserRepositories: false',
        ],
    ]
    for (const [field, args] of sources) {
        let cursor: string | null = null
        do {
            const data: { viewer: Record<string, Connection<RepoNode>> } =
                await graphql(
                    token,
                    `query($cursor: String) {
                    viewer {
                        ${field}(first: 100, after: $cursor, ${args}) {
                            pageInfo { hasNextPage endCursor }
                            nodes { ${REPO_FIELDS} }
                        }
                    }
                }`,
                    { cursor }
                )
            const conn = data.viewer[field]
            for (const { repositoryTopics, ...repo } of conn.nodes) {
                repos.set(repo.nameWithOwner, {
                    ...repo,
                    topics: repositoryTopics.nodes.map((t) => t.topic.name),
                })
            }
            cursor = conn.pageInfo.hasNextPage ? conn.pageInfo.endCursor : null
        } while (cursor)
    }
    // nothing pushed since the start of the period means no new commits
    return [...repos.values()].filter((r) => r.pushedAt && r.pushedAt >= FROM)
}

// commits are matched by author email, because commits outside the default branch are not linked in the API
const listEmails = async (token: string, login: string, id: number) => {
    const emails = new Set(
        [
            `${id}+${login}@users.noreply.github.com`,
            `${login}@users.noreply.github.com`,
        ].map((e) => e.toLowerCase())
    )
    try {
        const list = await rest<{ email: string; verified: boolean }[]>(
            token,
            '/user/emails'
        )
        for (const e of list) {
            if (e.verified) {
                emails.add(e.email.toLowerCase())
            }
        }
    } catch {
        // without the user:email scope only the noreply addresses are known
    }
    return emails
}

const parseLog = (
    log: string,
    repo: Repo,
    emails: Set<string>,
    boundary: Set<string>
) => {
    const commits: CommitRecord[] = []
    for (const chunk of log.split(RS)) {
        if (!chunk.trim()) {
            continue
        }
        const [header, ...lines] = chunk.split('\n')
        const [sha, parents, date, email, subject, trailers] = header.split(US)
        if (!emails.has(email.toLowerCase())) {
            continue
        }
        // the shallow clone cut off this commit's parents: git would diff it against nothing,
        // count the whole repository as added and not even recognise a merge
        if (boundary.has(sha)) {
            continue
        }
        const day = date.slice(0, 10)
        if (day < PERIOD_START || day > PERIOD_END) {
            continue
        }

        const coAuthors = (trailers ?? '').split(GS).filter((t) => t.trim())
        const commit: CommitRecord = {
            sha,
            repo: repo.nameWithOwner,
            private: repo.isPrivate,
            date,
            subject,
            aiTools: [
                ...new Set(
                    coAuthors
                        .map(aiToolOf)
                        .filter((tool): tool is string => !!tool)
                ),
            ],
            added: 0,
            deleted: 0,
            languages: {},
            merge: parents.split(' ').filter(Boolean).length > 1,
        }
        // git prints no file statistics for merges, so they never add lines
        for (const line of lines) {
            if (!line) {
                continue
            }
            const [added, deleted, ...rest] = line.split('\t')
            // binary file
            if (added === '-') {
                continue
            }
            const language = languageOf(newPath(rest.join('\t')))
            if (!language) {
                continue
            }
            const l = (commit.languages[language] ??= { added: 0, deleted: 0 })
            l.added += Number(added)
            l.deleted += Number(deleted)
            commit.added += Number(added)
            commit.deleted += Number(deleted)
        }
        commits.push(commit)
    }
    return commits
}

export const analyseRepository = async (
    token: string,
    repo: Repo,
    workDir: string,
    emails: Set<string>,
    signal?: AbortSignal
) => {
    const dir = join(workDir, repo.nameWithOwner.replace('/', '__'))
    const config: [string, string][] = [['credential.helper', '']]
    if (token) {
        const basic = Buffer.from(`x-access-token:${token}`).toString('base64')
        config.push(['http.extraHeader', `Authorization: Basic ${basic}`])
    }
    const env = {
        ...process.env,
        GIT_TERMINAL_PROMPT: '0',
        GIT_CONFIG_COUNT: String(config.length),
        ...Object.fromEntries(
            config.flatMap(([key, value], i) => [
                [`GIT_CONFIG_KEY_${i}`, key],
                [`GIT_CONFIG_VALUE_${i}`, value],
            ])
        ),
    }
    try {
        // only the history of the period, but of every branch; it starts a month early, so the
        // commits at the cut-off (which lose their parents) lie before the period
        await run(
            'git',
            [
                'clone',
                '--bare',
                '--quiet',
                '--no-single-branch',
                `--shallow-since=${CLONE_SINCE}`,
                `https://github.com/${repo.nameWithOwner}.git`,
                dir,
            ],
            { env, signal, maxBuffer: 64 * 1024 ** 2 }
        )
        const { stdout } = await run(
            'git',
            [
                'log',
                '-M',
                '--numstat',
                `--since=${PERIOD_START}`,
                `--format=${RS}%H${US}%P${US}%aI${US}%ae${US}%s${US}%(trailers:key=Co-authored-by,valueonly,separator=%x1d)`,
                ...IGNORED_BRANCHES.map((b) => `--exclude=${b}`),
                '--branches',
            ],
            { cwd: dir, env, signal, maxBuffer: 1024 ** 3 }
        )
        // git lists the commits whose parents were cut off in the file "shallow"
        const boundary = new Set(
            (await readFile(join(dir, 'shallow'), 'utf8').catch(() => ''))
                .split('\n')
                .filter(Boolean)
        )
        return parseLog(stdout, repo, emails, boundary)
    } catch {
        // empty repositories, repositories without commits in the period, missing access: nothing to count
        return []
    } finally {
        await rm(dir, { recursive: true, force: true })
    }
}

export const collectCommits = async (
    token: string,
    viewer: { login: string; id: number },
    onProgress: (p: Progress) => void = () => {},
    { signal }: { signal?: AbortSignal } = {}
) => {
    const [repos, emails] = await Promise.all([
        listRepositories(token),
        listEmails(token, viewer.login, viewer.id),
    ])
    const todo = repos.filter((r) => (r.diskUsage ?? 0) <= MAX_REPO_SIZE_KB)
    const progress = { done: 0, total: todo.length }
    onProgress({ ...progress })

    const workDir = await mkdtemp(join(tmpdir(), 'github-wrapped-'))
    const results: CommitRecord[][] = []
    try {
        let next = 0
        const worker = async () => {
            while (next < todo.length && !signal?.aborted) {
                const repo = todo[next++]
                results.push(
                    await analyseRepository(
                        token,
                        repo,
                        workDir,
                        emails,
                        signal
                    )
                )
                progress.done++
                onProgress({ ...progress })
            }
        }
        await Promise.all(Array.from({ length: CONCURRENCY }, worker))
    } finally {
        await rm(workDir, { recursive: true, force: true })
    }
    signal?.throwIfAborted()

    // the same commit can be in a fork and its upstream; a rebased branch can exist next to the old one
    const seen = new Set<string>()
    const commits: CommitRecord[] = []
    for (const c of results
        .flat()
        .sort((a, b) => a.date.localeCompare(b.date))) {
        const rebaseKey = `${c.date}${US}${c.subject}`
        if (seen.has(c.sha) || seen.has(rebaseKey)) {
            continue
        }
        seen.add(c.sha)
        seen.add(rebaseKey)
        commits.push(c)
    }
    return {
        commits,
        repositories: new Map(todo.map((r) => [r.nameWithOwner, r])),
        repositoriesScanned: todo.length,
        repositoriesSkipped: repos.length - todo.length,
    }
}
