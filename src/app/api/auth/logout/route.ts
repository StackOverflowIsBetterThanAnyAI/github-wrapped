import { NextResponse, type NextRequest } from 'next/server'
import { appUrl } from '@/lib/auth'
import { SESSION_COOKIE } from '@/lib/session'

export async function POST(request: NextRequest) {
    const response = NextResponse.redirect(appUrl(request.nextUrl.origin), 303)
    response.cookies.delete(SESSION_COOKIE)
    return response
}
