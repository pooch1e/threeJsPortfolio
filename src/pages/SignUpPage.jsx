/**
 * SignUpPage — account creation form; returns to login on success.
 */
import { useState } from "react";
import { useForm } from "react-hook-form";
import { postSignup } from "../utils/postSignup";
import { Link, useNavigate } from "react-router-dom";
import ErrorMessage from "../components/ErrorMessage";
import FieldLayout from "../layout/FieldLayout";

const inputClass =
  "rounded-md px-3 py-2 bg-[var(--color-bg)] border border-[rgb(13_22_31/0.45)] " +
  "text-base text-[var(--text-color-dark)] font-karrik focus:outline-none focus:ring-2 " +
  "focus:ring-[var(--object-alt)] focus:border-transparent transition-colors";

const labelClass =
  "font-offbit text-100 uppercase tracking-widest text-[var(--text-color-dark)]";

export default function SignUpPage() {
  const {
    handleSubmit,
    register,
    watch,
    formState: { errors, isSubmitting },
  } = useForm();

  const [serverError, setServerError] = useState(null);
  const navigate = useNavigate();

  const onSubmit = async (data) => {
    setServerError(null);
    try {
      await postSignup(data);
      navigate("/");
    } catch (err) {
      setServerError(err.message);
    }
  };

  return (
    <FieldLayout>
      <div className="w-full max-w-md flex flex-col gap-8">
        <h1 className="splash-title font-dirtyline">Sign Up</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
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
            <label htmlFor="email" className={labelClass}>
              Email
            </label>
            <input
              id="email"
              type="email"
              className={inputClass}
              {...register("email", {
                required: "An email address is required",
              })}
            />
            <ErrorMessage error={errors.email?.message} type="validation" />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="password" className={labelClass}>
              Password
            </label>
            <input
              id="password"
              type="password"
              className={inputClass}
              {...register("password", {
                required: "A new password is required",
                minLength: { value: 8, message: "Password must be at least 8 characters" },
              })}
            />
            <ErrorMessage error={errors.password?.message} type="validation" />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="confirmPassword" className={labelClass}>
              Repeat Password
            </label>
            <input
              id="confirmPassword"
              type="password"
              className={inputClass}
              {...register("confirmPassword", {
                validate: (val) => {
                  if (watch("password") !== val) {
                    return "Your passwords do not match";
                  }
                },
              })}
            />
            <ErrorMessage error={errors.confirmPassword?.message} type="user" />
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 disabled:opacity-50 bg-[var(--text-primary)] text-[var(--text-color-dark)] rounded-md py-3 font-offbit uppercase tracking-widest hover:bg-[var(--text-secondary)] transition-colors"
          >
            {isSubmitting ? "Signing up…" : "Sign Up"}
          </button>
          <ErrorMessage error={serverError} type="api" />
        </form>
        <p className="font-karrik text-sm text-[var(--text-color-dark)]">
          Already signed up?{" "}
          <Link to="/" className="text-[var(--object-alt)] underline underline-offset-4">
            Log in
          </Link>
        </p>
      </div>
    </FieldLayout>
  );
}
