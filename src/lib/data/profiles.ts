import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentProfile, UserProfile } from "@/lib/auth/server";
import { UpdateProfileInput } from "@/lib/validation/schemas";

export class ProfileError extends Error {
  code: string;
  statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = "ProfileError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface PublicUserProfile {
  id: string;
  fullName: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  isSuperhost: boolean;
  createdAt: string;
}

/**
 * Retrieves the full profile of an authenticated user.
 */
export async function getAuthenticatedProfile(userId: string): Promise<UserProfile> {
  const profile = await getCurrentProfile(userId);
  if (!profile) {
    throw new ProfileError("PROFILE_NOT_FOUND", "Profile could not be resolved.", 404);
  }
  return {
    ...profile,
    displayName: profile.displayName || profile.fullName,
  };
}

export const getProfileById = getAuthenticatedProfile;

/**
 * Updates mutable profile fields for the authenticated user.
 * Strictly prevents modification of role, is_superhost, or arbitrary user IDs.
 */
export async function updateAuthenticatedProfile(
  userId: string,
  input: UpdateProfileInput
): Promise<UserProfile> {
  // Ensure profile exists
  await getAuthenticatedProfile(userId);

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (input.fullName !== undefined) {
    updates.full_name = input.fullName.trim();
  } else if (input.displayName !== undefined) {
    updates.full_name = input.displayName.trim();
  }
  if (input.phone !== undefined) {
    updates.phone = input.phone ? input.phone.trim() : null;
  }
  if (input.bio !== undefined) {
    updates.bio = input.bio ? input.bio.trim() : null;
  }
  if (input.avatarUrl !== undefined) {
    updates.avatar_url = input.avatarUrl ? input.avatarUrl.trim() : null;
  }

  const { data, error } = await supabaseAdmin
    .from("profiles")
    .update(updates)
    .eq("id", userId)
    .select()
    .single();

  if (error || !data) {
    console.error("Error updating profile:", error);
    throw new ProfileError("DATABASE_ERROR", "Failed to update profile.", 500);
  }

  return {
    id: data.id,
    fullName: data.full_name,
    displayName: data.full_name,
    avatarUrl: data.avatar_url,
    phone: data.phone,
    bio: data.bio,
    role: data.role,
    isSuperhost: data.is_superhost,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export const updateProfile = updateAuthenticatedProfile;

/**
 * Retrieves only public, non-sensitive profile information for any user.
 */
export async function getPublicProfileById(userId: string): Promise<PublicUserProfile | null> {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("id, full_name, avatar_url, bio, is_superhost, created_at")
    .eq("id", userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    id: data.id,
    fullName: data.full_name,
    displayName: data.full_name,
    avatarUrl: data.avatar_url,
    bio: data.bio,
    isSuperhost: data.is_superhost,
    createdAt: data.created_at,
  };
}

const ALLOWED_AVATAR_MIMES = ["image/jpeg", "image/png", "image/webp"];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5MB

/**
 * Uploads a user avatar to the user-scoped avatars storage path.
 * Format: avatars/{userId}/{uuid}.{ext}
 */
export async function uploadUserAvatar(
  userId: string,
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<{ avatarUrl: string }> {
  if (!ALLOWED_AVATAR_MIMES.includes(mimeType)) {
    throw new ProfileError(
      "INVALID_FILE_TYPE",
      "Avatar must be a JPEG, PNG, or WebP image.",
      400
    );
  }

  if (fileBuffer.length > MAX_AVATAR_BYTES) {
    throw new ProfileError(
      "FILE_TOO_LARGE",
      "Avatar file size must not exceed 5MB.",
      400
    );
  }

  // Derive file extension
  const ext = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
  const uniqueId = crypto.randomUUID();
  const storagePath = `${userId}/${uniqueId}.${ext}`;

  // 1. Upload to Supabase Storage avatars bucket
  const { error: uploadError } = await supabaseAdmin.storage
    .from("avatars")
    .upload(storagePath, fileBuffer, {
      contentType: mimeType,
      upsert: true,
    });

  if (uploadError) {
    console.error("Supabase avatar upload error:", uploadError);
    throw new ProfileError("STORAGE_ERROR", "Failed to upload avatar.", 500);
  }

  // 2. Get public URL
  const { data: publicUrlData } = supabaseAdmin.storage
    .from("avatars")
    .getPublicUrl(storagePath);

  const publicUrl = publicUrlData.publicUrl;

  // 3. Update profile avatar_url
  const { error: updateError } = await supabaseAdmin
    .from("profiles")
    .update({
      avatar_url: publicUrl,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);

  if (updateError) {
    console.error("Failed to update profile with avatar URL:", updateError);
    throw new ProfileError("DATABASE_ERROR", "Failed to save avatar URL.", 500);
  }

  return { avatarUrl: publicUrl };
}

/**
 * Removes the avatar for the authenticated user.
 */
export async function removeUserAvatar(userId: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from("profiles")
    .update({
      avatar_url: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);

  if (error) {
    console.error("Failed to remove avatar:", error);
    throw new ProfileError("DATABASE_ERROR", "Failed to remove avatar.", 500);
  }
}
