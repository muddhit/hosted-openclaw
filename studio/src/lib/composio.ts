import { Composio } from "@composio/core";

let _client: InstanceType<typeof Composio> | null = null;

export function getComposioClient(): InstanceType<typeof Composio> {
  if (!_client) {
    const apiKey = process.env.COMPOSIO_API_KEY?.trim();
    if (!apiKey) throw new Error("COMPOSIO_API_KEY is not configured");
    _client = new Composio({ apiKey });
  }
  return _client;
}

export function isComposioConfigured(): boolean {
  return !!process.env.COMPOSIO_API_KEY?.trim();
}
