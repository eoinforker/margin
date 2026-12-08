// Design memory: what Ghast has learned of a person's taste, from their own
// archive, for them to read and correct, and for the agents they allow to
// build in it. No model is involved. Every line is worked out here from the
// blocks themselves, the same way each time, and every claim cites the blocks
// it came from: their ids, their dates and the person's own words.
//
// Where it comes from:
//   - rules: blocks in a guidelines room, or tagged principle / rule;
//   - patterns in the whys: "too loud", "X, not Y", "never X", "always X";
//   - words the whys keep coming back to;
//   - decisions and turning points, with what else was considered;
//   - dead ends: what was tried and dropped, and why;
//   - colours of kept pictures (read by the window, kept on the block), type
//     named in the person's words, references collected.
//
// The person can pin a principle, strike one out, put it in their own words,
// write one of their own, and mark blocks "never share". Those edits are
// `MemoryEdits`, kept in settings (they travel with the private copy).
// An agent never sees a struck principle or a block marked never share.

import { root } from './ask';
import { cleanDirections, cleanVersioning, directionByID } from './directions';
import { mergePalettes, parseHex, validHex } from './cover';
import { ROOM_KINDS, Room, kindOf } from './rooms';
import { FILLER, STOP, themeOf, words as contentWords } from './sense';
import { Entry, ProjectMeta, byTime, displayTitle, isAutomatic, isImageFile, own } from './types';

// MARK: The shape of it

/** One block a claim stands on: which, when, where, and the person's own words from it (empty when it has none). */
export interface Cite { id: string; at: string; project: string; title: string; words: string; never?: boolean }

export type PrincipleFrom = 'rule' | 'pattern' | 'theme' | 'yours';
export interface Principle {
  /** Stable across rebuilds, so a pin or a strike stays on the same principle. */
  key: string;
  /** The principle in a plain sentence. */
  text: string;
  /** The sentence is the person's own words (a rule's title, their rewording, one they wrote): set in the serif. */
  said: boolean;
  from: PrincipleFrom;
  /** How Ghast came to it, in a few words: "Tagged principle", "Said in 4 reasons". */
  basis: string;
  cites: Cite[];
  pinned?: boolean; struck?: boolean; edited?: boolean;
  /** Roots that keep it, and roots that break it, for checking a proposed design against it. */
  pos: string[]; neg: string[];
}
export interface Decision { cite: Cite; title: string; why: string; alternatives: string; pivot: boolean }
export interface Rejected {
  /** What was dropped, in the person's words where there are some. */
  what: string;
  /** Their reason, if they wrote one. */
  why: string;
  how: 'considered' | 'dropped' | 'abandoned';
  cite: Cite;
  neg: string[];
}
export interface Theme { term: string; count: number; cites: Cite[] }
export interface Swatch { hex: string; cites: Cite[] }
export interface TypeSeen { name: string; liked: boolean; cites: Cite[] }
export interface Reference { title: string; link: string; host: string; cite: Cite }

export interface Memory {
  /** A project's name, or null for the whole archive. */
  scope: string | null;
  /** The scope is a project that came with Ghast, not the person's own work. */
  example: boolean;
  audience: 'self' | 'agent';
  built: string;
  /** Blocks read, and how many of them carry the person's own words. */
  blocks: number; worded: number;
  /** Blocks in scope left out because the person marked them never share (said only to the person). */
  withheld: number;
  principles: Principle[];
  decisions: Decision[];
  rejected: Rejected[];
  themes: Theme[];
  palette: Swatch[];
  type: TypeSeen[];
  references: Reference[];
}

/** What the person changed: kept in settings as `memory`. */
export interface OwnPrinciple { key: string; text: string; at: string; project?: string }
export interface MemoryEdits {
  pinned: string[];
  struck: string[];
  /** A principle put in the person's own words, by key. */
  words: Record<string, string>;
  own: OwnPrinciple[];
}
export const NO_EDITS: MemoryEdits = { pinned: [], struck: [], words: {}, own: [] };

export interface MemoryInput {
  entries: Entry[];
  projects?: ProjectMeta[];
  rooms?: Room[];
  edits?: unknown;
  scope: string | null;
  audience: 'self' | 'agent';
  now?: number;
}

// MARK: Edits

const str = (v: unknown, most: number) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, most) : '';
const KEY = /^[a-z]{1,6}:[\w:.\-À-￿]{1,120}$/i;
const okKey = (k: unknown): k is string => typeof k === 'string' && KEY.test(k) && k !== '__proto__';

/** Edits as they may be kept, whatever arrived: known fields, keys that are keys, words that are short enough. */
export function cleanEdits(raw: unknown): MemoryEdits {
  const r: any = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const keys = (v: unknown) => Array.isArray(v) ? [...new Set(v.filter(okKey))].slice(0, 400) : [];
  const words: Record<string, string> = Object.create(null);
  if (r.words && typeof r.words === 'object' && !Array.isArray(r.words)) for (const [k, v] of Object.entries(r.words)) { const t = str(v, 280); if (okKey(k) && t) words[k] = t; }
  const ownList: OwnPrinciple[] = Array.isArray(r.own) ? r.own.flatMap((o: any) => {
    const text = str(o?.text, 280), at = typeof o?.at === 'string' && Number.isFinite(Date.parse(o.at)) ? o.at : '';
    if (!okKey(o?.key) || !String(o.key).startsWith('own:') || !text || !at) return [];
    const project = str(o?.project, 200);
    return [{ key: o.key, text, at, ...(project ? { project } : {}) }];
  }).slice(0, 200) : [];
  return { pinned: keys(r.pinned), struck: keys(r.struck), words, own: ownList };
}

const without = (list: string[], key: string) => list.filter(k => k !== key);
export const pin = (e: MemoryEdits, key: string, on = true): MemoryEdits => ({ ...e, pinned: on ? [...without(e.pinned, key), key] : without(e.pinned, key), struck: on ? without(e.struck, key) : e.struck });
export const strike = (e: MemoryEdits, key: string, on = true): MemoryEdits => ({ ...e, struck: on ? [...without(e.struck, key), key] : without(e.struck, key), pinned: on ? without(e.pinned, key) : e.pinned });
/** The person's own words for a principle. Empty words put Ghast's back. */
export function reword(e: MemoryEdits, key: string, text: string): MemoryEdits {
  const words = { ...e.words }, t = str(text, 280);
  if (t) words[key] = t; else delete words[key];
  // A principle the person wrote is changed where it is kept.
  if (key.startsWith('own:')) return { ...e, own: e.own.map(o => o.key === key && t ? { ...o, text: t } : o) };
  return { ...e, words };
}
export function addOwn(e: MemoryEdits, text: string, at: string, project?: string | null, key = `own:${Date.parse(at).toString(36)}${Math.random().toString(36).slice(2, 6)}`): MemoryEdits {
  const t = str(text, 280);
  if (!t) return e;
  return { ...e, own: [...e.own, { key, text: t, at, ...(project ? { project } : {}) }], pinned: [...e.pinned, key] };
}
export const removeOwn = (e: MemoryEdits, key: string): MemoryEdits => ({ ...e, own: e.own.filter(o => o.key !== key), pinned: without(e.pinned, key), struck: without(e.struck, key) });

// MARK: Reading words

/** The person's own words on a block: their why, and a decision's or a note's text. Never captured text, never what a model saw. */
export function wordsOf(e: Entry): string {
  return [e.rationale, e.kind === 'decision' || e.kind === 'note' ? e.body : ''].map(s => (s ?? '').trim()).filter(Boolean).join(' ');
}
const clip = (s: string, most = 220) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > most ? t.slice(0, most - 1).replace(/\s+\S*$/, '') + '…' : t; };
/** Their words for a citation: the why first, else the first lines of a decision or note. */
const quoteOf = (e: Entry) => clip(e.rationale?.trim() || (e.kind === 'decision' || e.kind === 'note' ? e.body ?? '' : ''));
export const citeOf = (e: Entry): Cite => ({ id: e.id, at: e.createdAt.slice(0, 10), project: e.project, title: displayTitle(e), words: quoteOf(e), ...(e.neverShare ? { never: true } : {}) });

const tokens = (text: string) => text.toLowerCase().replace(/’/g, "'").match(/[a-z0-9][a-z0-9'-]*/g) ?? [];
/** Roots of the words that carry a subject. */
export function rootsOf(text: string): string[] {
  return [...new Set(tokens(text).filter(w => w.length > 2 && !STOP.has(w) && !FILLER.has(w) && !/^\d+$/.test(w)).map(root).filter(r => r.length > 2))];
}
/** The word is among the roots, as itself or as the start of a longer relative. */
export function holds(roots: Iterable<string>, w: string): boolean {
  for (const h of roots) if (h === w || (w.length >= 5 && h.length >= 5 && (h.startsWith(w) || w.startsWith(h)))) return true;
  return false;
}

/** Words that say something was let go. */
const DROPPED = /\b(dead[- ]ends?|killed|kill it|dropped|drop it|scrap(ped)?|nope|didn'?t work|doesn'?t work|not building|undid|gave up|abandon(ed)?|rejected|ditched|parking|parked|not enough|way too|too (?:much|many)|no good|won'?t work|not this|not it)\b/i;
const TOO = /\btoo ([a-z][a-z-]{2,20})\b/gi;
const NOT_THIS = new Set(['much', 'many', 'long', 'late', 'early', 'soon', 'far', 'often', 'bad', 'good', 'hard', 'easy', 'big', 'small', 'little', 'few', 'slow', 'fast', 'strong', 'weak']);
const NEVER = /(?:^|[.!;:,]\s*|\b(?:and|but)\s+)(?:never|no|avoid|don'?t use|stop using)\s+([a-z][\w' -]{2,40}?)(?=[.!;:,)]|\s+(?:pls|please|ever|again|anymore)\b|$)/gim;
const ALWAYS = /(?:^|[.!;:,]\s*)(?:always|every time)\s+([a-z][\w' -]{2,50}?)(?=[.!;:,)]|$)/gim;
const OVER = /(?:^|[.!;:,]\s*)([a-z][\w' ]{1,40}?),?\s+(?:not|over|instead of|rather than|>)\s+(?:a |an |the )?([a-z][\w' ]{1,40}?)(?=[.!;:,)]|$)/gim;
/** Words that answer rather than prefer. */
const TALK = new Set(['agre', 'yes', 'yeah', 'good', 'nice', 'sure', 'fine', 'better', 'best', 'great', 'love', 'like', 'cool', 'this']);
const RULE_TAGS = new Set(['principle', 'principles', 'rule', 'rules', 'guideline', 'guidelines']);
const DROP_TAGS = new Set(['rejected', 'dropped', 'dead end', 'dead-end', 'killed']);

/** Typefaces and families a designer might name. Matched as whole words in their own words, a model's description and tags. */
const TYPE: [RegExp, string][] = ([
  ['inter', 'Inter'], ['helvetica neue', 'Helvetica Neue'], ['helvetica', 'Helvetica'], ['arial', 'Arial'], ['geist mono', 'Geist Mono'], ['geist', 'Geist'],
  ['newsreader', 'Newsreader'], ['sf pro', 'SF Pro'], ['san francisco', 'San Francisco'], ['roboto', 'Roboto'], ['ibm plex', 'IBM Plex'], ['söhne', 'Söhne'], ['sohne', 'Söhne'],
  ['gt america', 'GT America'], ['graphik', 'Graphik'], ['futura', 'Futura'], ['eb garamond', 'EB Garamond'], ['garamond', 'Garamond'], ['times new roman', 'Times New Roman'],
  ['georgia', 'Georgia'], ['playfair', 'Playfair'], ['instrument serif', 'Instrument Serif'], ['space grotesk', 'Space Grotesk'], ['dm sans', 'DM Sans'], ['dm mono', 'DM Mono'],
  ['dm serif', 'DM Serif'], ['jetbrains mono', 'JetBrains Mono'], ['fira', 'Fira'], ['manrope', 'Manrope'], ['satoshi', 'Satoshi'], ['neue haas', 'Neue Haas Grotesk'],
  ['akzidenz', 'Akzidenz-Grotesk'], ['univers', 'Univers'], ['gill sans', 'Gill Sans'], ['avenir', 'Avenir'], ['proxima nova', 'Proxima Nova'], ['lora', 'Lora'],
  ['merriweather', 'Merriweather'], ['source serif', 'Source Serif'], ['source sans', 'Source Sans'], ['work sans', 'Work Sans'], ['poppins', 'Poppins'],
  ['montserrat', 'Montserrat'], ['recoleta', 'Recoleta'], ['canela', 'Canela'], ['tiempos', 'Tiempos'], ['signifier', 'Signifier'], ['diatype', 'ABC Diatype'],
  ['favorit', 'ABC Favorit'], ['suisse', 'Suisse'], ['neue montreal', 'Neue Montreal'], ['mona sans', 'Mona Sans'], ['serif', 'Serif'], ['sans-serif', 'Sans-serif'],
  ['monospace', 'Monospace'], ['grotesk', 'Grotesk'], ['grotesque', 'Grotesque'], ['italic', 'Italic'],
] as [string, string][]).map(([w, name]) => [new RegExp(`(?<![\\w-])${w.replace(/ /g, '\\s+')}(?![\\w-])`, 'i'), name]);

// MARK: Building it

const DAY = 86_400_000;
const byKey = (a: { key: string }, b: { key: string }) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
const host = (link: string) => { try { return new URL(link).hostname.replace(/^www\./, ''); } catch { return ''; } };
const near = (a: string, b: string) => { const x = parseHex(a), y = parseHex(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 48; };
const slugOf = (text: string) => rootsOf(text).slice(0, 4).join('-') || text.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30);
/** A phrase as it was written, with the small words at its ends taken off. */
const trimPhrase = (s: string) => lower(s.trim().replace(/^(?:(?:a|an|the|and|but|so|just|it|this|that|is|was|be|more|less)\s+)+/i, '').replace(/\s+(?:(?:a|an|the|and|but|so|is|was|pls|please)\s*)+$/i, '').trim());
/** A sentence's first capital, taken down when the phrase goes in the middle of another; "WORDS" and "AI" stay as written. */
const lower = (s: string) => /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;

/** The blocks memory may read for a scope, and how many were held back. */
export function scoped(input: Pick<MemoryInput, 'entries' | 'scope' | 'audience' | 'projects'>): { list: Entry[]; withheld: number; example: boolean } {
  const all = input.scope === null ? own(input.entries) : input.entries.filter(e => e.project === input.scope);
  const example = input.scope !== null && ((all.length > 0 && all.every(e => e.example)) || !!input.projects?.some(p => p.name === input.scope && p.example));
  const kept = all.filter(e => !isAutomatic(e) || !!wordsOf(e));
  if (input.audience === 'self') return { list: kept.sort(byTime), withheld: kept.filter(e => e.neverShare).length, example };
  return { list: kept.filter(e => !e.neverShare).sort(byTime), withheld: 0, example };
}

/** Builds the memory for a project, or the whole archive. The same blocks and edits always give the same memory. */
export function buildMemory(input: MemoryInput): Memory {
  const now = input.now ?? Date.now();
  const edits = cleanEdits(input.edits);
  const { list, withheld, example } = scoped(input);
  const ids = new Set(list.map(e => e.id));
  const rooms = (input.rooms ?? []).map(r => ({ ...r, ids: r.ids.filter(id => ids.has(id)) }));
  const worded = list.filter(e => !!wordsOf(e));

  // Rules: what the person set down as a rule, in a guidelines room or with a tag.
  const principles: Principle[] = [];
  const ruled = new Map<string, string>();
  for (const r of rooms) if (kindOf(r) === 'guidelines') for (const id of r.ids) if (!ruled.has(id)) ruled.set(id, `A rule in “${r.title}”`);
  for (const e of list) if ((e.tags ?? []).some(t => RULE_TAGS.has(t.toLowerCase())) && !ruled.has(e.id)) ruled.set(e.id, `Tagged ${(e.tags ?? []).find(t => RULE_TAGS.has(t.toLowerCase()))!.toLowerCase()}`);
  for (const e of list) {
    const basis = ruled.get(e.id);
    if (!basis) continue;
    const said = wordsOf(e);
    principles.push({ key: `r:${e.id}`, text: displayTitle(e), said: !!e.title?.trim(), from: 'rule', basis, cites: [citeOf(e)], pos: rootsOf(`${e.title} ${said}`), neg: rootsOf(e.alternatives ?? '') });
  }

  // Patterns in the whys.
  const too = new Map<string, Entry[]>(), nevers = new Map<string, { phrase: string; list: Entry[] }>(), always = new Map<string, { phrase: string; list: Entry[] }>();
  const prefs = new Map<string, { x: string; y: string; list: Entry[] }>();
  for (const e of worded) {
    const w = wordsOf(e);
    for (const m of w.matchAll(TOO)) { const adj = m[1].toLowerCase(); if (!NOT_THIS.has(adj) && !STOP.has(adj)) too.set(adj, [...(too.get(adj) ?? []), e]); }
    for (const m of w.matchAll(NEVER)) { const p = trimPhrase(m[1]); const k = slugOf(p); if (p.length > 2 && rootsOf(p).length) { const was = nevers.get(k); nevers.set(k, { phrase: was?.phrase ?? p, list: [...(was?.list ?? []), e] }); } }
    for (const m of w.matchAll(ALWAYS)) { const p = trimPhrase(m[1]); const k = slugOf(p); if (p.length > 2 && rootsOf(p).length) { const was = always.get(k); always.set(k, { phrase: was?.phrase ?? p, list: [...(was?.list ?? []), e] }); } }
    for (const m of w.matchAll(OVER)) {
      const x = trimPhrase(m[1]), y = trimPhrase(m[2]);
      const rx = rootsOf(x), ry = rootsOf(y);
      // "agree, not B" and "good, not good enough" are talk, not a preference.
      if (!x || !y || x.split(/\s+/).length > 5 || y.split(/\s+/).length > 5 || !rx.length || !ry.length || rx.every(r => TALK.has(r) || ry.includes(r))) continue;
      const k = `${slugOf(x)}~${slugOf(y)}`, was = prefs.get(k);
      prefs.set(k, { x: was?.x ?? x, y: was?.y ?? y, list: [...(was?.list ?? []), e] });
    }
  }
  const uniq = (l: Entry[]) => [...new Map(l.map(e => [e.id, e])).values()];
  const tooAll = [...too.entries()].map(([adj, l]) => [adj, uniq(l)] as const).sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));
  const tooEntries = uniq(tooAll.flatMap(([, l]) => l)).sort(byTime);
  if (tooEntries.length >= 2) {
    const adjs = tooAll.slice(0, 6).map(([a]) => a);
    principles.push({ key: 'p:too', text: `Turns work down for being too ${list2(adjs)}.`, said: false, from: 'pattern', basis: `Said in ${tooEntries.length} reasons`, cites: tooEntries.slice(0, 6).map(citeOf), pos: [], neg: adjs.map(root) });
  }
  for (const [k, v] of [...nevers].sort((a, b) => b[1].list.length - a[1].list.length || (a[0] < b[0] ? -1 : 1)).slice(0, 6)) {
    const l = uniq(v.list);
    principles.push({ key: `p:never:${k}`, text: `Says no to ${v.phrase}.`, said: false, from: 'pattern', basis: l.length > 1 ? `Said in ${l.length} reasons` : 'Said once, plainly', cites: l.slice(0, 4).map(citeOf), pos: [], neg: rootsOf(v.phrase) });
  }
  for (const [k, v] of [...always].sort((a, b) => b[1].list.length - a[1].list.length || (a[0] < b[0] ? -1 : 1)).slice(0, 4)) {
    const l = uniq(v.list);
    principles.push({ key: `p:always:${k}`, text: `Always ${v.phrase}.`, said: false, from: 'pattern', basis: l.length > 1 ? `Said in ${l.length} reasons` : 'Said once, plainly', cites: l.slice(0, 4).map(citeOf), pos: rootsOf(v.phrase), neg: [] });
  }
  for (const [k, v] of [...prefs].sort((a, b) => b[1].list.length - a[1].list.length || (a[0] < b[0] ? -1 : 1)).slice(0, 8)) {
    const l = uniq(v.list);
    principles.push({ key: `p:over:${k}`, text: `Chooses ${v.x} over ${v.y}.`, said: false, from: 'pattern', basis: l.length > 1 ? `Said in ${l.length} reasons` : 'Said once, in a reason', cites: l.slice(0, 4).map(citeOf), pos: rootsOf(v.x), neg: rootsOf(v.y) });
  }

  // Words the reasons keep coming back to: in three or more, on two or more days.
  const seen = new Map<string, { word: Map<string, number>; list: Entry[] }>();
  for (const e of worded) {
    for (const w of new Set(contentWords(`${e.title ?? ''} ${wordsOf(e)}`).filter(w => !FILLER.has(w)))) {
      const r = root(w), s = seen.get(r) ?? { word: new Map<string, number>(), list: [] as Entry[] };
      s.word.set(w, (s.word.get(w) ?? 0) + 1); if (!s.list.includes(e)) s.list.push(e); seen.set(r, s);
    }
  }
  const recurring = [...seen].filter(([, s]) => s.list.length >= 3 && new Set(s.list.map(e => e.createdAt.slice(0, 10))).size >= 2)
    .sort((a, b) => b[1].list.length - a[1].list.length || (a[0] < b[0] ? -1 : 1));
  const spoken = (s: { word: Map<string, number> }) => [...s.word].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
  for (const [r, s] of recurring.slice(0, 5)) {
    const l = s.list.sort(byTime), span = Date.parse(l[l.length - 1].createdAt) - Date.parse(l[0].createdAt);
    principles.push({ key: `t:${r}`, text: `Keeps coming back to ${spoken(s)}.`, said: false, from: 'theme', basis: `In ${l.length} reasons${span > 2 * DAY ? `, ${l[0].createdAt.slice(0, 10)} to ${l[l.length - 1].createdAt.slice(0, 10)}` : ''}`, cites: l.slice(-5).map(citeOf), pos: [r], neg: [] });
  }

  // The person's own principles, for this scope or for everything.
  for (const o of edits.own) if (!o.project || o.project === input.scope) principles.push({ key: o.key, text: o.text, said: true, from: 'yours', basis: `Written by you, ${o.at.slice(0, 10)}`, cites: [], pos: rootsOf(o.text), neg: [] });

  // Their edits, then their order: pinned first, then rules, patterns, themes; struck last (and, for an agent, gone).
  const rank: Record<PrincipleFrom, number> = { yours: 0, rule: 1, pattern: 2, theme: 3 };
  for (const p of principles) {
    if (edits.words[p.key] && !p.key.startsWith('own:')) { p.text = edits.words[p.key]; p.said = true; p.edited = true; p.pos = [...new Set([...p.pos, ...rootsOf(p.text)])]; }
    if (edits.pinned.includes(p.key)) p.pinned = true;
    if (edits.struck.includes(p.key)) { p.struck = true; delete p.pinned; }
  }
  const ordered = principles.filter(p => input.audience === 'self' || !p.struck)
    .sort((a, b) => Number(!!a.struck) - Number(!!b.struck) || Number(!!b.pinned) - Number(!!a.pinned) || rank[a.from] - rank[b.from] || b.cites.length - a.cites.length || byKey(a, b));

  // Decisions and turning points, with what else was on the table.
  // A direction let go is not a decision taken for the work: it is a dead end, below.
  const decisions: Decision[] = list.filter(e => (e.kind === 'decision' || e.pivot) && e.closes?.how !== 'abandoned').map(e => ({ cite: citeOf(e), title: displayTitle(e), why: quoteOf(e), alternatives: clip(e.alternatives ?? '', 300), pivot: !!e.pivot }));

  // Dead ends: what was considered and not chosen, and what was tried and dropped.
  const rejected: Rejected[] = [];
  const dirName = (e: Entry) => directionByID(input.projects?.find(p => p.name === e.project), e.closes?.direction)?.name ?? displayTitle(e).replace(/^Dead end:\s*/, '');
  for (const e of list) {
    // A direction abandoned, with the person's reason: the clearest dead end there is.
    if (e.closes?.how === 'abandoned') { const n = dirName(e); rejected.push({ what: `The “${n}” direction`, why: quoteOf(e), how: 'abandoned', cite: citeOf(e), neg: rootsOf(n) }); continue; }
    if (e.alternatives?.trim()) rejected.push({ what: clip(e.alternatives, 300), why: quoteOf(e), how: 'considered', cite: citeOf(e), neg: rootsOf(e.alternatives) });
    const w = wordsOf(e);
    // A decision is what was chosen: what it let go is in its alternatives, not in the words that killed them.
    if ((e.kind !== 'decision' && w && (DROPPED.test(w) || TOO.test(w))) || (e.tags ?? []).some(t => DROP_TAGS.has(t.toLowerCase()))) rejected.push({ what: displayTitle(e), why: quoteOf(e), how: 'dropped', cite: citeOf(e), neg: rootsOf(displayTitle(e)) });
    TOO.lastIndex = 0;
  }

  // What recurs as a theme: the names work is filed under, and tags.
  const themeCount = new Map<string, Entry[]>();
  for (const e of list) for (const t of new Set([themeOf(e), ...(e.tags ?? [])].map(t => t.trim()).filter(t => t && !RULE_TAGS.has(t.toLowerCase())))) themeCount.set(t, [...(themeCount.get(t) ?? []), e]);
  const themes = [...themeCount].filter(([, l]) => l.length >= 2).sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)).slice(0, 10)
    .map(([term, l]) => ({ term, count: l.length, cites: l.filter(e => !!wordsOf(e)).slice(-3).map(citeOf) }));

  // Colour, from the pictures kept with a word or a mark.
  const pictured = list.filter(e => isImageFile(e.imageFile) && Array.isArray(e.colours) && e.colours.length);
  const lists = pictured.map(e => (e.colours ?? []).filter(validHex));
  const palette = (lists.length ? mergePalettes(lists, 6) : []).map(hex => ({ hex, cites: pictured.filter(e => (e.colours ?? []).some(c => validHex(c) && near(c, hex))).slice(0, 4).map(citeOf) })).filter(s => s.cites.length);

  // Type, as the person named it.
  const typeSeen = new Map<string, { liked: number; not: number; list: Entry[] }>();
  for (const e of list) {
    const text = [e.title, wordsOf(e), ...(e.tags ?? [])].filter(Boolean).join(' . ');
    for (const [re, name] of TYPE) {
      if (!re.test(text)) continue;
      if (name === 'Geist' && /geist\s+mono/i.test(text) && !/geist(?!\s+mono)/i.test(text)) continue;
      const t = typeSeen.get(name) ?? { liked: 0, not: 0, list: [] };
      if (DROPPED.test(text) || /\b(off|wrong|ugly|hate|not)\b/i.test(text)) t.not++; else t.liked++;
      t.list.push(e); typeSeen.set(name, t);
    }
  }
  const type = [...typeSeen].sort((a, b) => b[1].list.length - a[1].list.length || (a[0] < b[0] ? -1 : 1)).slice(0, 8).map(([name, t]) => ({ name, liked: t.liked >= t.not, cites: t.list.slice(0, 4).map(citeOf) }));

  // References collected: links and inspiration, and what is in a references room.
  const refRooms = new Set(rooms.filter(r => kindOf(r) === 'references').flatMap(r => r.ids));
  const references = list.filter(e => e.kind === 'inspiration' || (e.kind === 'link' && !!e.rationale?.trim()) || refRooms.has(e.id))
    .map(e => ({ title: displayTitle(e), link: /^https?:\/\//i.test(e.link ?? '') ? e.link : '', host: host(e.link ?? ''), cite: citeOf(e) })).slice(-24);

  return {
    scope: input.scope, example, audience: input.audience, built: new Date(now).toISOString().replace(/\.\d{3}Z$/, 'Z'),
    blocks: list.length, worded: worded.length, withheld,
    principles: ordered, decisions, rejected, themes, palette, type, references,
  };
}

const list2 = (xs: string[]) => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`;
void ROOM_KINDS;

// MARK: Asking it

/** The topic's roots, for finding what speaks to it. */
const topicRoots = (topic: string) => rootsOf(topic);
const speaks = (roots: string[], text: string) => { if (!roots.length) return true; const have = rootsOf(text); return roots.some(r => holds(have, r)); };

export const decisionsAbout = (m: Memory, topic = '') => { const r = topicRoots(topic); return m.decisions.filter(d => speaks(r, `${d.title} ${d.why} ${d.alternatives} ${d.cite.words}`)); };
export const rejectedAbout = (m: Memory, topic = '') => { const r = topicRoots(topic); return m.rejected.filter(x => speaks(r, `${x.what} ${x.why}`)); };
export const principlesAbout = (m: Memory, topic = '') => { const r = topicRoots(topic); return m.principles.filter(p => speaks(r, `${p.text} ${p.cites.map(c => `${c.title} ${c.words}`).join(' ')}`)); };

export interface Verdict {
  /** A principle or a dead end the description meets, the words it met on, and the blocks that say so. */
  kind: 'principle' | 'rejected';
  key: string; text: string; on: string[]; cites: Cite[];
}
export interface Check { keeps: Verdict[]; breaks: Verdict[]; /** Words of the description nothing in memory speaks to. */ silent: string[] }

/**
 * Which principles a proposed design keeps or breaks, by the words they share. It is word matching and says so:
 * a principle is kept when the description shares its subject, broken when the description names what the person
 * turned down (the Y of "X over Y", the X of "too X" or "never X", an alternative they did not choose, a dead end).
 */
export function checkAgainst(m: Memory, description: string): Check {
  // What the description itself turns down ("no spinners", "groups instead of folders") is not what it proposes.
  const refused = rootsOf([...description.matchAll(/\b(?:no|not|never|without|avoid(?:ing)?|instead of|rather than|nothing)\s+((?:[\w'-]+\s*){1,3})/gi)].map(m => m[1]).join(' '));
  const have = rootsOf(description).filter(r => !refused.includes(r)), used = new Set<string>(refused);
  const met = (roots: string[]) => roots.filter(r => holds(have, r));
  const declined = (roots: string[]) => roots.filter(r => holds(refused, r));
  const keeps: Verdict[] = [], breaks: Verdict[] = [];
  for (const p of m.principles) {
    if (p.struck) continue;
    const bad = met(p.neg), good = met(p.pos);
    bad.forEach(w => used.add(w)); good.forEach(w => used.add(w));
    // A rule's alternatives are sentences: one shared word is not enough to say it is broken. A pattern names the very thing.
    if (bad.length && bad.length >= (p.from === 'pattern' ? 1 : Math.min(2, p.neg.length))) breaks.push({ kind: 'principle', key: p.key, text: p.text, on: bad, cites: p.cites });
    else if ((good.length || declined(p.neg).length) && !bad.length) keeps.push({ kind: 'principle', key: p.key, text: p.text, on: [...good, ...declined(p.neg).map(w => `no ${w}`)], cites: p.cites });
  }
  for (const r of m.rejected) {
    const bad = met(r.neg.filter(w => w.length > 3));
    if (bad.length < Math.min(2, r.neg.filter(w => w.length > 3).length)) continue;
    bad.forEach(w => used.add(w));
    breaks.push({ kind: 'rejected', key: `x:${r.cite.id}:${r.how}`, text: r.how === 'considered' ? `Considered and not chosen: ${r.what}` : r.how === 'abandoned' ? `A direction abandoned: ${r.what}` : `Tried and dropped: ${r.what}`, on: bad, cites: [r.cite] });
  }
  const said = new Map<string, string>();
  for (const w of tokens(description)) if (!said.has(root(w))) said.set(root(w), w);
  const silent = have.filter(w => ![...used].some(u => u === w || (u.length >= 5 && w.length >= 5 && (u.startsWith(w) || w.startsWith(u))))).map(r => said.get(r) ?? r);
  keeps.sort((a, b) => b.on.length - a.on.length);
  return { keeps: keeps.slice(0, 12), breaks: breaks.slice(0, 12), silent: silent.slice(0, 20) };
}

/** Every block a memory cites, once: what an agent read when it was handed this memory. */
export function citedIn(m: Partial<Memory>): string[] {
  const out = new Set<string>();
  for (const p of m.principles ?? []) for (const c of p.cites) out.add(c.id);
  for (const d of m.decisions ?? []) out.add(d.cite.id);
  for (const r of m.rejected ?? []) out.add(r.cite.id);
  for (const t of m.themes ?? []) for (const c of t.cites) out.add(c.id);
  for (const s of m.palette ?? []) for (const c of s.cites) out.add(c.id);
  for (const t of m.type ?? []) for (const c of t.cites) out.add(c.id);
  for (const r of m.references ?? []) out.add(r.cite.id);
  return [...out];
}

// MARK: Saying it

/** A citation as an agent reads it: the block's short id, its date, and the person's words in quotes. */
export const citeText = (c: Cite) => `[${c.id.slice(0, 8)} · ${c.at}${c.words ? ` · “${c.words}”` : ` · ${c.title}`}]`;
const cites = (l: Cite[], most = 3) => l.slice(0, most).map(citeText).join(' ');

/** The memory as Markdown, for an agent. Quoted words are the person's; everything else is Ghast's reading of them. */
export function memoryMarkdown(m: Memory, parts: ('principles' | 'decisions' | 'rejected' | 'themes' | 'palette' | 'type' | 'references')[] = ['principles', 'decisions', 'rejected', 'themes', 'palette', 'type', 'references']): string {
  const out: string[] = [];
  out.push(`# Design memory: ${m.scope ?? 'the whole archive'}`);
  out.push(`Worked out by Ghast from ${m.blocks} block${m.blocks === 1 ? '' : 's'}, ${m.worded} with the designer’s own reasons, on ${m.built.slice(0, 10)}. No model wrote it. Every line cites the blocks it stands on as [id · date · “their words”]; quoted words are the designer’s own, the rest is Ghast’s reading of them. “Pinned” means the designer confirmed it. Build in this taste; never invent a reason that is not written here.${m.example ? '\n\nThis is an example project that came with Ghast, not the designer’s own work.' : ''}`);
  if (parts.includes('principles')) {
    out.push('## Principles');
    out.push(m.principles.length ? m.principles.map(p => `- ${p.pinned ? '(pinned) ' : ''}${p.said ? `“${p.text}”` : p.text} (${p.from === 'yours' ? 'written by the designer' : p.edited ? 'in the designer’s words' : p.basis.toLowerCase()})${p.cites.length ? ' ' + cites(p.cites) : ''}`).join('\n') : 'None yet: too few reasons have been written to see a pattern.');
  }
  if (parts.includes('decisions')) {
    out.push('## Decisions and turning points');
    out.push(m.decisions.length ? m.decisions.slice(-30).map(d => `- ${d.cite.at} ${d.pivot ? '(turning point) ' : ''}${d.title}${d.why ? `: “${d.why}”` : ''}${d.alternatives ? ` Not chosen: ${d.alternatives}` : ''} [${d.cite.id.slice(0, 8)}]`).join('\n') : 'None recorded.');
  }
  if (parts.includes('rejected')) {
    out.push('## Tried, considered and dropped');
    out.push(m.rejected.length ? m.rejected.slice(-30).map(r => `- ${r.how === 'considered' ? 'Considered, not chosen' : r.how === 'abandoned' ? 'Direction abandoned' : 'Dropped'}: ${r.what}${r.why && r.why !== r.what ? `. Why: “${r.why}”` : ''} ${citeText(r.cite)}`).join('\n') : 'Nothing recorded as dropped.');
  }
  if (parts.includes('themes') && m.themes.length) out.push('## Recurring themes\n' + m.themes.map(t => `- ${t.term} (${t.count} blocks)${t.cites.length ? ' ' + cites(t.cites, 2) : ''}`).join('\n'));
  if (parts.includes('palette') && m.palette.length) out.push('## Colour, from kept pictures\n' + m.palette.map(s => `- ${s.hex} ${cites(s.cites, 2)}`).join('\n'));
  if (parts.includes('type') && m.type.length) out.push('## Type, as named\n' + m.type.map(t => `- ${t.name}${t.liked ? '' : ' (spoken of as not right)'} ${cites(t.cites, 2)}`).join('\n'));
  if (parts.includes('references') && m.references.length) out.push('## References collected\n' + m.references.map(r => `- ${r.title}${r.host ? ` (${r.host})` : ''}${r.cite.words ? `: “${r.cite.words}”` : ''} [${r.cite.id.slice(0, 8)}]`).join('\n'));
  return out.join('\n\n') + '\n';
}

export function checkMarkdown(c: Check, description: string): string {
  const v = (x: Verdict) => `- ${x.text} (met on: ${x.on.join(', ')}) ${cites(x.cites)}`;
  return [
    `# Checked against design memory\nProposed: “${clip(description, 400)}”\nThis is a match of words against the designer’s principles and dead ends, not a judgement. Read the cited blocks before deciding.`,
    `## Breaks\n${c.breaks.length ? c.breaks.map(v).join('\n') : 'Nothing in memory speaks against it.'}`,
    `## Keeps\n${c.keeps.length ? c.keeps.map(v).join('\n') : 'Nothing in memory speaks for it.'}`,
    c.silent.length ? `## Not covered by memory\n${c.silent.join(', ')}` : '',
  ].filter(Boolean).join('\n\n') + '\n';
}

// MARK: From the private copy

/** A block's direction, commit and what it closed, as they may be read. */
function versioning(f: Record<string, unknown>): Partial<Entry> {
  const v: Record<string, unknown> = { direction: f.direction, commit: f.commit, keptAt: f.keptAt, closes: f.closes, evidence: f.evidence };
  for (const k of Object.keys(v)) if (v[k] === undefined) delete v[k];
  cleanVersioning(v);
  return v as Partial<Entry>;
}

/**
 * Entries, projects, rooms and edits from records as the service holds them. Read as data: only what an entry must
 * be to be one is taken, and a field every object answers to is never set. Used by the hosted memory API.
 */
export function fromRecords(records: { kind: string; id: string; project?: string; fields: Record<string, unknown> }[]): { entries: Entry[]; projects: ProjectMeta[]; rooms: Room[]; edits: MemoryEdits } {
  const entries: Entry[] = [], projects: ProjectMeta[] = [], rooms: (Room & { pos?: number })[] = [];
  let edits = NO_EDITS;
  const s = (v: unknown, most = 20_000) => typeof v === 'string' ? v.slice(0, most) : '';
  for (const r of records) {
    const f = r.fields ?? {};
    if (f._gone === true) continue;
    if (r.kind === 'entry') {
      if (typeof f.project !== 'string' || !f.project || typeof f.kind !== 'string') continue;
      const at = s(f.createdAt, 40);
      entries.push({
        id: String(r.id), kind: f.kind as Entry['kind'], project: f.project, createdAt: Number.isFinite(Date.parse(at)) ? at : '1970-01-01T00:00:00Z',
        title: s(f.title, 2000), body: s(f.body), rationale: s(f.rationale, 4000), alternatives: s(f.alternatives, 4000), link: s(f.link, 2000),
        tags: Array.isArray(f.tags) ? f.tags.filter((t): t is string => typeof t === 'string').slice(0, 40) : [],
        ...(typeof f.imageFile === 'string' ? { imageFile: f.imageFile } : {}), ...(typeof f.tab === 'string' ? { tab: f.tab } : {}),
        ...(f.pivot === true ? { pivot: true } : {}), ...(f.favorite === true ? { favorite: true } : {}), ...(f.neverShare === true ? { neverShare: true } : {}),
        ...(typeof f.origin === 'string' ? { origin: f.origin as Entry['origin'] } : {}), ...(typeof f.label === 'string' ? { label: f.label } : {}), ...(typeof f.windowTitle === 'string' ? { windowTitle: f.windowTitle } : {}),
        ...(Array.isArray(f.colours) ? { colours: f.colours.filter(validHex).slice(0, 8) } : {}),
        ...(f.ai && typeof f.ai === 'object' && typeof (f.ai as any).topic === 'string' ? { ai: { seen: '', topic: (f.ai as any).topic } } : {}),
        ...versioning(f),
      });
    } else if (r.kind === 'project' && typeof f.name === 'string') {
      const directions = cleanDirections(f.directions);
      projects.push({ name: f.name, ...(typeof f.about === 'string' ? { about: f.about } : {}), ...(directions.length ? { directions } : {}), ...(typeof f.direction === 'string' && directions.some(d => d.id === f.direction) ? { direction: f.direction } : {}) });
    }
    else if (r.kind === 'room' && typeof f.title === 'string' && Array.isArray(f.ids)) {
      rooms.push({ id: String(r.id), title: f.title, ids: f.ids.filter((x): x is string => typeof x === 'string'), ...(typeof f.note === 'string' ? { note: f.note } : {}),
        ...(typeof f.kind === 'string' && ROOM_KINDS.some(k => k.id === f.kind) ? { kind: f.kind as Room['kind'] } : {}), pos: Number.isInteger(f.pos) ? f.pos as number : 0 });
    } else if (r.kind === 'settings') edits = cleanEdits(f.memory);
  }
  rooms.sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0));
  return { entries, projects, rooms: rooms.map(({ pos: _p, ...r }) => r), edits };
}
