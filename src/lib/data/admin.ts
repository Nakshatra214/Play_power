import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { createAuditLog } from "./audit";

export class AdminActionError extends Error {
  code: string;
  statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = "AdminActionError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface AdminMetrics {
  users: {
    total: number;
    guests: number;
    hosts: number;
    admins: number;
    suspended: number;
  };
  listings: {
    total: number;
    published: number;
    draft: number;
    archived: number;
  };
  bookings: {
    total: number;
    confirmed: number;
    pending: number;
    cancelled: number;
    completed: number;
  };
  reviews: {
    total: number;
    hidden: number;
  };
  reports: {
    total: number;
    open: number;
    investigating: number;
    resolved: number;
  };
}

/**
 * Aggregates marketplace health and operational metrics efficiently.
 */
export async function getAdminMetrics(): Promise<AdminMetrics> {
  const [
    usersRes,
    suspendedRes,
    hostsRes,
    adminsRes,
    listingsRes,
    publishedRes,
    draftRes,
    archivedRes,
    bookingsRes,
    confirmedBRes,
    pendingBRes,
    cancelledBRes,
    completedBRes,
    reviewsRes,
    hiddenReviewsRes,
    reportsRes,
    openReportsRes,
    investigatingReportsRes,
    resolvedReportsRes,
  ] = await Promise.all([
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).eq("is_suspended", true),
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "host"),
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin"),
    supabaseAdmin.from("listings").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("listings").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabaseAdmin.from("listings").select("id", { count: "exact", head: true }).eq("status", "draft"),
    supabaseAdmin.from("listings").select("id", { count: "exact", head: true }).eq("status", "archived"),
    supabaseAdmin.from("bookings").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("bookings").select("id", { count: "exact", head: true }).eq("status", "confirmed"),
    supabaseAdmin.from("bookings").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabaseAdmin.from("bookings").select("id", { count: "exact", head: true }).eq("status", "cancelled"),
    supabaseAdmin.from("bookings").select("id", { count: "exact", head: true }).eq("status", "completed"),
    supabaseAdmin.from("reviews").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("reviews").select("id", { count: "exact", head: true }).eq("is_hidden", true),
    supabaseAdmin.from("reports").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabaseAdmin.from("reports").select("id", { count: "exact", head: true }).eq("status", "investigating"),
    supabaseAdmin.from("reports").select("id", { count: "exact", head: true }).eq("status", "resolved"),
  ]);

  const totalUsers = usersRes.count || 0;
  const hosts = hostsRes.count || 0;
  const admins = adminsRes.count || 0;
  const guests = Math.max(0, totalUsers - hosts - admins);

  return {
    users: {
      total: totalUsers,
      guests,
      hosts,
      admins,
      suspended: suspendedRes.count || 0,
    },
    listings: {
      total: listingsRes.count || 0,
      published: publishedRes.count || 0,
      draft: draftRes.count || 0,
      archived: archivedRes.count || 0,
    },
    bookings: {
      total: bookingsRes.count || 0,
      confirmed: confirmedBRes.count || 0,
      pending: pendingBRes.count || 0,
      cancelled: cancelledBRes.count || 0,
      completed: completedBRes.count || 0,
    },
    reviews: {
      total: reviewsRes.count || 0,
      hidden: hiddenReviewsRes.count || 0,
    },
    reports: {
      total: reportsRes.count || 0,
      open: openReportsRes.count || 0,
      investigating: investigatingReportsRes.count || 0,
      resolved: resolvedReportsRes.count || 0,
    },
  };
}

export interface AdminUserItem {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  role: "guest" | "host" | "admin";
  isSuperhost: boolean;
  isSuspended: boolean;
  suspendedAt: string | null;
  suspensionReason: string | null;
  createdAt: string;
}

export interface ListAdminUsersParams {
  page?: number;
  limit?: number;
  role?: "guest" | "host" | "admin";
  isSuspended?: boolean;
  search?: string;
}

/**
 * Paginated list of users for administration.
 */
export async function listAdminUsers(params: ListAdminUsersParams = {}): Promise<{
  users: AdminUserItem[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 20));
  const offset = (page - 1) * limit;

  let query = supabaseAdmin
    .from("profiles")
    .select(
      `
      id,
      full_name,
      avatar_url,
      role,
      is_superhost,
      is_suspended,
      suspended_at,
      suspension_reason,
      created_at
    `,
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (params.role) {
    query = query.eq("role", params.role);
  }

  if (params.isSuspended !== undefined) {
    query = query.eq("is_suspended", params.isSuspended);
  }

  if (params.search) {
    query = query.ilike("full_name", `%${params.search.trim()}%`);
  }

  const { data, count, error } = await query;

  if (error) {
    console.error("Error loading admin users:", error);
    throw new AdminActionError("DATABASE_ERROR", "Failed to retrieve user list.", 500);
  }

  const total = count || 0;
  const users: AdminUserItem[] = (data || []).map((u) => ({
    id: u.id,
    fullName: u.full_name || "User",
    avatarUrl: u.avatar_url || null,
    role: u.role,
    isSuperhost: u.is_superhost,
    isSuspended: u.is_suspended ?? false,
    suspendedAt: u.suspended_at || null,
    suspensionReason: u.suspension_reason || null,
    createdAt: u.created_at,
  }));

  return {
    users,
    total,
    page,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

/**
 * Suspends or unsuspends a user account.
 * Rejects attempts to suspend admin accounts to prevent emergency lockout.
 */
export async function suspendUser(params: {
  adminId: string;
  userId: string;
  suspended: boolean;
  reason?: string;
}): Promise<AdminUserItem> {
  const { data: target, error: findError } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .eq("id", params.userId)
    .single();

  if (findError || !target) {
    throw new AdminActionError("USER_NOT_FOUND", "User profile not found.", 404);
  }

  if (target.role === "admin" && params.suspended) {
    throw new AdminActionError(
      "CANNOT_SUSPEND_ADMIN",
      "Administrative accounts cannot be suspended. Revoke admin role first.",
      403
    );
  }

  const updates = {
    is_suspended: params.suspended,
    suspended_at: params.suspended ? new Date().toISOString() : null,
    suspension_reason: params.suspended ? params.reason || "Suspended by administrator." : null,
    updated_at: new Date().toISOString(),
  };

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("profiles")
    .update(updates)
    .eq("id", params.userId)
    .select("*")
    .single();

  if (updateError || !updated) {
    console.error("Error updating user suspension:", updateError);
    throw new AdminActionError("DATABASE_ERROR", "Failed to update user suspension.", 500);
  }

  await createAuditLog({
    actorId: params.adminId,
    action: params.suspended ? "ADMIN_USER_SUSPENDED" : "ADMIN_USER_RESTORED",
    tableName: "profiles",
    recordId: params.userId,
    oldData: target,
    newData: updated,
  });

  return {
    id: updated.id,
    fullName: updated.full_name,
    avatarUrl: updated.avatar_url,
    role: updated.role,
    isSuperhost: updated.is_superhost,
    isSuspended: updated.is_suspended,
    suspendedAt: updated.suspended_at,
    suspensionReason: updated.suspension_reason,
    createdAt: updated.created_at,
  };
}

/**
 * Updates a user's role (guest, host, admin).
 */
export async function updateUserRole(params: {
  adminId: string;
  userId: string;
  role: "guest" | "host" | "admin";
}): Promise<AdminUserItem> {
  const { data: target, error: findError } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .eq("id", params.userId)
    .single();

  if (findError || !target) {
    throw new AdminActionError("USER_NOT_FOUND", "User profile not found.", 404);
  }

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("profiles")
    .update({ role: params.role, updated_at: new Date().toISOString() })
    .eq("id", params.userId)
    .select("*")
    .single();

  if (updateError || !updated) {
    console.error("Error updating user role:", updateError);
    throw new AdminActionError("DATABASE_ERROR", "Failed to update role.", 500);
  }

  await createAuditLog({
    actorId: params.adminId,
    action: "ADMIN_USER_ROLE_CHANGED",
    tableName: "profiles",
    recordId: params.userId,
    oldData: { role: target.role },
    newData: { role: updated.role },
  });

  return {
    id: updated.id,
    fullName: updated.full_name,
    avatarUrl: updated.avatar_url,
    role: updated.role,
    isSuperhost: updated.is_superhost,
    isSuspended: updated.is_suspended ?? false,
    suspendedAt: updated.suspended_at || null,
    suspensionReason: updated.suspension_reason || null,
    createdAt: updated.created_at,
  };
}

export interface AdminListingItem {
  id: string;
  title: string;
  city: string;
  country: string;
  pricePerNight: number;
  status: "draft" | "published" | "archived";
  hostId: string;
  hostName: string;
  createdAt: string;
}

/**
 * Paginated listings query for admin moderation.
 */
export async function listAdminListings(params: {
  page?: number;
  limit?: number;
  status?: "draft" | "published" | "archived";
  search?: string;
} = {}): Promise<{
  listings: AdminListingItem[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 20));
  const offset = (page - 1) * limit;

  let query = supabaseAdmin
    .from("listings")
    .select(
      `
      id,
      title,
      city,
      country,
      price_per_night,
      status,
      host_id,
      created_at,
      host:host_id (
        full_name
      )
    `,
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (params.status) {
    query = query.eq("status", params.status);
  }

  if (params.search) {
    query = query.ilike("title", `%${params.search.trim()}%`);
  }

  const { data, count, error } = await query;

  if (error) {
    console.error("Error loading admin listings:", error);
    throw new AdminActionError("DATABASE_ERROR", "Failed to retrieve listings.", 500);
  }

  const total = count || 0;
  const listings: AdminListingItem[] = (data || []).map((l) => {
    const host = Array.isArray(l.host) ? l.host[0] : l.host;
    return {
      id: l.id,
      title: l.title,
      city: l.city,
      country: l.country,
      pricePerNight: Number(l.price_per_night) || 0,
      status: l.status,
      hostId: l.host_id,
      hostName: host?.full_name || "Host",
      createdAt: l.created_at,
    };
  });

  return {
    listings,
    total,
    page,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

/**
 * Moderates listing publication state (draft, published, archived).
 * Preserves all historical bookings, reviews, and payments.
 */
export async function moderateListingStatus(params: {
  adminId: string;
  listingId: string;
  status: "draft" | "published" | "archived";
  reason?: string;
}): Promise<AdminListingItem> {
  const { data: existing, error: findError } = await supabaseAdmin
    .from("listings")
    .select("*, host:host_id(full_name)")
    .eq("id", params.listingId)
    .single();

  if (findError || !existing) {
    throw new AdminActionError("LISTING_NOT_FOUND", "Listing not found.", 404);
  }

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("listings")
    .update({
      status: params.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.listingId)
    .select("*, host:host_id(full_name)")
    .single();

  if (updateError || !updated) {
    console.error("Error updating listing status:", updateError);
    throw new AdminActionError("DATABASE_ERROR", "Failed to update listing status.", 500);
  }

  await createAuditLog({
    actorId: params.adminId,
    action: `ADMIN_LISTING_${params.status.toUpperCase()}`,
    tableName: "listings",
    recordId: params.listingId,
    oldData: { status: existing.status },
    newData: { status: updated.status, reason: params.reason || null },
  });

  const host = Array.isArray(updated.host) ? updated.host[0] : updated.host;
  return {
    id: updated.id,
    title: updated.title,
    city: updated.city,
    country: updated.country,
    pricePerNight: Number(updated.price_per_night) || 0,
    status: updated.status,
    hostId: updated.host_id,
    hostName: host?.full_name || "Host",
    createdAt: updated.created_at,
  };
}

export interface AdminReviewItem {
  id: string;
  listingId: string;
  listingTitle: string;
  bookingId: string;
  authorId: string;
  authorName: string;
  rating: number;
  comment: string | null;
  isHidden: boolean;
  hiddenAt: string | null;
  hiddenReason: string | null;
  createdAt: string;
}

/**
 * Paginated reviews query for administrative moderation.
 */
export async function listAdminReviews(params: {
  page?: number;
  limit?: number;
  listingId?: string;
  isHidden?: boolean;
} = {}): Promise<{
  reviews: AdminReviewItem[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 20));
  const offset = (page - 1) * limit;

  let query = supabaseAdmin
    .from("reviews")
    .select(
      `
      id,
      listing_id,
      booking_id,
      author_id,
      rating,
      comment,
      is_hidden,
      hidden_at,
      hidden_reason,
      created_at,
      listing:listing_id (
        title
      ),
      author:author_id (
        full_name
      )
    `,
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (params.listingId) {
    query = query.eq("listing_id", params.listingId);
  }

  if (params.isHidden !== undefined) {
    query = query.eq("is_hidden", params.isHidden);
  }

  const { data, count, error } = await query;

  if (error) {
    console.error("Error loading admin reviews:", error);
    throw new AdminActionError("DATABASE_ERROR", "Failed to retrieve reviews.", 500);
  }

  const total = count || 0;
  const reviews: AdminReviewItem[] = (data || []).map((r) => {
    const listing = Array.isArray(r.listing) ? r.listing[0] : r.listing;
    const author = Array.isArray(r.author) ? r.author[0] : r.author;
    return {
      id: r.id,
      listingId: r.listing_id,
      listingTitle: listing?.title || "Listing",
      bookingId: r.booking_id,
      authorId: r.author_id,
      authorName: author?.full_name || "Reviewer",
      rating: r.rating,
      comment: r.comment,
      isHidden: r.is_hidden ?? false,
      hiddenAt: r.hidden_at || null,
      hiddenReason: r.hidden_reason || null,
      createdAt: r.created_at,
    };
  });

  return {
    reviews,
    total,
    page,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

/**
 * Hides or unhides an inappropriate review.
 * Hidden reviews are excluded from public ratings and listing pages.
 */
export async function moderateReviewVisibility(params: {
  adminId: string;
  reviewId: string;
  hidden: boolean;
  reason?: string;
}): Promise<AdminReviewItem> {
  const { data: existing, error: findError } = await supabaseAdmin
    .from("reviews")
    .select("*, listing:listing_id(title), author:author_id(full_name)")
    .eq("id", params.reviewId)
    .single();

  if (findError || !existing) {
    throw new AdminActionError("REVIEW_NOT_FOUND", "Review not found.", 404);
  }

  const updates = {
    is_hidden: params.hidden,
    hidden_at: params.hidden ? new Date().toISOString() : null,
    hidden_reason: params.hidden ? params.reason || "Hidden by administrator." : null,
    updated_at: new Date().toISOString(),
  };

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("reviews")
    .update(updates)
    .eq("id", params.reviewId)
    .select("*, listing:listing_id(title), author:author_id(full_name)")
    .single();

  if (updateError || !updated) {
    console.error("Error updating review visibility:", updateError);
    throw new AdminActionError("DATABASE_ERROR", "Failed to update review visibility.", 500);
  }

  await createAuditLog({
    actorId: params.adminId,
    action: params.hidden ? "ADMIN_REVIEW_HIDDEN" : "ADMIN_REVIEW_RESTORED",
    tableName: "reviews",
    recordId: params.reviewId,
    oldData: { is_hidden: existing.is_hidden },
    newData: { is_hidden: updated.is_hidden, reason: params.reason || null },
  });

  const listing = Array.isArray(updated.listing) ? updated.listing[0] : updated.listing;
  const author = Array.isArray(updated.author) ? updated.author[0] : updated.author;
  return {
    id: updated.id,
    listingId: updated.listing_id,
    listingTitle: listing?.title || "Listing",
    bookingId: updated.booking_id,
    authorId: updated.author_id,
    authorName: author?.full_name || "Reviewer",
    rating: updated.rating,
    comment: updated.comment,
    isHidden: updated.is_hidden ?? false,
    hiddenAt: updated.hidden_at || null,
    hiddenReason: updated.hidden_reason || null,
    createdAt: updated.created_at,
  };
}
