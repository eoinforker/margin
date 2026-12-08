# Security

Ghast keeps a designer's working material: screenshots of unreleased work,
notes, links, sometimes API keys. It lives on their computer and, if they
sign in, privately in their account.
This page says how to report a problem, where the lines are drawn, and what
is knowingly left open.

## Reporting a problem

Please report privately, not in a public issue.

- On GitHub: the repository's **Security** tab → **Report a vulnerability**.
  (Whoever runs the repository has to switch on private vulnerability
  reporting under Settings → Code security for that button to appear. No
  security contact address has been set up yet; until one is, this is the
  only private route.)
- Say what you did, what happened, and what you expected. A request and its
  answer, or a short script, is worth more than a description.
- Please don't test against other people's accounts or rooms on the hosted
  service. `npm run service` in `ghast/` runs the whole service on your own
  computer with nothing shared.

There is no bounty. You will get an answer, and credit in the changelog if
you want it.

Supported: the newest release of Ghast and the service as deployed from
`main`. The original Swift app, Margin (`Sources/`), is kept as a reference
and is not maintained here.

## What Ghast promises

1. **Local-first.** The archive is a folder of plain files on the person's
   computer. Nothing in it is sent anywhere unless they do one of the things
   listed under "What leaves the computer" in
   [ghast/docs/ARCHITECTURE.md](ghast/docs/ARCHITECTURE.md). Without an
   account, nothing is sent at all.
2. **Private by default.** Signing in keeps a private copy of the archive
   in the account, and says so first. Only that account's session can read
   it. A project kept on one computer only is never sent. Nothing is seen
   by anyone else unless it is shared, and sharing a room or project
   shares that room or project and nothing else. The threat model, and
   what this does not protect against, is in
   [ghast/SECURITY.md](ghast/SECURITY.md).
3. **The why is the person's own.** No part of the system writes a reason on
   someone's behalf, including the agent server and any model.

A bug that breaks one of these is a security bug, whatever else it is.

## Trust boundaries

### 1. The window and the main process

The interface runs in Electron windows with context isolation on and Node
off. The only bridge is `ghast/src/preload/preload.ts`: one `call(method,
…args)` into a fixed table of handlers in `ghast/src/main/main.ts`, a short
list of channels it may listen to, and two helpers for dragging files.

- The windows load one local file. A Content-Security-Policy allows scripts
  from the app only; pictures come through the app's own `ghast-media:`
  scheme, never straight from the network.
- New windows are refused; `http(s)` links open in the system browser.
- **The window is trusted, within limits.** The handler table can read and
  write the archive and save settings. It answers only the top frame of
  Ghast's own page. It will not hand over or replace the account's session,
  show a saved key, open a path that isn't one of Ghast's own folders, or
  accept a service address that would send a password unencrypted (plain
  `http://` is allowed only to this computer). The main defence is still
  that nothing from outside can run script in the window.
  Text from outside (a public room's titles and reasons, a page title, a
  commit message) is rendered as text by React and is never HTML.

### 2. The app and things from outside

Untrusted input reaches the app from: a public room someone else published
(browsed in People, or kept), a `ghast://` link, a page being previewed
after its link was captured, a file dropped or imported, a Margin archive
being brought in, git history, Figma's API, and the service itself (whose
address can be changed).

- `ghast://` accepts exactly `ghast://room/<handle>/<slug>` and
  `ghast://person/<handle>`, with the service's own rules for both names.
  Everything else is dropped (`ghast/src/core/update.ts`, tested).
- A page preview loads in a separate, sandboxed, hidden window with its own
  storage and no bridge to the app.
- An imported HTML file is shown in a sandboxed frame with scripts but
  without the app's origin.
- git is run with a fixed argument list on a folder the person chose in a
  dialog; nothing from a remote room or a link reaches a command line.
- Pictures are named by Ghast, and read back by file name only from the
  archive's own `images/` folder (`Archive.mediaPath`).
- A block kept from someone else's room is read as data: text is cut to
  length, a link must be a web address, the picture must be named by its
  hash, be one of the four picture types and weigh no more than a picture
  does. Pictures from the service are passed to a window only as pictures.
- Bringing in a Margin archive, a handoff and a telling use only the file
  name of each picture, never a path from the data.
- Pages Ghast writes to disk (a shared room, a telling) escape all text and
  make links only of `http(s)` addresses.

### 3. The agent server (MCP)

`ghast/src/mcp/server.ts` speaks MCP over stdio to an agent the person
configured themselves. It opens no port. It can read the whole archive and
add a note; it cannot change or delete what is there, and what it adds is
marked as from an agent.

Two things to know:

- **An agent reads what you kept.** Text captured from a web page, or a
  block kept from a stranger's public room, becomes part of the context an
  agent is given. That text can contain instructions aimed at the agent.
  Ghast marks which lines are the designer's own reasons; it cannot make an
  agent ignore the rest.
- A note's link is kept only if it is a web address.
- **The design memory** (six more tools, `ghast/src/core/memorytools.ts`)
  answers only while the person has switched *Agents on this computer* on,
  in Ghast; each read, refused or not, is written to `agent-reads.json`
  beside the archive with the blocks' ids, never their words. A block the
  person marked never share is left out of every tool, old and new. The
  switch is a statement of the person's wish, not a lock: any program
  running as the person can read the archive's files directly.
- The same memory is served from the account to cloud agents with memory
  tokens; that side is in `ghast/SECURITY.md`, "Design memory for agents".

### 4. The service

`ghast/service` is one fetch handler on Cloudflare Workers. Everything that
reaches it is untrusted.

- **Passwords** are PBKDF2-SHA256, salted, 100,000 rounds (the most Workers
  allows). **Session tokens** and one-time email links are 256 random bits,
  stored only as SHA-256 hashes. The desktop app sends its session as a
  bearer header, which no other site can make a browser send. Ghast in a
  browser (`/app`) holds it in a `__Host-` cookie, HttpOnly, Secure and
  SameSite=Strict, so no script in the page can read it; every request that
  changes something must also carry a second value derived from the
  session that only the app's own page is told, and come from this site as
  far as the browser says (`Sec-Fetch-Site`, or the Origin where that is
  missing). A request with a bearer token is never read for a cookie.
  Sessions end ninety days after last use; a password change or reset ends
  all of them.
- **Sign-in** answers the same, and does the same work, for a wrong password
  and for no such account. **Forgot password** answers the same either way, and
  on Workers does its lookup after answering.
- **Limits** on sign-up, sign-in (per address and per account), uploads,
  publishing, password emails, reports and admin guesses, counted in the
  database. An address locked out of admin guessing stays out even with the
  right secret until the window ends.
- **The private archive** (`/api/sync`) answers only the session it belongs
  to. See [ghast/SECURITY.md](ghast/SECURITY.md).
- **Published uploads** are pictures only, 10 MB each. The type is read from the
  bytes, not from what the upload says. They are addressed by their
  SHA-256, served with `nosniff` and a sandboxing policy, and never as HTML.
  Bodies are read as a stream and dropped at the limit.
- **Pages** are plain HTML with no scripts under
  `default-src 'none'`; every value is escaped; outside links are `http(s)`
  only and `rel="nofollow noopener"`. Pages with a form are never cached and
  send no referrer. The one place with a script is the app itself at
  `/app`, which may load only its own files and talk only to this address,
  and is framed by nothing.
- **Admin** endpoints need `ADMIN_SECRET` and do not exist without it.
- **Email** text contains nothing an account's maker typed.
- All SQL is parameterised.

### 5. Releases

- `.github/workflows/ghast-release.yml` runs only for a version tag or by
  hand. It never runs for a pull request, and only its last job can write
  to the repository; that job drafts a release and never publishes one.
- Signing secrets are passed only to the runner that signs with them, in
  one step. Checkouts leave no token behind. The job that signs installs
  from the lockfile without a shared cache.
- The app updates only from this repository's GitHub releases. On Mac and
  Windows it replaces itself only when the build was signed; an unsigned
  build only says a newer one exists.

Worth doing in the repository's settings, since a workflow can't do it for
itself: protect `v*` tags so only maintainers can push them, and put the
signing secrets in an environment with required reviewers. Actions are
referenced by version tag (`actions/checkout@v4`), not pinned to a commit.

## Knowingly left open

These are decisions or unfinished work, not surprises.

**The service**

- Sign-up says when an email address already has an account. Without a
  working email sender there is no other way to tell the person. Sign-up is
  limited to ten an hour per address.
- With email off (the current state), addresses are unconfirmed, so someone
  can make an account with an address that isn't theirs, and a forgotten
  password can't be recovered.
- Ten wrong passwords lock sign-in for a handle for up to fifteen minutes,
  from anywhere. Someone can do that to a handle they know, on purpose.
- Deleting an account needs only a signed-in session, not the password.
- Anyone can keep a block and publish it in a room of their own, and that
  room is then listed under "Connections" on the original block's page. A
  room named to advertise something can ride there until it is reported.
- A confirmation link confirms on GET, so a mail scanner that opens links
  confirms the address.
- Platform logs (Workers Logs) may record full request addresses, including
  the one-time token in a `/verify` or `/reset` link. The service's own log
  line leaves the query out. Reset links work once, for an hour.
- Callers' addresses are stored and logged as short unsalted hashes:
  pseudonymous, not anonymous.
- Off Cloudflare, the caller's address is taken from `X-Forwarded-For`,
  which a caller can forge, and links in emails fall back to the request's
  `Host`. Set `PUBLIC_URL` and put a trusted proxy in front.
- A picture already in someone's browser stays cached after a takedown.
- A profile can carry four figures about the whole archive and its
  keepsakes, but only once its owner switches each on. When someone keeps
  a block and publishes it with a why of their own, that why is shown once
  to the block's owner, unmoderated (280 characters at most, real public
  blocks only, once per room and block). There is no way to block or mute
  a person; the room can be reported.

**The app**

- The windows run with `sandbox: false`. The handler table answers only
  the top frame of Ghast's own page, and a window cannot be navigated
  anywhere else, but the preload script still has Node's reach.
- `openExternal` also allows `figma:`, `claude:`, `cursor:` and `vscode:`
  addresses, for links back to the real thing. A block kept from someone
  else's room keeps only `http(s)` links.
- The AI key, the Figma token and the service token are stored in
  `settings.json` sealed by the system keychain (Electron's `safeStorage`),
  and values an older version left as plain text are sealed the first time
  they are read. Where there is no keychain (a Linux desktop with no
  keyring) they stay as typed: anyone who can read the file can read them.
  Ghast does not ask `safeStorage` for its fixed-key fallback there, which
  would only look like protection. Settings says which of the two is true.
  None is sent to the windows: they are told only that one is held.
- An imported HTML file can load anything from the network when shown,
  because the `ghast-media:` scheme is exempt from the window's policy.
- Deleting an account from the app asks for the handle to be typed, not
  the password.

**Builds**

- Releases are unsigned until signing secrets are added, so macOS and
  Windows warn when opening them, and they cannot update themselves.
