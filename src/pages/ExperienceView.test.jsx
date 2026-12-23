/**
 * ExperienceView tests — a scene whose code cannot be downloaded shows an error
 * instead of loading forever, and an unknown scene goes back to the index.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ErrorBoundary from "../components/ErrorBoundary";
import { experienceBySlug } from "../config/experienceConfig";
import ExperienceView from "./ExperienceView";

vi.mock("./ShaderView", () => ({ default: () => null }));

const open = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <ErrorBoundary fallback={<p>Failed</p>}>
        <Routes>
          <Route path="/experience/:slug" element={<ExperienceView />} />
          <Route path="/homepage" element={<p>Index</p>} />
        </Routes>
      </ErrorBoundary>
    </MemoryRouter>,
  );

describe("ExperienceView", () => {
  afterEach(() => vi.restoreAllMocks());

  it("reports a scene that fails to download", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(experienceBySlug.ascii, "load").mockRejectedValue(new Error("chunk missing"));
    open("/experience/ascii");

    expect(await screen.findByText("Failed")).toBeInTheDocument();
  });

  it("sends an unknown scene to the index", async () => {
    open("/experience/nope");

    expect(await screen.findByText("Index")).toBeInTheDocument();
  });
});
