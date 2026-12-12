// Every user gets the same period, so a streak of "every day" has the same length for everyone.
export const YEAR = Number(process.env.WRAPPED_YEAR) || new Date().getFullYear()
export const PERIOD_START = `${YEAR}-01-01`
export const PERIOD_END = `${YEAR}-12-14`

// number of days in the period, i.e. the longest possible streak
export const PERIOD_DAYS =
    (Date.parse(`${PERIOD_END}T00:00:00Z`) -
        Date.parse(`${PERIOD_START}T00:00:00Z`)) /
        86_400_000 +
    1

export const MAX_LANGUAGES = 10
export const MAX_REPO_SIZE_KB = 1024 * 1024

// branches of bots are not the user's work
export const IGNORED_BRANCHES = [
    'dependabot/*',
    'renovate/*',
    'snyk-*',
    'imgbot',
    'gh-pages',
]

// reports are deleted from the server after this time
export const REPORT_DAYS = 30
