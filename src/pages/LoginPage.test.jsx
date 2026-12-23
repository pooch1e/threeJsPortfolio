/**
 * LoginPage tests — guest and form sign-in fill the user store, leave the
 * redirect to the route guard, and show the server's error on failure.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PublicOnlyRoute from "../components/PublicOnlyRoute";
import { userLoginStore } from "../store/user";
import { postLogin } from "../utils/postLogin";
import LoginPage from "./LoginPage";

vi.mock("../utils/postLogin", () => ({ postLogin: vi.fn() }));
vi.mock("../components/field/DotField", () => ({ default: () => null }));

const renderSplash = () =>
  render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/" element={<LoginPage />} />
        </Route>
        <Route path="/homepage" element={<p>Index</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("LoginPage", () => {
  beforeEach(() => {
    window.matchMedia = vi.fn(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    postLogin.mockReset();
    userLoginStore.getState().logout();
    userLoginStore.getState().setLoaded();
  });

  it("signs a guest in and schedules no later navigation", async () => {
    const timers = vi.spyOn(globalThis, "setTimeout");
    postLogin.mockResolvedValue({ id: "1", username: "guest", isAdmin: false });
    renderSplash();
    await userEvent.click(screen.getByRole("button", { name: /continue as guest/i }));

    expect(await screen.findByText("Index")).toBeInTheDocument();
    expect(userLoginStore.getState()).toMatchObject({ username: "guest", userId: "1", isAdmin: false });
    expect(timers.mock.calls.filter(([, delay]) => delay === 500)).toEqual([]);
    timers.mockRestore();
  });

  it("submits the typed credentials", async () => {
    postLogin.mockResolvedValue({ id: "2", username: "ada", isAdmin: true });
    renderSplash();
    await userEvent.type(screen.getByLabelText(/username/i), "ada");
    await userEvent.type(screen.getByLabelText(/password/i), "secret-pass");
    await userEvent.click(screen.getByRole("button", { name: /^login$/i }));

    await waitFor(() =>
      expect(postLogin).toHaveBeenCalledWith({ username: "ada", password: "secret-pass" }),
    );
    expect(userLoginStore.getState().isAdmin).toBe(true);
  });

  it("shows the server's message and stays put when sign-in fails", async () => {
    postLogin.mockRejectedValue(new Error("Invalid credentials"));
    renderSplash();
    await userEvent.click(screen.getByRole("button", { name: /continue as guest/i }));

    expect(await screen.findByText("Invalid credentials")).toBeInTheDocument();
    expect(screen.queryByText("Index")).not.toBeInTheDocument();
  });
});
