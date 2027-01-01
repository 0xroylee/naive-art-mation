export type Recipe = Readonly<{
  v: 1
  vest: 'emerald' | 'burgundy'
  garnish: 'cherry' | 'olive'
  cue: 'early' | 'normal' | 'late'
}>

export const defaultRecipe: Recipe = { v: 1, vest: 'emerald', garnish: 'cherry', cue: 'normal' }

export function encodeRecipe({ v, vest, garnish, cue }: Recipe) {
  return `#v${v}.${vest}.${garnish}.${cue}`
}

export function decodeRecipe(hash: string): Recipe | null {
  if (hash === '') return defaultRecipe
  if (hash.length > 48) return null
  const [version, vest, garnish, cue, extra] = hash.split('.')
  if (version !== '#v1' || extra !== undefined) return null
  if (vest !== 'emerald' && vest !== 'burgundy') return null
  if (garnish !== 'cherry' && garnish !== 'olive') return null
  if (cue !== 'early' && cue !== 'normal' && cue !== 'late') return null
  return { v: 1, vest, garnish, cue }
}
