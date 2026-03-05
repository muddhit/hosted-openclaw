#!/usr/bin/env bash
set -euo pipefail

# Hosted OpenClaw - Setup Validation Script
# Checks that all components are configured and reachable.

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

pass() { echo -e "${GREEN}[PASS]${NC} $1"; }
fail() { echo -e "${RED}[FAIL]${NC} $1"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }

echo "=== Hosted OpenClaw Setup Validation ==="
echo ""

# 1. Check project structure
echo "--- Project Structure ---"
for dir in gateway studio convex; do
  if [ -d "$dir" ]; then
    pass "$dir/ directory exists"
  else
    fail "$dir/ directory missing"
  fi
done

for file in gateway/fly.toml gateway/Dockerfile.hosted studio/vercel.json convex/convex/schema.ts; do
  if [ -f "$file" ]; then
    pass "$file exists"
  else
    fail "$file missing"
  fi
done

echo ""

# 2. Check Convex schema
echo "--- Convex Functions ---"
for fn in sessions messages config credentials usage studioSettings; do
  if [ -f "convex/convex/$fn.ts" ]; then
    pass "convex/$fn.ts exists"
  else
    fail "convex/$fn.ts missing"
  fi
done

echo ""

# 3. Check Gateway persistence adapter
echo "--- Gateway Persistence Adapter ---"
for fn in convex-client convex-session-store convex-transcript convex-config convex-credentials convex-usage cache cors index; do
  if [ -f "gateway/src/persistence/$fn.ts" ]; then
    pass "gateway/src/persistence/$fn.ts exists"
  else
    fail "gateway/src/persistence/$fn.ts missing"
  fi
done

echo ""

# 4. Check Composio integration
echo "--- Composio Integration ---"
for fn in client tool-provider webhook-handler index; do
  if [ -f "gateway/src/integrations/composio/$fn.ts" ]; then
    pass "gateway/src/integrations/composio/$fn.ts exists"
  else
    fail "gateway/src/integrations/composio/$fn.ts missing"
  fi
done

for fn in slack-adapter discord-adapter; do
  if [ -f "gateway/src/integrations/composio/channels/$fn.ts" ]; then
    pass "gateway/src/integrations/composio/channels/$fn.ts exists"
  else
    fail "gateway/src/integrations/composio/channels/$fn.ts missing"
  fi
done

echo ""

# 5. Check Studio modifications
echo "--- Studio Modifications ---"
if grep -q "NEXT_PUBLIC_DEPLOY_MODE" studio/src/lib/gateway/proxy-url.ts 2>/dev/null; then
  pass "proxy-url.ts supports hosted mode"
else
  fail "proxy-url.ts missing hosted mode support"
fi

if grep -q "getDirectGatewayToken" studio/src/lib/gateway/GatewayClient.ts 2>/dev/null; then
  pass "GatewayClient.ts supports direct WS connection"
else
  fail "GatewayClient.ts missing direct WS support"
fi

if [ -f "studio/src/lib/studio/hosted-settings-store.ts" ]; then
  pass "hosted-settings-store.ts exists"
else
  fail "hosted-settings-store.ts missing"
fi

if [ -f "studio/src/lib/convex.ts" ]; then
  pass "Studio Convex client exists"
else
  fail "Studio Convex client missing"
fi

if grep -q "isHostedMode" studio/src/app/api/studio/route.ts 2>/dev/null; then
  pass "API route supports hosted mode"
else
  fail "API route missing hosted mode support"
fi

echo ""

# 6. Check Gateway CORS
echo "--- Gateway CORS ---"
if grep -q "handleCors" gateway/src/gateway/server-http.ts 2>/dev/null; then
  pass "CORS handler integrated in server-http.ts"
else
  fail "CORS handler missing from server-http.ts"
fi

if grep -q "isWsOriginAllowed" gateway/src/gateway/server-http.ts 2>/dev/null; then
  pass "WS origin check integrated in server-http.ts"
else
  fail "WS origin check missing from server-http.ts"
fi

echo ""
echo "=== Validation Complete ==="
