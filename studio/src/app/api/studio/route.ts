import { NextResponse } from "next/server";

import { type StudioSettingsPatch } from "@/lib/studio/settings";
import {
  applyStudioSettingsPatch,
  loadLocalGatewayDefaults,
  loadStudioSettings,
} from "@/lib/studio/settings-store";
import { isHostedMode } from "@/lib/convex";
import {
  loadStudioSettingsHosted,
  applyStudioSettingsPatchHosted,
  loadLocalGatewayDefaultsHosted,
} from "@/lib/studio/hosted-settings-store";
import { getAuthenticatedUser } from "@/lib/auth/user";

export const runtime = "nodejs";

const isPatch = (value: unknown): value is StudioSettingsPatch =>
  Boolean(value && typeof value === "object");

export async function GET(request?: Request) {
  try {
    if (isHostedMode()) {
      if (!request) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const user = await getAuthenticatedUser(request);
      if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      const settings = await loadStudioSettingsHosted(user.userId);
      return NextResponse.json({ settings, localGatewayDefaults: loadLocalGatewayDefaultsHosted() });
    }
    const settings = loadStudioSettings();
    const localGatewayDefaults = loadLocalGatewayDefaults();
    return NextResponse.json({ settings, localGatewayDefaults });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load studio settings.";
    console.error(message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as unknown;
    if (!isPatch(body)) {
      return NextResponse.json({ error: "Invalid settings payload." }, { status: 400 });
    }
    if (isHostedMode()) {
      const user = await getAuthenticatedUser(request);
      if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      const settings = await applyStudioSettingsPatchHosted(user.userId, body);
      return NextResponse.json({ settings });
    }
    const settings = applyStudioSettingsPatch(body);
    return NextResponse.json({ settings });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save studio settings.";
    console.error(message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
