import { Suspense } from 'react'
import { getSession } from '@/lib/auth'
import { PERIOD_END, PERIOD_START, YEAR } from '@/lib/config'
import WrappedView from './wrapped-view'

const formatDate = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
        timeZone: 'UTC',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    })

export default function Home({ searchParams }: PageProps<'/'>) {
    return (
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-12 px-6 py-12">
            <header className="flex flex-col gap-3">
                <h1 className="text-5xl font-bold">GitHub Wrapped {YEAR}</h1>
                <p className="text-muted">
                    Your year on GitHub, {formatDate(PERIOD_START)} to{' '}
                    {formatDate(PERIOD_END)}. The period is the same for
                    everyone, so streaks are comparable.
                </p>
            </header>

            <Suspense fallback={<p>Loading…</p>}>
                <Account searchParams={searchParams} />
            </Suspense>
        </main>
    )
}

// reads the session cookie, so it is rendered per request while the header is prerendered
async function Account({ searchParams }: Pick<PageProps<'/'>, 'searchParams'>) {
    const session = await getSession()
    const { error } = await searchParams

    return session ? (
        <>
            <form
                action="/api/auth/logout"
                method="post"
                // the gaps leave room for the focus ring, so it never covers the text next to it
                className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted"
            >
                <span>
                    Signed in as <strong>{session.login}</strong>
                    {session.private
                        ? ' (including private repositories)'
                        : ' (public repositories only)'}
                </span>
                {/* at least 24 px high (2.5.8) */}
                <button className="inline-flex min-h-6 items-center underline underline-offset-2 hover:decoration-2">
                    Sign out
                </button>
            </form>
            <WrappedView />
        </>
    ) : (
        <section className="flex flex-col gap-5">
            {error && (
                <p role="alert" className="text-danger">
                    Sign-in failed. Please try again.
                </p>
            )}
            {/* text contrast, light / dark: normal 17.7 / 16.1, hover 10.4 / 12.0, active 7.7 / 6.8 */}
            <a
                href="/api/auth/login"
                className="rounded-lg bg-zinc-900 px-5 py-3 text-center font-medium text-white transition-colors hover:bg-zinc-700 active:bg-zinc-600 motion-reduce:transition-none dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 dark:active:bg-zinc-400"
            >
                Sign in with GitHub
            </a>
            {/* text contrast, light / dark: normal 17.9 / 16.9, hover 16.3 / 12.7, active 14.1 / 8.9 */}
            <a
                href="/api/auth/login?private=1"
                className="rounded-lg border border-zinc-300 px-5 py-3 text-center font-medium transition-colors hover:bg-zinc-100 active:bg-zinc-200 motion-reduce:transition-none dark:border-zinc-700 dark:hover:bg-zinc-800 dark:active:bg-zinc-700"
            >
                Sign in with GitHub, including private repositories
            </a>
            <p className="text-sm text-muted">
                For private repositories GitHub requires the &quot;repo&quot;
                scope, which also includes write access. We only read:
                repositories are cloned briefly, analysed and deleted right
                away. Your token is only stored encrypted in your browser
                cookie.
            </p>
        </section>
    )
}
