function plain(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

/** Toda palavra da busca está em algum dos textos, sem contar acento nem maiúscula. */
export function hasWords(
  texts: readonly (string | undefined)[],
  search: string,
): boolean {
  const text = plain(texts.join(' '))
  return plain(search)
    .split(/\s+/)
    .every((word) => text.includes(word))
}
