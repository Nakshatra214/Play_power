import { z } from "zod";
import {
  isValidUuid,
  sanitizeText,
  sanitizeEmail,
  sanitizeSafeUrl,
  sanitizeSearchTerm,
  stripControlChars,
} from "./sanitizer";

export {
  isValidUuid,
  sanitizeText,
  sanitizeEmail,
  sanitizeSafeUrl,
  sanitizeSearchTerm,
  stripControlChars,
};

/**
 * Reusable schema for standard UUID parameters and identifiers.
 */
export const uuidParamSchema = z
  .string()
  .trim()
  .refine((val) => isValidUuid(val), {
    message: "Invalid identifier format. Must be a valid UUID.",
  });

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Please provide a valid email address")
    .transform(sanitizeEmail),
  password: z
    .string()
    .min(1, "Password is required")
    .min(8, "Password must be at least 8 characters"),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const signupSchema = z.object({
  fullName: z
    .string()
    .transform((val) => sanitizeText(val, { maxLength: 100 }))
    .refine((val) => val.length >= 2, "Full name must be at least 2 characters")
    .refine((val) => val.length <= 100, "Full name must be at most 100 characters"),
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Please provide a valid email address")
    .transform(sanitizeEmail),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100, "Password must not exceed 100 characters"),
});

export type SignupInput = z.infer<typeof signupSchema>;

export const guestCountsSchema = z.object({
  adults: z
    .number()
    .int()
    .min(1, "At least 1 adult is required")
    .max(16, "Maximum 16 adults"),
  children: z
    .number()
    .int()
    .min(0)
    .max(10, "Maximum 10 children")
    .default(0),
  infants: z
    .number()
    .int()
    .min(0)
    .max(5, "Maximum 5 infants")
    .default(0),
  pets: z
    .number()
    .int()
    .min(0)
    .max(3, "Maximum 3 pets")
    .default(0),
});

export const bookingIntentSchema = z
  .object({
    listingId: z
      .string()
      .regex(
        /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/,
        "Invalid listing ID format"
      ),
    checkIn: z
      .string()
      .min(1, "Check-in date is required")
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Check-in date must be formatted as YYYY-MM-DD"),
    checkOut: z
      .string()
      .min(1, "Check-out date is required")
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Check-out date must be formatted as YYYY-MM-DD"),
    guests: z.union([
      guestCountsSchema,
      z.number().int().min(1, "At least 1 guest is required").max(30),
    ]),
  })
  .refine((data) => data.checkOut > data.checkIn, {
    message: "Check-out date must be after check-in date",
    path: ["checkOut"],
  });

export type BookingIntentInput = z.infer<typeof bookingIntentSchema>;

export function extractGuestCount(guests: BookingIntentInput["guests"]): number {
  if (typeof guests === "number") return guests;
  return (guests.adults || 1) + (guests.children || 0);
}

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

export const searchSortEnum = z.enum([
  "recommended",
  "price_asc",
  "price_desc",
  "rating",
  "newest",
]);
export type SearchSortOption = z.infer<typeof searchSortEnum>;

export const searchParamsSchema = z
  .object({
    destination: z
      .string()
      .transform((val) => sanitizeSearchTerm(val))
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined)),
    checkIn: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Check-in date must be formatted as YYYY-MM-DD")
      .optional()
      .or(z.literal("")),
    checkOut: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Check-out date must be formatted as YYYY-MM-DD")
      .optional()
      .or(z.literal("")),
    adults: z.coerce
      .number()
      .int()
      .min(1, "Adults must be at least 1")
      .max(30, "Adults must not exceed 30")
      .default(1),
    children: z.coerce
      .number()
      .int()
      .min(0, "Children cannot be negative")
      .max(20, "Children must not exceed 20")
      .default(0),
    infants: z.coerce
      .number()
      .int()
      .min(0, "Infants cannot be negative")
      .max(10, "Infants must not exceed 10")
      .default(0),
    pets: z.coerce
      .number()
      .int()
      .min(0, "Pets cannot be negative")
      .max(10, "Pets must not exceed 10")
      .default(0),
    minPrice: z.coerce
      .number()
      .min(0, "Minimum price cannot be negative")
      .max(100000, "Minimum price too large")
      .optional(),
    maxPrice: z.coerce
      .number()
      .min(0, "Maximum price cannot be negative")
      .max(100000, "Maximum price too large")
      .optional(),
    propertyType: z
      .string()
      .transform((val) => sanitizeText(val, { maxLength: 50 }))
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined)),
    bedrooms: z.coerce
      .number()
      .int()
      .min(0, "Bedrooms cannot be negative")
      .max(50)
      .optional(),
    beds: z.coerce
      .number()
      .int()
      .min(0, "Beds cannot be negative")
      .max(100)
      .optional(),
    bathrooms: z.coerce
      .number()
      .min(0, "Bathrooms cannot be negative")
      .max(50)
      .optional(),
    amenities: z
      .union([z.string(), z.array(z.string())])
      .optional()
      .transform((val) => {
        if (!val) return [];
        const rawList = Array.isArray(val) ? val : val.split(",");
        return rawList
          .map((s) => sanitizeText(s).toLowerCase())
          .filter((s) => s.length > 0);
      }),
    rating: z.coerce
      .number()
      .min(1, "Rating must be between 1 and 5")
      .max(5, "Rating must be between 1 and 5")
      .optional(),
    sortBy: searchSortEnum.default("recommended"),
    page: z.coerce
      .number()
      .int()
      .min(1, "Page must be at least 1")
      .default(1),
    limit: z.coerce
      .number()
      .int()
      .min(1, "Limit must be at least 1")
      .max(50, "Limit cannot exceed 50")
      .default(20),
  })
  .refine(
    (data) => {
      if (data.minPrice !== undefined && data.maxPrice !== undefined) {
        return data.maxPrice >= data.minPrice;
      }
      return true;
    },
    {
      message: "Maximum price cannot be less than minimum price",
      path: ["maxPrice"],
    }
  )
  .refine(
    (data) => {
      if (data.checkIn && data.checkOut && data.checkIn !== "" && data.checkOut !== "") {
        return new Date(data.checkOut) > new Date(data.checkIn);
      }
      return true;
    },
    {
      message: "Check-out date must be after check-in date",
      path: ["checkOut"],
    }
  );

export type SearchParamsInput = z.infer<typeof searchParamsSchema>;

const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export const createListingDraftSchema = z.object({
  title: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length >= 1, "Title is required")
    .refine((val) => val.length <= 100, "Title must not exceed 100 characters"),
  subtitle: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 200, "Subtitle must not exceed 200 characters")
    .optional(),
  description: z
    .string()
    .transform((val) => sanitizeText(val, { allowMultiline: true }))
    .refine((val) => val.length <= 5000, "Description must not exceed 5000 characters")
    .optional(),
  propertyType: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 50, "Property type must not exceed 50 characters")
    .optional()
    .default("Entire villa"),
  addressLine: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 200, "Address must not exceed 200 characters")
    .optional()
    .default(""),
  city: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 100, "City must not exceed 100 characters")
    .optional()
    .default(""),
  state: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 100, "State must not exceed 100 characters")
    .optional(),
  country: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 100, "Country must not exceed 100 characters")
    .optional()
    .default(""),
  postalCode: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 20, "Postal code must not exceed 20 characters")
    .optional(),
  guests: z.coerce.number().int().min(1).max(50).optional().default(1),
  bedrooms: z.coerce.number().int().min(0).max(50).optional().default(0),
  beds: z.coerce.number().int().min(1).max(50).optional().default(1),
  bathrooms: z.coerce.number().min(0).max(50).optional().default(1),
  pricePerNight: z.coerce.number().min(10, "Nightly price must be at least $10").max(100000).optional().default(100),
  currency: z
    .string()
    .transform((val) => sanitizeText(val).toUpperCase())
    .refine((val) => val.length <= 10, "Currency code must not exceed 10 characters")
    .optional()
    .default("USD"),
  amenityIds: z.array(z.string().regex(uuidRegex, "Invalid amenity ID")).optional().default([]),
});

export type CreateListingDraftInput = z.infer<typeof createListingDraftSchema>;

export const updateListingSchema = z.object({
  title: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length >= 1, "Title cannot be empty")
    .refine((val) => val.length <= 100, "Title must not exceed 100 characters")
    .optional(),
  subtitle: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 200, "Subtitle must not exceed 200 characters")
    .optional(),
  description: z
    .string()
    .transform((val) => sanitizeText(val, { allowMultiline: true }))
    .refine((val) => val.length <= 5000, "Description must not exceed 5000 characters")
    .optional(),
  propertyType: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 50, "Property type must not exceed 50 characters")
    .optional(),
  addressLine: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 200, "Address must not exceed 200 characters")
    .optional(),
  city: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 100, "City must not exceed 100 characters")
    .optional(),
  state: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 100, "State must not exceed 100 characters")
    .optional(),
  country: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 100, "Country must not exceed 100 characters")
    .optional(),
  postalCode: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 20, "Postal code must not exceed 20 characters")
    .optional(),
  guests: z.coerce.number().int().min(1).max(50).optional(),
  bedrooms: z.coerce.number().int().min(0).max(50).optional(),
  beds: z.coerce.number().int().min(1).max(50).optional(),
  bathrooms: z.coerce.number().min(0).max(50).optional(),
  pricePerNight: z.coerce.number().min(10, "Nightly price must be at least $10").max(100000).optional(),
  currency: z
    .string()
    .transform((val) => sanitizeText(val).toUpperCase())
    .refine((val) => val.length <= 10, "Currency code must not exceed 10 characters")
    .optional(),
  amenityIds: z.array(z.string().regex(uuidRegex, "Invalid amenity ID")).optional(),
});

export type UpdateListingInput = z.infer<typeof updateListingSchema>;

export const reorderPhotosSchema = z.object({
  photos: z
    .array(
      z.object({
        id: z.string().regex(uuidRegex, "Invalid photo ID"),
        displayOrder: z.coerce.number().int().min(0),
        isHero: z.boolean().optional(),
      })
    )
    .min(1, "At least one photo must be provided"),
});

export type ReorderPhotosInput = z.infer<typeof reorderPhotosSchema>;

export interface PublishValidationResult {
  ready: boolean;
  missingFields: string[];
  errors: Record<string, string>;
}

export function validatePublishReadiness(listing: {
  title?: string | null;
  description?: string | null;
  propertyType?: string | null;
  addressLine?: string | null;
  city?: string | null;
  country?: string | null;
  guests?: number | null;
  bedrooms?: number | null;
  beds?: number | null;
  bathrooms?: number | string | null;
  pricePerNight?: number | string | null;
  photosCount?: number;
}): PublishValidationResult {
  const missingFields: string[] = [];
  const errors: Record<string, string> = {};

  if (!listing.title || listing.title.trim().length < 5) {
    missingFields.push("title");
    errors.title = "Title must be at least 5 characters";
  }

  if (!listing.description || listing.description.trim().length < 20) {
    missingFields.push("description");
    errors.description = "Description must be at least 20 characters";
  }

  if (!listing.propertyType || listing.propertyType.trim().length < 2) {
    missingFields.push("propertyType");
    errors.propertyType = "Property type is required";
  }

  if (!listing.addressLine || listing.addressLine.trim().length < 3) {
    missingFields.push("addressLine");
    errors.addressLine = "Street address is required";
  }

  if (!listing.city || listing.city.trim().length < 2) {
    missingFields.push("city");
    errors.city = "City is required";
  }

  if (!listing.country || listing.country.trim().length < 2) {
    missingFields.push("country");
    errors.country = "Country is required";
  }

  if (!listing.guests || listing.guests < 1) {
    missingFields.push("guests");
    errors.guests = "Guest capacity must be at least 1";
  }

  if (Number(listing.bathrooms) < 0.5) {
    missingFields.push("bathrooms");
    errors.bathrooms = "Bathrooms must be at least 0.5";
  }

  if (Number(listing.pricePerNight) < 10) {
    missingFields.push("pricePerNight");
    errors.pricePerNight = "Base nightly price must be at least $10";
  }

  if (!listing.photosCount || listing.photosCount < 1) {
    missingFields.push("photos");
    errors.photos = "At least one listing photo is required to publish";
  }

  return {
    ready: missingFields.length === 0,
    missingFields,
    errors,
  };
}

// ============================================================
// STAGE 6 SCHEMAS: PROFILES, WISHLIST, REVIEWS, MESSAGING, NOTIFICATIONS
// ============================================================

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length >= 2, "Full name must be at least 2 characters")
    .refine((val) => val.length <= 100, "Full name cannot exceed 100 characters")
    .optional(),
  displayName: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length >= 2, "Display name must be at least 2 characters")
    .refine((val) => val.length <= 50, "Display name cannot exceed 50 characters")
    .optional(),
  phone: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 20, "Phone number cannot exceed 20 characters")
    .nullable()
    .optional(),
  bio: z
    .string()
    .transform((val) => sanitizeText(val, { allowMultiline: true }))
    .refine((val) => val.length <= 500, "Bio cannot exceed 500 characters")
    .nullable()
    .optional(),
  avatarUrl: z
    .string()
    .trim()
    .refine((val) => sanitizeSafeUrl(val) !== null, "Invalid avatar URL")
    .transform((val) => sanitizeSafeUrl(val)!)
    .nullable()
    .optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const wishlistMutationSchema = z.object({
  listingId: z.string().uuid("Invalid listing identifier format."),
});

export type WishlistMutationInput = z.infer<typeof wishlistMutationSchema>;

export const createReviewSchema = z.object({
  bookingId: z.string().refine(isValidUuid, "Invalid booking identifier format."),
  rating: z
    .number()
    .int("Rating must be an integer between 1 and 5")
    .min(1, "Rating must be at least 1")
    .max(5, "Rating cannot exceed 5"),
  comment: z
    .string()
    .transform((val) => sanitizeText(val, { allowMultiline: true }))
    .refine((val) => val.length <= 2000, "Review comment cannot exceed 2000 characters")
    .optional()
    .default(""),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;

export const createConversationSchema = z.object({
  listingId: z.string().refine(isValidUuid, "Invalid listing identifier format."),
  bookingId: z.string().refine(isValidUuid, "Invalid booking identifier format.").optional(),
  initialMessage: z
    .string()
    .transform((val) => sanitizeText(val, { allowMultiline: true }))
    .refine((val) => val.length >= 1, "Message cannot be empty.")
    .refine((val) => val.length <= 2000, "Message cannot exceed 2000 characters."),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;

export const sendMessageSchema = z.object({
  body: z
    .string()
    .transform((val) => sanitizeText(val, { allowMultiline: true }))
    .refine((val) => val.length >= 1, "Message cannot be empty.")
    .refine((val) => val.length <= 2000, "Message cannot exceed 2000 characters."),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;

// Stage 7: Admin, Moderation & Abuse Reporting Schemas

export const createReportSchema = z.object({
  targetType: z.enum(["listing", "review", "user", "message"], {
    message: "Target type must be one of: listing, review, user, message.",
  }),
  targetId: z.string().refine(isValidUuid, "Invalid target identifier format."),
  reason: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length >= 3, "Reason must be at least 3 characters.")
    .refine((val) => val.length <= 200, "Reason cannot exceed 200 characters."),
  description: z
    .string()
    .transform((val) => sanitizeText(val, { allowMultiline: true }))
    .refine((val) => val.length <= 2000, "Description cannot exceed 2000 characters.")
    .optional()
    .default(""),
});

export type CreateReportInput = z.infer<typeof createReportSchema>;

export const updateReportSchema = z.object({
  status: z.enum(["open", "investigating", "resolved", "dismissed"], {
    message: "Status must be open, investigating, resolved, or dismissed.",
  }),
  resolutionNotes: z
    .string()
    .transform((val) => sanitizeText(val, { allowMultiline: true }))
    .refine((val) => val.length <= 2000, "Resolution notes cannot exceed 2000 characters.")
    .optional(),
});

export type UpdateReportInput = z.infer<typeof updateReportSchema>;

export const suspendUserSchema = z.object({
  suspended: z.boolean(),
  reason: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 1000, "Suspension reason cannot exceed 1000 characters.")
    .optional()
    .default(""),
});

export type SuspendUserInput = z.infer<typeof suspendUserSchema>;

export const updateUserRoleSchema = z.object({
  role: z.enum(["guest", "host", "admin"], {
    message: "Role must be guest, host, or admin.",
  }),
});

export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;

export const moderateListingSchema = z.object({
  status: z.enum(["draft", "published", "archived"], {
    message: "Status must be draft, published, or archived.",
  }),
  reason: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 1000, "Reason cannot exceed 1000 characters.")
    .optional(),
});

export type ModerateListingInput = z.infer<typeof moderateListingSchema>;

export const moderateReviewSchema = z.object({
  hidden: z.boolean(),
  reason: z
    .string()
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= 1000, "Reason cannot exceed 1000 characters.")
    .optional(),
});

export type ModerateReviewInput = z.infer<typeof moderateReviewSchema>;
