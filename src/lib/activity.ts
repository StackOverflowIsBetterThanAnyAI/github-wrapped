import { PERIOD_END, PERIOD_START } from './config'
import { graphql, type Connection, type EdgeConnection } from './github'

// everything GitHub's API can answer directly, without cloning: fast, available after a few seconds

export type Activity = {
    contributions: {
        commits: number
        issues: number
        pullRequests: number
        reviews: number
        repositories: number
        // contributions in private repositories the token cannot see, only counted
        restricted: number
        total: number
    }
    mergedPullRequests: number
    // merged pull requests of Dependabot in the user's own repositories
    dependabotUpdates: number
    comments: number
    starsReceived: number
    mostStarredRepository: { name: string; stars: number } | null
    starsGiven: number
    repositoriesCreated: number
    // days with at least one contribution according to GitHub's contribution calendar
    calendarDays: string[]
}

const FROM = `${PERIOD_START}T00:00:00Z`
const TO = `${PERIOD_END}T23:59:59Z`
const inPeriod = (iso: string) => iso >= FROM && iso <= TO

const MAX_PAGES = 50

type CalendarDay = { date: string; contributionCount: number }
type ContributionsResponse = {
    user: {
        contributionsCollection: {
            totalCommitContributions: number
            totalIssueContributions: number
            totalPullRequestContributions: number
            totalPullRequestReviewContributions: number
            totalRepositoryContributions: number
            restrictedContributionsCount: number
            contributionCalendar: {
                totalContributions: number
                weeks: { contributionDays: CalendarDay[] }[]
            }
        }
    }
}

const fetchContributions = async (token: string, login: string) => {
    const data = await graphql<ContributionsResponse>(
        token,
        `
            query ($login: String!, $from: DateTime!, $to: DateTime!) {
                user(login: $login) {
                    contributionsCollection(from: $from, to: $to) {
                        totalCommitContributions
                        totalIssueContributions
                        totalPullRequestContributions
                        totalPullRequestReviewContributions
                        totalRepositoryContributions
                        restrictedContributionsCount
                        contributionCalendar {
                            totalContributions
                            weeks {
                                contributionDays {
                                    date
                                    contributionCount
                                }
                            }
                        }
                    }
                }
            }
        `,
        { login, from: FROM, to: TO }
    )
    const c = data.user.contributionsCollection
    const calendarDays: string[] = c.contributionCalendar.weeks
        .flatMap((w) => w.contributionDays)
        .filter((d) => d.contributionCount > 0)
        .map((d) => d.date)
    return {
        contributions: {
            commits: c.totalCommitContributions,
            issues: c.totalIssueContributions,
            pullRequests: c.totalPullRequestContributions,
            reviews: c.totalPullRequestReviewContributions,
            repositories: c.totalRepositoryContributions,
            restricted: c.restrictedContributionsCount,
            total: c.contributionCalendar.totalContributions,
        },
        calendarDays,
    }
}

const countMergedPullRequests = async (token: string, filter: string) => {
    const data = await graphql<{ search: { issueCount: number } }>(
        token,
        `
            query ($q: String!) {
                search(query: $q, type: ISSUE, first: 1) {
                    issueCount
                }
            }
        `,
        {
            q: `is:pr is:merged ${filter} merged:${PERIOD_START}..${PERIOD_END}`,
        }
    )
    return data.search.issueCount
}

// GitHub has no yearly total, so comments are paged newest first until they are older than the period
const countComments = async (token: string) => {
    let count = 0
    let cursor: string | null = null
    for (let page = 0; page < MAX_PAGES; page++) {
        const data: {
            viewer: {
                issueComments: Connection<{
                    createdAt: string
                    updatedAt: string
                }>
            }
        } = await graphql(
            token,
            `
                query ($cursor: String) {
                    viewer {
                        issueComments(
                            first: 100
                            after: $cursor
                            orderBy: { field: UPDATED_AT, direction: DESC }
                        ) {
                            pageInfo {
                                hasNextPage
                                endCursor
                            }
                            nodes {
                                createdAt
                                updatedAt
                            }
                        }
                    }
                }
            `,
            { cursor }
        )
        const conn = data.viewer.issueComments
        for (const c of conn.nodes) {
            if (inPeriod(c.createdAt)) {
                count++
            }
        }
        // updatedAt >= createdAt, so once updatedAt is before the period, all remaining comments are too
        const last = conn.nodes.at(-1)
        if (!conn.pageInfo.hasNextPage || !last || last.updatedAt < FROM) {
            break
        }
        cursor = conn.pageInfo.endCursor
    }
    return count
}

const listOwnRepositories = async (token: string) => {
    const repos: { name: string; stars: number; createdAt: string }[] = []
    let cursor: string | null = null
    do {
        const data: {
            viewer: {
                repositories: Connection<{
                    nameWithOwner: string
                    stargazerCount: number
                    createdAt: string
                }>
            }
        } = await graphql(
            token,
            `
                query ($cursor: String) {
                    viewer {
                        repositories(
                            first: 100
                            after: $cursor
                            ownerAffiliations: [OWNER]
                        ) {
                            pageInfo {
                                hasNextPage
                                endCursor
                            }
                            nodes {
                                nameWithOwner
                                stargazerCount
                                createdAt
                            }
                        }
                    }
                }
            `,
            { cursor }
        )
        const conn = data.viewer.repositories
        for (const r of conn.nodes) {
            repos.push({
                name: r.nameWithOwner,
                stars: r.stargazerCount,
                createdAt: r.createdAt,
            })
        }
        cursor = conn.pageInfo.hasNextPage ? conn.pageInfo.endCursor : null
    } while (cursor)
    return repos
}

// stargazerCount covers all time, so the stars of this period come from the starredAt dates
const countStarsReceived = async (
    token: string,
    fullName: string,
    stargazerCount: number
) => {
    const [owner, name] = fullName.split('/')
    let count = 0
    let seen = 0
    let cursor: string | null = null
    for (let page = 0; page < MAX_PAGES; page++) {
        const data: {
            repository: { stargazers: EdgeConnection<{ starredAt: string }> }
        } = await graphql(
            token,
            `
                query ($owner: String!, $name: String!, $cursor: String) {
                    repository(owner: $owner, name: $name) {
                        stargazers(
                            first: 100
                            after: $cursor
                            orderBy: { field: STARRED_AT, direction: DESC }
                        ) {
                            pageInfo {
                                hasNextPage
                                endCursor
                            }
                            edges {
                                starredAt
                            }
                        }
                    }
                }
            `,
            { owner, name, cursor }
        )
        const conn = data.repository.stargazers
        seen += conn.edges.length
        for (const e of conn.edges) {
            if (inPeriod(e.starredAt)) {
                count++
            }
        }
        const last = conn.edges.at(-1)
        if (!conn.pageInfo.hasNextPage || !last || last.starredAt < FROM) {
            if (!conn.pageInfo.hasNextPage && seen < stargazerCount) {
                // GitHub listed fewer stargazers than the repository has stars, so the count is too low
                console.warn(
                    `stars: GitHub listed ${seen} of ${stargazerCount} stargazers for a repository`
                )
            }
            break
        }
        cursor = conn.pageInfo.endCursor
    }
    return count
}

const countStarsGiven = async (token: string) => {
    let count = 0
    let cursor: string | null = null
    for (let page = 0; page < MAX_PAGES; page++) {
        const data: {
            viewer: {
                starredRepositories: EdgeConnection<{ starredAt: string }>
            }
        } = await graphql(
            token,
            `
                query ($cursor: String) {
                    viewer {
                        starredRepositories(
                            first: 100
                            after: $cursor
                            orderBy: { field: STARRED_AT, direction: DESC }
                        ) {
                            pageInfo {
                                hasNextPage
                                endCursor
                            }
                            edges {
                                starredAt
                            }
                        }
                    }
                }
            `,
            { cursor }
        )
        const conn = data.viewer.starredRepositories
        for (const e of conn.edges) {
            if (inPeriod(e.starredAt)) {
                count++
            }
        }
        const last = conn.edges.at(-1)
        if (!conn.pageInfo.hasNextPage || !last || last.starredAt < FROM) {
            break
        }
        cursor = conn.pageInfo.endCursor
    }
    return count
}

export const collectActivity = async (
    token: string,
    login: string
): Promise<Activity> => {
    const [
        base,
        mergedPullRequests,
        dependabotUpdates,
        comments,
        repos,
        starsGiven,
    ] = await Promise.all([
        fetchContributions(token, login),
        countMergedPullRequests(token, `author:${login}`),
        countMergedPullRequests(token, `author:app/dependabot user:${login}`),
        countComments(token),
        listOwnRepositories(token),
        countStarsGiven(token),
    ])

    let starsReceived = 0
    let mostStarredRepository: Activity['mostStarredRepository'] = null
    for (const repo of repos.filter((r) => r.stars > 0)) {
        // a repository created in the period can only have stars from the period
        const stars = inPeriod(repo.createdAt)
            ? repo.stars
            : await countStarsReceived(token, repo.name, repo.stars)
        starsReceived += stars
        if (stars > 0 && stars > (mostStarredRepository?.stars ?? 0)) {
            mostStarredRepository = { name: repo.name, stars }
        }
    }

    return {
        ...base,
        mergedPullRequests,
        dependabotUpdates,
        comments,
        starsReceived,
        mostStarredRepository,
        starsGiven,
        repositoriesCreated: repos.filter((r) => inPeriod(r.createdAt)).length,
    }
}
