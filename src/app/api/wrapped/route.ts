import { getSession } from '@/lib/auth'
import { getOrStartJob } from '@/lib/jobs'

export async function GET() {
    const session = await getSession()
    if (!session) {
        return Response.json({ error: 'not signed in' }, { status: 401 })
    }
    return Response.json(await getOrStartJob(session))
}

// starts a new analysis, e.g. after new commits
export async function POST() {
    const session = await getSession()
    if (!session) {
        return Response.json({ error: 'not signed in' }, { status: 401 })
    }
    return Response.json(await getOrStartJob(session, { refresh: true }))
}
