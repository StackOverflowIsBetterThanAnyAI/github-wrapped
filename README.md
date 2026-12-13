# GitHub Wrapped

A year in review for GitHub, in the style of Spotify Wrapped. Period: January 1 to December 14 of the year, the same for everyone.

## What is calculated

- **GitHub API** (`src/lib/activity.ts`): contribution calendar, issues, pull requests (opened and merged), reviews, comments, stars received and given, new repositories, merged Dependabot pull requests
- **Git** (`src/lib/commits.ts`): every repository with pushes in the period is cloned with `--shallow-since`, **all branches** except bot branches (`dependabot/*`, `renovate/*`, …). Own commits are matched by verified email addresses; duplicates from forks and rebases are removed.
- **Analysis** (`src/lib/analysis.ts`): top 10 languages by lines written, top projects by lines and by commits, hours and weekdays, highlights, commit messages, topics per month (from the repository topics, weighted by own commits), commits with an AI tool as co-author (`src/lib/ai-tools.ts`)
- **Streak** (`src/lib/streak.ts`): a day counts if GitHub's contribution calendar shows a contribution **or** there is an own commit on any branch.

## Setup

1. Create an **OAuth App** at https://github.com/settings/developers with the redirect URI `http://localhost:3000/api/auth/callback`
2. Copy `.env.example` to `.env.local` and fill in client ID, client secret and `SESSION_SECRET`
3. `npm install` and `npm run dev`

To test without the website: `GITHUB_TOKEN=<token> npm run analyze` writes the report to `.cache/cli-report.json`.

## Queue and stored data

- At most `WRAPPED_MAX_JOBS` analyses run at the same time, everyone else waits in a queue (`src/lib/jobs.ts`). The queue lives in memory, so the app must run as a single instance.
- Reports are stored in `.cache/` and deleted after 30 days, or right away with "Delete my data". A report from before the end of the period is calculated again on the first visit after it.

## Hosting

Cloning takes minutes for larger accounts, so the app needs a long-running server, not serverless functions. The `Dockerfile` contains everything, including `git`, and runs as a web service on [Render](https://render.com). It needs these environment variables:

- `APP_URL`: `https://<your-site>`, without a trailing slash
- `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`: from a second OAuth App with the redirect URI `https://<your-site>/api/auth/callback`
- `SESSION_SECRET`: a new one, not the local one
- `CONTACT_EMAIL`: shown on the privacy page

Files are lost on every restart; the reports are then calculated again. The year is set in the `Dockerfile`.
