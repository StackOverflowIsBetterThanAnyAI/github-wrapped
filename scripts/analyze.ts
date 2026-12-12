// Runs the whole analysis without the website, e.g. to test it with your own token:
//   GITHUB_TOKEN=$(gh auth token) npm run analyze
import { mkdir, writeFile } from 'node:fs/promises'
import { collectActivity } from '../src/lib/activity'
import { summarizeCommits } from '../src/lib/analysis'
import { collectCommits } from '../src/lib/commits'
import { getViewer } from '../src/lib/github'
import { buildReport } from '../src/lib/report'

const main = async () => {
    const token = process.env.GITHUB_TOKEN
    if (!token) {
        throw new Error('GITHUB_TOKEN is missing')
    }

    const started = Date.now()
    const viewer = await getViewer(token)
    console.log(`analysing ${viewer.login}`)
    const activity = await collectActivity(token, viewer.login)
    console.log(
        `activity done after ${((Date.now() - started) / 1000).toFixed(1)} s`
    )
    const { commits, repositories, repositoriesScanned, repositoriesSkipped } =
        await collectCommits(
            token,
            { login: viewer.login, id: viewer.databaseId },
            (p) => process.stdout.write(`\rrepositories: ${p.done}/${p.total}`)
        )
    console.log(
        `\ncommits done after ${((Date.now() - started) / 1000).toFixed(1)} s`
    )

    const report = buildReport(viewer, true, activity, {
        ...summarizeCommits(commits, repositories),
        repositoriesScanned,
        repositoriesSkipped,
    })
    await mkdir('.cache', { recursive: true })
    await writeFile('.cache/cli-report.json', JSON.stringify(report, null, 4))

    // the day lists are long and only interesting in the JSON file
    const counts = { ...report.activity, calendarDays: undefined }
    const code = { ...report.code, commitDays: undefined }
    console.log(
        JSON.stringify(
            {
                streak: report.streak,
                activity: counts,
                code: { ...code, hours: code.hours.join(' ') },
            },
            null,
            2
        )
    )
}

main().catch((e) => {
    console.error(e)
    process.exit(1)
})
