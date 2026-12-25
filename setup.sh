#!/bin/bash
# One-command Cloudflare setup. Safe to re-run.
set -e
cd "$(dirname "$0")"
node -e 'process.exit(+process.versions.node.split(".")[0]>=22?0:1)' 2>/dev/null || { echo "Install Node LTS from https://nodejs.org then re-run."; exit 1; }
npm install
npm install -D wrangler@4
npx wrangler login
id() { npx wrangler d1 list --json | node -e 'const d=JSON.parse(require("fs").readFileSync(0)).find(x=>x.name==="snehandco");if(d)console.log(d.uuid)'; }
[ -n "$(id)" ] || npx wrangler d1 create snehandco </dev/null
DB=$(id)
[ -n "$DB" ] || { echo "Database not found. Stop."; exit 1; }
DB="$DB" node -e 'const fs=require("fs"),f="wrangler.jsonc";fs.writeFileSync(f,fs.readFileSync(f,"utf8").replace(/"database_id": "[^"]*"/,`"database_id": "${process.env.DB}"`))'
npx wrangler d1 execute snehandco --remote --yes --file worker/schema.sql
npx wrangler deploy
for s in BREVO_API_KEY BREVO_FOUNDING_LIST_ID ADMIN_TOKEN; do
  echo; echo "Paste value for $s, press Enter:"
  npx wrangler secret put "$s"
done
echo; echo "Done. Open the workers.dev link shown above."
