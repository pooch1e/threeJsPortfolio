/**
 * Auth request schemas (zod) — signup and login bodies. The messages are shown to
 * users as they are, so each one says what to fix.
 */

import { z } from "zod";
import { passwordSchema } from "../../lib/passwordRules";

// Sign up request
const signUpSchema = z.object({
  email: z.email("Enter a valid email address").max(57, "Email must be at most 57 characters"),
  username: z
    .string("Username is required")
    .min(1, "Username is required")
    .max(20, "Username must be at most 20 characters"),
  password: passwordSchema,
});

export type SignUpProps = z.infer<typeof signUpSchema>;

export type createUserProps = {
  username: string;
  email: string;
  passwordHash: string;
};

const loginSchema = z.object({
  username: z
    .string("Username is required")
    .min(1, "Username is required")
    .max(20, "Username must be at most 20 characters"),
  password: z
    .string("Password is required")
    .min(1, "Password is required")
    .max(57, "Password must be at most 57 characters"),
});

export { signUpSchema, loginSchema };
