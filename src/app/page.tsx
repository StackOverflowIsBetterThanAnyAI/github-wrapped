import Link from 'next/link'
import { Suspense } from 'react'
import { getSession } from '@/lib/auth'
import { PERIOD_END, PERIOD_START, YEAR } from '@/lib/config'
import DeleteData from './delete-data'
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
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 sm:gap-12 px-6 pt-4 pb-12">
            <header className="flex flex-col gap-3">
                <h1 className="text-5xl font-bold leading-13">
                    My Coding Year {YEAR}
                </h1>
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
    const { error, deleted } = await searchParams

    return session ? (
        <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
                <span>
                    Signed in as <strong>{session.login}</strong>
                    {session.private
                        ? ' (including private repositories)'
                        : ' (public repositories only)'}
                </span>
                <form action="/api/auth/logout" method="post">
                    <button className="inline-flex min-h-6 items-center underline underline-offset-2 hover:decoration-2">
                        Sign out
                    </button>
                </form>
                <DeleteData />
            </div>
            <WrappedView />
        </>
    ) : (
        <section className="flex flex-col gap-5">
            {deleted && (
                <p role="status">
                    Your data was deleted and you are signed out.
                </p>
            )}
            {error && (
                <p role="alert" className="text-danger">
                    Sign-in failed. Please try again.
                </p>
            )}
            <div className="flex flex-col gap-3">
                <p>
                    See what you did on GitHub this year: your languages, top
                    projects, longest streak, highlights and a card to share.
                </p>
                <p>
                    You sign in on github.com, so this site never sees your
                    password. It is a private open source project and{' '}
                    <strong>not affiliated with GitHub</strong>.
                </p>
            </div>
            <a
                href="/api/auth/login"
                className="rounded-lg bg-zinc-900 px-4 py-2 text-center font-medium text-white transition-colors hover:bg-zinc-700 active:bg-zinc-600 motion-reduce:transition-none dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 dark:active:bg-zinc-400"
            >
                Sign in with GitHub
            </a>
            <a
                href="/api/auth/login?private=1"
                className="rounded-lg border border-zinc-300 px-4 py-2 text-center font-medium transition-colors hover:bg-zinc-100 active:bg-zinc-200 motion-reduce:transition-none dark:border-zinc-700 dark:hover:bg-zinc-800 dark:active:bg-zinc-700"
            >
                Sign in with GitHub, including private repositories
            </a>
            <p className="text-sm text-muted">
                For private repositories GitHub requires the &quot;repo&quot;
                scope, which also includes write access. We only read:
                repositories are cloned briefly, analysed and deleted right
                away. Your token is only stored encrypted in your browser
                cookie. More in the{' '}
                <Link
                    href="/privacy"
                    className="underline underline-offset-2 hover:decoration-2"
                >
                    privacy policy
                </Link>
                .
            </p>
        </section>
    )
}
