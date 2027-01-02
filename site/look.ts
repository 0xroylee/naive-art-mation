export const parts = {
  head: { c: 'courier-face', a: 'attendant-face' },
  hair: { s: 'side-part', w: 'swept-back' },
  outfit: { c: 'courier-coat', u: 'station-uniform' },
}

export type Dress = {
  head: string
  hair: string
  outfit: string
  cap: boolean
  satchel: boolean
  parcel: boolean
}

function letter(slot: Record<string, string>, id: string) {
  const key = Object.keys(slot).find((candidate) => slot[candidate] === id)
  if (!key) throw new Error(`Unknown theatre part: ${id}`)
  return key
}

function encodeDress(dress: Dress) {
  const extras = Number(dress.cap) + 2 * Number(dress.satchel) + 4 * Number(dress.parcel)
  return (
    letter(parts.head, dress.head) +
    letter(parts.hair, dress.hair) +
    letter(parts.outfit, dress.outfit) +
    extras
  )
}

export function encodeLook(looks: readonly [Dress, Dress]): string {
  return `v1.${encodeDress(looks[0])}.${encodeDress(looks[1])}`
}

function decodeDress(text: string): Dress | null {
  if (text.length !== 4 || !/[0-7]/.test(text[3])) return null
  const head = parts.head[text[0] as keyof typeof parts.head]
  const hair = parts.hair[text[1] as keyof typeof parts.hair]
  const outfit = parts.outfit[text[2] as keyof typeof parts.outfit]
  if (!head || !hair || !outfit) return null
  const extras = Number(text[3])
  return { head, hair, outfit, cap: !!(extras & 1), satchel: !!(extras & 2), parcel: !!(extras & 4) }
}

export function decodeLook(text: string | null): [Dress, Dress] | null {
  if (!text || text.length > 24) return null
  const segments = text.split('.')
  if (segments.length !== 3 || segments[0] !== 'v1') return null
  const attendant = decodeDress(segments[1])
  const courier = decodeDress(segments[2])
  return attendant && courier ? [attendant, courier] : null
}
