import { ChildProcess, execFile, spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { DoubleTap, KEYS, gestureKeys } from '../core/gesture';
import { cleanWindowTitle } from '../core/detect';

// Everything that differs between a Mac and a Windows PC lives here:
// which app is in front, pressing copy for the designer, the double tap,
// and where the system puts its own screenshots.

export interface Front { app?: string; title?: string; url?: string; at: number }

const isMac = process.platform === 'darwin';
const isWin = process.platform === 'win32';

// MARK: The app in front

/**
 * Keeps track of the app in front, so a capture knows where it was made
 * and automatic capture only runs in design tools.
 * - Mac: `lsappinfo` (no permission needed) for the app; the window title
 *   and a browser's address are asked for only at capture time.
 * - Windows: one long-lived PowerShell that reports the foreground window.
 */
export class FrontTracker {
  current: Front = { at: 0 };
  private timer?: NodeJS.Timeout;
  private shell?: ChildProcess;
  /** Our own windows don't count as "the app in front". */
  ownName = 'Glast';
  private lastOther: Front = { at: 0 };

  start() {
    if (isMac) {
      const tick = () => execFile('/bin/sh', ['-c', 'lsappinfo info -only name "$(lsappinfo front)"'], { timeout: 2000 }, (_e, out) => {
        // "LSDisplayName"="Figma"   (older systems: "name"="Figma")
        const m = /"(?:LSDisplayName|name)"\s*=\s*"([^"]*)"/.exec(out ?? '');
        if (m) this.set({ app: m[1], at: Date.now() });
      });
      tick();
      this.timer = setInterval(tick, 3000);
    } else if (isWin) {
      this.startWindows();
    }
  }

  stop() { clearInterval(this.timer); this.shell?.kill(); }

  private set(f: Front) {
    this.current = f;
    if (f.app && f.app !== this.ownName && f.app !== 'Electron') this.lastOther = f;
  }

  /** The app the designer is working in (not Glast itself). */
  get work(): Front { return this.lastOther; }

  private startWindows() {
    const script = `
$sig = @'
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, System.Text.StringBuilder s, int n);
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
'@
Add-Type -MemberDefinition $sig -Name W -Namespace G
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
while ($true) {
  $h = [G.W]::GetForegroundWindow()
  $sb = New-Object System.Text.StringBuilder 512
  [void][G.W]::GetWindowText($h, $sb, 512)
  $procId = 0
  [void][G.W]::GetWindowThreadProcessId($h, [ref]$procId)
  $name = ''
  try { $p = Get-Process -Id $procId -ErrorAction Stop; $name = $p.ProcessName; try { $d = $p.MainModule.FileVersionInfo.FileDescription; if ($d) { $name = $d } } catch {} } catch {}
  [Console]::Out.WriteLine((@{ app = $name; title = $sb.ToString() } | ConvertTo-Json -Compress))
  Start-Sleep -Milliseconds 2500
}`;
    try {
      this.shell = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      let buf = '';
      this.shell.stdout!.on('data', (d: Buffer) => {
        buf += d.toString('utf8');
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          try {
            const j = JSON.parse(line);
            this.set({ app: friendlyWin(j.app), title: cleanWindowTitle(j.title ?? '', friendlyWin(j.app)), at: Date.now() });
          } catch { /* a partial line */ }
        }
      });
      this.shell.on('error', () => { this.shell = undefined; });
    } catch { /* no PowerShell: captures just don't know their app */ }
  }

  /**
   * The window title, and for a browser the page's address, at capture
   * time. Best effort and quick: a capture never waits long for it.
   */
  async detail(): Promise<Front> {
    const base = { ...this.work };
    if (!isMac || !base.app) return base;
    const app = base.app;
    const browsers: Record<string, string> = {
      'Safari': 'tell application "Safari" to return (URL of front document) & "\\n" & (name of front document)',
      'Google Chrome': 'tell application "Google Chrome" to return (URL of active tab of front window) & "\\n" & (title of active tab of front window)',
      'Arc': 'tell application "Arc" to return (URL of active tab of front window) & "\\n" & (title of active tab of front window)',
      'Microsoft Edge': 'tell application "Microsoft Edge" to return (URL of active tab of front window) & "\\n" & (title of active tab of front window)',
      'Brave Browser': 'tell application "Brave Browser" to return (URL of active tab of front window) & "\\n" & (title of active tab of front window)',
    };
    const script = browsers[app]
      ?? `tell application "System Events" to tell (first application process whose frontmost is true) to return "\\n" & (name of front window)`;
    const out = await run('/usr/bin/osascript', ['-e', script], 900);
    if (out) {
      const [url, title] = out.split('\n');
      if (url?.startsWith('http')) base.url = url.trim();
      if (title?.trim()) base.title = cleanWindowTitle(title.trim(), app);
    }
    return base;
  }
}

function friendlyWin(name: string): string {
  const map: Record<string, string> = { chrome: 'Google Chrome', msedge: 'Microsoft Edge', firefox: 'Firefox', Code: 'Visual Studio Code', explorer: 'File Explorer' };
  return map[name] ?? name;
}

function run(cmd: string, args: string[], timeout: number): Promise<string> {
  return new Promise(resolve => execFile(cmd, args, { timeout }, (e, out) => resolve(e ? '' : String(out).trim())));
}

// MARK: Keys

type Hook = typeof import('uiohook-napi');
let hook: Hook | null = null;
let hookRunning = false;

function loadHook(): Hook | null {
  if (hook) return hook;
  try { hook = require('uiohook-napi'); } catch { hook = null; }
  return hook;
}

/**
 * Listens for the double tap. Returns false when the keyboard can't be
 * watched (no Accessibility permission on a Mac, or the module is
 * missing): the ordinary shortcut still works.
 */
export function startDoubleTap(fire: () => void): boolean {
  const h = loadHook();
  if (!h) return false;
  if (hookRunning) return true;
  const tap = new DoubleTap(gestureKeys(process.platform), fire);
  h.uIOhook.on('keydown', e => tap.keyDown(e.keycode, Date.now()));
  h.uIOhook.on('keyup', e => tap.keyUp(e.keycode, Date.now()));
  h.uIOhook.on('mousedown', () => tap.interrupt());
  h.uIOhook.on('wheel', () => tap.interrupt());
  try { h.uIOhook.start(); hookRunning = true; return true; } catch { return false; }
}

export function stopDoubleTap() {
  if (hook && hookRunning) { try { hook.uIOhook.stop(); } catch { /* already stopped */ } hookRunning = false; }
}

export const canSendKeys = () => hookRunning;

/** Presses ⌘C / Ctrl+C (or another key with the platform's command key) in the app in front. */
export function pressWithCommand(key: 'c' | 'l', shift = false): boolean {
  const h = loadHook();
  if (!h || !hookRunning) return false;
  const K = h.UiohookKey;
  const mods: number[] = [isMac ? K.Meta : K.Ctrl];
  if (shift) mods.push(K.Shift);
  try { h.uIOhook.keyTap(key === 'c' ? K.C : K.L, mods); return true; } catch { return false; }
}

export { KEYS };

// MARK: Where the system keeps its own screenshots

export async function systemScreenshotFolders(): Promise<string[]> {
  const home = os.homedir();
  const out: string[] = [];
  if (isMac) {
    const custom = await run('/usr/bin/defaults', ['read', 'com.apple.screencapture', 'location'], 1500);
    out.push(custom ? custom.replace(/^~/, home) : path.join(home, 'Desktop'));
  } else if (isWin) {
    out.push(path.join(home, 'Pictures', 'Screenshots'), path.join(home, 'OneDrive', 'Pictures', 'Screenshots'), path.join(home, 'Videos', 'Captures'));
  } else {
    out.push(path.join(home, 'Pictures', 'Screenshots'), path.join(home, 'Pictures'));
  }
  return out.filter(p => { try { return fs.statSync(p).isDirectory(); } catch { return false; } });
}

/** A file the system screenshot tool made (on a Mac they share the Desktop with everything else). */
export function looksLikeScreenshot(name: string, dedicatedFolder: boolean): boolean {
  if (!/\.(png|jpe?g|webp|heic|mov|mp4)$/i.test(name)) return false;
  if (dedicatedFolder) return true;
  return /^(screenshot|screen shot|screen recording|cleanshot|bildschirmfoto|captura de pantalla|capture d.écran|schermafbeelding|スクリーンショット)/i.test(name);
}
