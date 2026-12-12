// taken over from language-history.mjs of the profile repository

const EXTENSIONS: Record<string, string> = {
    ts: 'TypeScript',
    tsx: 'TypeScript',
    mts: 'TypeScript',
    cts: 'TypeScript',
    js: 'JavaScript',
    jsx: 'JavaScript',
    mjs: 'JavaScript',
    cjs: 'JavaScript',
    py: 'Python',
    pyw: 'Python',
    ipynb: 'Jupyter Notebook',
    php: 'PHP',
    twig: 'Twig',
    java: 'Java',
    kt: 'Kotlin',
    kts: 'Kotlin',
    scala: 'Scala',
    groovy: 'Groovy',
    c: 'C',
    h: 'C',
    cpp: 'C++',
    cc: 'C++',
    cxx: 'C++',
    hpp: 'C++',
    hh: 'C++',
    ino: 'C++',
    cs: 'C#',
    go: 'Go',
    rs: 'Rust',
    swift: 'Swift',
    dart: 'Dart',
    rb: 'Ruby',
    lua: 'Lua',
    r: 'R',
    jl: 'Julia',
    hs: 'Haskell',
    ex: 'Elixir',
    exs: 'Elixir',
    html: 'HTML',
    htm: 'HTML',
    vue: 'Vue',
    svelte: 'Svelte',
    astro: 'Astro',
    css: 'CSS',
    scss: 'SCSS',
    sass: 'Sass',
    less: 'Less',
    sh: 'Shell',
    bash: 'Shell',
    zsh: 'Shell',
    ps1: 'PowerShell',
    bat: 'Batchfile',
    sql: 'SQL',
    coffee: 'CoffeeScript',
    asm: 'Assembly',
    s: 'Assembly',
    vhd: 'VHDL',
    vhdl: 'VHDL',
    v: 'Verilog',
    sv: 'SystemVerilog',
    m: 'MATLAB',
}
const FILENAMES: Record<string, string> = {
    dockerfile: 'Dockerfile',
    makefile: 'Makefile',
}

export const LANGUAGE_NAMES = [
    ...new Set([...Object.values(EXTENSIONS), ...Object.values(FILENAMES)]),
]

const IGNORED_PATH = new RegExp(
    [
        '(^|/)(node_modules|vendor|dist|build|out|coverage|\\.next|\\.nuxt|\\.svelte-kit|__pycache__|\\.venv|venv|site-packages|bower_components)/',
        '(^|/)migrations/',
        '(^|/)(var|public/bundles)/',
        '(^|/)config/reference\\.php$',
        '\\.min\\.(js|css)$',
        '\\.(bundle|chunk)\\.js$',
    ].join('|'),
    'i'
)

export const languageOf = (path: string) => {
    if (IGNORED_PATH.test(path)) {
        return null
    }
    const name = path.slice(path.lastIndexOf('/') + 1).toLowerCase()
    if (FILENAMES[name]) {
        return FILENAMES[name]
    }
    const dot = name.lastIndexOf('.')
    return dot > 0 ? EXTENSIONS[name.slice(dot + 1)] || null : null
}

// numstat writes renames as "src/{old => new}/file.ts" or "old.ts => new.ts"
export const newPath = (path: string) =>
    path
        .replace(/\{[^{}]* => ([^{}]*)\}/g, '$1')
        .replace(/^.* => /, '')
        .replace(/\/\//g, '/')
