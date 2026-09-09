import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Please provide a valid email address"),
  password: z
    .string()
    .min(1, "Password is required")
    .min(8, "Password must be at least 8 characters"),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const signupSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name must be at most 100 characters"),
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Please provide a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100, "Password must not exceed 100 characters"),
});

export type SignupInput = z.infer<typeof signupSchema>;

export const bookingIntentSchema = z
  .object({
    listingId: z.string().uuid("Invalid listing ID format"),
    checkIn: z
      .string()
      .min(1, "Check-in date is required")
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Check-in date must be formatted as YYYY-MM-DD"),
    checkOut: z
      .string()
      .min(1, "Check-out date is required")
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Check-out date must be formatted as YYYY-MM-DD"),
    guests: z.object({
      adults: z
        .number()
        .int()
        .min(1, "At least 1 adult is required")
        .max(16, "Maximum 16 adults"),
      children: z
        .number()
        .int()
        .min(0)
        .max(10, "Maximum 10 children"),
      infants: z
        .number()
        .int()
        .min(0)
        .max(5, "Maximum 5 infants"),
      pets: z
        .number()
        .int()
        .min(0)
        .max(3, "Maximum 3 pets"),
    }),
  })
  .refine((data) => new Date(data.checkOut) > new Date(data.checkIn), {
    message: "Check-out date must be after check-in date",
    path: ["checkOut"],
  });

export type BookingIntentInput = z.infer<typeof bookingIntentSchema>;

export function formatZodError(error: z.ZodError) {
  const firstIssue = error.issues[0];
  return {
    code: "VALIDATION_ERROR",
    message: firstIssue ? `${firstIssue.path.join(".")}: ${firstIssue.message}` : "Validation failed",
    issues: error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  };
}
