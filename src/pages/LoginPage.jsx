/**
 * Login — username/password login form with a guest quick-login option;
 * syncs username and admin status into the user store on success.
 */
import { useForm } from "react-hook-form";
import { postLogin } from "../utils/postLogin";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { userLoginStore } from "../store/user";
import ErrorMessage from "../components/ErrorMessage";
import LoadingOverlay from "../components/LoadingOverlay";
import FieldLayout from "../layout/FieldLayout";

const inputClass =
  "rounded-md px-3 py-2 bg-[var(--color-bg)] border border-[rgb(13_22_31/0.45)] " +
  "text-base text-[var(--text-color-dark)] font-karrik focus:outline-none focus:ring-2 " +
  "focus:ring-[var(--object-alt)] focus:border-transparent transition-colors";

const GUEST_CREDENTIALS = { username: "guest", password: "Guest1234!" };

const labelClass =
  "font-offbit text-100 uppercase tracking-widest text-[var(--text-color-dark)]";

export default function Login() {
  const {
    handleSubmit,
    register,
    formState: { errors },
  } = useForm();

  const [serverError, setServerError] = useState(null);
  const [pending, setPending] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const navigate = useNavigate();

  const setUserName = userLoginStore((state) => state.setUsername);
  const setUserId = userLoginStore((state) => state.setUserId);
  const setIsAdmin = userLoginStore((state) => state.setIsAdmin);

  const signIn = async (credentials) => {
    setServerError(null);
    setPending(true);
    setShowSuccess(false);
    try {
      const data = await postLogin(credentials);
      setUserName(data.name || data.username || "");
      setUserId(data.id);
      setIsAdmin(data.isAdmin);
      setShowSuccess(true);
      setTimeout(() => navigate("/homepage"), 500);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <FieldLayout>
      <header className="flex flex-col gap-3">
        <h1 className="splash-title font-dirtyline">Experiments</h1>
        <p className="font-karrik text-200 text-[var(--text-color-dark)]">
          Interactive sketches in WebGL and WebGPU.
        </p>
      </header>
      <div className="w-full max-w-md flex flex-col gap-6">
        <button
          type="button"
          className="w-full bg-[var(--text-primary)] text-[var(--text-color-dark)] rounded-md py-3 font-offbit uppercase tracking-widest hover:bg-[var(--text-secondary)] transition-colors focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)]"
          onClick={() => signIn(GUEST_CREDENTIALS)}
          disabled={pending}
        >
          Continue as Guest
        </button>
        <div className="flex items-center gap-3 font-karrik text-sm text-[var(--text-color-dark)]">
          <span className="flex-1 border-t border-[var(--color-bg-light)]" />
          <span>or log in</span>
          <span className="flex-1 border-t border-[var(--color-bg-light)]" />
        </div>
        <form onSubmit={handleSubmit(signIn)} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="username" className={labelClass}>
              Username
            </label>
            <input
              id="username"
              type="text"
              className={inputClass}
              {...register("username", {
                required: "A username is required",
                minLength: { value: 3, message: "Min 3 characters" },
              })}
            />
            <ErrorMessage error={errors.username?.message} type="validation" />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="password" className={labelClass}>
              Password
            </label>
            <input
              id="password"
              type="password"
              {...register("password", { required: "A password is required" })}
              className={inputClass}
            />
            <ErrorMessage error={errors.password?.message} type="validation" />
          </div>
          <button
            type="submit"
            className="mt-2 border border-[var(--object-alt)] text-[var(--object-alt)] rounded-md py-3 font-offbit uppercase tracking-widest hover:bg-[var(--object-alt)] hover:text-white transition-colors focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)]"
            disabled={pending}
          >
            Login
          </button>
          <LoadingOverlay isLoading={pending} message="Signing in..." />
          {showSuccess && (
            <span className="flex justify-center mt-2 pop-in">
              <svg
                width="40"
                height="40"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--object-alt)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="feather feather-check-circle"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="var(--object-alt)"
                  strokeWidth="2.5"
                  fill="var(--color-bg-light)"
                />
                <path d="M9 12l2 2l4-4" />
              </svg>
            </span>
          )}
          <ErrorMessage error={serverError} type="api" />
        </form>
        <p className="font-karrik text-sm text-[var(--text-color-dark)]">
          No account?{" "}
          <Link to="/signup" className="text-[var(--object-alt)] underline underline-offset-4">
            Sign up
          </Link>
        </p>
      </div>
    </FieldLayout>
  );
}
