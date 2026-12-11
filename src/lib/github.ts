const HEADERS = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'github-wrapped',
}

export type PageInfo = { hasNextPage: boolean; endCursor: string | null }
export type Connection<N> = { pageInfo: PageInfo; nodes: N[] }
export type EdgeConnection<E> = { pageInfo: PageInfo; edges: E[] }

export const graphql = async <T>(
    token: string,
    query: string,
    variables: Record<string, unknown> = {}
) => {
    const res = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        headers: { ...HEADERS, Authorization: `bearer ${token}` },
        body: JSON.stringify({ query, variables }),
    })
    if (!res.ok) {
        throw new Error(`GraphQL request failed: ${res.status}`)
    }
    const json = await res.json()
    if (json.errors?.length) {
        throw new Error(
            `GraphQL error: ${json.errors.map((e: { message: string }) => e.message).join('; ')}`
        )
    }
    return json.data as T
}

export const rest = async <T>(token: string, path: string) => {
    const res = await fetch(`https://api.github.com${path}`, {
        headers: { ...HEADERS, Authorization: `bearer ${token}` },
    })
    if (!res.ok) {
        throw new Error(
            `REST request ${path.split('?')[0]} failed: ${res.status}`
        )
    }
    return (await res.json()) as T
}

export type Viewer = {
    login: string
    id: number
    databaseId: number
    name: string | null
    avatarUrl: string
    createdAt: string
}

export const getViewer = (token: string) =>
    graphql<{ viewer: Viewer }>(
        token,
        'query { viewer { login id databaseId name avatarUrl createdAt } }'
    ).then((d) => d.viewer)
