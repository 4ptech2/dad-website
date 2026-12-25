// Puts the secrets from GitHub's settings into a file for Cloudflare's tool, which sends them on.
// Those that aren't filled in are left out, as in cloudflare.config.ts. Used as: node scripts/secrets-file.mjs <path>
import { writeFileSync } from 'node:fs';

const names = ['TURNSTILE_SECRET_KEY', 'ACCESS_TEAM_DOMAIN', 'ACCESS_AUD', 'OWNER_NOTIFY_EMAIL'];
const filledIn = names.flatMap((name) => (process.env[name] ? [[name, process.env[name]]] : []));
writeFileSync(process.argv[2], JSON.stringify(Object.fromEntries(filledIn)), { mode: 0o600 });
