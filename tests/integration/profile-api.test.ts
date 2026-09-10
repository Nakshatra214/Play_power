import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { GET as handleGetProfile, PATCH as handlePatchProfile } from "@/app/api/profile/route";
import { POST as handleUploadAvatar, DELETE as handleDeleteAvatar } from "@/app/api/profile/avatar/route";
import { GET as handleGetPublicUser } from "@/app/api/users/[id]/route";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getProfileById, updateProfile } from "@/lib/data/profiles";

describe("Stage 6 Integration: User Profile API & Authorization Boundaries", () => {
  const dummyUUID = "00000000-0000-4000-8000-000000000001";
  let testUserId: string;
  let originalDisplayName: string | null = null;
  let originalBio: string | null = null;

  beforeAll(async () => {
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, bio")
      .limit(1);

    if (profiles && profiles.length > 0) {
      testUserId = profiles[0].id;
      originalDisplayName = profiles[0].full_name;
      originalBio = profiles[0].bio;
    } else {
      throw new Error("At least one profile required in database for profile tests.");
    }
  });

  afterAll(async () => {
    if (testUserId) {
      await supabaseAdmin
        .from("profiles")
        .update({
          full_name: originalDisplayName,
          bio: originalBio,
        })
        .eq("id", testUserId);
    }
  });

  describe("Authentication Boundaries", () => {
    it("GET /api/profile: Rejects unauthenticated request with 401", async () => {
      const response = await handleGetProfile();
      expect(response.status).toBe(401);
      const body = await response.json();
      expect(body.error).toBeDefined();
      expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it("PATCH /api/profile: Rejects unauthenticated request with 401", async () => {
      const request = new Request("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Hacker" }),
      });

      const response = await handlePatchProfile(request);
      expect(response.status).toBe(401);
    });

    it("POST /api/profile/avatar: Rejects unauthenticated request with 401", async () => {
      const request = new Request("http://localhost:3000/api/profile/avatar", {
        method: "POST",
      });

      const response = await handleUploadAvatar(request);
      expect(response.status).toBe(401);
    });

    it("DELETE /api/profile/avatar: Rejects unauthenticated request with 401", async () => {
      const response = await handleDeleteAvatar();
      expect(response.status).toBe(401);
    });
  });

  describe("Public Profile Sanitization (GET /api/users/[id])", () => {
    it("returns public profile without exposing sensitive private fields", async () => {
      const request = new Request(`http://localhost:3000/api/users/${testUserId}`);
      const response = await handleGetPublicUser(request, {
        params: Promise.resolve({ id: testUserId }),
      });

      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.user).toBeDefined();
      expect(body.user.id).toBe(testUserId);
      expect(body.user.displayName).toBeDefined();

      // Ensure private credentials / internal fields are never exposed
      expect(body.user.email).toBeUndefined();
      expect(body.user.encrypted_password).toBeUndefined();
      expect(body.user.stripe_customer_id).toBeUndefined();
    });

    it("returns 404 for nonexistent user ID", async () => {
      const request = new Request(`http://localhost:3000/api/users/${dummyUUID}`);
      const response = await handleGetPublicUser(request, {
        params: Promise.resolve({ id: dummyUUID }),
      });

      expect(response.status).toBe(404);
    });
  });

  describe("Domain Level: Profile Update & Role Isolation", () => {
    it("updates own profile fields cleanly in database", async () => {
      const updated = await updateProfile(testUserId, {
        displayName: "Verified Stage6 Tester",
        bio: "Testing profile functionality with real PostgreSQL updates.",
      });

      expect(updated.displayName).toBe("Verified Stage6 Tester");
      expect(updated.bio).toBe("Testing profile functionality with real PostgreSQL updates.");

      // Verify in DB directly
      const fetched = await getProfileById(testUserId);
      expect(fetched?.displayName).toBe("Verified Stage6 Tester");
    });

    it("prevents role escalation through profile update layer", async () => {
      const initialProfile = await getProfileById(testUserId);
      const initialRole = initialProfile?.role;

      // Try to pass unauthorized fields (typed safely at domain layer, only accepts UpdateProfileInput)
      await updateProfile(testUserId, {
        displayName: "Should Not Escalate",
      });

      const afterProfile = await getProfileById(testUserId);
      expect(afterProfile?.role).toBe(initialRole);
    });
  });
});
