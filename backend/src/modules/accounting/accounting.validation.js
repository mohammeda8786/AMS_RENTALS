import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid rental ID");

export const createRentalAccountInput = z.object({
  cartNumber: z.string().trim().min(1).max(40).transform((value) => value.toUpperCase()),
  renterName: z.string().trim().min(2).max(100),
  renterPhone: z.string().trim().min(8).max(20),
  renterAddress: z.string().trim().min(2).max(300),
  aadhaarNumber: z.string()
    .trim()
    .transform((value) => value.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^\d{12}$/, "Enter a valid 12-digit Aadhaar number")),
  cartType: z.string().trim().min(2).max(100),
  dailyRate: z.coerce.number().positive().max(1_000_000),
  startDate: z.coerce.date(),
});

export const recordCollectionPaymentInput = z.object({
  amount: z.coerce.number().positive().max(1_000_000),
  mode: z.enum(["cash", "online"]),
});

export const rentalAccountIdInput = objectId;
