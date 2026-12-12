'use client'

import { useMemo, useState } from 'react'
import type { Report } from '@/lib/report'
import {
    CARD_HEIGHT,
    CARD_WIDTH,
    renderShareCard,
    shareText,
} from '@/lib/share-card'
import { useDarkMode } from '@/lib/use-dark-mode'

const BUTTON =
    'min-h-11 rounded-lg border border-zinc-500 px-4 py-2 text-center font-medium transition-colors hover:bg-zinc-100 active:bg-zinc-200 motion-reduce:transition-none dark:hover:bg-zinc-800 dark:active:bg-zinc-700'

const download = (href: string, name: string) => {
    const link = document.createElement('a')
    link.href = href
    link.download = name
    link.click()
}

const toPng = async (src: string) => {
    const image = new Image(CARD_WIDTH, CARD_HEIGHT)
    image.src = src
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = CARD_WIDTH * 2
    canvas.height = CARD_HEIGHT * 2
    const context = canvas.getContext('2d')
    if (!context) {
        throw new Error('no canvas')
    }
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
}

const ShareCard = ({ report }: { report: Report }) => {
    const [message, setMessage] = useState('')
    const theme = useDarkMode() ? 'dark' : 'light'
    const src = useMemo(
        () =>
            `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderShareCard(report, theme))}`,
        [report, theme]
    )
    const name = `github-wrapped-${report.year}-${report.login}`

    const save = async (type: 'svg' | 'png') => {
        try {
            download(type === 'svg' ? src : await toPng(src), `${name}.${type}`)
            setMessage(`The ${type.toUpperCase()} file was created.`)
        } catch {
            setMessage(
                'Your browser could not create the PNG file. Please download the SVG file instead.'
            )
        }
    }

    return (
        <div className="flex flex-col gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src={src}
                alt={shareText(report)}
                width={CARD_WIDTH}
                height={CARD_HEIGHT}
                className="h-auto w-full rounded-lg border border-zinc-200 dark:border-zinc-800"
            />
            <div className="flex flex-wrap gap-3">
                <button
                    type="button"
                    onClick={() => save('png')}
                    className={BUTTON}
                >
                    Download PNG
                </button>
                <button
                    type="button"
                    onClick={() => save('svg')}
                    className={BUTTON}
                >
                    Download SVG
                </button>
            </div>
            <p className="text-sm text-muted">
                The card has the colors of the current light or dark mode. It is
                created in your browser and only shared if you share it. Names
                of private repositories never appear on it.
                {report.includesPrivate &&
                    ' The favorite topic and commit word can come from them, though.'}
            </p>
            <p role="status" className="text-sm empty:sr-only">
                {message}
            </p>
        </div>
    )
}

export default ShareCard
