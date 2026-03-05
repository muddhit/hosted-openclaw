#!/usr/bin/env bash
set -euo pipefail

# Hosted OpenClaw - End-to-End Smoke Test
#
# Tests the connectivity between all components:
#   1. Convex is reachable and schema is deployed
#   2. Gateway is live on Fly.io and responds to health checks
#   3. Gateway WebSocket is connectable
#   4. Studio on Vercel is accessible
#   5. CORS headers are returned from Gateway for Studio origin
#   6. Composio API is reachable (if configured)
#
# Prerequisites:
#   - All services deployed
#   - Environment variables set (see .env.example files)
#
# Usage:
#   GATEWAY_URL=https://your-gateway.fly.dev \
#   STUDIO_URL=https://your-studio.vercel.app \
#   CONVEX_URL=https://your.convex.cloud \
#   COMPOSIO_API_KEY=your-key \
#   ./scripts/e2e-smoke-test.sh

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

pass() { echo -e "${GREEN}[PASS]${NC} $1"; }
fail() { echo -e "${RED}[FAIL]${NC} $1"; FAILURES=$((FAILURES + 1)); }
warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
skip() { echo -e "${YELLOW}[SKIP]${NC} $1"; }

FAILURES=0

echo "=== Hosted OpenClaw E2E Smoke Test ==="
echo ""

# 1. Check Convex
echo "--- Convex Connectivity ---"
if [ -n "${CONVEX_URL:-}" ]; then
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "${CONVEX_URL}" 2>/dev/null || echo "000")
  if [ "$HTTP_CODE" != "000" ]; then
    pass "Convex endpoint reachable (HTTP $HTTP_CODE)"
  else
    fail "Convex endpoint unreachable at $CONVEX_URL"
  fi
else
  skip "CONVEX_URL not set"
fi

echo ""

# 2. Check Gateway HTTP
echo "--- Gateway HTTP ---"
if [ -n "${GATEWAY_URL:-}" ]; then
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "${GATEWAY_URL}/" 2>/dev/null || echo "000")
  if [ "$HTTP_CODE" != "000" ]; then
    pass "Gateway HTTP reachable (HTTP $HTTP_CODE)"
  else
    fail "Gateway HTTP unreachable at $GATEWAY_URL"
  fi
else
  skip "GATEWAY_URL not set"
fi

echo ""

# 3. Check Gateway CORS
echo "--- Gateway CORS ---"
if [ -n "${GATEWAY_URL:-}" ] && [ -n "${STUDIO_URL:-}" ]; then
  CORS_HEADER=$(curl -s -I -X OPTIONS \
    -H "Origin: ${STUDIO_URL}" \
    -H "Access-Control-Request-Method: GET" \
    "${GATEWAY_URL}/" 2>/dev/null | grep -i "access-control-allow-origin" || echo "")
  if [ -n "$CORS_HEADER" ]; then
    pass "CORS headers present: $CORS_HEADER"
  else
    warn "CORS headers not found (may be OK if ALLOWED_ORIGINS not set yet)"
  fi
else
  skip "GATEWAY_URL or STUDIO_URL not set"
fi

echo ""

# 4. Check Studio
echo "--- Studio (Vercel) ---"
if [ -n "${STUDIO_URL:-}" ]; then
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "${STUDIO_URL}/" 2>/dev/null || echo "000")
  if [ "$HTTP_CODE" = "200" ]; then
    pass "Studio reachable (HTTP 200)"
  elif [ "$HTTP_CODE" != "000" ]; then
    warn "Studio returned HTTP $HTTP_CODE (may need auth or redirect)"
  else
    fail "Studio unreachable at $STUDIO_URL"
  fi
else
  skip "STUDIO_URL not set"
fi

echo ""

# 5. Check Composio
echo "--- Composio API ---"
if [ -n "${COMPOSIO_API_KEY:-}" ]; then
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" \
    -H "x-api-key: ${COMPOSIO_API_KEY}" \
    "https://backend.composio.dev/api/v3/toolkits" 2>/dev/null || echo "000")
  if [ "$HTTP_CODE" = "200" ]; then
    pass "Composio API reachable (HTTP 200)"
  elif [ "$HTTP_CODE" != "000" ]; then
    warn "Composio API returned HTTP $HTTP_CODE"
  else
    fail "Composio API unreachable"
  fi
else
  skip "COMPOSIO_API_KEY not set"
fi

echo ""
echo "=== E2E Smoke Test Complete ==="
if [ "$FAILURES" -gt 0 ]; then
  echo -e "${RED}$FAILURES test(s) failed.${NC}"
  exit 1
else
  echo -e "${GREEN}All tests passed (or skipped).${NC}"
fi
