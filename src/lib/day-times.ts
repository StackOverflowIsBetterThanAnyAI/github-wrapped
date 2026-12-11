// times of day in the author's local time; `to` is exclusive, night wraps around midnight
export const DAY_TIMES = [
    { key: 'morning', label: 'Morning', from: 5, to: 10 },
    { key: 'day', label: 'Daytime', from: 10, to: 17 },
    { key: 'evening', label: 'Evening', from: 17, to: 21 },
    { key: 'night', label: 'Night', from: 21, to: 5 },
] as const

// commits in the hours from `from` up to `to`, from the 24 commits-per-hour values
export const commitsBetween = (hours: number[], from: number, to: number) =>
    hours.reduce(
        (sum, v, hour) =>
            (from < to ? hour >= from && hour < to : hour >= from || hour < to)
                ? sum + v
                : sum,
        0
    )
