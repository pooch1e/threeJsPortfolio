/**
 * AdminUserTable tests — the delete action works on other users and is
 * disabled on the signed-in admin's own row.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { userLoginStore } from "../../store/user";
import AdminUserTable from "./AdminUserTable";

const users = [
  { id: "me", name: "Root", email: "root@example.com", isAdmin: true },
  { id: "other", name: "Ada", email: "ada@example.com", isAdmin: false },
];

describe("AdminUserTable", () => {
  beforeEach(() => userLoginStore.getState().setUserId("me"));

  it("offers deletion only for other users", async () => {
    const onDelete = vi.fn();
    render(
      <MemoryRouter>
        <AdminUserTable users={users} loading={false} onDelete={onDelete} />
      </MemoryRouter>,
    );
    const [ownDelete, otherDelete] = screen.getAllByRole("button", { name: "Delete" });

    expect(ownDelete).toBeDisabled();
    await userEvent.click(otherDelete);
    expect(onDelete).toHaveBeenCalledExactlyOnceWith(users[1]);
  });
});
