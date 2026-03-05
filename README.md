# Hosted OpenClaw

A hosted deployment of [OpenClaw](https://github.com/openclaw/openclaw) with a modern dashboard UI, cloud persistence, and extensible integrations.

| Component | Technology | Role |
|-----------|-----------|------|
| **Gateway** | Fly.io | OpenClaw Gateway (Express + WebSocket server, Pi agent runtime, channels) |
| **Studio** | Vercel | [openclaw-studio](https://github.com/grp06/openclaw-studio) dashboard (Next.js 16, React 19) |
| **Database** | Convex | Persistent state (sessions, transcripts, config, credentials, usage) |
| **Integrations** | Composio | Slack/Discord channels + agent tools (Gmail, Calendar, GitHub, etc.) |

## Architecture

```
Browser (Studio on Vercel)
    |
    | Direct WebSocket (wss://your-gateway.fly.dev)
    |
Fly.io Gateway
    |--- Pi Agent Runtime
    |--- WhatsApp (Baileys, built-in)
    |--- Telegram (grammY, built-in)
    |--- Composio Slack/Discord (webhooks)
    |--- Composio Agent Tools (Gmail, Calendar, GitHub, etc.)
    |
Convex (persistence)
    |--- sessions, messages, config, credentials, usage, studioSettings
```

## Quick Start

### Prerequisites

- Node.js >= 22
- pnpm >= 10
- [Fly.io CLI](https://fly.io/docs/hands-on/install-flyctl/) (`flyctl`)
- [Vercel CLI](https://vercel.com/docs/cli) (`vercel`)
- A [Convex](https://convex.dev) account
- A [Composio](https://composio.dev) account (optional, for integrations)

### 1. Set up Convex

```bash
cd convex
npx convex dev
# Follow the prompts to create a new Convex project
# Note your deployment URL (https://xxx.convex.cloud)
```

### 2. Deploy the Gateway to Fly.io

```bash
cd gateway

# Create the Fly.io app and volume
fly apps create hosted-openclaw-gateway
fly volumes create openclaw_data --region iad --size 10

# Set secrets
fly secrets set \
  CONVEX_URL="https://your-deployment.convex.cloud" \
  OPENCLAW_GATEWAY_TOKEN="$(openssl rand -hex 32)" \
  ALLOWED_ORIGINS="https://your-studio.vercel.app" \
  ANTHROPIC_API_KEY="your-anthropic-key"

# Optional: Composio, Telegram
fly secrets set \
  COMPOSIO_API_KEY="your-composio-key" \
  TELEGRAM_BOT_TOKEN="your-telegram-token" \
  CREDENTIAL_ENCRYPTION_KEY="$(openssl rand -hex 32)"

# Deploy
fly deploy --config fly.toml --dockerfile Dockerfile.hosted
```

### 3. Deploy Studio to Vercel

```bash
cd studio

# Link to Vercel
vercel link

# Set environment variables in Vercel dashboard:
#   NEXT_PUBLIC_DEPLOY_MODE = vercel
#   NEXT_PUBLIC_GATEWAY_WS_URL = wss://hosted-openclaw-gateway.fly.dev
#   NEXT_PUBLIC_GATEWAY_TOKEN = <your-gateway-token>
#   CONVEX_URL = https://your-deployment.convex.cloud

# Deploy
vercel --prod
```

### 4. Connect

Open your Vercel Studio URL. The dashboard will connect directly to the Fly.io Gateway via WebSocket.

## Project Structure

```
hosted-openclaw/
  gateway/          # Fork of openclaw/openclaw (Fly.io)
    src/
      persistence/  # Convex adapter layer (replaces filesystem)
      integrations/
        composio/   # Composio tools + channel adapters
    fly.toml        # Fly.io deployment config
    Dockerfile.hosted
  studio/           # Fork of grp06/openclaw-studio (Vercel)
    src/
      lib/
        convex.ts           # Convex client
        studio/
          hosted-settings-store.ts  # Convex-backed settings
        gateway/
          proxy-url.ts      # Direct WS (hosted) or proxy (local)
    vercel.json
  convex/           # Shared Convex schema + functions
    convex/
      schema.ts
      sessions.ts
      messages.ts
      config.ts
      credentials.ts
      usage.ts
      studioSettings.ts
  package.json      # Monorepo root
  pnpm-workspace.yaml
```

## Environment Variables

### Gateway (Fly.io secrets)

| Variable | Required | Description |
|----------|----------|-------------|
| `CONVEX_URL` | Yes | Convex deployment URL |
| `OPENCLAW_GATEWAY_TOKEN` | Yes | Auth token for WebSocket connections |
| `ALLOWED_ORIGINS` | Yes | Vercel Studio URL (CORS) |
| `ANTHROPIC_API_KEY` | Yes | Anthropic API key for the agent |
| `COMPOSIO_API_KEY` | No | Composio API key for integrations |
| `COMPOSIO_TOOLKITS` | No | Comma-separated toolkit names (default: gmail,github,...) |
| `TELEGRAM_BOT_TOKEN` | No | Telegram bot token |
| `CREDENTIAL_ENCRYPTION_KEY` | Recommended | Encryption key for stored credentials |

### Studio (Vercel env vars)

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_DEPLOY_MODE` | Yes | Must be `vercel` |
| `NEXT_PUBLIC_GATEWAY_WS_URL` | Yes | Gateway WebSocket URL |
| `NEXT_PUBLIC_GATEWAY_TOKEN` | Yes | Gateway auth token |
| `CONVEX_URL` | Yes | Convex deployment URL |

## Local Development

```bash
# Terminal 1: Convex dev server
cd convex && npx convex dev

# Terminal 2: Gateway (local, no Fly.io)
cd gateway && pnpm install && pnpm gateway:watch

# Terminal 3: Studio (local, with WS proxy)
cd studio && npm install && npm run dev
```

In local mode, the Studio uses its built-in WS proxy (`server/gateway-proxy.js`) to connect to the Gateway. No CORS or direct WS configuration needed.

## License

MIT (inherits from OpenClaw and openclaw-studio)
