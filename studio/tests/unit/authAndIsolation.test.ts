import { afterEach, describe, expect, it, vi } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { GET as getMe } from "@/app/api/auth/me/route";
import { GET as getInstances } from "@/app/api/instances/route";
import { GET as getStudioSettings } from "@/app/api/studio/route";

describe("auth helpers", () => {
  it("hashes and verifies passwords", () => {
    const hash = hashPassword("super-secret-password");
    expect(hash).toContain(":");
    expect(verifyPassword("super-secret-password", hash)).toBe(true);
    expect(verifyPassword("wrong-password", hash)).toBe(false);
  });
});

describe("route auth guard", () => {
  const priorDeployMode = process.env.NEXT_PUBLIC_DEPLOY_MODE;
  const priorConvexUrl = process.env.CONVEX_URL;

  afterEach(() => {
    process.env.NEXT_PUBLIC_DEPLOY_MODE = priorDeployMode;
    process.env.CONVEX_URL = priorConvexUrl;
    vi.restoreAllMocks();
  });

  it("returns 401 for /api/auth/me without auth cookie", async () => {
    const response = await getMe(
      new Request("http://localhost/api/auth/me", {
        headers: {},
      })
    );
    expect(response.status).toBe(401);
  });

  it("returns 401 for /api/instances without auth cookie", async () => {
    const response = await getInstances(
      new Request("http://localhost/api/instances", {
        headers: {},
      })
    );
    expect(response.status).toBe(401);
  });

  it("returns 401 for hosted /api/studio without auth cookie", async () => {
    process.env.NEXT_PUBLIC_DEPLOY_MODE = "vercel";
    process.env.CONVEX_URL = "https://example.convex.cloud";

    const response = await getStudioSettings(
      new Request("http://localhost/api/studio", {
        headers: {},
      })
    );
    expect(response.status).toBe(401);
  });
});
