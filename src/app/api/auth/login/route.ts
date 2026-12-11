import { randomBytes } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { appUrl, cookieOptions } from '@/lib/auth'
import { STATE_COOKIE } from '@/lib/session'

// read:user and user:email are enough for public data; private repositories need the repo scope,
// which GitHub only offers with write access, so it is an explicit opt-in
export async function GET(request: NextRequest) {
    const includePrivate = request.nextUrl.searchParams.get('private') === '1'
    const state = randomBytes(16).toString('hex')

    const url = new URL('https://github.com/login/oauth/authorize')
    url.searchParams.set('client_id', process.env.GITHUB_CLIENT_ID ?? '')
    url.searchParams.set(
        'redirect_uri',
        `${appUrl(request.nextUrl.origin)}/api/auth/callback`
    )
    url.searchParams.set(
        'scope',
        includePrivate ? 'read:user user:email repo' : 'read:user user:email'
    )
    url.searchParams.set('state', state)

    const response = NextResponse.redirect(url)
    response.cookies.set(STATE_COOKIE, state, cookieOptions(600))
    return response
}
