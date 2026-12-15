// Minimale Typen für das eine Node-Modul, das die Server-Funktion braucht
// (spart das große Paket @types/node).
declare module 'node:dns/promises' {
  export function lookup(hostname: string, options: { all: true }): Promise<{ address: string; family: number }[]>
}
