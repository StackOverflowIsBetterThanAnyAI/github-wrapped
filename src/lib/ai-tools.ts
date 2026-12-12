// AI tools are recognised by their Co-authored-by trailer, e.g. "Claude <noreply@anthropic.com>".
// Email addresses come first: a name alone could belong to a person called Claude or Devin.
const AI_TOOLS: { name: string; pattern: RegExp }[] = [
    {
        name: 'Claude',
        pattern: /@anthropic\.com>|^claude (code|opus|sonnet|haiku|fable)\b/i,
    },
    {
        name: 'GitHub Copilot',
        pattern:
            /\+copilot@users\.noreply\.github\.com>|copilot@github\.com>|^(github )?copilot\b/i,
    },
    { name: 'Cursor', pattern: /@cursor\.(com|sh)>/i },
    { name: 'Codex', pattern: /@openai\.com>|^codex\b/i },
    {
        name: 'Gemini',
        pattern: /^gemini([ -](cli|code)|\b.*(@google\.com|\[bot\]))/i,
    },
    { name: 'Jules', pattern: /google-labs-jules/i },
    { name: 'Devin', pattern: /devin-ai-integration|@cognition\.ai>/i },
    { name: 'Aider', pattern: /@aider\.chat>|^aider \(/i },
    { name: 'Amp', pattern: /@ampcode\.com>/i },
    { name: 'OpenCode', pattern: /@opencode\.ai>/i },
]

export const aiToolOf = (trailer: string) =>
    AI_TOOLS.find((tool) => tool.pattern.test(trailer.trim()))?.name ?? null
