import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
    output: 'standalone',
    allowedDevOrigins: process.env.AUDIT ? ['*.*.*.*'] : undefined,
    cacheComponents: true,
    partialPrefetching: true,
    turbopack: {
        rules: {
            '*.css': {
                loaders: ['@tailwindcss/turbopack'],
                as: '*.css',
            },
        },
    },
}

export default nextConfig
