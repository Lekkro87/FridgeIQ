// Umgebungsvariablen in Server-Funktionen und vite.config.ts (spart das große Paket @types/node)
declare const process: { env: Record<string, string | undefined>; cwd(): string }
