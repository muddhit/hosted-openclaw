#!/usr/bin/env bash
set -euo pipefail

# Hosted OpenClaw Studio - Vercel deployment script
#
# Prerequisites:
#   1. Install Vercel CLI: npm i -g vercel
#   2. Authenticate: vercel login
#   3. Link project: vercel link
#
# Environment variables (set in Vercel dashboard):
#   NEXT_PUBLIC_DEPLOY_MODE=vercel
#   NEXT_PUBLIC_GATEWAY_WS_URL=wss://hosted-openclaw-gateway.fly.dev
#   NEXT_PUBLIC_GATEWAY_TOKEN=your-gateway-token
#   CONVEX_URL=https://your-deployment.convex.cloud

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

echo "Deploying Studio to Vercel..."
vercel --prod

echo "Done! Studio is deployed to Vercel."
echo ""
echo "Required environment variables (set in Vercel dashboard):"
echo "  NEXT_PUBLIC_DEPLOY_MODE=vercel"
echo "  NEXT_PUBLIC_GATEWAY_WS_URL=wss://hosted-openclaw-gateway.fly.dev"
echo "  NEXT_PUBLIC_GATEWAY_TOKEN=<your-gateway-token>"
echo "  CONVEX_URL=<your-convex-deployment-url>"
