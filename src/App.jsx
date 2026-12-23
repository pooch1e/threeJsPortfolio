/**
 * App — route table and auth guards. Restores the session on load, sets the
 * per-route document title, and lazy-loads everything the login page does not
 * need so a first visit downloads no Three.js. The pages and the transition
 * overlay have separate error boundaries, so a decoration cannot take down login.
 * /tests exists only in development.
 */
import "./App.css";
import { lazy, Suspense } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { apiClient } from "./utils/api";
import { userLoginStore } from "./store/user";

import ProtectedRoute from "./components/ProtectedRoute";
import PublicOnlyRoute from "./components/PublicOnlyRoute";
import AdminRoute from "./components/AdminRoute";
import LoadingOverlay from "./components/LoadingOverlay";
import ErrorBoundary from "./components/ErrorBoundary";
import InstantTransition from "./components/InstantTransition";
import PageError from "./components/PageError";
import { useRouteTitle } from "./hooks/useRouteTitle";

import Login from "./pages/LoginPage";

const TransitionOverlay = lazy(() => import("./components/TransitionOverlay"));
const SignUpPage = lazy(() => import("./pages/SignUpPage"));
const HiddenShaderTestPage = import.meta.env.DEV
  ? lazy(() => import("./pages/HiddenShaderTestPage"))
  : null;
const HomePage = lazy(() => import("./pages/HomePage"));
const ExperienceView = lazy(() => import("./pages/ExperienceView"));
const AdminDashboardPage = lazy(
  () => import("./pages/admin/AdminDashboardPage"),
);
const AdminUserDetailPage = lazy(
  () => import("./pages/admin/AdminUserDetailPage"),
);


function App() {
  const isAuthenticated = userLoginStore((s) => s.isAuthenticated);
  const setUsername = userLoginStore((s) => s.setUsername);
  const setUserId = userLoginStore((s) => s.setUserId);
  const setIsAdmin = userLoginStore((s) => s.setIsAdmin);
  const setLoaded = userLoginStore((s) => s.setLoaded);
  const logout = userLoginStore((s) => s.logout);

  const { pathname } = useLocation();

  useRouteTitle();

  useEffect(() => {
    apiClient("/api/me")
      .then((res) => {
        if (res && (res.name || res.username)) {
          setUsername(res.name || res.username);
          setUserId(res.id);
          setIsAdmin(res.isAdmin);
        } else {
          logout();
        }
      })
      .catch((err) => {
        console.log("Session verification failed:", err);
        logout();
      })
      .finally(() => setLoaded());
  }, [logout, setUsername, setUserId, setIsAdmin, setLoaded]);

  return (
    <>
      {isAuthenticated && (
        <ErrorBoundary fallback={<InstantTransition />}>
          <Suspense fallback={null}>
            <TransitionOverlay />
          </Suspense>
        </ErrorBoundary>
      )}
      <ErrorBoundary resetKey={pathname} fallback={<PageError />}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route
              path="/homepage"
              element={
                <Suspense fallback={<LoadingOverlay />}>
                  <HomePage />
                </Suspense>
              }
            />
            <Route
              path="/experience/:slug"
              element={
                <Suspense fallback={<LoadingOverlay />}>
                  <ExperienceView />
                </Suspense>
              }
            />
          </Route>
          <Route element={<AdminRoute />}>
            <Route
              path="/admin"
              element={
                <Suspense fallback={<LoadingOverlay />}>
                  <AdminDashboardPage />
                </Suspense>
              }
            />
            <Route
              path="/admin/users/:id"
              element={
                <Suspense fallback={<LoadingOverlay />}>
                  <AdminUserDetailPage />
                </Suspense>
              }
            />
          </Route>
          {HiddenShaderTestPage && (
            <Route
              path="/tests"
              element={
                <Suspense fallback={<LoadingOverlay />}>
                  <HiddenShaderTestPage />
                </Suspense>
              }
            />
          )}
          {/* No header/footer — redirect away if already logged in */}
          <Route element={<PublicOnlyRoute />}>
            <Route
              path="/signup"
              element={
                <Suspense fallback={<LoadingOverlay />}>
                  <SignUpPage />
                </Suspense>
              }
            />
            <Route path="/" element={<Login />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </>
  );
}

export default App;
