import { NextResponse, type NextRequest } from 'next/server'
import { appUrl, cookieOptions } from '@/lib/auth'
import { getViewer } from '@/lib/github'
import { sealSession, SESSION_COOKIE, STATE_COOKIE } from '@/lib/session'

export async function GET(request: NextRequest) {
    const base = appUrl(request.nextUrl.origin)
    const code = request.nextUrl.searchParams.get('code')
    const state = request.nextUrl.searchParams.get('state')
    const expected = request.cookies.get(STATE_COOKIE)?.value

    const fail = (reason: string) => {
        const response = NextResponse.redirect(`${base}/?error=${reason}`)
        response.cookies.delete(STATE_COOKIE)
        return response
    }
    if (!code || !state || state !== expected) {
        return fail('state')
    }

    const res = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            client_id: process.env.GITHUB_CLIENT_ID,
            client_secret: process.env.GITHUB_CLIENT_SECRET,
            code,
            redirect_uri: `${base}/api/auth/callback`,
        }),
    })
    const token = res.ok ? await res.json() : null
    if (!token?.access_token) {
        return fail('token')
    }

    const viewer = await getViewer(token.access_token)
    const scopes = String(token.scope ?? '').split(/[ ,]+/)

    const response = NextResponse.redirect(base)
    response.cookies.delete(STATE_COOKIE)
    response.cookies.set(
        SESSION_COOKIE,
        sealSession({
            token: token.access_token,
            login: viewer.login,
            id: viewer.databaseId,
            private: scopes.includes('repo'),
        }),
        // with "Expire user access tokens" the token lives 8 hours; the session ends with it
        cookieOptions(Number(token.expires_in) || 60 * 60 * 24 * 7)
    )
    return response
}
