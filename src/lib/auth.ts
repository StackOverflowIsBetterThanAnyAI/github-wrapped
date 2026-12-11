import { cookies } from 'next/headers'
import { openSession, SESSION_COOKIE } from './session'

export const getSession = async () =>
    openSession((await cookies()).get(SESSION_COOKIE)?.value)

export const appUrl = (requestOrigin: string) =>
    process.env.APP_URL?.replace(/\/$/, '') || requestOrigin

export const cookieOptions = (maxAge: number) => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
})
