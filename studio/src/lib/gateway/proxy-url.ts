/**
 * In Vercel (hosted) mode, the browser connects directly to the Gateway
 * since Vercel does not support persistent WebSocket connections.
 * In local mode, it goes through the Studio's custom Node WS proxy.
 */
const isHostedMode = (): boolean =>
  !!process.env.NEXT_PUBLIC_DEPLOY_MODE &&
  process.env.NEXT_PUBLIC_DEPLOY_MODE === "vercel";

export { isHostedMode };

export const resolveStudioProxyGatewayUrl = (): string => {
  if (isHostedMode()) {
    const directUrl = process.env.NEXT_PUBLIC_GATEWAY_WS_URL;
    if (directUrl) return directUrl;
    return "";
  }

  const protocol = window.location.protocol === "https:" ? "wss" : "ws";
  const host = window.location.host;
  return `${protocol}://${host}/api/gateway/ws`;
};

export const getDirectGatewayToken = (): string | undefined => {
  if (isHostedMode()) {
    return process.env.NEXT_PUBLIC_GATEWAY_TOKEN;
  }
  return undefined;
};

