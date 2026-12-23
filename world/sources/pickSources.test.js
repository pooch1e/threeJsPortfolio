/**
 * Tests for pickSources: order, unknown names and the manifest's own integrity.
 */
import { describe, expect, it } from "vitest";
import { pickSources } from "./pickSources";
import { sources } from "./sources";

describe("pickSources", () => {
  it("returns the named sources", () => {
    expect(pickSources("ratModel", "foxModel").map(({ name }) => name)).toEqual(["ratModel", "foxModel"]);
  });

  it("throws on a name that is not in the manifest", () => {
    expect(() => pickSources("foxModle")).toThrow('No asset named "foxModle"');
  });

  it("has a unique name for every source", () => {
    expect(new Set(sources.map(({ name }) => name)).size).toBe(sources.length);
  });
});
