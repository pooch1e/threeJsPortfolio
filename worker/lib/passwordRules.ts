/**
 * The rules for a new password, shared by signup and the admin reset. Length only:
 * rules about character types push people towards predictable patterns, and bcrypt
 * ignores everything past 72 bytes, hence the maximum.
 */
import { z } from "zod";

export const passwordSchema = z
  .string("Password is required")
  .min(8, "Password must be at least 8 characters")
  .max(57, "Password must be at most 57 characters");
