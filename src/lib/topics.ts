import type { CommitRecord, Repo } from './commits'
import { LANGUAGE_NAMES } from './languages'

export type TopicMonth = {
    month: number
    topics: string[]
    repository: { name: string; private: boolean }
}

export type TopicSummary = {
    top: { topic: string; commits: number }[]
    months: TopicMonth[]
}

const TOPICS_PER_MONTH = 3
const TOPICS_PER_YEAR = 5

const LANGUAGE_TOPICS = new Set([
    ...LANGUAGE_NAMES.map((name) => name.toLowerCase()),
    'cpp',
    'cplusplus',
    'csharp',
    'golang',
    'html5',
    'css3',
    'bash',
])
// these are listed as languages, but as a topic they stand for the framework
for (const framework of ['vue', 'svelte', 'astro']) {
    LANGUAGE_TOPICS.delete(framework)
}

const add = (map: Map<string, number>, key: string, value = 1) =>
    map.set(key, (map.get(key) ?? 0) + value)

// Every commit counts for all topics of its repository. GitHub only knows the topics a repository
// has today, so the change over the year comes from when the user worked on which repository.
export const summarizeTopics = (
    commits: CommitRecord[],
    repositories: Map<string, Repo>
): TopicSummary => {
    const year = new Map<string, number>()
    const months = new Map<
        number,
        { topics: Map<string, number>; repos: Map<string, number> }
    >()
    for (const c of commits) {
        const month = Number(c.date.slice(5, 7)) - 1
        const entry = months.get(month) ?? {
            topics: new Map<string, number>(),
            repos: new Map<string, number>(),
        }
        months.set(month, entry)
        add(entry.repos, c.repo)
        for (const topic of repositories.get(c.repo)?.topics ?? []) {
            if (!LANGUAGE_TOPICS.has(topic)) {
                add(entry.topics, topic)
                add(year, topic)
            }
        }
    }

    // all topics of a repository get the same number of commits; on a tie, the more common one of the year wins
    const ranked = (topics: Map<string, number>) =>
        [...topics].sort(
            (a, b) =>
                b[1] - a[1] ||
                year.get(b[0])! - year.get(a[0])! ||
                a[0].localeCompare(b[0])
        )

    return {
        top: ranked(year)
            .slice(0, TOPICS_PER_YEAR)
            .map(([topic, commits]) => ({ topic, commits })),
        months: [...months]
            .sort((a, b) => a[0] - b[0])
            .map(([month, entry]) => {
                const name = [...entry.repos].sort(
                    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
                )[0][0]
                return {
                    month,
                    topics: ranked(entry.topics)
                        .slice(0, TOPICS_PER_MONTH)
                        .map(([topic]) => topic),
                    repository: {
                        name,
                        private: repositories.get(name)?.isPrivate ?? false,
                    },
                }
            }),
    }
}
