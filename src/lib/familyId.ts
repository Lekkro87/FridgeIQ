/**
 * Familie: Jede Person behält ihre Rezepte für sich. Speichern zwei dasselbe Rezept (z. B. aus der
 * Community), braucht jede Zeile auf dem Server trotzdem eine eigene ID. Darum wird die Rezept-ID
 * mit der Mitglieds-ID verrechnet (XOR). Zweimal angewendet ergibt wieder das Original.
 */
export function mixUid(uid: string, memberId: string): string {
  const hex = (s: string) => s.replace(/-/g, '')
  const a = hex(uid)
  const b = hex(memberId)
  const mixed = [...a].map((c, i) => (parseInt(c, 16) ^ parseInt(b[i], 16)).toString(16)).join('')
  return mixed.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}
