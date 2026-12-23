/**
 * ErrorBoundary tests — an error is contained and cleared by a new resetKey, and
 * links keep working when the transition overlay is the part that failed.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { transitionStore } from "../store/transitionStore";
import ErrorBoundary from "./ErrorBoundary";
import InstantTransition from "./InstantTransition";
import PageError from "./PageError";

const Broken = () => {
  throw new Error("chunk missing");
};

describe("ErrorBoundary", () => {
  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it("shows the fallback and leaves siblings alone", () => {
    render(
      <>
        <p>Sibling</p>
        <ErrorBoundary fallback={<PageError />}>
          <Broken />
        </ErrorBoundary>
      </>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("This page didn’t load");
    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
    expect(screen.getByText("Sibling")).toBeInTheDocument();
  });

  it("recovers when resetKey changes", () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/a" fallback={<PageError />}>
        <Broken />
      </ErrorBoundary>,
    );
    rerender(
      <ErrorBoundary resetKey="/b" fallback={<PageError />}>
        <p>Working page</p>
      </ErrorBoundary>,
    );

    expect(screen.getByText("Working page")).toBeInTheDocument();
  });

  it("still navigates when the transition overlay has failed", async () => {
    render(
      <MemoryRouter initialEntries={["/homepage"]}>
        <ErrorBoundary fallback={<InstantTransition />}>
          <Broken />
        </ErrorBoundary>
        <Routes>
          <Route path="/homepage" element={<p>Index</p>} />
          <Route path="/experience/ascii" element={<p>Ascii</p>} />
        </Routes>
      </MemoryRouter>,
    );
    act(() => transitionStore.getState().setTargetPath("/experience/ascii"));

    expect(await screen.findByText("Ascii")).toBeInTheDocument();
    expect(transitionStore.getState().phase).toBe("idle");
  });
});
