'use client'

import { useEffect, useId, useRef, useState } from 'react'

const MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
]

// full class names, so Tailwind finds them
const HEAT = [
    'bg-heat-0',
    'bg-heat-1',
    'bg-heat-2',
    'bg-heat-3',
    'bg-heat-4',
    'bg-heat-5',
]

const nf = new Intl.NumberFormat('en-US')
const compact = (v: number) =>
    v >= 10_000
        ? `${Math.round(v / 1000)}k`
        : v >= 1000
          ? `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`
          : String(v)

// like the profile README: five steps by quantile of all non-empty cells
const makeBins = (values: number[]) => {
    const cells = values.filter((v) => v > 0).sort((a, b) => a - b)
    if (!cells.length) {
        return []
    }
    const quantile = (q: number) =>
        cells[Math.min(cells.length - 1, Math.floor(q * cells.length))]
    const thresholds = [...new Set([0.2, 0.4, 0.6, 0.8].map(quantile))]
    const bins: { from: number; to: number }[] = []
    let from = 1
    for (const t of thresholds) {
        if (t >= from) {
            bins.push({ from, to: t })
        }
        from = t + 1
    }
    bins.push({ from, to: cells[cells.length - 1] })
    return bins
}

export default function LanguageHeatmap({
    rows,
}: {
    rows: { language: string; months: number[] }[]
}) {
    const [showNumbers, setShowNumbers] = useState(false)
    const tableId = useId()

    // whether the table is wider than its box, e.g. on phones; checked again on every resize
    const scrollRef = useRef<HTMLDivElement>(null)
    const [scrollable, setScrollable] = useState(false)
    useEffect(() => {
        const el = scrollRef.current
        if (!el) {
            return
        }
        const observer = new ResizeObserver(() => {
            setScrollable(el.scrollWidth > el.clientWidth)
        })
        observer.observe(el)
        return () => observer.disconnect()
    }, [])

    const bins = makeBins(rows.flatMap((r) => r.months))
    // fewer bins use the darker end of the scale, like the README
    const step = (v: number) => {
        if (v <= 0) {
            return 0
        }
        const bin = bins.findIndex((b) => v <= b.to)
        return bin + 1 + (5 - bins.length)
    }

    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h3 className="text-sm text-muted">
                    Lines written per language and month
                </h3>
                {/* the colors alone are not enough to read exact values (1.4.11), so they can be shown */}
                <button
                    type="button"
                    aria-pressed={showNumbers}
                    aria-controls={tableId}
                    onClick={() => setShowNumbers((s) => !s)}
                    className="inline-flex min-h-6 items-center text-sm underline underline-offset-2 hover:decoration-2"
                >
                    {showNumbers ? 'Show colors' : 'Show numbers'}
                </button>
            </div>

            {/* both views share one fixed grid, wide enough for the numbers, so switching never
                changes the size. On phones it scrolls sideways, which data tables may (1.4.10);
                only then it becomes a named, focusable region, so keyboard users can scroll it
                with the arrow keys (2.1.1). Where nothing scrolls, it is no extra tab stop. */}
            <div
                ref={scrollRef}
                role={scrollable ? 'region' : undefined}
                aria-label={
                    scrollable
                        ? 'Lines written per language and month'
                        : undefined
                }
                tabIndex={scrollable ? 0 : undefined}
                className="overflow-x-auto"
            >
                <table
                    id={tableId}
                    className="w-full min-w-136 table-fixed text-xs"
                >
                    <thead>
                        <tr>
                            <th
                                scope="col"
                                className="w-20 pb-1 text-left font-normal sm:w-28"
                            >
                                <span className="sr-only">Language</span>
                            </th>
                            {MONTHS.map((month) => (
                                <th
                                    key={month}
                                    scope="col"
                                    className="pb-1 text-center font-normal text-muted"
                                >
                                    {/* one letter on phones, three from tablets on */}
                                    <span
                                        aria-hidden="true"
                                        className="sm:hidden"
                                    >
                                        {month[0]}
                                    </span>
                                    <span
                                        aria-hidden="true"
                                        className="hidden sm:inline"
                                    >
                                        {month.slice(0, 3)}
                                    </span>
                                    <span className="sr-only">{month}</span>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => (
                            <tr key={row.language}>
                                <th
                                    scope="row"
                                    className="py-0.5 pr-2 text-left font-normal wrap-break-word"
                                >
                                    {row.language}
                                </th>
                                {row.months.map((v, m) => (
                                    <td
                                        key={MONTHS[m]}
                                        className="p-0.5 text-center tabular-nums"
                                    >
                                        {/* the same box in both views, so the height stays */}
                                        <span
                                            aria-hidden="true"
                                            title={`${row.language}, ${MONTHS[m]}: ${nf.format(v)} lines`}
                                            className={`block h-5 rounded-sm leading-5 ${
                                                showNumbers ? '' : HEAT[step(v)]
                                            }`}
                                        >
                                            {showNumbers &&
                                                (v ? (
                                                    compact(v)
                                                ) : (
                                                    <span className="text-muted">
                                                        -
                                                    </span>
                                                ))}
                                        </span>
                                        <span className="sr-only">
                                            {nf.format(v)} lines
                                        </span>
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {!!bins.length && (
                // stays in place while the numbers are shown, so nothing below moves
                <div
                    aria-hidden="true"
                    className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted ${
                        showNumbers ? 'invisible' : ''
                    }`}
                >
                    <span className="flex items-center gap-1">
                        <span className={`size-3 rounded-sm ${HEAT[0]}`} />
                        none
                    </span>
                    {bins.map((b, i) => (
                        <span key={b.from} className="flex items-center gap-1">
                            <span
                                className={`size-3 rounded-sm ${HEAT[i + 1 + (5 - bins.length)]}`}
                            />
                            {b.from === b.to
                                ? compact(b.from)
                                : `${compact(b.from)}–${compact(b.to)}`}
                        </span>
                    ))}
                </div>
            )}
        </div>
    )
}
