/**
 * Tests that the admin pages ignore responses that arrive after the admin has
 * moved on to another page of users, or to another user.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { listUsers } from "../../utils/admin/listUsers";
import { getUser } from "../../utils/admin/getUser";
import AdminDashboardPage from "./AdminDashboardPage";
import AdminUserDetailPage from "./AdminUserDetailPage";

vi.mock("../../utils/admin/listUsers", () => ({ listUsers: vi.fn() }));
vi.mock("../../utils/admin/getUser", () => ({ getUser: vi.fn() }));

describe("admin pages with slow responses", () => {
  let replies;
  let router;

  const open = (path) => {
    router = createMemoryRouter(
      [
        { path: "/admin", element: <AdminDashboardPage /> },
        { path: "/admin/users/:id", element: <AdminUserDetailPage /> },
      ],
      { initialEntries: [path] },
    );
    render(<RouterProvider router={router} />);
  };

  const user = (id, name) => ({ id, name, email: `${name}@example.com`, isAdmin: false });

  beforeEach(() => {
    replies = {};
    const reply = (key) => new Promise((resolve) => { replies[key] = resolve; });
    listUsers.mockImplementation(reply);
    getUser.mockImplementation(reply);
  });

  it("keeps showing the page of users that was asked for last", async () => {
    const page = (number, name) => ({
      users: [user(String(number), name)],
      pagination: { page: number, totalPages: 3 },
    });
    open("/admin");
    await act(async () => replies[1](page(1, "ada")));
    const next = () => screen.getByRole("button", { name: /next/i });
    await userEvent.click(next());
    await act(async () => replies[2](page(2, "bea")));
    await userEvent.click(next());
    await userEvent.click(screen.getByRole("button", { name: /prev/i }));

    await act(async () => replies[2]?.(page(2, "bea")));
    await act(async () => replies[3](page(3, "cal")));

    expect(screen.getByText("bea")).toBeInTheDocument();
    expect(screen.queryByText("cal")).not.toBeInTheDocument();
  });

  it("does not fill the form with another user's details", async () => {
    open("/admin/users/1");
    await act(async () => router.navigate("/admin/users/2"));
    await act(async () => replies[2](user("2", "bea")));
    await act(async () => replies[1](user("1", "ada")));

    expect(screen.getByLabelText("Name")).toHaveValue("bea");
  });
});
