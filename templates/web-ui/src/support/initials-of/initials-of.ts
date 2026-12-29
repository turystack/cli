/** "Ana Ribeiro" → "AR"; one word gives its first two letters. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean)
  const [first = '', second] = words

  return (second ? `${first[0]}${second[0]}` : first.slice(0, 2)).toUpperCase()
}
