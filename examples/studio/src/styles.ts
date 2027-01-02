// Shared by the editable Studio and the CLI that ships it.
export const styles = ['carved-wood', 'clay', 'felt', 'vintage-toy'] as const
export type Style = (typeof styles)[number]

export const styleLabels: Record<Style, string> = {
  'carved-wood': 'Carved wood',
  clay: 'Clay',
  felt: 'Felt',
  'vintage-toy': 'Vintage toy',
}

export function isStyle(value: unknown): value is Style {
  return styles.some((style) => style === value)
}
