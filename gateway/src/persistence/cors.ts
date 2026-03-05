/**
 * CORS middleware for hosted mode.
 * Allows cross-origin requests from the Vercel-deployed Studio.
 */
import type { IncomingMessage, ServerResponse } from "node:http";

const parseAllowedOrigins = (): string[] => {
  const raw = process.env.ALLOWED_ORIGINS;
  if (!raw) return [];
  return raw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
};

export function handleCors(req: IncomingMessage, res: ServerResponse): boolean {
  const allowedOrigins = parseAllowedOrigins();
  if (allowedOrigins.length === 0) return false;

  const origin = req.headers.origin;
  if (!origin) return false;

  const isAllowed = allowedOrigins.includes(origin) || allowedOrigins.includes("*");
  if (!isAllowed) return false;

  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Gateway-Token");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Max-Age", "86400");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return true;
  }

  return false;
}

/**
 * WebSocket upgrade origin check for hosted mode.
 * Returns true if the origin is allowed for WS connections.
 */
export function isWsOriginAllowed(req: IncomingMessage): boolean {
  const allowedOrigins = parseAllowedOrigins();
  if (allowedOrigins.length === 0) return true;

  const origin = req.headers.origin;
  if (!origin) return true;

  return allowedOrigins.includes(origin) || allowedOrigins.includes("*");
}
