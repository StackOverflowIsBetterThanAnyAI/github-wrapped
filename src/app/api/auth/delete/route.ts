import { NextResponse, type NextRequest } from 'next/server'
import { appUrl, getSession } from '@/lib/auth'
import { deleteUserData } from '@/lib/jobs'
import { SESSION_COOKIE } from '@/lib/session'

// also signs out, because the page would otherwise start a new analysis right away
export async function POST(request: NextRequest) {
    const session = await getSession()
    if (session) {
        await deleteUserData(session)
    }
    const base = appUrl(request.nextUrl.origin)
    const response = NextResponse.redirect(
        session ? `${base}/?deleted=1` : base,
        303
    )
    response.cookies.delete(SESSION_COOKIE)
    return response
}
