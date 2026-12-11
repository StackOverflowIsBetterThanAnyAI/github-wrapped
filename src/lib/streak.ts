import { PERIOD_DAYS, PERIOD_END, PERIOD_START } from './config'

export type Streak = {
    length: number
    start: string | null
    end: string | null
}

export type StreakSummary = {
    activeDays: number
    possibleDays: number
    longest: Streak
    // the streak that is still running on the last day of the period
    atPeriodEnd: Streak
}

const addDays = (date: string, days: number) => {
    const d = new Date(`${date}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + days)
    return d.toISOString().slice(0, 10)
}

const daysBetween = (a: string, b: string) =>
    (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000

export type Break = { from: string; to: string; days: number }

// the longest run of days without any activity; from and to are the active days around it
// (or the day before the period starts / after it ends)
export const longestBreak = (days: Iterable<string>): Break | null => {
    const active = [...new Set(days)]
        .filter((d) => d >= PERIOD_START && d <= PERIOD_END)
        .sort()
    if (!active.length) {
        return null
    }
    const bounds = [
        addDays(PERIOD_START, -1),
        ...active,
        addDays(PERIOD_END, 1),
    ]
    let longest: Break | null = null
    for (let i = 1; i < bounds.length; i++) {
        const gap = daysBetween(bounds[i - 1], bounds[i]) - 1
        if (gap > 0 && (!longest || gap > longest.days)) {
            longest = { from: bounds[i - 1], to: bounds[i], days: gap }
        }
    }
    return longest
}

// days: ISO dates (YYYY-MM-DD) with at least one contribution
export const summarizeStreaks = (days: Iterable<string>): StreakSummary => {
    const active = new Set(
        [...days].filter((d) => d >= PERIOD_START && d <= PERIOD_END)
    )

    let longest: Streak = { length: 0, start: null, end: null }
    let current: Streak = { length: 0, start: null, end: null }
    for (let date = PERIOD_START; date <= PERIOD_END; date = addDays(date, 1)) {
        if (active.has(date)) {
            current = {
                length: current.length + 1,
                start: current.start ?? date,
                end: date,
            }
            if (current.length > longest.length) {
                longest = current
            }
        } else {
            current = { length: 0, start: null, end: null }
        }
    }

    return {
        activeDays: active.size,
        possibleDays: PERIOD_DAYS,
        longest,
        atPeriodEnd: current,
    }
}
