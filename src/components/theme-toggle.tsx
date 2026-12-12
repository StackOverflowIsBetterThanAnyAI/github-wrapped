'use client'

import { isDark, useDarkMode } from '@/lib/use-dark-mode'

const toggle = () => {
    const theme = isDark() ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    try {
        localStorage.setItem('theme', theme)
    } catch {
        // storage is blocked: the choice lasts until the page is closed
    }
}

const ThemeToggle = () => {
    const dark = useDarkMode()
    return (
        <button
            type="button"
            role="switch"
            aria-checked={dark}
            aria-label="Dark mode"
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={toggle}
            className="flex size-11 items-center justify-center rounded-lg border border-zinc-500 transition-colors hover:bg-zinc-100 active:bg-zinc-200 motion-reduce:transition-none dark:hover:bg-zinc-800 dark:active:bg-zinc-700"
        >
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
                className="size-5 dark:hidden"
            >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </svg>
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
                className="hidden size-5 dark:block"
            >
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
            </svg>
        </button>
    )
}

export default ThemeToggle
