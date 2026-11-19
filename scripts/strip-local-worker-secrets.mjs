import { rm } from 'node:fs/promises'

// The Cloudflare Vite plugin copies .dev.vars into its local preview bundle.
// It is only for local development and must never enter a deploy artifact.
await rm(new URL('../dist/worker/.dev.vars', import.meta.url), { force: true })
