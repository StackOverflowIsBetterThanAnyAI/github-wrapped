import type { Activity } from '../../src/lib/activity'
import { summarizeCommits } from '../../src/lib/analysis'
import type { CommitRecord, Repo } from '../../src/lib/commits'
import { PERIOD_DAYS, PERIOD_END, PERIOD_START } from '../../src/lib/config'
import { buildReport } from '../../src/lib/report'

const LOGIN = 'mock-user'
const COMMITS = 400

const repository = (
    name: string,
    topics: string[],
    more: Partial<Repo> = {}
): Repo => ({
    nameWithOwner: `${LOGIN}/${name}`,
    isPrivate: false,
    diskUsage: 1000,
    pushedAt: `${PERIOD_END}T12:00:00Z`,
    description: null,
    homepageUrl: null,
    topics,
    ...more,
})

const REPOSITORIES = [
    repository('recipe-planner', ['react', 'frontend', 'cooking'], {
        description: 'Plans the meals of a week and writes the shopping list.',
        homepageUrl: 'https://example.com',
    }),
    repository('secret-project', ['api', 'backend'], { isPrivate: true }),
    repository('plant-sensor', ['iot', 'esp32', 'sensors'], {
        description: 'Tells you when your plants need water.',
    }),
    repository('train-delays-with-a-very-long-repository-name', [
        'data-visualization',
        'maps',
    ]),
]

const LANGUAGES = [
    'TypeScript',
    'CSS',
    'Python',
    'C++',
    'HTML',
    'JavaScript',
    'Shell',
    'Go',
    'Rust',
    'SQL',
    'Java',
    'Kotlin',
]

const SUBJECTS = [
    'add search to the recipe list',
    'fix broken layout on small screens',
    'update dependencies',
    'fix typo',
    'improve keyboard navigation in the menu',
    'add tests for the import',
    'remove unused code',
    'show an error message when the sensor does not answer',
    'fix time zone of the departure times',
    'refactor the settings page so that every option has a label, a description and a default value',
]

const AI_TOOLS = ['Claude', 'GitHub Copilot']

// free weekends and two weeks of vacation in summer, so there is a streak and a break
const WORK_DAYS = Array.from({ length: PERIOD_DAYS }, (_, i) => i)
    .filter((day) => day % 7 < 5 && (day < 200 || day > 213))
    .map((day) =>
        new Date(Date.parse(`${PERIOD_START}T00:00:00Z`) + day * 86_400_000)
            .toISOString()
            .slice(0, 10)
    )

const repositoryAt = (progress: number) => {
    if (progress < 0.2) {
        return REPOSITORIES[0]
    }
    if (progress < 0.4) {
        return REPOSITORIES[1]
    }
    return progress < 0.6 ? REPOSITORIES[2] : REPOSITORIES[3]
}

const commits = Array.from({ length: COMMITS }, (_, i): CommitRecord => {
    const progress = i / COMMITS
    const repo = repositoryAt(progress)
    const hour = String(8 + ((i * 7) % 16)).padStart(2, '0')
    const lines = 20 + ((i * 37) % 180)
    const added = repo === REPOSITORIES[2] ? lines * 4 : lines
    const deleted = (i * 13) % 60
    return {
        sha: String(i),
        repo: repo.nameWithOwner,
        private: repo.isPrivate,
        date: `${WORK_DAYS[Math.floor(progress * WORK_DAYS.length)]}T${hour}:30:00+01:00`,
        subject: SUBJECTS[i % SUBJECTS.length],
        aiTools: i % 9 ? [] : [AI_TOOLS[(i / 9) % AI_TOOLS.length]],
        added,
        deleted,
        languages: {
            // the first languages of the list get most of the lines
            [LANGUAGES[
                Math.floor((((i * 7) % 100) / 100) ** 2 * LANGUAGES.length)
            ]]: { added, deleted },
        },
        merge: !(i % 10),
    }
})

const activity: Activity = {
    contributions: {
        commits: 360,
        issues: 12,
        pullRequests: 48,
        reviews: 17,
        repositories: 4,
        restricted: 0,
        total: 441,
    },
    mergedPullRequests: 45,
    dependabotUpdates: 23,
    comments: 31,
    starsReceived: 9,
    mostStarredRepository: {
        name: REPOSITORIES[0].nameWithOwner,
        stars: 9,
    },
    starsGiven: 14,
    repositoriesCreated: 4,
    calendarDays: [],
}

export const mockReport = () =>
    buildReport({ login: LOGIN, name: null, avatarUrl: '' }, true, activity, {
        ...summarizeCommits(
            commits,
            new Map(REPOSITORIES.map((r) => [r.nameWithOwner, r]))
        ),
        repositoriesScanned: REPOSITORIES.length,
        repositoriesSkipped: 1,
    })
