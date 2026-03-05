#!/usr/bin/env bash
set -euo pipefail

# Hosted OpenClaw Gateway - Fly.io deployment script
#
# Prerequisites:
#   1. Install flyctl: https://fly.io/docs/hands-on/install-flyctl/
#   2. Authenticate: fly auth login
#   3. Create the app: fly apps create hosted-openclaw-gateway
#   4. Create the volume: fly volumes create openclaw_data --region iad --size 10
#
# Usage:
#   ./deploy.sh                  # Deploy with existing secrets
#   ./deploy.sh --set-secrets    # Set secrets before deploying

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

if [[ "${1:-}" == "--set-secrets" ]]; then
  echo "Setting Fly.io secrets..."
  echo "Enter values when prompted (press Enter to skip):"

  read -rp "CONVEX_URL: " CONVEX_URL
  read -rp "COMPOSIO_API_KEY: " COMPOSIO_API_KEY
  read -rp "OPENCLAW_GATEWAY_TOKEN: " OPENCLAW_GATEWAY_TOKEN
  read -rp "CREDENTIAL_ENCRYPTION_KEY: " CREDENTIAL_ENCRYPTION_KEY
  read -rp "TELEGRAM_BOT_TOKEN: " TELEGRAM_BOT_TOKEN
  read -rp "ANTHROPIC_API_KEY: " ANTHROPIC_API_KEY
  read -rp "ALLOWED_ORIGINS (Vercel URL): " ALLOWED_ORIGINS

  SECRETS=""
  [[ -n "$CONVEX_URL" ]] && SECRETS+=" CONVEX_URL=$CONVEX_URL"
  [[ -n "$COMPOSIO_API_KEY" ]] && SECRETS+=" COMPOSIO_API_KEY=$COMPOSIO_API_KEY"
  [[ -n "$OPENCLAW_GATEWAY_TOKEN" ]] && SECRETS+=" OPENCLAW_GATEWAY_TOKEN=$OPENCLAW_GATEWAY_TOKEN"
  [[ -n "$CREDENTIAL_ENCRYPTION_KEY" ]] && SECRETS+=" CREDENTIAL_ENCRYPTION_KEY=$CREDENTIAL_ENCRYPTION_KEY"
  [[ -n "$TELEGRAM_BOT_TOKEN" ]] && SECRETS+=" TELEGRAM_BOT_TOKEN=$TELEGRAM_BOT_TOKEN"
  [[ -n "$ANTHROPIC_API_KEY" ]] && SECRETS+=" ANTHROPIC_API_KEY=$ANTHROPIC_API_KEY"
  [[ -n "$ALLOWED_ORIGINS" ]] && SECRETS+=" ALLOWED_ORIGINS=$ALLOWED_ORIGINS"

  if [[ -n "$SECRETS" ]]; then
    fly secrets set $SECRETS --app hosted-openclaw-gateway
  fi
fi

echo "Deploying Gateway to Fly.io..."
cd "$SCRIPT_DIR"
fly deploy --config fly.toml --dockerfile Dockerfile.hosted --app hosted-openclaw-gateway

echo "Done! Gateway is live at https://hosted-openclaw-gateway.fly.dev"
