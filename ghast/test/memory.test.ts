// Design memory as rules: what is learned from an archive, that every claim
// cites the blocks it stands on, the person's edits, what an agent may never
// see, checking a proposal, and reading the private copy's records as data.
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  NO_EDITS, addOwn, buildMemory, checkAgainst, citedIn, cleanEdits, fromRecords, memoryMarkdown, pin, removeOwn, reword, strike,
} from '../src/core/memory';
import { MEMORY_TOOLS, agentConfigs, callMemoryTool, narrow } from '../src/core/memorytools';
import { Entry, newEntry } from '../src/core/types';
import { GhastMCP, READS_FILE } from '../src/mcp/server';

const demo: Entry[] = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'Resources', 'Demo', 'entries.json'), 'utf8'));
const NOW = Date.parse('2026-12-08T12:00:00Z');
let n = 0;
const block = (fields: Partial<Entry>, project = 'Studio'): Entry => {
  const e = newEntry(fields.kind ?? 'capture', project, new Date(Date.parse('2026-11-01T10:00:00Z') + (n++) * 86_400_000));
  return Object.assign(e, fields);
};

describe('design memory: what is learned', () => {
  it('learns rules, patterns and recurring words from the example project, each with its blocks', () => {
    const m = buildMemory({ entries: demo, scope: 'Margin', audience: 'agent', now: NOW });
    expect(m.blocks).toBeGreaterThan(100);
    const texts = m.principles.map(p => p.text);
    // Decisions the person tagged principle are rules, in their own words.
    expect(texts).toEqual(expect.arrayContaining(['Under five seconds', 'Seamless, but intentional', 'Context for free']));
    expect(m.principles.find(p => p.text === 'Under five seconds')).toMatchObject({ from: 'rule', said: true, basis: 'Tagged principle' });
    // "too heavy", "too cute", "too loud": one principle of restraint.
    const too = m.principles.find(p => p.key === 'p:too')!;
    expect(too.text).toMatch(/^Turns work down for being too .*loud/);
    expect(too.cites.length).toBeGreaterThanOrEqual(3);
    expect(texts).toContain('Says no to spinners.');
    expect(texts).toContain('Chooses groups over folders.');
    // "agree, NOT building B" and "good not good enough" are talk, not preferences.
    expect(texts.some(t => /agree over|good over good/.test(t))).toBe(false);
    expect(m.principles.some(p => p.from === 'theme' && /capture/.test(p.text))).toBe(true);
  });

  it('cites every claim with the block’s id, date, project and the person’s own words', () => {
    const m = buildMemory({ entries: demo, scope: 'Margin', audience: 'agent', now: NOW });
    const byId = new Map(demo.map(e => [e.id, e]));
    for (const p of m.principles.filter(p => p.from !== 'yours')) {
      expect(p.cites.length).toBeGreaterThan(0);
      for (const c of p.cites) {
        const e = byId.get(c.id)!;
        expect(e).toBeTruthy();
        expect(c.at).toBe(e.createdAt.slice(0, 10));
        expect(c.project).toBe('Margin');
        // The words quoted are theirs: from their why, or a decision's text.
        if (c.words) expect((e.rationale + ' ' + e.body).replace(/\s+/g, ' ')).toContain(c.words.replace(/…$/, ''));
      }
    }
    expect(citedIn(m).every(id => byId.has(id))).toBe(true);
  });

  it('finds decisions with what else was considered, and dead ends with their reasons', () => {
    const m = buildMemory({ entries: demo, scope: 'Margin', audience: 'agent', now: NOW });
    const stars = m.decisions.find(d => d.title === 'No stars, words instead')!;
    expect(stars.alternatives).toBe('Star the important captures and filter by stars.');
    expect(stars.why).toMatch(/killed stars/);
    expect(m.rejected.some(r => r.how === 'considered' && /Star the important captures/.test(r.what))).toBe(true);
    expect(m.rejected.some(r => r.how === 'dropped' && /Scale study 4/.test(r.what) && /dead end/.test(r.why))).toBe(true);
    // Type named in their words, and whether it was spoken well of.
    expect(m.type.find(t => t.name === 'DM Mono')).toMatchObject({ liked: false });
    expect(m.references.some(r => /Are\.na/.test(r.title))).toBe(true);
  });

  it('is the same every time for the same archive, and says when the scope is an example', () => {
    const a = buildMemory({ entries: demo, scope: 'Umbrella', audience: 'agent', now: NOW, projects: [{ name: 'Umbrella', example: true }] }), b = buildMemory({ entries: [...demo].reverse(), scope: 'Umbrella', audience: 'agent', now: NOW, projects: [{ name: 'Umbrella', example: true }] });
    expect(memoryMarkdown(a)).toBe(memoryMarkdown(b));
    expect(a.example).toBe(true);
    expect(memoryMarkdown(a)).toMatch(/example project that came with Ghast/);
    // The whole archive is the person's own work only: the examples are never counted as theirs.
    expect(buildMemory({ entries: demo.map(e => ({ ...e, example: true })), scope: null, audience: 'agent', now: NOW }).blocks).toBe(0);
  });

  it('takes colours from kept pictures, each colour citing the pictures it came from', () => {
    const a = block({ imageFile: 'a.png', rationale: 'warm and quiet', colours: ['#e85d3a', '#fcfbf9'] });
    const b = block({ imageFile: 'b.png', rationale: 'same orange', colours: ['#e95f3c', '#111111'] });
    const c = block({ imageFile: 'c.png', origin: 'auto', colours: ['#00ff00'] }); // automatic, no words: not kept work
    const m = buildMemory({ entries: [a, b, c], scope: 'Studio', audience: 'self', now: NOW });
    const orange = m.palette.find(s => s.cites.length === 2)!;
    expect(orange.cites.map(x => x.id).sort()).toEqual([a.id, b.id].sort());
    expect(m.palette.some(s => s.hex === '#00ff00')).toBe(false);
  });
});

describe('design memory: the person’s edits', () => {
  const entries = [
    block({ kind: 'decision', title: 'One accent colour', body: 'Green only, in small amounts.', tags: ['principle'], alternatives: 'A full rainbow of category colours.' }),
    block({ rationale: 'too loud next to the work' }), block({ rationale: 'the border was too heavy' }),
  ];
  const base = buildMemory({ entries, scope: 'Studio', audience: 'self', now: NOW });
  const rule = base.principles.find(p => p.from === 'rule')!, too = base.principles.find(p => p.key === 'p:too')!;

  it('pins, strikes out, rewords and adds, and an agent never sees what was struck', () => {
    let e = pin(NO_EDITS, too.key);
    e = strike(e, rule.key);
    e = reword(e, too.key, 'Quiet beats loud, always.');
    e = addOwn(e, 'Type does the work before colour does.', '2026-12-01T10:00:00Z', null, 'own:abc');
    const self = buildMemory({ entries, scope: 'Studio', audience: 'self', edits: e, now: NOW });
    expect(self.principles[0]).toMatchObject({ key: 'own:abc', said: true, from: 'yours', pinned: true });
    expect(self.principles.find(p => p.key === too.key)).toMatchObject({ text: 'Quiet beats loud, always.', said: true, edited: true, pinned: true });
    expect(self.principles[self.principles.length - 1]).toMatchObject({ key: rule.key, struck: true });
    const agent = buildMemory({ entries, scope: 'Studio', audience: 'agent', edits: e, now: NOW });
    expect(agent.principles.some(p => p.key === rule.key)).toBe(false);
    expect(memoryMarkdown(agent)).toMatch(/\(pinned\) “Quiet beats loud, always\.”/);
    // Striking a pinned one unpins it; taking one's own away takes its marks too.
    expect(strike(pin(NO_EDITS, 'p:too'), 'p:too')).toMatchObject({ pinned: [], struck: ['p:too'] });
    expect(removeOwn(e, 'own:abc').pinned).not.toContain('own:abc');
    // Empty words put Ghast's sentence back.
    expect(reword(e, too.key, '  ').words[too.key]).toBeUndefined();
  });

  it('keeps only what edits may be, whatever arrived', () => {
    const dirty = { pinned: ['p:too', 5, '__proto__', '<script>'], struck: 'all', words: { 'p:too': 'x'.repeat(900), __proto__: { polluted: true }, 'bad key': 'y' }, own: [{ key: 'own:1', text: 'Mine', at: 'not a date' }, { key: 'r:x', text: 'Not own', at: '2026-01-01T00:00:00Z' }, { key: 'own:2', text: 'Kept', at: '2026-01-01T00:00:00Z', project: 'Studio' }], extra: 1 };
    const e = cleanEdits(dirty);
    expect(e.pinned).toEqual(['p:too']);
    expect(e.struck).toEqual([]);
    expect(e.words['p:too']).toHaveLength(280);
    expect(Object.keys(e.words)).toEqual(['p:too']);
    expect(({} as any).polluted).toBeUndefined();
    expect(e.own).toEqual([{ key: 'own:2', text: 'Kept', at: '2026-01-01T00:00:00Z', project: 'Studio' }]);
    expect(cleanEdits(null)).toEqual(NO_EDITS);
  });
});

describe('design memory: never share', () => {
  const secret = block({ kind: 'decision', title: 'Client codename Bluebird', body: 'Never tell anyone about Bluebird.', tags: ['principle'], neverShare: true });
  const open = block({ kind: 'decision', title: 'Plain words', body: 'Plain words over jargon.', tags: ['principle'] });

  it('leaves a block marked never share out of everything an agent is given, and tells the person how many were held back', () => {
    const agent = buildMemory({ entries: [secret, open], scope: 'Studio', audience: 'agent', now: NOW });
    expect(JSON.stringify(agent)).not.toMatch(/Bluebird|secret/i);
    expect(citedIn(agent)).not.toContain(secret.id);
    const self = buildMemory({ entries: [secret, open], scope: 'Studio', audience: 'self', now: NOW });
    expect(self.withheld).toBe(1);
    expect(self.principles.find(p => p.text.includes('Bluebird'))!.cites[0].never).toBe(true);
  });

  it('narrows to a grant: only its projects, never a block marked never share, rooms holding only what is left', () => {
    const other = block({ title: 'Elsewhere', rationale: 'private project' }, 'Other');
    const room = { id: 'r1', title: 'Rules', kind: 'guidelines' as const, ids: [secret.id, open.id, other.id] };
    const left = narrow({ entries: [secret, open, other], projects: [{ name: 'Studio' }, { name: 'Other' }], rooms: [room] }, ['Studio']);
    expect(left.entries.map(e => e.id)).toEqual([open.id]);
    expect(left.projects).toEqual([{ name: 'Studio' }]);
    expect(left.rooms[0].ids).toEqual([open.id]);
  });
});

describe('design memory: checking a proposal', () => {
  const m = buildMemory({ entries: demo, scope: 'Margin', audience: 'agent', now: NOW });
  it('says which principles a proposal breaks and which dead ends it walks back into, with citations', () => {
    const c = checkAgainst(m, 'A loud notification with a spinner, and stars to rate the captures');
    const broken = c.breaks.map(b => b.text).join('\n');
    expect(broken).toMatch(/too .*loud/);
    expect(broken).toMatch(/Says no to spinners/);
    expect(broken).toMatch(/Considered and not chosen: Star the important captures/);
    for (const b of c.breaks) expect(b.cites.length).toBeGreaterThan(0);
    // One word shared with a rule's alternatives is not enough to call the rule broken.
    expect(broken).not.toMatch(/Seamless, but intentional/);
  });
  it('says which it keeps, and what memory has nothing to say about', () => {
    const c = checkAgainst(m, 'Captured text kept as words, with groups instead of folders, and a xylophone');
    expect(c.keeps.map(k => k.text)).toEqual(expect.arrayContaining(['Chooses groups over folders.']));
    expect(c.breaks.map(k => k.text)).not.toContain('Chooses groups over folders.');
    // What the proposal itself turns down keeps the principle that turned it down.
    expect(checkAgainst(m, 'A calm loading state with no spinners').keeps.map(k => k.text)).toContain('Says no to spinners.');
    expect(c.silent).toContain('xylophone');
    expect(checkAgainst(m, '').breaks).toEqual([]);
  });
});

describe('design memory: the agent tools', () => {
  const src = { ...narrow({ entries: demo, projects: [{ name: 'Margin' }, { name: 'Umbrella' }], rooms: [] }, null), edits: {}, now: NOW, allowed: null };
  it('answers each tool, and each answer says which blocks it cited', () => {
    for (const t of MEMORY_TOOLS) {
      const args = t.name === 'why_was' ? { what: 'stars', project: 'Margin' } : t.name === 'check_against_memory' ? { description: 'a spinner', project: 'margin' } : { project: 'Margin', topic: 'timeline' };
      const a = callMemoryTool(t.name, args, src);
      expect(a.project).toBe('Margin');
      expect(a.text.length).toBeGreaterThan(20);
      // The example has no directions, so listing them cites nothing; every other tool stands on blocks.
      if (t.name !== 'list_directions') expect(a.cited.length).toBeGreaterThan(0);
    }
  });
  it('explains a block by its short id, and never makes up a reason', () => {
    const stars = demo.find(e => e.title === 'No stars, words instead')!;
    const a = callMemoryTool('why_was', { what: stars.id.slice(0, 8) }, src);
    expect(a.text).toMatch(/killed stars/);
    expect(a.cited).toEqual([stars.id]);
    const bare = demo.find(e => e.project === 'Umbrella' && !e.rationale && e.kind !== 'decision')!;
    expect(callMemoryTool('why_was', { what: bare.id }, src).text).toMatch(/wrote no reason.*Do not invent one/);
  });
  it('refuses a project outside the grant, naming only what it may read', () => {
    const narrowSrc = { ...src, ...narrow({ entries: demo, projects: [{ name: 'Margin' }, { name: 'Umbrella' }], rooms: [] }, ['Umbrella']), allowed: ['Umbrella'] };
    expect(() => callMemoryTool('get_design_memory', { project: 'Margin' }, narrowSrc)).toThrow(/no project called "Margin".*may read: Umbrella/);
    expect(callMemoryTool('get_design_memory', {}, narrowSrc).text).toMatch(/may read only: Umbrella/);
  });
});

describe('design memory: from the private copy', () => {
  it('reads records as data: tombstones, odd fields and unknown kinds are left out', () => {
    const got = fromRecords([
      { kind: 'entry', id: 'e1', fields: { kind: 'decision', project: 'Studio', createdAt: '2026-11-02T10:00:00Z', title: 'Plain words', body: 'Plain words over jargon.', tags: ['principle', 3], colours: ['#ffffff', 'red'], neverShare: true, __proto__: { x: 1 } } },
      { kind: 'entry', id: 'e2', fields: { _gone: true } },
      { kind: 'entry', id: 'e3', fields: { kind: 'note', project: 7 } },
      { kind: 'room', id: 'r1', fields: { title: 'Rules', ids: ['e1', 9], kind: 'guidelines', pos: 0 } },
      { kind: 'settings', id: 'settings', fields: { memory: { pinned: ['r:e1'], struck: ['bad key!'] } } },
      { kind: 'weird', id: 'w', fields: { title: 'x' } },
    ]);
    expect(got.entries).toHaveLength(1);
    expect(got.entries[0]).toMatchObject({ id: 'e1', tags: ['principle'], colours: ['#ffffff'], neverShare: true });
    expect(got.rooms).toEqual([{ id: 'r1', title: 'Rules', ids: ['e1'], kind: 'guidelines' }]);
    expect(got.edits.pinned).toEqual(['r:e1']);
    expect(got.edits.struck).toEqual([]);
  });
});

describe('design memory: the agent server on this computer', () => {
  const make = (agents?: { local?: boolean }) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ghast-mem-'));
    const own = demo.filter(e => e.project === 'Margin').map(e => ({ ...e }));
    const secret = { ...own[0], id: 'SECRET-1', title: 'Codename Bluebird', rationale: 'Never say Bluebird outside the studio.', kind: 'decision' as const, tags: ['principle'], neverShare: true };
    fs.writeFileSync(path.join(root, 'entries.json'), JSON.stringify([...own, secret]));
    fs.writeFileSync(path.join(root, 'settings.json'), JSON.stringify({ agents, memory: { pinned: ['p:too'] } }));
    return { root, mcp: new GhastMCP(root) };
  };
  const rpc = (mcp: any, method: string, params: any = {}) => mcp.handle({ jsonrpc: '2.0', id: 1, method, params });

  it('lists the memory tools beside the others', () => {
    const { mcp, root } = make();
    const names = rpc(mcp, 'tools/list').result.tools.map((t: any) => t.name);
    expect(names).toEqual(expect.arrayContaining(['get_context', 'get_design_memory', 'get_principles', 'get_decisions', 'get_rejected', 'why_was', 'check_against_memory']));
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('refuses the memory until the person lets agents on this computer read it, and writes the refusal down', () => {
    const { mcp, root } = make();
    const out = rpc(mcp, 'tools/call', { name: 'get_design_memory', arguments: {} }).result;
    expect(out.isError).toBe(true);
    expect(out.content[0].text).toMatch(/hasn’t let agents on this computer/);
    const reads = JSON.parse(fs.readFileSync(path.join(root, READS_FILE), 'utf8'));
    expect(reads[0]).toMatchObject({ tool: 'get_design_memory', refused: 'not allowed', ids: [] });
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('refuses every other tool too until allowed, reading nothing and filing nothing, and writes each refusal down', () => {
    const { mcp, root } = make();
    for (const [name, args] of [['list_projects', {}], ['get_context', { project: 'Margin' }], ['search_captures', { query: 'the' }], ['list_rooms', {}], ['add_note', { project: 'Margin', title: 'Filed by an agent' }]] as const) {
      const out = rpc(mcp, 'tools/call', { name, arguments: args }).result;
      expect(out.isError, name).toBe(true);
      expect(out.content[0].text).toMatch(/hasn’t let agents on this computer/);
    }
    expect(JSON.parse(fs.readFileSync(path.join(root, 'entries.json'), 'utf8')).some((e: any) => e.title === 'Filed by an agent')).toBe(false);
    const reads = JSON.parse(fs.readFileSync(path.join(root, READS_FILE), 'utf8'));
    expect(reads.map((r: any) => [r.tool, r.refused])).toEqual([['list_projects', 'not allowed'], ['get_context', 'not allowed'], ['search_captures', 'not allowed'], ['list_rooms', 'not allowed'], ['add_note', 'not allowed']]);
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('once allowed, answers with citations, honours pins, never gives a block marked never share by any tool, and records what was read', () => {
    const { mcp, root } = make({ local: true });
    rpc(mcp, 'initialize', { clientInfo: { name: 'claude-code<script>' } });
    const mem = rpc(mcp, 'tools/call', { name: 'get_design_memory', arguments: { project: 'Margin' } }).result.content[0].text;
    expect(mem).toMatch(/\(pinned\) Turns work down for being too/);
    expect(mem).toMatch(/\[[0-9A-F]{8} · 2026-10-\d\d · “/);
    const all = ['get_design_memory', 'get_principles', 'get_decisions', 'get_rejected', 'list_projects', 'recent_captures', 'get_context'].map(t => JSON.stringify(rpc(mcp, 'tools/call', { name: t, arguments: { project: 'Margin' } }))).join('')
      + JSON.stringify(rpc(mcp, 'tools/call', { name: 'search_captures', arguments: { query: 'bluebird' } }))
      + JSON.stringify(rpc(mcp, 'tools/call', { name: 'why_was', arguments: { what: 'bluebird' } }))
      + JSON.stringify(rpc(mcp, 'tools/call', { name: 'why_was', arguments: { what: 'SECRET-1' } }))
      + JSON.stringify(rpc(mcp, 'tools/call', { name: 'check_against_memory', arguments: { description: 'Bluebird codename' } }));
    expect(all).not.toMatch(/Bluebird outside|Codename Bluebird/);
    expect(rpc(mcp, 'tools/call', { name: 'get_capture', arguments: { id: 'SECRET-1' } }).result.isError).toBe(true);
    const reads = JSON.parse(fs.readFileSync(path.join(root, READS_FILE), 'utf8'));
    const first = reads.find((r: any) => r.tool === 'get_design_memory');
    expect(first).toMatchObject({ via: 'local', project: 'Margin', client: 'claude-codescript' });
    expect(first.ids.length).toBeGreaterThan(5);
    expect(JSON.stringify(reads)).not.toContain('SECRET-1');
    fs.rmSync(root, { recursive: true, force: true });
  });
});

describe('design memory: connecting an agent', () => {
  it('writes the stdio server for this computer, quoting paths with spaces', () => {
    const c = agentConfigs({ local: { command: '/Applications/Ghast.app/Contents/MacOS/Ghast', args: ['/Applications/Ghast.app/Contents/Resources/app.asar.unpacked/dist/mcp.js'], env: { ELECTRON_RUN_AS_NODE: '1', GHAST_ARCHIVE: '/Users/x/Library/Application Support/Ghast/Archive' } } });
    expect(c.claudeCode).toBe("claude mcp add ghast -e ELECTRON_RUN_AS_NODE=1 -e GHAST_ARCHIVE='/Users/x/Library/Application Support/Ghast/Archive' -- /Applications/Ghast.app/Contents/MacOS/Ghast /Applications/Ghast.app/Contents/Resources/app.asar.unpacked/dist/mcp.js");
    expect(JSON.parse(c.cursor).mcpServers.ghast.env.GHAST_ARCHIVE).toMatch(/Application Support/);
    expect(JSON.parse(c.generic).mcpServers.ghast.type).toBe('stdio');
  });
  it('writes the hosted memory with its token as a header, and nowhere else', () => {
    const c = agentConfigs({ remote: { url: 'https://ghast.example/', token: 'gmem_abc' } });
    expect(c.claudeCode).toBe("claude mcp add --transport http ghast-memory https://ghast.example/api/memory/mcp --header 'Authorization: Bearer gmem_abc'");
    expect(JSON.parse(c.cursor)).toEqual({ mcpServers: { 'ghast-memory': { url: 'https://ghast.example/api/memory/mcp', headers: { Authorization: 'Bearer gmem_abc' } } } });
    expect(c.cursor).not.toMatch(/\?token=/);
  });
});
