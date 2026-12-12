import type { Activity } from './activity'
import type { CodeSummary } from './analysis'
import { PERIOD_END, PERIOD_START, YEAR } from './config'
import { longestBreak, summarizeStreaks, type StreakSummary } from './streak'

export type Report = {
    login: string
    name: string | null
    avatarUrl: string
    year: number
    period: { start: string; end: string }
    includesPrivate: boolean
    generatedAt: string
    activity: Activity
    code: CodeSummary & {
        repositoriesScanned: number
        repositoriesSkipped: number
    }
    // a day counts if GitHub's calendar shows a contribution or there is an own commit on any branch
    streak: StreakSummary
}

// days with any activity: GitHub's contribution calendar (commits on the default branch, merges,
// pull requests, issues, reviews …) plus own commits and merges on any branch
export const activeDays = (report: Pick<Report, 'activity' | 'code'>) => [
    ...report.activity.calendarDays,
    ...report.code.commitDays,
]

// noon UTC on the day after the period, when its last day is over in every time zone
const PERIOD_OVER = Date.parse(`${PERIOD_END}T12:00:00Z`) + 24 * 60 * 60 * 1000

// calculated before the period was over, so the last days can be missing
export const isOutdated = (
    report: Pick<Report, 'generatedAt'>,
    now = Date.now()
) => now >= PERIOD_OVER && Date.parse(report.generatedAt) < PERIOD_OVER

export const buildReport = (
    user: { login: string; name: string | null; avatarUrl: string },
    includesPrivate: boolean,
    activity: Activity,
    code: Report['code']
): Report => {
    const days = activeDays({ activity, code })
    return {
        login: user.login,
        name: user.name,
        avatarUrl: user.avatarUrl,
        year: YEAR,
        period: { start: PERIOD_START, end: PERIOD_END },
        includesPrivate,
        generatedAt: new Date().toISOString(),
        activity,
        // the break uses the same days as the streak, so it matches what GitHub shows
        code: {
            ...code,
            highlights: {
                ...code.highlights,
                longestPause: longestBreak(days),
            },
        },
        streak: summarizeStreaks(days),
    }
}
