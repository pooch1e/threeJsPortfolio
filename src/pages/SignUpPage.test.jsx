/**
 * Tests for SignUpPage: one account per submit, however often it is clicked.
 */
import { expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { postSignup } from "../utils/postSignup";
import SignUpPage from "./SignUpPage";

vi.mock("../utils/postSignup", () => ({ postSignup: vi.fn() }));
vi.mock("../components/field/DotField", () => ({ default: () => null }));

it("submits once while a sign-up is pending", async () => {
  window.matchMedia = vi.fn(() => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  let finish;
  postSignup.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  render(<SignUpPage />, { wrapper: MemoryRouter });
  await userEvent.type(screen.getByLabelText("Username"), "ada");
  await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "long-enough");
  await userEvent.type(screen.getByLabelText("Repeat Password"), "long-enough");

  await userEvent.dblClick(screen.getByRole("button", { name: /sign up/i }));

  expect(postSignup).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: /signing up/i })).toBeDisabled();
  await act(async () => finish());
});
