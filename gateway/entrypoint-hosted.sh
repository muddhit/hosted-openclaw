#!/bin/sh
set -e

CONFIG_FILE="${OPENCLAW_STATE_DIR:-/data}/openclaw.json"
mkdir -p "$(dirname "$CONFIG_FILE")"

node -e "
const fs = require('fs');
const p = process.argv[1];
const token = process.env.OPENCLAW_GATEWAY_TOKEN || '';
let c = {};
try { c = JSON.parse(fs.readFileSync(p, 'utf8')); } catch {}
if (!c.gateway) c.gateway = {};
if (!c.gateway.controlUi) c.gateway.controlUi = {};
c.gateway.controlUi.dangerouslyDisableDeviceAuth = true;
if (token) {
  if (!c.gateway.auth) c.gateway.auth = {};
  c.gateway.auth.token = token;
}
fs.writeFileSync(p, JSON.stringify(c, null, 2));
" "$CONFIG_FILE"

exec node dist/index.js gateway --allow-unconfigured --port 3000 --bind lan
