// Rezept-Import ohne KI: Texte (z. B. TikTok-Beschreibungen) und Rezeptseiten (JSON-LD)
// werden mit einfachen Regeln in Titel, Zutaten und Schritte zerlegt.
// Das Ergebnis ist ein Entwurf, den man vor dem Speichern noch korrigieren kann.
import type { Recipe, RecipeIngredient } from '../types'
import { newId } from './id'
import { normalize, RECIPES } from './recipeMatch'
import { supabase } from './supabase'

export interface RecipeDraft {
  title: string
  servings: number
  /** Minuten, 0 = unbekannt */
  time: number
  /** Eine Zutat pro Zeile, z. B. „200 g Spaghetti“ */
  ingredients: string[]
  steps: string[]
  imageUrl?: string
  source?: string
  kcal?: number
  protein?: number
  carbs?: number
  fat?: number
}

// ---------- Eine Zutatenzeile verstehen ----------

const FRACTION: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 }
const FRACTION_TEXT: Record<string, string> = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8' }

/** „1 ½“ → „1,5“ und „½“ → „1/2“, damit die Portionen-Umrechnung damit rechnen kann */
function fixFractions(s: string): string {
  return s
    .replace(/(\d+)\s*([½¼¾⅓⅔⅛])/g, (_m, w: string, f: string) =>
      String(Math.round((Number(w) + FRACTION[f]) * 100) / 100).replace('.', ','))
    .replace(/[½¼¾⅓⅔⅛]/g, (f) => FRACTION_TEXT[f])
}

// Einheiten (längere zuerst, damit „kg“ nicht als „k“ + „g“ gelesen wird)
const UNIT_WORDS = [
  'esslöffel', 'teelöffel', 'kochlöffel', 'packungen', 'packung', 'päckchen', 'scheiben', 'scheibe', 'handvoll',
  'stangen', 'stange', 'knollen', 'knolle', 'zweige', 'zweig', 'blätter', 'blatt', 'tassen', 'tasse', 'gläser', 'glas',
  'becher', 'kellen', 'kelle', 'kugeln', 'kugel', 'prisen', 'prise', 'dosen', 'dose', 'zehen', 'zehe', 'stück',
  'gramm', 'liter', 'spritzer', 'tropfen', 'würfel', 'schuss', 'bund', 'hände', 'hand', 'köpfe', 'kopf', 'cups', 'cup',
  'tbsp', 'tsp', 'essl', 'teel', 'msp', 'stk', 'pck', 'pkg', 'kg', 'mg', 'gr', 'ml', 'cl', 'dl', 'el', 'tl', 'g', 'l',
]
const UNIT_SHORT: Record<string, string> = {
  g: 'g', gr: 'g', gramm: 'g', kg: 'kg', mg: 'mg', ml: 'ml', cl: 'cl', dl: 'dl', l: 'l', liter: 'l',
  el: 'EL', essl: 'EL', esslöffel: 'EL', tbsp: 'EL', tl: 'TL', teel: 'TL', teelöffel: 'TL', tsp: 'TL',
  stk: 'Stk', stück: 'Stk', pck: 'Pkg', pkg: 'Pkg', packung: 'Pkg', packungen: 'Pkg', msp: 'Msp',
}
const UNITS = UNIT_WORDS.join('|')
const NUM = String.raw`\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?`
const SIZE = String.raw`(?:(?:kleine?[nrs]?|große?[nrs]?|gehäufte?[nrs]?|gestrichene?[nrs]?|knappe?[nrs]?)\s+)?`
// Menge am Anfang: „ca. 300-350 g“, „4 El“, „1 kleine Prise“, „180ml“
const AMOUNT_START = new RegExp(String.raw`^(ca\.?\s*|etwa\s+|circa\s+)?(${NUM})\s*(?:(${SIZE}(?:${UNITS}))\.?(?![a-zäöüß]))?\s*`, 'i')
// Menge am Ende: „Mehl (200 g)“, „Spaghetti, 500 g“
const AMOUNT_END = new RegExp(String.raw`^(.+?)[\s,(]+((?:ca\.?\s*)?${NUM}\s*(?:${UNITS}))\.?\)?$`, 'i')
// Mengen in Worten: „etwas Öl“, „eine Prise Salz“
const WORD_AMOUNT = /^(etwas|ein paar|paar|einige|eine?\s+(?:prise|handvoll|schuss|bund|dose|packung|zehe|tasse|kugel|scheibe|stange|knolle|becher|glas|spritzer))\s+/i

function unitLabel(raw: string): string {
  const parts = raw.trim().split(/\s+/)
  const unit = parts.pop()!.replace(/\.$/, '')
  const short = UNIT_SHORT[unit.toLowerCase()] ?? unit[0].toUpperCase() + unit.slice(1).toLowerCase()
  return [...parts.map((p) => p.toLowerCase()), short].join(' ')
}

function wordAmount(raw: string): string {
  const m = raw.match(/^eine?\s+(.+)$/i)
  if (m) return `1 ${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()}`
  return /paar/i.test(raw) ? 'ein paar' : raw.toLowerCase()
}

/** „4 El Tomatenmark“ → Menge „4 EL“, Name „Tomatenmark“ (+ Suchwörter für den Kühlschrank-Abgleich) */
export function parseIngredient(line: string): RecipeIngredient {
  let rest = fixFractions(line).replace(/^[\s\-–•*·:>]+/, '').replace(/\s+/g, ' ').trim()
  let amount = ''
  const start = rest.match(AMOUNT_START)
  const words = rest.match(WORD_AMOUNT)
  const end = rest.match(AMOUNT_END)
  if (start) {
    const num = start[2].replace(/\s+/g, '').replace('–', '-')
    amount = [start[1] ? 'ca.' : '', num, start[3] ? unitLabel(start[3]) : ''].filter(Boolean).join(' ')
    rest = rest.slice(start[0].length)
  } else if (words) {
    amount = wordAmount(words[1])
    rest = rest.slice(words[0].length)
  } else if (end) {
    rest = end[1]
    amount = parseIngredient(end[2]).amount
  }
  const name = rest.replace(/^(?:von|der|die|das|den|dem)\s+/i, '').replace(/[\s,.:;]+$/, '').trim()
  const display = name ? name[0].toUpperCase() + name.slice(1) : ''
  // Suchwörter aus dem Originaltext ableiten (Großschreibung zeigt dort die Hauptwörter)
  return { name: display, amount, ...deriveMatch(name) }
}

// ---------- Suchwörter für den Kühlschrank-Abgleich ----------

// Grundzutaten (zählen nicht bei „X von Y“), erkannt am Wortende: „Olivenöl“, „Meersalz“, „Pastawasser“
const BASIC = /(salz|pfeffer|oel|wasser|zucker|essig|gewuerze?|pulver|edelsuess|rosenscharf|oregano|majoran|muskat|muskatnuss|zimt|chili|kreuzkuemmel|kuemmel|curry|bruehe|natron|kurkuma|thymian|rosmarin|lorbeer)$/
// Teile von Wörtern, die nur die Form beschreiben: „Knoblauchzehen“ → „Knoblauch“
const PART = /(schoten|schote|zehen|zehe|kugeln|kugel|blaetter|blatt|scheiben|scheibe|stangen|stange|stiele|stiel|zweige|zweig|wuerfel|filets|filet|stuecke|stueck|streifen|flocken|brust|keulen|keule|schenkel)$/
// Großgeschriebene Wörter, die keine Zutat sind
const NOT_FOOD = new Set(['wahl', 'belieben', 'geschmack', 'bedarf', 'anbraten', 'braten', 'garnieren', 'deko', 'dekoration',
  'servieren', 'topping', 'groesse', 'zimmertemperatur', 'type', 'saft', 'stueck', 'packung', 'dose', 'glas', 'optional'])

const stripPart = (w: string) => (w.replace(PART, '').length >= 3 ? w.replace(PART, '') : w)

/** Wortformen ohne Mehrzahl-Endung: „zwiebeln“ → „zwiebel“, „tomaten“ → „tomate“ */
function forms(w: string): string[] {
  const out = [w]
  for (const end of ['en', 'n', 'e', 's', 'er']) if (w.endsWith(end) && w.length - end.length >= 3) out.push(w.slice(0, -end.length))
  return out
}

function stem(w: string): string {
  return forms(w).at(-1)!
}

// Die gepflegten Suchwörter der eingebauten Rezepte wiederverwenden (z. B. „pasta“ → „nudel|pasta|penne|…“)
let keywordIndex: { kw: string; match: string }[] | null = null
let exactNames: Map<string, string> | null = null

function buildIndex() {
  const best = new Map<string, { match: string; first: boolean; size: number }>()
  exactNames = new Map()
  for (const r of RECIPES) {
    for (const ing of r.ingredients) {
      // Grundzutaten und Sammel-Einträge wie „Ingwer & Knoblauch“ überspringen
      if (ing.basic || /&|,|\bund\b/.test(ing.name)) continue
      exactNames.set(normalize(ing.name), ing.match)
      const kws = ing.match.split('|')
      kws.forEach((kw, i) => {
        const old = best.get(kw)
        const cand = { match: ing.match, first: i === 0, size: kws.length }
        if (!old || (cand.first && !old.first) || (cand.first === old.first && cand.size > old.size)) best.set(kw, cand)
      })
    }
  }
  keywordIndex = [...best].filter(([kw]) => kw.length >= 3)
    .map(([kw, v]) => ({ kw, match: v.match }))
    .sort((a, b) => b.kw.length - a.kw.length)
}

/** Ein Wort passt zu einem Suchwort, wenn es darauf endet: „Kirschtomaten“ → „tomate“ */
function keywordFor(word: string): string {
  if (!keywordIndex) buildIndex()
  const fs = forms(word)
  return keywordIndex!.find(({ kw }) => fs.some((f) => f.endsWith(kw)))?.match ?? ''
}

export function deriveMatch(name: string): { match: string; basic?: true } {
  if (!exactNames) buildIndex()
  const plain = name.replace(/\(.*?\)/g, ' ').trim()
  const exact = exactNames!.get(normalize(plain))
  if (exact) return { match: exact }

  const keys: string[] = []
  let basicKey = ''
  // Alternativen einzeln prüfen: „Cremefine oder Sahne“
  for (const alt of plain.split(/\s+oder\s+|\s+bzw\.?\s+|\/|,/).slice(0, 3)) {
    const words = alt.split(/[^A-Za-zÄÖÜäöüß-]+/).map((w) => w.replace(/-/g, '')).filter((w) => w.length >= 2)
    if (!words.length) continue
    let found = ''
    let sawBasic = false
    // Von hinten suchen, das Hauptwort steht meist am Ende: „Thunfisch in eigenem Saft“ → von hinten bis „Thunfisch“
    for (let i = words.length - 1; i >= 0 && !found; i--) {
      const w = stripPart(normalize(words[i]))
      const b = w.match(BASIC)
      if (b) {
        sawBasic = true
        basicKey ||= b[1] === 'pulver' ? w : b[1].replace(/e$/, '')
        // Gewürz-Wort am Ende entscheidet: „Paprika edelsüß“ ist ein Gewürz, kein Gemüse
        if (i === words.length - 1) break
        continue
      }
      found = keywordFor(w)
    }
    if (!found && !sawBasic) {
      // Unbekannte Zutat: das letzte großgeschriebene Wort (Hauptwort) nehmen
      const noun = [...words].reverse().find((w) => /^[A-ZÄÖÜ]/.test(w) && !NOT_FOOD.has(normalize(w)))
      if (noun) found = stem(stripPart(normalize(noun)))
    }
    if (found) keys.push(...found.split('|'))
  }
  if (!keys.length && basicKey) return { match: basicKey, basic: true }
  if (!keys.length) {
    const last = normalize(plain).split(/[^a-z]+/).filter((w) => w.length >= 3).at(-1)
    return { match: last ? stem(last) : normalize(plain) || '-' }
  }
  return { match: [...new Set(keys)].join('|') }
}

// ---------- Freitext (TikTok-Beschreibung, kopierter Text) ----------

const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}→⇒➔➜]️?‍?/gu
// Überschriften vor den Zutaten, die beste zuerst
const ING_HEADERS = [
  /zutaten\s*(?:\(?\s*(?:für\s*)?\d+(?:\s*[-–]\s*\d+)?\s*(?:personen|portionen|pers\.?|stück)\s*\)?)?\s*:/i,
  /(?:alles,? was (?:du|ihr) brauch(?:s)?t|(?:du|ihr) brauch(?:s)?t|einkaufsliste|rezept)\s*:/i,
  /zutaten\s*\(?\s*für\s*\d+(?:\s*[-–]\s*\d+)?\s*(?:personen|portionen|pers\.?)\s*\)?/i,
  /hier (?:ist )?das rezept/i,
  /(?:^|\n)\s*zutaten\b/i,
  /\bzutaten\b/i, // Beschreibung in einer Zeile: „… Zutaten Teig * 500 g Quark …“
]
const STEP_HEADER = /(?:zubereitung|anleitung|so (?:einfach )?geht'?s|so wird'?s gemacht|und so geht'?s|vorgehensweise|schritte)\s*:?/i
// Kochverben (nicht nach „zum“: „Öl zum Anbraten“ ist eine Zutat)
const COOK_VERB = /(?<!\b(?:zum|zur|fürs?)\s)\b(?:geben|gebt|kochen|kocht|backen|braten|anbraten|schneiden|würfeln|mischen|vermischen|vermengen|rühren|verrühren|köcheln|garen|pürieren|servieren|waschen|hacken|schälen|hinzugeben|dazugeben|erhitzen|vorheizen|abgießen|abschmecken|würzen|lassen|legen|stellen|streuen|aufsetzen)\b/i
const TIME_OR_HEAT = /\d+\s*(?:min|minuten)\b|°|\bgrad\b/i
// Wo im Fließtext die Anleitung beginnt
const STEP_OPENER = /(?:^|\s)(?=(?:Für|Bei|Im|Zuerst|Zunächst|Erst|Als erstes|Nun|Jetzt|Dann|Danach|Anschließend|Währenddessen|Inzwischen|Nebenbei|Zum Schluss|Schließlich|Den|Die|Das|Alles|Ofen|Backofen)\s|[A-ZÄÖÜ][a-zäöüß]+t\s+(?:eure?[nrms]?|euch|sie|es|ihn|alles|nun|jetzt)\b|(?:Pasta|Nudeln|Spaghetti|Kartoffeln|Reis|Wasser|Gemüse)\s+(?:in|im|mit|nach|kochen|waschen|schneiden|aufsetzen|garen|für)\b)/g
// Floskeln am Ende von Beschreibungen
const FLUFF = /^(?:lasst es euch|lass es dir|guten appetit|bon app[eé]tit|buon appetito|enjoy|wie findet ihr|folg|link in|speicher|teilt|kommentier|schreibt|hatten auf jeden fall)|viel spa(?:ß|ss)/i
// Zwischenüberschriften in Zutatenlisten
const SECTION_TITLE = /^(?:für\s+)?(?:den\s+|die\s+|das\s+)?(?:teig|füllung|gewürze|gewürzmischung|soße|sosse|sauce|dip|topping|belag|marinade|beilage|dressing|deko|garnitur|zum servieren|zum garnieren|boden|creme|glasur|streusel)\s*:?$/i
const SECTION_END = new RegExp(`\\s+(?:${SECTION_TITLE.source.slice(1, -1).replace(/\\s\*:\?$/, '')})\\s*:?$`, 'i')
const ABBREV = /\b(ca|z\.\s?B|bzw|bspw|evtl|ggf|inkl|min|max|std|Pkg|Pck|Msp|Stk|EL|TL|gr|Nr|etc|usw|vgl|d\.h)\./gi
const NUMBER_WORDS: Record<string, number> = { fünf: 5, zehn: 10, fünfzehn: 15, zwanzig: 20, dreißig: 30, vierzig: 40, sechzig: 60 }

const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length

/** Text ohne Hashtags, Erwähnungen und Emojis. Emojis trennen oft Abschnitte, deshalb werden sie zu Zeilenumbrüchen. */
function cleanText(text: string): string {
  let t = text.replace(/\r/g, '').replace(/[​﻿]/g, '').replace(/[’`´]/g, "'")
  // Englische Übersetzung am Ende weglassen
  const en = t.search(/🇬🇧|🇺🇸/u)
  if (en > 40) t = t.slice(0, en)
  t = t.replace(/#[\p{L}\p{N}_]+/gu, ' ').replace(/@[\w.]+/g, ' ')
  t = t.replace(/\(([^()]*)\)/g, (m) => m.replace(EMOJI, '').replace(/\s+\)/, ')'))
  t = t.replace(EMOJI, '\n')
  // Aufzählungspunkte („Zutaten * 500 g Quark * 1 TL Salz“) sind Zeilenumbrüche
  t = t.replace(/(?:^|\s)[*•·]\s+/g, '\n• ')
  // Doppelte Leerzeichen stehen oft dort, wo im Original ein Zeilenumbruch war
  return t.split('\n').flatMap((l) => l.split(/[ \t]{2,}/)).map((l) => l.trim()).filter(Boolean).join('\n')
}

/** Position außerhalb von Klammern? */
function outsideParens(s: string, at: number): boolean {
  let depth = 0
  for (let i = 0; i < at; i++) {
    if (s[i] === '(') depth++
    else if (s[i] === ')') depth = Math.max(0, depth - 1)
  }
  return depth === 0
}

function splitAt(s: string, re: RegExp, keep: (before: string, i: number) => boolean = () => true): string[] {
  const parts: string[] = []
  let last = 0
  for (const m of s.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))) {
    const i = m.index!
    if (i <= last || !outsideParens(s, i) || !keep(s.slice(last, i), i)) continue
    parts.push(s.slice(last, i))
    last = i + m[0].length
  }
  parts.push(s.slice(last))
  return parts.map((p) => p.trim()).filter(Boolean)
}

/** „400g Pasta 1 Feta 300g Cherry Tomaten“ → drei Zutaten */
function splitIngredients(text: string): string[] {
  const out: string[] = []
  const protected_ = text.replace(ABBREV, (m) => m.replace(/\./g, '§'))
  for (const piece of splitAt(protected_, /[\n;|]|,\s+|\.\s+(?=[A-ZÄÖÜ])/)) {
    // vor jeder neuen Mengenangabe trennen (aber nicht nach „bei“, „für“ … oder einer Zahl)
    const byAmount = splitAt(piece, /\s+(?=(?:ca[.§]?\s*)?\d|(?:Etwas|Ein paar|Paar|Eine?\s+(?:Prise|Handvoll|Schuss|Bund|Dose|Packung|Zehe|Tasse))\b)/,
      (before) => !/(?:\d|\b(?:ca[.§]?|bei|für|auf|je|à|von|bis|oder|und|x|Größe))\s*$/i.test(before))
    for (const p of byAmount) {
      // „2 Hände Käse Salz“ → „2 Hände Käse“ + „Salz“
      const bySalt = splitAt(p, /\s+(?=(?:(?:frisch(?:\s+gemahlene[rs]?)?|grobe[rs]?)\s+)?(?:Salz|Pfeffer)\b)/,
        (before) => !/(?:\b(?:und|oder|mit|wie|gemahlene[rs]?|grobe[rs]?|frische[rs]?|frisch|etwas|schwarze[rs]?|weiße[rs]?)|&)\s*$/i.test(before))
      for (const q of bySalt) {
        // „Salz und Pfeffer“ → zwei Zutaten (nur ohne Zahlen, sonst wäre „Salz und 2 Eier“ kaputt)
        const parts = /\d/.test(q) ? [q] : splitAt(q, /\s+(?:und|&)\s+/)
        for (const r of parts) {
          const clean = r.replace(/§/g, '.').replace(/^(?:der|die|das|den|dem|zusätzlich|noch|sowie|plus|außerdem|optional)\s+/gi, '')
            .replace(/^(?:noch)\s+/i, '').replace(/[\s,.:;!]+$/, '').trim()
          if (clean.length >= 2 && /[a-zäöüß]/i.test(clean)) out.push(clean)
        }
      }
    }
  }
  return out
}

function looksLikeStep(chunk: string): boolean {
  const c = chunk.replace(ABBREV, '')
  if (/[.!]$/.test(c) && wordCount(c) >= 2) return true
  if (/[.!…]\s+[A-ZÄÖÜ]/.test(c)) return true
  return wordCount(c) >= 5 && (COOK_VERB.test(c) || TIME_OR_HEAT.test(c))
}

/** Wo beginnt in einem Abschnitt die Anleitung? (Rest davor sind Zutaten) */
function stepStart(chunk: string): number {
  for (const m of chunk.matchAll(STEP_OPENER)) {
    const i = m.index! + (m[0].length)
    if (outsideParens(chunk, i)) return i
  }
  // Sonst: erster Satz mit Kochverb oder Zeit-/Temperaturangabe
  let pos = 0
  for (const sentence of chunk.replace(ABBREV, (m) => m.replace(/\./g, '§')).split(/(?<=[.!?…])\s+/)) {
    if (COOK_VERB.test(sentence) || TIME_OR_HEAT.test(sentence)) return pos
    pos += sentence.length + 1
  }
  return chunk.length
}

/** Anleitung in einzelne Schritte (Sätze) teilen */
export function splitSteps(text: string): string[] {
  const protected_ = text.replace(ABBREV, (m) => m.replace(/\./g, '§'))
  return protected_
    .split('\n')
    .flatMap((line) => line.split(/(?<=[.!?…])\s+(?=[A-ZÄÖÜ0-9])/))
    .map((s) => s.replace(/§/g, '.').replace(/^(?:schritt\s*)?\d+\s*[.):]\s*/i, '').trim())
    .filter((s) => s && !FLUFF.test(s) && (wordCount(s) >= 3 || /[.!]$/.test(s)))
}

export function parseRecipeText(raw: string): RecipeDraft {
  const text = cleanText(raw)
  let header: RegExpMatchArray | null = null
  for (const re of ING_HEADERS) if ((header = text.match(re))) break

  const intro = header ? text.slice(0, header.index) : text.split('\n')[0]
  const afterHeader = header ? text.slice(header.index! + header[0].length) : text.split('\n').slice(1).join('\n')
  const stepHeader = afterHeader.match(STEP_HEADER)
  const ingText = stepHeader ? afterHeader.slice(0, stepHeader.index) : afterHeader
  let stepText = stepHeader ? afterHeader.slice(stepHeader.index! + stepHeader[0].length) : ''

  const ingredients: string[] = []
  const chunks = ingText.split('\n')
  for (let i = 0; i < chunks.length; i++) {
    // Mit Aufzählungspunkt („* 500 g Quark“) ist die Zeile genau eine Zutat. Am Ende kann die nächste
    // Zwischenüberschrift hängen („1 TL Salz Füllung“).
    if (chunks[i].startsWith('• ') && !/[.!]\s+[A-ZÄÖÜ]/.test(chunks[i])) {
      ingredients.push(chunks[i].slice(2).replace(SECTION_END, '').trim())
      continue
    }
    if (looksLikeStep(chunks[i])) {
      const at = stepStart(chunks[i])
      ingredients.push(...splitIngredients(chunks[i].slice(0, at)))
      stepText = [chunks[i].slice(at), ...chunks.slice(i + 1), stepText].join('\n')
      break
    }
    ingredients.push(...splitIngredients(chunks[i]))
  }
  const sections = ingredients.filter((x) => !SECTION_TITLE.test(x))
  ingredients.length = 0
  ingredients.push(...sections)

  return {
    title: pickTitle(intro),
    servings: findServings(text),
    time: findTime(intro),
    ingredients,
    steps: splitSteps(stepText),
  }
}

function pickTitle(intro: string): string {
  const line = intro.split('\n').map((l) => l.replace(/[:\s]+$/, '').trim())
    .find((l) => l.length >= 3 && !/^(?:(?:zum|das|hier|mein|unser)\s+)?rezept\b|inspired by|anzeige|werbung|speicher/i.test(l)) ?? ''
  const sentence = line.split(/(?<=[.!?])\s/)[0].replace(/\s+(?:Nährwerte|Kalorien|Makros)\b.*$/i, '').replace(/[.!]+$/, '')
  if (sentence.length <= 50) return sentence
  return sentence.slice(0, 50).replace(/\s+\S*$/, '') + '…'
}

function findServings(text: string): number {
  const m = text.match(/(\d+)\s*(?:[-–]\s*\d+\s*)?(?:personen|portionen|pers\.)/i)
  const n = m ? Number(m[1]) : 0
  return n >= 1 && n <= 20 ? n : 2
}

function findTime(text: string): number {
  const m = text.match(/(\d+|fünfzehn|fünf|zehn|zwanzig|dreißig|vierzig|sechzig)\s*(?:min|minuten)\b/i)
  if (!m) return 0
  return Number(m[1]) || NUMBER_WORDS[m[1].toLowerCase()] || 0
}

// ---------- Rezeptseiten (JSON-LD nach schema.org) ----------

function decode(s: string): string {
  if (typeof DOMParser !== 'undefined') {
    return new DOMParser().parseFromString(s, 'text/html').documentElement.textContent ?? s
  }
  return s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
}

const tidy = (s: string) => decode(s).replace(/\s+/g, ' ').trim()

/** „PT1H30M“ → 90 */
function isoMinutes(v: unknown): number {
  const m = typeof v === 'string' ? v.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/) : null
  return m ? Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0
}

function firstNumber(v: unknown): number {
  const s = Array.isArray(v) ? v.map(String).join(' ') : String(v ?? '')
  const m = s.match(/\d+(?:[.,]\d+)?/)
  return m ? Math.round(parseFloat(m[0].replace(',', '.'))) : 0
}

function instructions(x: unknown): string[] {
  if (!x) return []
  if (typeof x === 'string') return splitSteps(decode(x).replace(/\s*\n\s*/g, '\n'))
  if (Array.isArray(x)) return x.flatMap(instructions)
  if (typeof x === 'object') {
    const o = x as Record<string, unknown>
    if (o.itemListElement) return instructions(o.itemListElement)
    const t = typeof o.text === 'string' ? o.text : typeof o.name === 'string' ? o.name : ''
    return t ? [tidy(t)] : []
  }
  return []
}

function imageUrl(x: unknown): string | undefined {
  if (!x) return undefined
  if (typeof x === 'string') return /^https:\/\//.test(x) ? x : undefined
  if (Array.isArray(x)) return imageUrl(x[0])
  if (typeof x === 'object') return imageUrl((x as Record<string, unknown>).url)
  return undefined
}

export function fromJsonLd(r: Record<string, unknown>, source?: string): RecipeDraft {
  const nutrition = (r.nutrition ?? {}) as Record<string, unknown>
  const servings = firstNumber(r.recipeYield)
  return {
    title: tidy(String(r.name ?? '')).replace(/\s+Rezept$/i, ''),
    servings: servings >= 1 && servings <= 20 ? servings : 2,
    time: isoMinutes(r.totalTime) || isoMinutes(r.prepTime) + isoMinutes(r.cookTime),
    ingredients: (Array.isArray(r.recipeIngredient) ? r.recipeIngredient : []).map((s) => tidy(String(s))).filter(Boolean),
    steps: instructions(r.recipeInstructions),
    imageUrl: imageUrl(r.image),
    source,
    kcal: firstNumber(nutrition.calories) || undefined,
    protein: firstNumber(nutrition.proteinContent) || undefined,
    carbs: firstNumber(nutrition.carbohydrateContent) || undefined,
    fat: firstNumber(nutrition.fatContent) || undefined,
  }
}

// ---------- Laden und Speichern ----------

/** Holt ein Rezept über unsere Server-Funktion (Webseite oder TikTok) */
export async function importFromUrl(input: string): Promise<RecipeDraft> {
  const url = input.match(/https?:\/\/\S+/)?.[0] ?? input.trim()
  // Mit Konto: Anmelde-Token mitschicken (der Server lässt sonst niemanden importieren)
  const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined
  let res: Response
  try {
    res = await fetch(`/api/import?url=${encodeURIComponent(url)}`, token ? { headers: { authorization: `Bearer ${token}` } } : undefined)
  } catch {
    throw new Error('Keine Internetverbindung. Der Import über einen Link braucht Internet.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw new Error(data?.error ?? 'Das hat nicht geklappt. Versuch es später nochmal.')
  if (data.kind === 'recipe') return fromJsonLd(data.recipe, data.source)
  const draft = parseRecipeText(String(data.text ?? ''))
  if (!draft.title && data.author) draft.title = `Rezept von ${data.author}`
  return { ...draft, source: data.source }
}

const EMOJIS: [RegExp, string][] = [
  [/pasta|spaghetti|nudel|penne|lasagne|carbonara|bolognese|tagliatelle|linguine/i, '🍝'],
  [/pizza/i, '🍕'], [/suppe|eintopf|chili con/i, '🍲'], [/salat/i, '🥗'], [/curry|dal\b/i, '🍛'],
  [/risotto|reis/i, '🍚'], [/burger/i, '🍔'], [/kuchen|torte|muffin/i, '🍰'], [/keks|cookie/i, '🍪'],
  [/brot|toast/i, '🍞'], [/pfannkuchen|palatschinke|pancake|crepe/i, '🥞'], [/omelett|rührei|spiegelei|\bei(er)?\b/i, '🍳'],
  [/lachs|fisch|thunfisch|garnele|shrimp/i, '🐟'], [/hähnchen|huhn|chicken|pute/i, '🍗'], [/wrap|burrito|taco|tortilla/i, '🌯'],
  [/smoothie|shake/i, '🥤'], [/bowl|porridge|müsli|oats/i, '🥣'], [/kartoffel|pommes/i, '🥔'], [/auflauf|gratin/i, '🥘'],
  [/gemüse|zucchini|paprika|brokkoli/i, '🥕'],
]

export function guessEmoji(title: string): string {
  return EMOJIS.find(([re]) => re.test(title))?.[1] ?? '🍽️'
}

/** Entwurf → fertiges Rezept zum Speichern */
export function draftToRecipe(d: RecipeDraft): Recipe {
  return {
    id: `eigen-${newId()}`,
    title: d.title.trim() || 'Mein Rezept',
    emoji: guessEmoji(d.title),
    time: Math.max(0, Math.round(d.time) || 0),
    servings: Math.max(1, Math.round(d.servings) || 2),
    kcal: d.kcal ?? 0,
    protein: d.protein ?? 0,
    carbs: d.carbs ?? 0,
    fat: d.fat ?? 0,
    tags: [],
    ingredients: d.ingredients.map((l) => l.trim()).filter(Boolean).map(parseIngredient).filter((i) => i.name),
    steps: d.steps.map((s) => s.trim()).filter(Boolean),
    own: true,
    source: d.source,
    imageUrl: d.imageUrl,
    createdAt: new Date().toISOString(),
  }
}
