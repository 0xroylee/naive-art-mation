export type Recipe = Readonly<{
  v: 1
  tie: 'vermilion' | 'indigo'
  cue: 'early' | 'normal' | 'late'
}>

export const defaultRecipe: Recipe = { v: 1, tie: 'vermilion', cue: 'normal' }

export function encodeRecipe({ v, tie, cue }: Recipe) {
  return `#v${v}.${tie}.${cue}`
}

export function decodeRecipe(hash: string): Recipe | null {
  if (hash === '') return defaultRecipe
  if (hash.length > 48) return null
  const [version, tie, cue, extra] = hash.split('.')
  if (version !== '#v1' || extra !== undefined) return null
  if (tie !== 'vermilion' && tie !== 'indigo') return null
  if (cue !== 'early' && cue !== 'normal' && cue !== 'late') return null
  return { v: 1, tie, cue }
}
