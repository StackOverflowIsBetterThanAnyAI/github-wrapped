import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import Footer from '@/components/footer'
import ThemeToggle from '@/components/theme-toggle'
import './globals.css'

const geistSans = Geist({
    variable: '--font-geist-sans',
    subsets: ['latin'],
})

const geistMono = Geist_Mono({
    variable: '--font-geist-mono',
    subsets: ['latin'],
})

export const metadata: Metadata = {
    title: 'My Coding Year',
    description:
        'Your languages, top projects, streak and highlights of the year. An independent open source project, not affiliated with GitHub.',
}

const THEME_SCRIPT = `try{const t=localStorage.getItem('theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t}}catch{}`

export default function RootLayout({ children }: LayoutProps<'/'>) {
    return (
        <html
            lang="en"
            suppressHydrationWarning
            className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
        >
            <body className="min-h-full flex flex-col">
                <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
                <div className="mx-auto flex w-full max-w-3xl justify-end px-6 pt-6">
                    <ThemeToggle />
                </div>
                {children}
                <Footer />
            </body>
        </html>
    )
}
