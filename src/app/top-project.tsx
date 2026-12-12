import ExternalLinkIcon from '@/components/external-link-icon'
import type { TopProject as Project } from '@/lib/analysis'

const nf = new Intl.NumberFormat('en-US')

const webUrl = (value: string | null) => {
    if (!value || !URL.canParse(value)) {
        return null
    }
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url : null
}

const percent = (value: number, total: number) => {
    const share = Math.round((value / Math.max(total, 1)) * 100)
    return share ? `${share}%` : '< 1%'
}

const TopProject = ({
    title,
    project,
    rankedBy,
    total,
}: {
    title: string
    project: Project
    rankedBy: 'lines' | 'commits'
    total: number
}) => {
    const [owner, name] = project.name.split('/')
    const homepage = webUrl(project.homepageUrl)
    const lines = { label: 'Lines written', value: nf.format(project.added) }
    const commits = {
        label: 'Own commits',
        value: nf.format(project.commits),
    }
    const facts =
        rankedBy === 'lines'
            ? [
                  lines,
                  {
                      label: 'Of all your lines',
                      value: percent(project.added, total),
                  },
                  commits,
              ]
            : [
                  commits,
                  {
                      label: 'Of all your commits',
                      value: percent(project.commits, total),
                  },
                  lines,
              ]
    const details = [
        {
            label: 'Languages',
            value: project.languages.map((l) => l.language).join(', '),
        },
        { label: 'Topics', value: project.topics.join(', ') },
    ].filter((item) => item.value)
    return (
        <div className="flex flex-col gap-6 border-l-4 border-accent pl-5 sm:pl-6">
            <div className="flex flex-col items-start gap-2">
                <p className="font-semibold">{title}</p>
                <p className="text-sm text-muted wrap-anywhere">
                    {owner}
                    {project.private && ' (private repository)'}
                </p>
                <h3 className="text-3xl leading-tight font-bold wrap-anywhere sm:text-4xl">
                    <a
                        href={`https://github.com/${project.name}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${name} (opens in new tab)`}
                        title={`${name} (opens in new tab)`}
                        className="underline decoration-2 underline-offset-4 hover:decoration-4"
                    >
                        {name}
                        <ExternalLinkIcon
                            height={20}
                            className="ml-2 inline-block"
                        />
                    </a>
                </h3>
                {project.description && (
                    <p className="mt-1 wrap-anywhere">{project.description}</p>
                )}
                {homepage && (
                    <a
                        href={homepage.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${homepage.host} (opens in new tab)`}
                        title={`${homepage.host} (opens in new tab)`}
                        className="mt-1 inline-flex min-h-6 items-center gap-1 underline underline-offset-2 wrap-anywhere hover:decoration-2"
                    >
                        {homepage.host}
                        <ExternalLinkIcon className="shrink-0" />
                    </a>
                )}
            </div>
            <dl className="flex flex-wrap gap-x-10 gap-y-4">
                {facts.map((fact) => (
                    <div key={fact.label} className="flex flex-col">
                        <dt className="order-2 text-sm text-muted">
                            {fact.label}
                        </dt>
                        <dd className="order-1 text-2xl font-bold">
                            {fact.value}
                        </dd>
                    </div>
                ))}
            </dl>
            {!!details.length && (
                <dl className="flex flex-col gap-1 text-sm">
                    {details.map((item) => (
                        <div key={item.label} className="flex gap-2">
                            <dt className="shrink-0 text-muted">
                                {item.label}:
                            </dt>
                            <dd className="wrap-anywhere">{item.value}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </div>
    )
}

export default TopProject
