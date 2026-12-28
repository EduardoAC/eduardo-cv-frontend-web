// Lost Pixel is slow, runs in no validation profile or CI workflow and its baseline awaits
// re-approval, so AI agent sessions skip it. The owner opts a session in with the override.
const agentVariables = ['CLAUDECODE', 'CODEX_THREAD_ID', 'AI_AGENT']

export const lostPixelOverride = 'FACTORY_ALLOW_LOST_PIXEL'

export function skipsLostPixel(env = process.env) {
  if (env[lostPixelOverride] === '1') return false
  return agentVariables.some((name) => Boolean(env[name]))
}

export const lostPixelSkipNotice = `Skipped Lost Pixel in an AI agent session: no screenshots were compared. Set ${lostPixelOverride}=1 when the owner asks for it.`
