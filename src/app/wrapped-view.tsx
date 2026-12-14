'use client'

import { FetchLoading } from 'fetch-loading'
import { useCallback, useEffect, useState } from 'react'
import type { CommitRef } from '@/lib/analysis'
import { commitsBetween, DAY_TIMES } from '@/lib/day-times'
import type { JobState } from '@/lib/jobs'
import { activeDays } from '@/lib/report'
import { longestBreak } from '@/lib/streak'
import LanguageHeatmap from './language-heatmap'
import ShareCard from './share-card'
import TopProject from './top-project'
import TopicTimeline from './topic-timeline'

const nf = new Intl.NumberFormat('en-US')
const n = (v: number) => nf.format(v)
const date = (iso: string) =>
    new Date(iso.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-US', {
        timeZone: 'UTC',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    })
const WEEKDAYS = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
]

const TEXT_BUTTON =
    'inline-flex min-h-6 items-center self-start underline underline-offset-2 hover:decoration-2'

const Bars = ({
    heading,
    hideHeading = false,
    ranked = false,
    start = 1,
    max: scale,
    unit,
    columns,
    items,
}: {
    // optional column headings above the list
    columns?: { label: string; value: string }
    heading: string
    // hidden when the section heading already says what the list is
    hideHeading?: boolean
    // numbered top list; the numbers come from a CSS counter, so they are neither copied twice
    // nor duplicated for screen readers
    ranked?: boolean
    // first rank, for a list that continues another one
    start?: number
    // value of a full bar, if it is not the largest one in the list
    max?: number
    // read after each number by screen readers, e.g. "lines"
    unit: string
    // note: a small second line under the label, e.g. a range of hours
    items: { label: string; note?: string; value: number }[]
}) => {
    const max = scale ?? Math.max(...items.map((item) => item.value), 1)
    const List = ranked ? 'ol' : 'ul'
    const grid = ranked
        ? 'grid-cols-[2.5rem_minmax(0,7rem)_1fr_auto]'
        : 'grid-cols-[minmax(0,7rem)_1fr_auto]'
    return (
        <div className="flex flex-col gap-2">
            <h3 className={hideHeading ? 'sr-only' : ''}>{heading}</h3>
            {columns && (
                <div
                    aria-hidden="true"
                    className={`grid gap-2 border-b border-zinc-200 pb-2 text-sm font-medium dark:border-zinc-800 ${grid}`}
                >
                    {ranked && <span>Rank</span>}
                    <span>{columns.label}</span>
                    <span />
                    <span className="pl-2 text-right">{columns.value}</span>
                </div>
            )}
            <List
                className="flex flex-col gap-2"
                style={
                    ranked ? { counterReset: `rank ${start - 1}` } : undefined
                }
            >
                {items.map((item) => (
                    <li
                        key={item.label}
                        className={`grid items-center gap-2 text-sm ${grid} ${
                            ranked
                                ? "[counter-increment:rank] before:text-muted before:content-[counter(rank)'.']"
                                : ''
                        }`}
                    >
                        <span className="wrap-break-word">
                            {item.label}
                            {item.note && (
                                <span className="block text-xs text-muted">
                                    {item.note}
                                </span>
                            )}
                        </span>
                        <span
                            aria-hidden="true"
                            className={`rounded bg-accent ${item.note ? 'h-6' : 'h-3'}`}
                            style={{ width: `${(item.value / max) * 100}%` }}
                        />
                        <span className="pl-2 text-right tabular-nums">
                            {n(item.value)}
                            <span className="sr-only"> {unit}</span>
                        </span>
                    </li>
                ))}
            </List>
        </div>
    )
}

// shortest and longest commit message; a list of terms, so screen readers keep label and value together
const MessageExtremes = ({
    shortest,
    longest,
}: {
    shortest: CommitRef | null
    longest: CommitRef | null
}) => {
    const items = [
        { label: 'Shortest message', commit: shortest },
        { label: 'Longest message', commit: longest },
    ].filter(
        (item): item is { label: string; commit: CommitRef } => !!item.commit
    )
    if (!items.length) {
        return null
    }
    return (
        <dl className="grid gap-6 sm:grid-cols-2">
            {items.map(({ label, commit }) => {
                const subject = commit.subject.trim()
                return (
                    <div key={label} className="flex flex-col gap-1">
                        <dt className="font-semibold">{label}</dt>
                        <dd className="wrap-anywhere italic">
                            &quot;{subject}&quot;
                        </dd>
                        <dd className="text-sm text-muted">
                            {n(subject.length)}{' '}
                            {subject.length === 1 ? 'character' : 'characters'},{' '}
                            {date(commit.date)}
                        </dd>
                    </div>
                )
            })}
        </dl>
    )
}

const TopWords = ({ words }: { words: { word: string; count: number }[] }) => {
    const podium = words.slice(0, 3)
    const rest = words.slice(3)
    return (
        <div className="flex flex-col gap-8">
            <h3 className="font-semibold">Most used words</h3>
            <ol className="grid gap-6 sm:grid-cols-3">
                {podium.map((w, i) => (
                    <li
                        key={w.word}
                        className="flex flex-col items-center gap-1 text-center"
                    >
                        <span
                            aria-hidden="true"
                            className={`flex size-8 items-center justify-center rounded-full border-2 border-accent text-sm font-bold ${
                                i ? 'text-accent' : 'bg-accent text-background'
                            }`}
                        >
                            {i + 1}
                        </span>
                        <span className="sr-only">Place {i + 1}:</span>
                        <span className="text-2xl font-bold wrap-anywhere">
                            {w.word}
                        </span>
                        <span className="text-sm text-muted">
                            {n(w.count)} times
                        </span>
                    </li>
                ))}
            </ol>
            {!!rest.length && (
                <Bars
                    ranked
                    start={4}
                    max={words[0].count}
                    heading={`Places 4 to ${words.length}`}
                    hideHeading
                    unit="times"
                    columns={{ label: 'Word', value: 'Times used' }}
                    items={rest.map((w) => ({ label: w.word, value: w.count }))}
                />
            )}
        </div>
    )
}

const shiftDay = (iso: string, days: number) => {
    const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + days)
    return d.toISOString().slice(0, 10)
}

// "Jan 13 – 20, 2026", "Jan 30 – Feb 5, 2026" or "Dec 30, 2025 – Jan 2, 2026"
const dateRange = (from: string, to: string) => {
    if (from === to) {
        return date(from)
    }
    const fmt = (iso: string, options: Intl.DateTimeFormatOptions) =>
        new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
            timeZone: 'UTC',
            ...options,
        })
    if (from.slice(0, 4) !== to.slice(0, 4)) {
        return `${date(from)} – ${date(to)}`
    }
    // "20, 2026" is built by hand: the date formatter has no such format for day and year alone
    const end =
        from.slice(0, 7) === to.slice(0, 7)
            ? `${Number(to.slice(8, 10))}, ${to.slice(0, 4)}`
            : date(to)
    return `${fmt(from, { month: 'short', day: 'numeric' })} – ${end}`
}

type Highlight = { label: string; when: string; details: string }

// a table from tablets on; on phones, where three columns get too narrow, a list
const Highlights = ({ items }: { items: Highlight[] }) => (
    <>
        <ul className="flex flex-col sm:hidden">
            {items.map((item) => (
                <li
                    key={item.label}
                    className="flex flex-col gap-1 border-b border-zinc-200 py-3 last:border-b-0 dark:border-zinc-800"
                >
                    <span className="font-medium">{item.label}</span>
                    <span className="text-sm text-muted">{item.when}</span>
                    <span className="wrap-anywhere">{item.details}</span>
                </li>
            ))}
        </ul>
        <table className="hidden w-full text-left sm:table">
            <caption className="sr-only">Highlights of your year</caption>
            <thead>
                <tr className="border-b border-zinc-200 text-sm text-muted dark:border-zinc-800">
                    <th scope="col" className="pr-4 pb-2 font-normal">
                        Highlight
                    </th>
                    <th scope="col" className="pr-4 pb-2 font-normal">
                        Date
                    </th>
                    <th scope="col" className="pb-2 font-normal">
                        Details
                    </th>
                </tr>
            </thead>
            <tbody>
                {items.map((item) => (
                    <tr
                        key={item.label}
                        className="border-b border-zinc-200 last:border-b-0 dark:border-zinc-800"
                    >
                        <th
                            scope="row"
                            className="py-3 pr-4 align-top font-medium whitespace-nowrap"
                        >
                            {item.label}
                        </th>
                        <td className="py-3 pr-4 align-top whitespace-nowrap">
                            {item.when}
                        </td>
                        <td className="py-3 align-top wrap-anywhere">
                            {item.details}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    </>
)

// one term of a <dl>: the label comes first for screen readers, the value is shown first
const Stat = ({
    label,
    value,
    note,
    noteClassName = '',
}: {
    label: string
    value: string | number
    note?: string
    // e.g. to hide the note on small screens
    noteClassName?: string
}) => (
    <div className="flex flex-col gap-1.5 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <dt className="order-2 text-sm text-muted">{label}</dt>
        <dd className="order-1 text-2xl font-bold">
            {typeof value === 'number' ? n(value) : value}
        </dd>
        {note && (
            <dd className={`order-3 text-xs text-muted ${noteClassName}`}>
                {note}
            </dd>
        )}
    </div>
)

const StatGrid = ({ children }: { children: React.ReactNode }) => (
    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">{children}</dl>
)

const Section = ({
    title,
    children,
}: {
    title: string
    children: React.ReactNode
}) => (
    <section className="flex flex-col gap-5">
        <h2 className="text-xl font-semibold">{title}</h2>
        {children}
    </section>
)

// decorative: the status paragraph in WrappedView announces the phase, so no second live region
const LoadingDots = () => (
    <FetchLoading aria-hidden="true" theme="var(--accent)" />
)

// what screen readers announce; progress is not repeated every 2 seconds, only phase changes
const announcement = (state: JobState | null) => {
    if (!state) {
        return 'Loading your year in review…'
    }
    if (state.status === 'error') {
        return 'The analysis failed.'
    }
    if (state.status === 'done') {
        return 'Your year in review is ready.'
    }
    if (state.status === 'queued') {
        return `Waiting for a free slot, position ${state.position} in the queue.`
    }
    if (state.phase === 'activity') {
        return 'Fetching your contributions from GitHub…'
    }
    return state.progress
        ? `Counting your lines of code in ${state.progress.total} repositories…`
        : 'Looking for your repositories…'
}

const CONNECTION_LOST = 'The server does not respond. Trying again…'

export default function WrappedView() {
    const [state, setState] = useState<JobState | null>(null)

    const [failure, setFailure] = useState<{
        method: 'GET' | 'POST'
        count: number
    } | null>(null)

    const load = useCallback(async (method: 'GET' | 'POST' = 'GET') => {
        try {
            const res = await fetch('/api/wrapped', { method })
            // the session has expired: the page then shows the sign-in again
            if (res.status === 401) {
                window.location.reload()
                return
            }
            if (!res.ok) {
                throw new Error(`request failed: ${res.status}`)
            }
            setState(await res.json())
            setFailure(null)
        } catch {
            setFailure((last) => ({ method, count: (last?.count ?? 0) + 1 }))
        }
    }, [])

    // loads once right away, then polls every 2 seconds while the analysis is running;
    // after a failure it waits a little longer each time, up to 10 seconds
    useEffect(() => {
        if (failure) {
            const timer = setTimeout(
                () => load(failure.method),
                Math.min(failure.count * 2000, 10_000)
            )
            return () => clearTimeout(timer)
        }
        if (state && !['queued', 'running'].includes(state.status)) {
            return
        }
        const timer = setTimeout(() => load(), state ? 2000 : 0)
        return () => clearTimeout(timer)
    }, [state, failure, load])

    return (
        <div className="flex flex-col gap-14">
            <p role="status" className="sr-only">
                {failure ? CONNECTION_LOST : announcement(state)}
            </p>
            {failure && <p aria-hidden="true">{CONNECTION_LOST}</p>}
            <Content state={state} load={load} />
        </div>
    )
}

const Content = ({
    state,
    load,
}: {
    state: JobState | null
    load: (method?: 'GET' | 'POST') => void
}) => {
    if (!state) {
        return (
            <div aria-hidden="true" className="flex flex-col gap-4">
                <p>Loading…</p>
                <LoadingDots />
            </div>
        )
    }

    if (state.status === 'error') {
        return (
            <div className="flex flex-col gap-4">
                <p className="text-danger">
                    The analysis failed: {state.error}
                </p>
                <button
                    type="button"
                    onClick={() => load('POST')}
                    className={TEXT_BUTTON}
                >
                    Try again
                </button>
            </div>
        )
    }

    if (state.status === 'queued') {
        return (
            <div aria-hidden="true" className="flex flex-col gap-4">
                <p>
                    Many people are looking back at their year right now. You
                    are number {n(state.position)} in the queue.
                </p>
                <LoadingDots />
                <p className="text-sm text-muted">
                    You can close this page and come back later, your place in
                    the queue is kept.
                </p>
            </div>
        )
    }

    if (state.status === 'running') {
        const p = state.progress
        return (
            <div className="flex flex-col gap-4">
                <p aria-hidden="true">
                    {state.phase === 'activity'
                        ? 'Fetching your contributions from GitHub…'
                        : p
                          ? `Counting your lines of code: ${p.done} of ${p.total} repositories…`
                          : 'Looking for your repositories…'}
                </p>
                {!p?.total && <LoadingDots />}
                {!!p?.total && (
                    <div
                        role="progressbar"
                        aria-label="Repositories analysed"
                        aria-valuemin={0}
                        aria-valuemax={p.total}
                        aria-valuenow={p.done}
                        aria-valuetext={`${p.done} of ${p.total} repositories`}
                        className="my-1.5 h-3 overflow-hidden rounded bg-zinc-200 dark:bg-zinc-800"
                    >
                        <div
                            className="h-full bg-accent transition-all motion-reduce:transition-none"
                            style={{ width: `${(p.done / p.total) * 100}%` }}
                        />
                    </div>
                )}
                {state.activity && (
                    <p className="text-sm text-muted">
                        Already done: {n(state.activity.contributions.total)}{' '}
                        contributions, {n(state.activity.mergedPullRequests)}{' '}
                        merged pull requests.
                    </p>
                )}
            </div>
        )
    }

    const { report: r } = state
    const a = r.activity
    const c = r.code
    const h = c.highlights
    const { byLines, byCommits } = c.topProjects
    const sameProject = byLines?.name === byCommits?.name
    const maxHour = Math.max(...c.hours, 1)
    // from the same days as the streak, so cached reports get it right as well
    const longestPause = longestBreak(activeDays(r))

    const longestRange =
        r.streak.longest.start && r.streak.longest.end
            ? `${date(r.streak.longest.start)} to ${date(r.streak.longest.end)}`
            : null

    return (
        <>
            <Section title="Streak">
                <StatGrid>
                    <Stat
                        label="Longest streak (days)"
                        value={r.streak.longest.length}
                        note={longestRange ?? undefined}
                        // the tiles are too narrow on phones, so the range gets its own line there
                        noteClassName="hidden sm:block"
                    />
                    <Stat
                        label={`Active days out of ${r.streak.possibleDays}`}
                        value={r.streak.activeDays}
                    />
                    <Stat
                        label="Current streak (days)"
                        note={`as of ${date(r.period.end)}`}
                        value={r.streak.atPeriodEnd.length}
                    />
                </StatGrid>
                {longestRange && (
                    <p className="text-sm text-muted sm:hidden">
                        Longest streak: {longestRange}
                    </p>
                )}
            </Section>

            <Section title="Code">
                <StatGrid>
                    <Stat
                        label="Own commits (all branches)"
                        value={c.commits}
                        // merges add no code, so they are only mentioned
                        note={
                            c.merges === undefined
                                ? undefined
                                : `plus ${n(c.merges)} merge commits`
                        }
                    />
                    <Stat label="Lines written" value={c.added} />
                    <Stat label="Lines deleted" value={c.deleted} />
                </StatGrid>
                <Bars
                    ranked
                    heading="Top languages by lines written"
                    hideHeading
                    unit="lines"
                    columns={{ label: 'Language', value: 'Lines written' }}
                    items={c.languages.map((l) => ({
                        label: l.language,
                        value: l.added,
                    }))}
                />
                <p className="text-sm text-muted">
                    {c.repositoriesScanned} repositories analysed
                    {c.repositoriesSkipped
                        ? `, ${c.repositoriesSkipped} skipped (larger than 1 GB)`
                        : ''}
                    .
                </p>
            </Section>

            {byLines && byCommits && (
                <Section
                    title={
                        sameProject ? 'Your top project' : 'Your top projects'
                    }
                >
                    {sameProject ? (
                        <TopProject
                            title="Most lines and most commits"
                            project={byLines}
                            rankedBy="lines"
                            total={c.added}
                        />
                    ) : (
                        <div className="flex flex-col gap-10">
                            <TopProject
                                title="Most lines written"
                                project={byLines}
                                rankedBy="lines"
                                total={c.added}
                            />
                            <TopProject
                                title="Most commits"
                                project={byCommits}
                                rankedBy="commits"
                                total={c.commits}
                            />
                        </div>
                    )}
                </Section>
            )}

            <Section title="Languages over the year">
                {c.languageMonths ? (
                    <LanguageHeatmap rows={c.languageMonths} />
                ) : (
                    <p className="text-sm text-muted">
                        This report was calculated before this chart existed.
                        Use &quot;Recalculate stats&quot; at the end of the page
                        to see which language you wrote when.
                    </p>
                )}
            </Section>

            {!!c.topics.top.length && (
                <Section title="Topics over the year">
                    <div className="flex flex-col gap-10">
                        <Bars
                            ranked
                            heading="Top topics by commits"
                            hideHeading
                            unit="commits"
                            columns={{ label: 'Topic', value: 'Commits' }}
                            items={c.topics.top.map((t) => ({
                                label: t.topic,
                                value: t.commits,
                            }))}
                        />
                        <TopicTimeline months={c.topics.months} />
                    </div>
                </Section>
            )}

            <Section title="Collaboration">
                <StatGrid>
                    <Stat
                        label="Contributions on GitHub"
                        value={a.contributions.total}
                    />
                    <Stat
                        label="Pull requests opened"
                        value={a.contributions.pullRequests}
                    />
                    <Stat
                        label="Pull requests merged"
                        value={a.mergedPullRequests}
                    />
                    <Stat label="Reviews" value={a.contributions.reviews} />
                    <Stat
                        label="Issues opened"
                        value={a.contributions.issues}
                    />
                    <Stat label="Comments" value={a.comments} />
                    <Stat label="Stars received" value={a.starsReceived} />
                    <Stat label="Stars given" value={a.starsGiven} />
                    <Stat
                        label="New repositories"
                        value={a.repositoriesCreated}
                    />
                </StatGrid>
            </Section>

            {!!(c.ai.commits || a.dependabotUpdates) && (
                <Section title="Your little helpers">
                    {!!c.ai.commits && (
                        <>
                            <p>
                                AI helped you with{' '}
                                <strong>
                                    {n(c.ai.commits)}{' '}
                                    {c.ai.commits === 1 ? 'commit' : 'commits'}
                                </strong>
                                , going by the co-authors in your commit
                                messages.
                            </p>
                            <Bars
                                heading="Commits by AI co-author"
                                hideHeading
                                unit="commits"
                                columns={{
                                    label: 'Co-author',
                                    value: 'Commits',
                                }}
                                items={c.ai.tools.map((t) => ({
                                    label: t.name,
                                    value: t.commits,
                                }))}
                            />
                        </>
                    )}
                    {!!a.dependabotUpdates && (
                        <p>
                            Dependabot helped you update dependencies{' '}
                            <strong>
                                {n(a.dependabotUpdates)}{' '}
                                {a.dependabotUpdates === 1 ? 'time' : 'times'}
                            </strong>
                            !
                        </p>
                    )}
                </Section>
            )}

            <Section title="When you code">
                <div className="flex flex-col gap-10">
                    <div aria-hidden="true">
                        <div className="flex h-24 items-end gap-0.5">
                            {c.hours.map((v, hour) => (
                                <div
                                    key={hour}
                                    className="flex-1 rounded-t bg-accent"
                                    style={{
                                        height: `${(v / maxHour) * 100}%`,
                                    }}
                                />
                            ))}
                        </div>
                        <div className="relative mt-1 h-4 text-xs text-muted">
                            {[0, 6, 12, 18].map((hour) => (
                                <span
                                    key={hour}
                                    className="absolute"
                                    style={{ left: `${(hour / 24) * 100}%` }}
                                >
                                    {hour}:00
                                </span>
                            ))}
                            <span className="absolute right-0 max-[384px]:hidden">
                                23:00
                            </span>
                        </div>
                    </div>
                    <table className="sr-only">
                        <caption>Commits per hour of the day</caption>
                        <thead>
                            <tr>
                                <th scope="col">Hour</th>
                                <th scope="col">Commits</th>
                            </tr>
                        </thead>
                        <tbody>
                            {c.hours.map((v, hour) => (
                                <tr key={hour}>
                                    <th scope="row">{hour}:00</th>
                                    <td>{v}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <Bars
                        heading="Commits by time of day (your local time)"
                        unit="commits"
                        // from the hours, so changed boundaries also apply to cached reports
                        items={DAY_TIMES.map((t) => ({
                            label: t.label,
                            note: `${t.from}:00–${t.to}:00`,
                            value: commitsBetween(c.hours, t.from, t.to),
                        }))}
                    />
                    <Bars
                        heading="Commits by weekday"
                        unit="commits"
                        items={c.weekdays.map((value, i) => ({
                            label: WEEKDAYS[i],
                            value,
                        }))}
                    />
                </div>
            </Section>

            <Section title="Highlights">
                <Highlights
                    items={[
                        h.firstCommit && {
                            label: 'First commit',
                            when: date(h.firstCommit.date),
                            details: `"${h.firstCommit.subject}"`,
                        },
                        h.lastCommit && {
                            label: 'Last commit',
                            when: date(h.lastCommit.date),
                            details: `"${h.lastCommit.subject}"`,
                        },
                        h.busiestDay && {
                            label: 'Busiest day',
                            when: date(h.busiestDay.date),
                            details: `${n(h.busiestDay.commits)} commits`,
                        },
                        h.biggestCommit && {
                            label: 'Biggest commit',
                            when: date(h.biggestCommit.date),
                            details: `"${h.biggestCommit.subject}" (+${n(h.biggestCommit.added)} / −${n(h.biggestCommit.deleted)} lines)`,
                        },
                        // from and to are the active days around the break, so the
                        // break itself runs from the day after to the day before
                        longestPause && {
                            label: 'Longest break',
                            when: dateRange(
                                shiftDay(longestPause.from, 1),
                                shiftDay(longestPause.to, -1)
                            ),
                            details: `${longestPause.days} days without any activity`,
                        },
                    ].filter((item): item is Highlight => !!item)}
                />
            </Section>

            <Section title="Commit messages">
                <p className="text-sm text-muted">
                    {c.messages.averageLength} characters on average,{' '}
                    {n(c.messages.emojis)} emojis.
                </p>
                <MessageExtremes
                    shortest={c.messages.shortest}
                    longest={c.messages.longest}
                />
                {!!c.messages.topWords.length && (
                    <TopWords words={c.messages.topWords} />
                )}
            </Section>

            <Section title="Share your year">
                <ShareCard report={r} />
            </Section>

            <button
                type="button"
                onClick={() => load('POST')}
                className={`${TEXT_BUTTON} text-sm`}
            >
                Recalculate stats
            </button>
        </>
    )
}
