/**
 * Convex-backed Studio settings store for hosted (Vercel) deployment.
 * Replaces the filesystem-based settings-store.ts when CONVEX_URL is set.
 */
import { convexMutation, convexQuery } from "@/lib/convex";
import {
  defaultStudioSettings,
  mergeStudioSettings,
  normalizeStudioSettings,
  type StudioSettings,
  type StudioSettingsPatch,
} from "@/lib/studio/settings";

export const loadStudioSettingsHosted = async (userId: string): Promise<StudioSettings> => {
  const result = (await convexQuery("studioSettings:get", {
    userId,
  })) as
    | {
        gatewayUrl?: string;
        gatewayToken?: string;
        focusedAgentId?: string;
        preferences?: Record<string, unknown>;
      }
    | null;

  if (!result) {
    return defaultStudioSettings();
  }

  const raw: Record<string, unknown> = {};
  if (result.gatewayUrl || result.gatewayToken) {
    raw.gateway = {
      url: result.gatewayUrl ?? "",
      token: result.gatewayToken ?? "",
    };
  }
  if (result.focusedAgentId) {
    raw.focused = { agentId: result.focusedAgentId };
  }
  if (result.preferences) {
    Object.assign(raw, result.preferences);
  }

  return normalizeStudioSettings(raw);
};

export const saveStudioSettingsHosted = async (
  userId: string,
  settings: StudioSettings
): Promise<void> => {
  await convexMutation("studioSettings:set", {
    userId,
    gatewayUrl: settings.gateway?.url,
    gatewayToken: settings.gateway?.token,
    focusedAgentId: (settings as Record<string, unknown>).focused
      ? ((settings as Record<string, unknown>).focused as { agentId?: string })?.agentId
      : undefined,
    preferences: settings,
  });
};

export const applyStudioSettingsPatchHosted = async (
  userId: string,
  patch: StudioSettingsPatch
): Promise<StudioSettings> => {
  const current = await loadStudioSettingsHosted(userId);
  const next = mergeStudioSettings(current, patch);
  await saveStudioSettingsHosted(userId, next);
  return next;
};

export const loadLocalGatewayDefaultsHosted = (): null => {
  return null;
};
