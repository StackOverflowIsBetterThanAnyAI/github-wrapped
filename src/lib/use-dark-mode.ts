import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-color-scheme: dark)'

export const isDark = () => {
    const chosen = document.documentElement.dataset.theme
    return chosen ? chosen === 'dark' : matchMedia(QUERY).matches
}

const subscribe = (onChange: () => void) => {
    const media = matchMedia(QUERY)
    const observer = new MutationObserver(onChange)
    observer.observe(document.documentElement, {
        attributeFilter: ['data-theme'],
    })
    media.addEventListener('change', onChange)
    return () => {
        observer.disconnect()
        media.removeEventListener('change', onChange)
    }
}

export const useDarkMode = () =>
    useSyncExternalStore(subscribe, isDark, () => false)
