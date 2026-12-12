import type { Metadata } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import { Suspense } from 'react'
import ExternalLinkIcon from '@/components/external-link-icon'
import { REPORT_DAYS } from '@/lib/config'

export const metadata: Metadata = {
    title: 'Privacy – GitHub Wrapped',
    description: 'Which data GitHub Wrapped uses, why and for how long',
}

const LINK = 'underline underline-offset-2 hover:decoration-2'

const ExternalLink = ({ href, label }: { href: string; label: string }) => (
    <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${label} (opens in new tab)`}
        title={`${label} (opens in new tab)`}
        className={LINK}
    >
        {label}
        <ExternalLinkIcon className="ml-1 inline-block" />
    </a>
)

const Email = async () => {
    await connection()
    const email = process.env.CONTACT_EMAIL
    return (
        email && (
            <p>
                Email:{' '}
                <a href={`mailto:${email}`} className={LINK}>
                    {email}
                </a>
            </p>
        )
    )
}

const Section = ({
    title,
    children,
}: {
    title: string
    children: React.ReactNode
}) => (
    <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{title}</h2>
        {children}
    </section>
)

export default function Privacy() {
    return (
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-6 pt-4 pb-12">
            <header className="flex flex-col gap-3">
                <h1 className="text-4xl leading-tight font-bold">Privacy</h1>
                <p>
                    <Link href="/" className={LINK}>
                        Back to GitHub Wrapped
                    </Link>
                </p>
            </header>

            <Section title="Who is responsible">
                <p>
                    Michael Münzenhofer, on GitHub as{' '}
                    <ExternalLink
                        href="https://github.com/StackOverflowIsBetterThanAnyAI"
                        label="StackOverflowIsBetterThanAnyAI"
                    />
                </p>
                <Suspense>
                    <Email />
                </Suspense>
                <p>
                    For bugs and ideas, you can also open an{' '}
                    <ExternalLink
                        href="https://github.com/StackOverflowIsBetterThanAnyAI/github-wrapped/issues"
                        label="issue in the GitHub repository"
                    />
                    . Issues are public, so please do not write anything private
                    in them.
                </p>
                <p>
                    This is a private, non-commercial project. It is not
                    affiliated with or endorsed by GitHub.
                </p>
            </Section>

            <Section title="In short">
                <ul className="flex list-disc flex-col gap-1 pl-5">
                    <li>
                        Your data is only used to calculate your own report.
                    </li>
                    <li>
                        No tracking, no advertising, no analytics, and nothing
                        is sold or passed on for other purposes.
                    </li>
                    <li>
                        Your report is deleted after {REPORT_DAYS} days, or
                        right away with &quot;Delete my data&quot;.
                    </li>
                </ul>
            </Section>

            <Section title="What happens when you sign in">
                <p>
                    You sign in with GitHub, and GitHub gives us an access
                    token. With it, the server reads:
                </p>
                <ul className="flex list-disc flex-col gap-1 pl-5">
                    <li>
                        your profile: user name, display name, user ID, link to
                        your profile picture
                    </li>
                    <li>
                        your verified email addresses, only to recognise which
                        commits are yours; they are not stored
                    </li>
                    <li>
                        your contributions: issues, pull requests, reviews,
                        comments and stars, as numbers and dates
                    </li>
                    <li>
                        the repositories you worked on, private ones only if you
                        chose that when signing in
                    </li>
                </ul>
                <p>
                    The repositories are copied to the server for a short time,
                    analysed and deleted right after that. Commits of other
                    people in them are skipped.
                </p>
                <p>
                    The legal basis is Art. 6(1)(b) GDPR: without this data, the
                    report you ask for cannot be calculated.
                </p>
            </Section>

            <Section title="What is stored on the server">
                <p>
                    The finished report: your profile, the totals, the days with
                    activity, names of repositories and a few of your own commit
                    messages (first, last, biggest, shortest and longest). It is
                    deleted after {REPORT_DAYS} days, at the latest when the
                    next analysis starts after that. Only you can see it, while
                    you are signed in.
                </p>
                <p>
                    While your analysis is waiting or running, your access token
                    is kept in the memory of the server. It is never written to
                    disk there.
                </p>
            </Section>

            <Section title="What is stored in your browser">
                <ul className="flex list-disc flex-col gap-1 pl-5">
                    <li>
                        <strong>wrapped_session</strong> (cookie, up to 7 days):
                        keeps you signed in. It contains your user name, your
                        user ID and the access token, encrypted.
                    </li>
                    <li>
                        <strong>wrapped_oauth_state</strong> (cookie, up to 10
                        minutes): protects the sign-in against forged requests.
                    </li>
                    <li>
                        <strong>theme</strong> (local storage): remembers light
                        or dark mode, only after you use the switch.
                    </li>
                </ul>
                <p>
                    All three are necessary for functions you use yourself, so
                    there is no cookie banner (§ 25(2) no. 2 TDDDG).
                </p>
            </Section>

            <Section title="Who else receives data">
                <ul className="flex list-disc flex-col gap-1 pl-5">
                    <li>
                        <strong>Render Services, Inc. (USA)</strong> runs the
                        server, which is located in Frankfurt, Germany. Like
                        every host, it processes technical data such as your IP
                        address and the time of the request to deliver the page
                        and keep it secure. The legal basis is Art. 6(1)(f)
                        GDPR.
                    </li>
                    <li>
                        <strong>GitHub, Inc. (USA)</strong> receives the
                        requests for your data and the sign-in. GitHub&apos;s
                        own privacy statement applies there.
                    </li>
                </ul>
                <p>
                    Fonts and images are served from this site, so no other
                    company learns about your visit. The card for sharing is
                    created in your browser.
                </p>
            </Section>

            <Section title="Your rights">
                <p>
                    You have the right to access, correct, delete and receive
                    your data, to restrict its processing and to object to it.
                    To use them, write to the email address above. You can also
                    complain to a data protection authority.
                </p>
                <p>
                    You can withdraw the access to your GitHub account at any
                    time in your GitHub settings under Applications, Authorized
                    OAuth Apps.
                </p>
            </Section>

            <p className="text-sm text-muted">Last updated: December 2026</p>
        </main>
    )
}
