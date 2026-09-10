import "server-only";
import { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server-client";
import { supabaseAdmin } from "@/lib/supabase/server";

export class AuthError extends Error {
  code: string;
  statusCode: number;

  constructor(code: string, message: string, statusCode = 401) {
    super(message);
    this.name = "AuthError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface UserProfile {
  id: string;
  fullName: string;
  displayName?: string;
  avatarUrl: string | null;
  phone: string | null;
  bio: string | null;
  role: "guest" | "host" | "admin";
  isSuperhost: boolean;
  isSuspended?: boolean;
  suspendedAt?: string | null;
  suspensionReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Resolves the authenticated Supabase user from the server session.
 * Returns null if the request is unauthenticated or session has expired.
 */
export async function getCurrentUser(): Promise<User | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    return user;
  } catch (err) {
    console.error("Error checking server session:", err);
    return null;
  }
}

/**
 * Requires an authenticated user session.
 * Throws AuthError (HTTP 401) if unauthenticated.
 * NEVER fabricates fallback identities or arbitrary users.
 */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError(
      "UNAUTHORIZED",
      "Authentication required. Please log in to proceed.",
      401
    );
  }
  return user;
}

/**
 * Resolves the application profile for a given user ID.
 * If the user exists in auth but lacks a public.profiles row, safely synchronizes
 * a minimal profile row.
 */
export async function getCurrentProfile(userId?: string): Promise<UserProfile | null> {
  let targetId = userId;

  if (!targetId) {
    const user = await getCurrentUser();
    if (!user) return null;
    targetId = user.id;
  }

  const { data: profile, error } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .eq("id", targetId)
    .single();

  if (error || !profile) {
    // If user exists in Auth but not in public.profiles, synchronize
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (user && user.id === targetId) {
      const fallbackName = user.user_metadata?.full_name || user.email?.split("@")[0] || "User";
      const { data: newProfile, error: createError } = await supabaseAdmin
        .from("profiles")
        .insert({
          id: user.id,
          full_name: fallbackName,
          role: "guest",
        })
        .select()
        .single();

      if (!createError && newProfile) {
        return {
          id: newProfile.id,
          fullName: newProfile.full_name,
          avatarUrl: newProfile.avatar_url,
          phone: newProfile.phone,
          bio: newProfile.bio,
          role: newProfile.role,
          isSuperhost: newProfile.is_superhost,
          createdAt: newProfile.created_at,
          updatedAt: newProfile.updated_at,
        };
      }
    }
    return null;
  }

  return {
    id: profile.id,
    fullName: profile.full_name,
    avatarUrl: profile.avatar_url,
    phone: profile.phone,
    bio: profile.bio,
    role: profile.role,
    isSuperhost: profile.is_superhost,
    isSuspended: profile.is_suspended ?? false,
    suspendedAt: profile.suspended_at ?? null,
    suspensionReason: profile.suspension_reason ?? null,
    createdAt: profile.created_at,
    updatedAt: profile.updated_at,
  };
}

/**
 * Requires a verified profile and enforces role authorization server-side.
 * Throws AuthError (HTTP 403) if the authenticated user's role is not permitted.
 */
export async function requireRole(
  allowedRoles: Array<"guest" | "host" | "admin">
): Promise<UserProfile> {
  const user = await requireUser();
  const profile = await getCurrentProfile(user.id);

  if (!profile) {
    throw new AuthError(
      "PROFILE_NOT_FOUND",
      "User profile could not be resolved.",
      403
    );
  }

  if (!allowedRoles.includes(profile.role)) {
    throw new AuthError(
      "FORBIDDEN",
      `Forbidden: Action requires one of [${allowedRoles.join(", ")}] roles.`,
      403
    );
  }

  return profile;
}

/**
 * Asserts that the authenticated actor matches the resource owner ID,
 * or possesses the 'admin' role.
 */
export async function assertOwnership(
  resourceOwnerId: string,
  actorId: string,
  allowAdmin = true
): Promise<boolean> {
  if (!actorId || !resourceOwnerId) return false;

  if (actorId === resourceOwnerId) {
    return true;
  }

  if (allowAdmin) {
    const profile = await getCurrentProfile(actorId);
    if (profile?.role === "admin") {
      return true;
    }
  }

  throw new AuthError(
    "FORBIDDEN",
    "Forbidden: You do not have ownership permission for this resource.",
    403
  );
}

/**
 * Requires the authenticated caller to have 'host' or 'admin' capability.
 */
export async function requireHost(): Promise<UserProfile> {
  return requireRole(["host", "admin"]);
}

/**
 * Requires the authenticated caller to have 'admin' capability.
 * Throws AuthError (401 if unauthenticated, 403 if not admin).
 */
export async function requireAdmin(): Promise<UserProfile> {
  return requireRole(["admin"]);
}

/**
 * Asserts that an account is not suspended.
 * Admins are never locked out of emergency recovery access.
 */
export async function assertNotSuspended(target: UserProfile | string): Promise<void> {
  const profile = typeof target === "string" ? await getCurrentProfile(target) : target;
  if (!profile) return;
  if (profile.role === "admin") return;
  if (profile.isSuspended) {
    throw new AuthError(
      "USER_SUSPENDED",
      `Your account has been suspended: ${profile.suspensionReason || "Violation of community guidelines."}`,
      403
    );
  }
}

/**
 * Asserts that a listing exists and is owned by the specified host.
 * Throws AuthError (404 if listing not found, 403 if owned by another host).
 */
export async function assertListingOwnership(
  listingId: string,
  hostId: string
): Promise<{ id: string; hostId: string; status: "draft" | "published" | "archived" }> {
  const { data: listing, error } = await supabaseAdmin
    .from("listings")
    .select("id, host_id, status")
    .eq("id", listingId)
    .single();

  if (error || !listing) {
    throw new AuthError("NOT_FOUND", "Listing not found.", 404);
  }

  if (listing.host_id !== hostId) {
    const profile = await getCurrentProfile(hostId);
    if (profile?.role !== "admin") {
      throw new AuthError(
        "FORBIDDEN",
        "Forbidden: You do not have ownership permission for this listing.",
        403
      );
    }
  }

  return {
    id: listing.id,
    hostId: listing.host_id,
    status: listing.status,
  };
}

