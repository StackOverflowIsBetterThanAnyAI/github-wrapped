import type { TopicMonth } from '@/lib/topics'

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

type Phase = TopicMonth & { until: number }

const sameTopics = (a: string[], b: string[]) =>
    [...a].sort().join() === [...b].sort().join()

const toPhases = (months: TopicMonth[]) => {
    const phases: Phase[] = []
    for (const m of months) {
        const last = phases.at(-1)
        if (
            last &&
            last.until + 1 === m.month &&
            last.repository.name === m.repository.name &&
            sameTopics(last.topics, m.topics)
        ) {
            last.until = m.month
        } else {
            phases.push({ ...m, until: m.month })
        }
    }
    return phases
}

const TopicTimeline = ({ months }: { months: TopicMonth[] }) => (
    <div className="flex flex-col gap-2">
        <h3>What you were into, month by month</h3>
        <ol className="flex flex-col">
            {toPhases(months).map((p) => (
                <li
                    key={p.month}
                    className="grid gap-x-4 gap-y-1 border-b border-zinc-200 py-3 last:border-b-0 sm:grid-cols-[10rem_1fr] dark:border-zinc-800"
                >
                    <span className="text-sm text-muted">
                        {MONTHS[p.month]}
                        {p.until > p.month && ` to ${MONTHS[p.until]}`}
                    </span>
                    <span className="flex flex-col gap-1">
                        <span className="font-semibold wrap-anywhere">
                            {p.topics.join(', ') || 'No topics set'}
                        </span>
                        <span className="text-sm text-muted wrap-anywhere">
                            mostly in {p.repository.name.split('/')[1]}
                        </span>
                    </span>
                </li>
            ))}
        </ol>
    </div>
)

export default TopicTimeline
