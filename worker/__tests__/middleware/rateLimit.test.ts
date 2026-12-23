/**
 * Rate limit tests — login and signup answer 429 once a limiter refuses, before any
 * password is checked, and each limiter is keyed so one visitor cannot block another.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { env } from "cloudflare:workers";
import app from "../../index";
import { clearUsers, countRows } from "../setup/db";

const REFUSED = { error: "Too many attempts. Try again in a minute." };

function fakeLimiter(limit = Infinity) {
  const counts = new Map<string, number>();
  return {
    keys: () => [...counts.keys()],
    limit: async ({ key }: { key: string }) => {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return { success: counts.get(key)! <= limit };
    },
  };
}

function post(path: string, body: unknown, limiters: object, ip = "203.0.113.1") {
  return app.request(
    path,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "cf-connecting-ip": ip },
      body: typeof body === "string" ? body : JSON.stringify(body),
    },
    { ...env, ...limiters },
  );
}

describe("auth rate limits", () => {
  beforeEach(clearUsers);

  it("refuses login attempts on one account past the limit", async () => {
    const limiters = { AUTH_ACCOUNT_LIMITER: fakeLimiter(2) };
    const attempt = () => post("/api/login", { username: "guest", password: "wrong" }, limiters);

    expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(401);
    const refused = await attempt();

    expect(refused.status).toBe(429);
    expect(await refused.json()).toEqual(REFUSED);
  });

  it("does not let one address lock another out of the same account", async () => {
    const limiters = { AUTH_ACCOUNT_LIMITER: fakeLimiter(1) };
    const body = { username: "guest", password: "wrong" };
    await post("/api/login", body, limiters, "203.0.113.1");

    expect((await post("/api/login", body, limiters, "203.0.113.1")).status).toBe(429);
    expect((await post("/api/login", body, limiters, "203.0.113.2")).status).toBe(401);
  });

  it("bounds one address across many usernames", async () => {
    const limiters = { AUTH_IP_LIMITER: fakeLimiter(1) };
    await post("/api/login", { username: "ada", password: "wrong" }, limiters);

    expect((await post("/api/login", { username: "bob", password: "wrong" }, limiters)).status).toBe(429);
  });

  it("refuses signup past the address limit without creating a user", async () => {
    const res = await post(
      "/api/signup",
      { username: "ada", email: "ada@example.com", password: "password123" },
      { AUTH_IP_LIMITER: fakeLimiter(0) },
    );

    expect(res.status).toBe(429);
    expect(await countRows()).toBe(0);
  });

  it("still answers 400 to a malformed login body", async () => {
    const accounts = fakeLimiter();

    expect((await post("/api/login", "{not json", { AUTH_ACCOUNT_LIMITER: accounts })).status).toBe(400);
    expect(accounts.keys()).toEqual([]);
  });

  it("does not limit other routes", async () => {
    const res = await post("/api/logout", {}, { AUTH_IP_LIMITER: fakeLimiter(0) });

    expect(res.status).toBe(200);
  });
});
