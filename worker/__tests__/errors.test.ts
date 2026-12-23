/**
 * Error handling tests — the shared error types and the app.onError mapping in index.ts.
 */
import { describe, it, expect } from "vitest";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import app from "../index";
import {
  AppError,
  DuplicateFoundError,
  InvalidCredentialsError,
  UserNotFoundError,
} from "../lib/errors";

describe("shared errors", () => {
  it.each([
    [new UserNotFoundError(), 404, "UserNotFoundError", "User not found"],
    [new DuplicateFoundError("An account with this email already exists"), 409, "DuplicateFoundError", "An account with this email already exists"],
    [new InvalidCredentialsError(), 401, "InvalidCredentialsError", "Invalid credentials"],
  ])("%o carries status %i, name %s and message %s", (error, status, name, message) => {
    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(Error);
    expect(error.status).toBe(status);
    expect(error.name).toBe(name);
    expect(error.message).toBe(message);
  });

  it("keeps the original error as the cause", () => {
    const cause = new Error("root");

    expect(new AppError("wrapped", 500, { cause }).cause).toBe(cause);
  });
});

describe("app.onError", () => {
  it("maps the AppError thrown by requireAuth to a JSON 401 instead of a 500", async () => {
    const ctx = createExecutionContext();

    const res = await app.request("/api/admin/anything", {}, env, ctx);
    await waitOnExecutionContext(ctx);

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });

  it.each([
    ["a short password", "/api/signup", { username: "ada", email: "ada@example.com", password: "short" }, "Password must be at least 8 characters"],
    ["an invalid email", "/api/signup", { username: "ada", email: "nope", password: "password123" }, "Enter a valid email address"],
    ["a missing username", "/api/login", { password: "password123" }, "Username is required"],
  ])("answers %s with a message the page can show", async (_label, path, body, message) => {
    const res = await postJson(path, JSON.stringify(body));

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: message });
  });

  it("answers malformed JSON with a JSON 400", async () => {
    const res = await postJson("/api/login", "{not json");

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Malformed JSON in request body" });
  });

  it("answers an unknown path with a JSON 404", async () => {
    const res = await app.request("/nowhere", {}, env);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not found" });
  });
});

function postJson(path: string, body: string) {
  return app.request(path, { method: "POST", headers: { "Content-Type": "application/json" }, body }, env);
}
