/**
 * user store — Zustand store for the logged-in user's session state (username,
 * admin flag, auth/loading status). Kept in memory only: /api/me fills it on
 * every load, so a saved copy could only be out of date.
 */
import { create } from "zustand";

// Earlier versions saved the username here
localStorage.removeItem("user-storage");

export const userLoginStore = create((set) => ({
  userId: "",
  username: "",
  isAuthenticated: false,
  isLoading: true,
  isAdmin: false,

  setUsername: (username) => set({
    username,
    isAuthenticated: !!username
  }),

  setUserId: (userId) => set({ userId: userId || "" }),

  setIsAdmin: (isAdmin) => set({ isAdmin: !!isAdmin }),

  setLoaded: () => set({ isLoading: false }),

  logout: () => set({
    userId: "",
    username: "",
    isAuthenticated: false,
    isAdmin: false,
  }),
}));
