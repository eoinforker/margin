// What can be taken back. Deleting and moving are quick and unasked, so
// each one leaves a way to put things as they were: a line to say what
// happened and whatever the caller needs to reverse it.

import { Entry } from './types';

export interface Done<T> { label: string; undo: T }

/** The last few things done, newest last. Old ones fall off the far end. */
export class UndoStack<T> {
  private list: Done<T>[] = [];
  constructor(readonly limit = 30) {}
  /** Remembers something done. Returns what fell off the end, if anything, so it can be let go for good. */
  push(label: string, undo: T): Done<T>[] {
    this.list.push({ label, undo });
    return this.list.length > this.limit ? this.list.splice(0, this.list.length - this.limit) : [];
  }
  pop(): Done<T> | null { return this.list.pop() ?? null; }
  peek(): Done<T> | null { return this.list[this.list.length - 1] ?? null; }
  get size() { return this.list.length; }
  clear(): Done<T>[] { return this.list.splice(0); }
}

/** Where each block is now, so a move can be taken back even when the blocks came from several projects. */
export function placesOf(entries: Entry[], ids: string[]): { id: string; project: string }[] {
  const want = new Set(ids);
  return entries.filter(e => want.has(e.id)).map(e => ({ id: e.id, project: e.project }));
}

/** Of these blocks, the ones a move to `project` would actually move. */
export const movable = (entries: Entry[], ids: string[], project: string): string[] => placesOf(entries, ids).filter(p => p.project !== project).map(p => p.id);

const n = (count: number) => count === 1 ? '1 block' : `${count} blocks`;
/** The line said after something is done. Plain, in the third person. */
export const said = {
  deleted: (count: number) => `${n(count)} deleted`,
  moved: (count: number, to: string) => `${n(count)} moved to ${to}`,
  connected: (count: number, room: string) => `${n(count)} connected to ${room}`,
  removed: (count: number, room: string) => `${n(count)} taken out of ${room}`,
  reordered: (room: string) => `${room} rearranged`,
};
