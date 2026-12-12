import { commitsBetween, DAY_TIMES } from './day-times'
import type { Report } from './report'
import type { TopProject } from './analysis'

const THEMES = {
    dark: {
        background: '#0a0a0a',
        text: '#ededed',
        muted: '#a1a1aa',
        accent: '#3b82f6',
        track: '#27272a',
    },
    light: {
        background: '#ffffff',
        text: '#171717',
        muted: '#52525c',
        accent: '#155dfc',
        track: '#e4e4e7',
    },
}
export type CardTheme = keyof typeof THEMES

export const CARD_WIDTH = 1200
export const CARD_HEIGHT = 630
const MARGIN = 64
const LEFT_COLUMN = 600

const nf = new Intl.NumberFormat('en-US')

const escape = (value: string) =>
    value
        // control characters are not allowed in XML
        .replace(/[\u0000-\u001f]/g, ' ')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')

const shorten = (value: string, max: number) => {
    const chars = [...value]
    return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : value
}

// the card is made for sharing, so names of private repositories never appear on it
const projectName = (project: TopProject) =>
    project.private ? 'a private project' : project.name.split('/')[1]

const favoriteTime = (hours: number[]) => {
    const [first] = DAY_TIMES.map((t) => ({
        label: t.label,
        commits: commitsBetween(hours, t.from, t.to),
    })).sort((a, b) => b.commits - a.commits)
    return first?.commits ? first.label : null
}

const WEEKDAYS = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
]
const favoriteDay = (weekdays: number[]) => {
    const most = Math.max(...weekdays)
    return most ? WEEKDAYS[weekdays.indexOf(most)] : null
}

type Fact = { label: string; value: string }
const withValue = (items: { label: string; value?: string | null }[]) =>
    items.filter((item): item is Fact => !!item.value)

export const shareFacts = (report: Report) => {
    const { byLines, byCommits } = report.code.topProjects
    return {
        stats: [
            { label: 'commits', value: nf.format(report.code.commits) },
            { label: 'lines written', value: nf.format(report.code.added) },
            {
                label: 'days longest streak',
                value: nf.format(report.streak.longest.length),
            },
            {
                label: 'merged pull requests',
                value: nf.format(report.activity.mergedPullRequests),
            },
        ],
        languages: report.code.languages
            .filter((l) => l.language !== 'Other')
            .slice(0, 5),
        projects: withValue([
            {
                label: 'Most lines in',
                value: byLines && projectName(byLines),
            },
            {
                label: 'Most commits in',
                value:
                    byCommits && byCommits.name !== byLines?.name
                        ? projectName(byCommits)
                        : null,
            },
        ]),
        favorites: withValue([
            { label: 'Favorite time', value: favoriteTime(report.code.hours) },
            { label: 'Favorite day', value: favoriteDay(report.code.weekdays) },
            {
                label: 'Favorite topic',
                value: report.code.topics.top[0]?.topic,
            },
            {
                label: 'Favorite commit word',
                value: report.code.messages.topWords[0]?.word,
            },
        ]),
    }
}

// the same content as text, for screen readers
export const shareText = (report: Report) => {
    const { stats, languages, projects, favorites } = shareFacts(report)
    return [
        `GitHub Wrapped ${report.year} of ${report.login}: ${stats.map((s) => `${s.value} ${s.label}`).join(', ')}.`,
        languages.length &&
            `Top languages: ${languages.map((l) => l.language).join(', ')}.`,
        ...[...projects, ...favorites].map((d) => `${d.label}: ${d.value}.`),
    ]
        .filter(Boolean)
        .join(' ')
}

export const renderShareCard = (report: Report, theme: CardTheme = 'dark') => {
    const colors = THEMES[theme]
    const { stats, languages, projects, favorites } = shareFacts(report)
    const text = (
        x: number,
        y: number,
        size: number,
        value: string,
        { color = colors.text, bold = false, end = false } = {}
    ) =>
        `<text x="${x}" y="${y}" font-size="${size}" fill="${color}"${bold ? ' font-weight="700"' : ''}${end ? ' text-anchor="end"' : ''}>${escape(value)}</text>`

    const statWidth = (CARD_WIDTH - 2 * MARGIN) / stats.length
    const max = Math.max(...languages.map((l) => l.added), 1)
    const barStart = MARGIN + 150
    const barWidth = LEFT_COLUMN - barStart - 100
    const right = LEFT_COLUMN + 64
    // four rows fit next to the languages
    const fact = (item: Fact, x: number, row: number, maxLength: number) => {
        const y = 346 + row * 66
        return [
            text(x, y, 20, item.label, { color: colors.muted }),
            text(x, y + 30, 26, shorten(item.value, maxLength), {
                bold: true,
            }),
        ]
    }

    return [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" role="img" aria-labelledby="title" font-family="Arial, Helvetica, sans-serif">`,
        `<title id="title">${escape(shareText(report))}</title>`,
        `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${colors.background}"/>`,
        `<rect width="${CARD_WIDTH}" height="8" fill="${colors.accent}"/>`,
        text(MARGIN, 108, 52, `GitHub Wrapped ${report.year}`, { bold: true }),
        text(MARGIN, 152, 26, shorten(`@${report.login}`, 60), {
            color: colors.muted,
        }),
        ...stats.flatMap((s, i) => [
            text(MARGIN + i * statWidth, 250, 50, s.value, { bold: true }),
            text(MARGIN + i * statWidth, 284, 21, s.label, {
                color: colors.muted,
            }),
        ]),
        ...(languages.length
            ? [
                  text(MARGIN, 346, 24, 'Top languages by lines', {
                      bold: true,
                  }),
              ]
            : []),
        ...languages.flatMap((l, i) => {
            const y = 390 + i * 42
            return [
                text(MARGIN, y, 21, shorten(l.language, 13)),
                `<rect x="${barStart}" y="${y - 15}" width="${barWidth}" height="16" rx="4" fill="${colors.track}"/>`,
                `<rect x="${barStart}" y="${y - 15}" width="${Math.max((l.added / max) * barWidth, 4).toFixed(1)}" height="16" rx="4" fill="${colors.accent}"/>`,
                text(LEFT_COLUMN, y, 21, nf.format(l.added), { end: true }),
            ]
        }),
        ...projects.flatMap((p, i) => fact(p, right, i, 30)),
        // two next to each other, so they only have half the width
        ...favorites.flatMap((f, i) =>
            fact(
                f,
                right + (i % 2) * 240,
                projects.length + Math.floor(i / 2),
                15
            )
        ),
        '</svg>',
    ].join('\n')
}
