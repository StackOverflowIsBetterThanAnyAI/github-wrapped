import Link from 'next/link'
import ExternalLinkIcon from './external-link-icon'

const year = new Date().getFullYear()

const Footer = () => {
    return (
        <footer className="flex flex-wrap items-center justify-center gap-y-2 bg-zinc-100 dark:bg-zinc-900 w-full text-center text-sm py-3 px-4 mb-2 mt-auto">
            <span aria-hidden="true">
                Copyright &#169; {year} Michael Münzenhofer. All Rights
                Reserved.
            </span>
            <span className="sr-only">{`Copyright ${year} Michael Münzenhofer. All Rights Reserved.`}</span>
            <a
                href="https://github.com/StackOverflowIsBetterThanAnyAI/github-wrapped"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub Repository (opens in new tab)"
                title="GitHub Repository (opens in new tab)"
                className="w-fit flex items-center gap-1 px-2 py-1 rounded-sm mx-2 underline hover:bg-zinc-200 active:bg-zinc-300/70 dark:hover:bg-zinc-800 dark:active:bg-zinc-700/70"
            >
                <ExternalLinkIcon />
                <span>GitHub Repository</span>
            </a>
            <Link
                href="/privacy"
                className="w-fit px-2 py-1 rounded-sm mx-2 underline hover:bg-zinc-200 active:bg-zinc-300/70 dark:hover:bg-zinc-800 dark:active:bg-zinc-700/70"
            >
                Privacy
            </Link>
        </footer>
    )
}

export default Footer
