/** `demo` is sample people and test money. `real` is people who signed up and USDC. Nothing is shared between them. */
export type World = 'demo' | 'real'

/** Written at sign-out: the next person chooses for themselves. */
export const NOBODY = 'nobody'

/** Where the app starts. Null asks. `files` are the names of what the app has saved. */
export const startIn = (hasDemo: boolean, saved: string | null, files: string[]): World | null => {
  // A build that knows no demo has nothing to choose.
  if (!hasDemo) return 'real'
  if (saved === 'demo' || saved === 'real') return saved
  if (saved === NOBODY) return null
  // From before there was a demo. A stake may be waiting there, so nobody is asked away from it.
  return files.some((name) => /^matches-G/.test(name)) ? 'real' : null
}
