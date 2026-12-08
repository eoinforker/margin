# The Ghast service

Accounts and public rooms. The app is local-first: nothing reaches this
service until someone signs in and makes a room public, and then only that
room's blocks are uploaded.

One dependency-free fetch handler (`src/app.ts`) that runs on Cloudflare
Workers with D1 and R2, and on Node with SQLite and a folder for local
development and tests.

## What it does

| | |
|---|---|
| Accounts | handle, email, password (PBKDF2-SHA256, salted). Session tokens are stored hashed. Delete your account and its rooms go with it. |
| Rooms | `PUT /api/rooms/:slug` publishes or updates one; `DELETE` takes it down. |
| Pictures | content-addressed by SHA-256, so a picture is stored once. PNG, JPEG, WebP and GIF only, 10 MB each. |
| People | follow and unfollow; `/api/following` is only who you chose. |
| Connections | a block kept from someone else's room carries where it came from, and the original counts it. |
| Pages | `/`, `/:handle` and `/:handle/:slug` are plain HTML with no scripts. |

## Run it here

    npm run service            # http://localhost:8787, data in .ghast-service
    GHAST_SERVICE=http://localhost:8787 npm start

`npm test` covers the handler; `npm run e2e:service` drives the app against it.

## Where it runs

Deployed on Cloudflare Workers at https://ghast.eoinfr7.workers.dev, with a D1
database (`ghast`) and, because R2 is not switched on for the account yet,
pictures in a Workers KV namespace (`ghast-files`). The Worker accepts either;
`wrangler.toml` says how to move to R2.

To deploy a change:

    cd service
    npx wrangler deploy

After a schema change, apply it first:

    npx wrangler d1 execute ghast --remote --file=schema.sql

The app uses this address by default; `GHAST_SERVICE` overrides it.

## Not there yet

- Email is not verified and there is no password reset (needs an email sender).
- No rate limiting on sign-up or sign-in; put Cloudflare's in front before opening it up.
- No reporting or moderation tools for public rooms.
- No comments, and no private or invite-only rooms: a room is public or it's only on your computer.
