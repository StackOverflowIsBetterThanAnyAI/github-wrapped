import ExternalLinkIcon from './external-link-icon'

// read once when the module loads, because the layout is prerendered
const year = new Date().getFullYear()

// only slightly different from the page background, in light (zinc-100) and dark mode (zinc-900);
// the page's text color stays well above 4.5:1 on both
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
                // same look as the global `a` rule of real-time-chat-frontend, scoped to this link
                className="w-fit flex items-center gap-1 px-2 py-1 rounded-sm mx-2 underline hover:bg-zinc-200 active:bg-zinc-300/70 dark:hover:bg-zinc-800 dark:active:bg-zinc-700/70"
            >
                <ExternalLinkIcon />
                <span>GitHub Repository</span>
            </a>
        </footer>
    )
}

export default Footer
