import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

const PORT = '3000'
const CONFIG_FILE = 'cypress/fixtures/sitemap.json'

const save = async (file: string, content: unknown) => {
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, JSON.stringify(content, null, 4))
}

const main = async () => {
    const theme = process.argv[2] === 'dark' ? 'dark' : 'light'
    // a new secret on every start, so the session in the config file is worthless afterwards
    process.env.SESSION_SECRET = randomBytes(32).toString('hex')
    process.env.WRAPPED_CACHE_DIR = resolve('.cache/audit')
    process.env.CONTACT_EMAIL = 'mail@example.com'
    process.env.AUDIT = 'true'

    const { cacheFileName } = await import('../../src/lib/jobs')
    const { sealSession, SESSION_COOKIE } =
        await import('../../src/lib/session')
    const { mockReport } = await import('./mock-report')

    const report = mockReport()
    const session = {
        token: 'mock',
        login: report.login,
        id: 1,
        private: report.includesPrivate,
    }
    await save(
        join(process.env.WRAPPED_CACHE_DIR, cacheFileName(session)),
        report
    )
    await save(CONFIG_FILE, {
        config: { only: [], included: [], excluded: ['/api/*'] },
        urls: [],
        state: {
            localStorage: { theme },
            cookies: [
                {
                    name: SESSION_COOKIE,
                    value: sealSession(session),
                    httpOnly: true,
                },
            ],
        },
    })

    const next = join('node_modules', 'next', 'dist', 'bin', 'next')
    spawn(process.execPath, [next, 'dev', '-p', PORT, '-H', '0.0.0.0'], {
        stdio: 'inherit',
    }).on('exit', (code) => process.exit(code ?? 1))
}

main().catch((e) => {
    console.error(e)
    process.exit(1)
})
