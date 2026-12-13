import { z } from "zod";

const email = z.string().trim().email("Enter a valid email address").max(254).transform((value) => value.toLowerCase());
const password = z.string().min(12, "Password must contain at least 12 characters").max(128);
const matchingPasswords = (value, context) => {
  if (value.password !== value.confirmPassword) {
    context.addIssue({
      code: "custom",
      path: ["confirmPassword"],
      message: "Passwords do not match",
    });
  }
};

export const loginSchema = z.object({ email, password: z.string().min(1).max(128) });
export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email,
  password,
  confirmPassword: password,
  credential: z.string().min(32).max(200).optional(),
}).superRefine(matchingPasswords);
export const registerOwnerSchema = z.object({
  setupCredential: z.string().min(32).max(200),
  email,
  name: z.string().trim().min(2).max(100),
  businessName: z.string().trim().min(2).max(120),
  password,
  confirmPassword: password,
}).superRefine(matchingPasswords);

export const activateSchema = z.object({
  credential: z.string().min(32).max(200),
  email,
  password,
  confirmPassword: password,
}).superRefine(matchingPasswords);

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  password,
  confirmPassword: password,
}).superRefine(matchingPasswords);

export const resetPasswordSchema = z.object({
  credential: z.string().min(32).max(200),
  password,
  confirmPassword: password,
}).superRefine(matchingPasswords);

export const issueCredentialSchema = z.union([
  z.object({
    action: z.literal("activate"),
    role: z.literal("collector"),
    email,
    phone: z.string().trim().min(8).max(25).optional(),
    name: z.string().trim().min(2).max(100),
  }),
  z.object({
    action: z.literal("activate"),
    role: z.literal("customer"),
    customerId: z.string().regex(/^[a-f\d]{24}$/i, "Choose an existing customer"),
    email,
  }),
  z.object({
    action: z.literal("reset"),
    email,
  }),
]);
