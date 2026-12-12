import { MAX_LANGUAGES } from './config'
import type { CommitRecord, Repo } from './commits'
import { commitsBetween, DAY_TIMES } from './day-times'
import { longestBreak } from './streak'
import { summarizeTopics, type TopicSummary } from './topics'

export type LanguageTotal = { language: string; added: number; deleted: number }
export type RepositoryTotal = {
    name: string
    private: boolean
    commits: number
    added: number
    deleted: number
}
export type TopProject = RepositoryTotal & {
    description: string | null
    homepageUrl: string | null
    topics: string[]
    languages: LanguageTotal[]
}
export type CommitRef = {
    repo: string
    private: boolean
    date: string
    subject: string
    added: number
    deleted: number
}

export type CodeSummary = {
    // own commits on all branches, without merges
    commits: number
    // merge commits (e.g. merged pull requests); missing in reports calculated before it existed
    merges?: number
    added: number
    deleted: number
    // top languages by lines added; anything beyond MAX_LANGUAGES - 1 is folded into "Other"
    languages: LanguageTotal[]
    repositories: RepositoryTotal[]
    // commits per local hour (0–23) and weekday (0 = Monday)
    hours: number[]
    weekdays: number[]
    dayTime: { morning: number; day: number; evening: number; night: number }
    highlights: {
        firstCommit: CommitRef | null
        lastCommit: CommitRef | null
        biggestCommit: CommitRef | null
        // the day with the most commits, merges included
        busiestDay: { date: string; commits: number } | null
        // the longest time without any activity: see longestBreak in streak.ts
        longestPause: { from: string; to: string; days: number } | null
    }
    messages: {
        averageLength: number
        emojis: number
        topWords: { word: string; count: number }[]
        longest: CommitRef | null
        shortest: CommitRef | null
    }
    coAuthors: { name: string; commits: number }[]
    // own commits that name an AI tool as co-author
    ai: { commits: number; tools: { name: string; commits: number }[] }
    // most lines written and most own commits; can be the same repository
    topProjects: { byLines: TopProject | null; byCommits: TopProject | null }
    topics: TopicSummary
    // days with an own commit or merge
    commitDays: string[]
    // lines written per month (index 0 = January) for each entry of `languages`, same order;
    // missing in reports calculated before it existed
    languageMonths?: { language: string; months: number[] }[]
}

const OTHER = 'Other'

const STOPWORDS = new Set(
    'the and for with from into this that add added adds update updated updates use used remove removed to of in on a an is it be as at by or not no new now more some all also der die das und mit von für den dem des ein eine zu im auf ist nicht'.split(
        ' '
    )
)

const EMOJI = /\p{Extended_Pictographic}|:[a-z0-9_+-]+:/gu

const ref = (c: CommitRecord): CommitRef => ({
    repo: c.repo,
    private: c.private,
    date: c.date,
    subject: c.subject,
    added: c.added,
    deleted: c.deleted,
})

const topN = <T>(
    map: Map<string, number>,
    n: number,
    make: (key: string, value: number) => T
) =>
    [...map]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, n)
        .map(([k, v]) => make(k, v))

const summarizeLanguages = (commits: CommitRecord[]) => {
    const totals = new Map<string, LanguageTotal>()
    for (const c of commits) {
        for (const [language, l] of Object.entries(c.languages)) {
            const t = totals.get(language) ?? { language, added: 0, deleted: 0 }
            t.added += l.added
            t.deleted += l.deleted
            totals.set(language, t)
        }
    }
    const ranked = [...totals.values()]
        .filter((t) => t.added > 0)
        .sort(
            (a, b) => b.added - a.added || a.language.localeCompare(b.language)
        )
    if (ranked.length <= MAX_LANGUAGES) {
        return ranked
    }
    const rest = ranked.slice(MAX_LANGUAGES - 1)
    return [
        ...ranked.slice(0, MAX_LANGUAGES - 1),
        {
            language: OTHER,
            added: rest.reduce((s, t) => s + t.added, 0),
            deleted: rest.reduce((s, t) => s + t.deleted, 0),
        },
    ]
}

// like the heatmap of the profile README: which language was written when
const summarizeLanguageMonths = (
    commits: CommitRecord[],
    languages: LanguageTotal[]
) => {
    const rows = new Map(
        languages.map((l) => [l.language, Array<number>(12).fill(0)])
    )
    for (const c of commits) {
        // the author's local month, like hours and weekdays
        const month = Number(c.date.slice(5, 7)) - 1
        for (const [language, l] of Object.entries(c.languages)) {
            const row = rows.get(language) ?? rows.get(OTHER)
            if (row) {
                row[month] += l.added
            }
        }
    }
    return [...rows].map(([language, months]) => ({ language, months }))
}

const summarizeTopProject = (
    top: RepositoryTotal | undefined,
    commits: CommitRecord[],
    repositories: Map<string, Repo>
): TopProject | null => {
    if (!top) {
        return null
    }
    const info = repositories.get(top.name)
    return {
        ...top,
        description: info?.description || null,
        homepageUrl: info?.homepageUrl || null,
        topics: info?.topics ?? [],
        languages: summarizeLanguages(
            commits.filter((c) => c.repo === top.name)
        ).slice(0, 3),
    }
}

export const summarizeCommits = (
    all: CommitRecord[],
    repositories: Map<string, Repo>
): CodeSummary => {
    // merges count as activity, but everything about code and messages uses own commits only
    const commits = all.filter((c) => !c.merge)
    const merges = all.length - commits.length

    const hours = Array<number>(24).fill(0)
    const weekdays = Array<number>(7).fill(0)
    const perDay = new Map<string, number>()
    const repos = new Map<string, RepositoryTotal>()
    const words = new Map<string, number>()
    const coAuthors = new Map<string, number>()
    const aiTools = new Map<string, number>()
    let aiCommits = 0
    let added = 0
    let deleted = 0
    let emojis = 0
    let messageLength = 0
    let biggest: CommitRecord | null = null
    let longest: CommitRecord | null = null
    let shortest: CommitRecord | null = null

    for (const c of commits) {
        added += c.added
        deleted += c.deleted

        // the ISO string already holds the author's local time
        const day = c.date.slice(0, 10)
        hours[Number(c.date.slice(11, 13))]++
        weekdays[(new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7]++

        const r = repos.get(c.repo) ?? {
            name: c.repo,
            private: c.private,
            commits: 0,
            added: 0,
            deleted: 0,
        }
        r.commits++
        r.added += c.added
        r.deleted += c.deleted
        repos.set(c.repo, r)

        if (!biggest || c.added + c.deleted > biggest.added + biggest.deleted) {
            biggest = c
        }

        const subject = c.subject.trim()
        messageLength += subject.length
        if (!longest || subject.length > longest.subject.trim().length) {
            longest = c
        }
        if (
            subject &&
            (!shortest || subject.length < shortest.subject.trim().length)
        ) {
            shortest = c
        }
        emojis += subject.match(EMOJI)?.length ?? 0
        for (const word of subject
            .toLowerCase()
            .match(/\p{L}[\p{L}\p{N}'-]+/gu) ?? []) {
            if (word.length < 3 || STOPWORDS.has(word)) {
                continue
            }
            words.set(word, (words.get(word) ?? 0) + 1)
        }
        for (const name of c.coAuthors) {
            coAuthors.set(name, (coAuthors.get(name) ?? 0) + 1)
        }
        if (c.aiTools.length) {
            aiCommits++
        }
        for (const tool of c.aiTools) {
            aiTools.set(tool, (aiTools.get(tool) ?? 0) + 1)
        }
    }

    for (const c of all) {
        const day = c.date.slice(0, 10)
        perDay.set(day, (perDay.get(day) ?? 0) + 1)
    }
    const commitDays = [...perDay.keys()].sort()
    let busiestDay: CodeSummary['highlights']['busiestDay'] = null
    for (const [date, n] of perDay) {
        if (
            !busiestDay ||
            n > busiestDay.commits ||
            (n === busiestDay.commits && date < busiestDay.date)
        ) {
            busiestDay = { date, commits: n }
        }
    }

    const languages = summarizeLanguages(commits)
    const topRepositories = [...repos.values()]
        .sort((a, b) => b.added - a.added || b.commits - a.commits)
        .slice(0, 10)
    const [mostCommits] = [...repos.values()].sort(
        (a, b) => b.commits - a.commits || b.added - a.added
    )

    return {
        commits: commits.length,
        merges,
        added,
        deleted,
        languages,
        languageMonths: summarizeLanguageMonths(commits, languages),
        repositories: topRepositories,
        hours,
        weekdays,
        // same boundaries as the page, which computes them from `hours` itself
        dayTime: Object.fromEntries(
            DAY_TIMES.map((t) => [t.key, commitsBetween(hours, t.from, t.to)])
        ) as CodeSummary['dayTime'],
        highlights: {
            firstCommit: commits.length ? ref(commits[0]) : null,
            lastCommit: commits.length
                ? ref(commits[commits.length - 1])
                : null,
            biggestCommit: biggest ? ref(biggest) : null,
            busiestDay,
            // only git days here; buildReport adds the contribution calendar
            longestPause: longestBreak(commitDays),
        },
        messages: {
            averageLength: commits.length
                ? Math.round(messageLength / commits.length)
                : 0,
            emojis,
            topWords: topN(words, 10, (word, count) => ({ word, count })),
            longest: longest ? ref(longest) : null,
            shortest: shortest ? ref(shortest) : null,
        },
        coAuthors: topN(coAuthors, 5, (name, commits) => ({ name, commits })),
        ai: {
            commits: aiCommits,
            tools: topN(aiTools, aiTools.size, (name, commits) => ({
                name,
                commits,
            })),
        },
        topProjects: {
            byLines: summarizeTopProject(
                topRepositories[0],
                commits,
                repositories
            ),
            byCommits: summarizeTopProject(mostCommits, commits, repositories),
        },
        topics: summarizeTopics(commits, repositories),
        commitDays,
    }
}
