/**
 * User schemas (zod) — id param, pagination query, admin update body, password reset body.
 */
import { z } from "zod";
import { passwordSchema } from "../../lib/passwordRules";

const userIdParamSchema = z.object({
  id: z.uuid({ message: "Id must be a valid uuid" }),
});

const listUsersQuerySchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
});

const updateUserSchema = z.object({
  name: z.string().min(1).max(50).nullish(),
  email: z.email().max(57).nullish(),
  isAdmin: z.boolean().nullish(),
});

const passwordResetSchema = z.object({
  password: passwordSchema,
});

type UpdateUserBody = z.infer<typeof updateUserSchema>;

export { userIdParamSchema, listUsersQuerySchema, updateUserSchema, passwordResetSchema };
export type { UpdateUserBody };
