import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getInstance, updateInstance } from "@/lib/instances";
import { getCloudProvider } from "@/lib/providers";
import { getAuthenticatedUser } from "@/lib/auth/user";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

const FLY_API_BASE = "https://api.machines.dev";

function buildBootstrapScript(port: number): string {
  const patchScript = [
    `const fs=require("fs"), p="/data/openclaw.json";`,
    `const token=process.env.OPENCLAW_GATEWAY_TOKEN||"";`,
    `const allowedOrigins=process.env.OPENCLAW_ALLOWED_ORIGINS||"";`,
    `let c={}; try{c=JSON.parse(fs.readFileSync(p,"utf8"))}catch{}`,
    `if(!c.gateway)c.gateway={};`,
    `if(!c.gateway.controlUi)c.gateway.controlUi={};`,
    `c.gateway.controlUi.dangerouslyDisableDeviceAuth=true;`,
    `if(allowedOrigins){c.gateway.controlUi.allowedOrigins=allowedOrigins.split(",");}`,
    `if(token){if(!c.gateway.auth)c.gateway.auth={};c.gateway.auth.token=token;}`,
    `fs.mkdirSync(require("path").dirname(p),{recursive:true});`,
    `fs.writeFileSync(p,JSON.stringify(c,null,2));`,
  ].join(" ");
  return [
    `node -e '${patchScript}'`,
    `exec node dist/index.js gateway --allow-unconfigured --port ${port} --bind lan`,
  ].join(" && ");
}

export async function POST(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  try {
    const user = await getAuthenticatedUser(_request);
    if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

    const instance = await getInstance(user.userId, id);
    if (!instance) {
      return NextResponse.json({ ok: false, error: "Instance not found" }, { status: 404 });
    }

    const flyToken = process.env.FLY_API_TOKEN?.trim();
    if (!flyToken) {
      return NextResponse.json({ ok: false, error: "FLY_API_TOKEN not configured" }, { status: 500 });
    }

    const provider = getCloudProvider();

    try {
      await provider.stopInstance(instance.appName, instance.machineId);
      await provider.waitForInstanceState(instance.appName, instance.machineId, "stopped", 30);
    } catch {
      // may already be stopped
    }

    const machineRes = await fetch(
      `${FLY_API_BASE}/v1/apps/${instance.appName}/machines/${instance.machineId}`,
      { headers: { Authorization: `Bearer ${flyToken}`, "Content-Type": "application/json" } },
    );
    if (!machineRes.ok) {
      throw new Error(`Failed to get machine config: ${machineRes.status}`);
    }
    const machine = (await machineRes.json()) as { config: Record<string, unknown> };

    const updatedConfig = {
      ...machine.config,
      init: { cmd: ["sh", "-c", buildBootstrapScript(3000)] },
    };

    const updateRes = await fetch(
      `${FLY_API_BASE}/v1/apps/${instance.appName}/machines/${instance.machineId}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${flyToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ config: updatedConfig }),
      },
    );
    if (!updateRes.ok) {
      const text = await updateRes.text().catch(() => "");
      throw new Error(`Failed to update machine: ${updateRes.status} ${text}`);
    }

    await provider.waitForInstanceState(instance.appName, instance.machineId, "started", 120);
    await updateInstance(user.userId, id, { status: "started" });

    return NextResponse.json({ ok: true, message: "Instance repaired and restarted" });
  } catch (err) {
    console.error(`[POST /api/instances/${id}/repair] Error:`, err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
