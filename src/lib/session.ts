import {
    createCipheriv,
    createDecipheriv,
    createHash,
    randomBytes,
} from 'node:crypto'

export const SESSION_COOKIE = 'wrapped_session'
export const STATE_COOKIE = 'wrapped_oauth_state'

export type Session = {
    token: string
    login: string
    id: number
    // true if the user allowed access to private repositories
    private: boolean
}

const key = () => {
    const secret = process.env.SESSION_SECRET
    if (!secret || secret.length < 32) {
        throw new Error('SESSION_SECRET must be set (at least 32 characters)')
    }
    return createHash('sha256').update(secret).digest()
}

// AES-256-GCM, so the token in the cookie can neither be read nor changed by the browser
export const sealSession = (session: Session) => {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key(), iv)
    const data = Buffer.concat([
        cipher.update(JSON.stringify(session), 'utf8'),
        cipher.final(),
    ])
    return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url')
}

export const openSession = (value: string | undefined): Session | null => {
    if (!value) {
        return null
    }
    try {
        const raw = Buffer.from(value, 'base64url')
        const decipher = createDecipheriv(
            'aes-256-gcm',
            key(),
            raw.subarray(0, 12)
        )
        decipher.setAuthTag(raw.subarray(12, 28))
        const json = Buffer.concat([
            decipher.update(raw.subarray(28)),
            decipher.final(),
        ]).toString('utf8')
        return JSON.parse(json)
    } catch {
        return null
    }
}
