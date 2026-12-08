import { useEffect, useState } from 'react';
import type { Entry, ProjectMeta, Settings, ThemeBoard } from '../core/types';
import type { UpdateState } from '../core/update';
import { byName } from '../core/types';

export interface AppState {
  entries: Entry[]; projects: ProjectMeta[]; themes: Record<string, ThemeBoard>; settings: Settings;
  platform: string; gesture: string; doubleTap: boolean; shortcut: string; version: string;
  archivePath: string; screenAccess: boolean; accessibility: boolean;
  /** True while the window fills the screen: a Mac then has no traffic lights to keep clear of. */
  fullscreen?: boolean;
  account: { url: string; handle: string; name: string } | null; serviceURL: string;
  /** The service ended this computer's session; nobody here signed out. */
  sessionEnded?: boolean;
  /** Whether Ghast can know which app is in front on this computer. Quiet mode and reminders stand on it; where it can't, the reason. */
  front?: import('../core/front').FrontSupport;
  /** How a key is kept in settings.json: sealed by the system's keychain, or as typed where there is none (a Linux desktop with no keyring). */
  keeping?: 'keychain' | 'none';
  /** The private copy in the account: off, or how it stands. */
  sync?: import('../core/syncstatus').SyncStatus;
  /** Absent or mode "off" in any copy that doesn't update itself. */
  update?: UpdateState;
}

interface Bridge {
  call<T = any>(method: string, ...args: unknown[]): Promise<T>;
  on(channel: string, fn: (...args: any[]) => void): () => void;
  pathOf(file: File): string;
  dragOut(file: string): void;
}

export const ghast: Bridge = (window as any).ghast;
export const call = ghast.call;

export const media = (file?: string | null) => file ? `ghast-media://m/${encodeURIComponent(file)}` : '';

export function useAppState(): AppState | null {
  const [state, setState] = useState<AppState | null>(null);
  useEffect(() => {
    // Boards are looked up by project name; a project called "constructor" must find nothing, not Object's own.
    const take = (s: AppState) => setState(s && { ...s, themes: byName(s.themes) });
    call<AppState>('state').then(take);
    return ghast.on('state', take);
  }, []);
  return state;
}

export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
export const fmtLong = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

export function ago(iso: string): string {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 90) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 14) return `${Math.round(s / 86400)} days ago`;
  if (s < 86400 * 70) return `${Math.round(s / 604800)} weeks ago`;
  return `${Math.round(s / 2592000)} months ago`;
}
