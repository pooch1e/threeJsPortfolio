/**
 * Origin tests — writes are accepted from FRONTEND_URL and from tools that send no
 * Origin, and refused from any other site before they take effect.
 */
import { describe, it, expect } from "vitest";
import { env } from "cloudflare:workers";
import app from "../../index";

const request = (method: string, path: string, origin?: string) =>
  app.request(path, { method, headers: origin ? { Origin: origin } : {} }, env);

describe("requireSameOrigin", () => {
  it.each(["https://evil.example", "null"])("refuses a logout sent from %s", async (origin) => {
    const res = await request("POST", "/api/logout", origin);

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Forbidden" });
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it("accepts a logout from the frontend", async () => {
    const res = await request("POST", "/api/logout", env.FRONTEND_URL);

    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(env.FRONTEND_URL);
  });

  it("accepts a write without an Origin", async () => {
    expect((await request("POST", "/api/logout")).status).toBe(200);
  });

  it("leaves reads alone", async () => {
    expect((await request("GET", "/health", "https://evil.example")).status).toBe(200);
  });
});
