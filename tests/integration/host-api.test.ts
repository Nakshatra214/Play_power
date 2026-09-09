import { describe, it, expect } from "vitest";
import { GET as handleGetListings, POST as handleCreateListing } from "@/app/api/host/listings/route";
import {
  GET as handleGetListing,
  PATCH as handleUpdateListing,
  DELETE as handleArchiveListing,
} from "@/app/api/host/listings/[id]/route";
import { POST as handlePublishListing } from "@/app/api/host/listings/[id]/publish/route";
import { POST as handleArchiveEndpoint } from "@/app/api/host/listings/[id]/archive/route";
import { POST as handleUploadPhoto } from "@/app/api/host/listings/[id]/photos/route";
import { GET as handleGetAmenities } from "@/app/api/host/amenities/route";
import { POST as handleOnboard } from "@/app/api/host/onboard/route";
import { NextRequest } from "next/server";

describe("Stage 3 Security & Integration: Host API Security Boundaries", () => {
  const dummyListingId = "b0000000-0000-0000-0000-000000000001";

  it("GET /api/host/listings: Rejects unauthenticated request with 401", async () => {
    const response = await handleGetListings();
    expect(response.status).toBe(401);

    const body = await response.json();
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("POST /api/host/listings: Rejects unauthenticated draft creation with 401", async () => {
    const request = new NextRequest("http://localhost:3000/api/host/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Malicious Injection Draft",
        host_id: "injected-host-id",
        role: "admin",
      }),
    });

    const response = await handleCreateListing(request);
    expect(response.status).toBe(401);

    const body = await response.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("GET /api/host/listings/[id]: Rejects unauthenticated access with 401", async () => {
    const request = new NextRequest(`http://localhost:3000/api/host/listings/${dummyListingId}`);
    const response = await handleGetListing(request, {
      params: Promise.resolve({ id: dummyListingId }),
    });

    expect(response.status).toBe(401);
  });

  it("PATCH /api/host/listings/[id]: Rejects unauthenticated update with 401", async () => {
    const request = new NextRequest(`http://localhost:3000/api/host/listings/${dummyListingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pricePerNight: 999 }),
    });

    const response = await handleUpdateListing(request, {
      params: Promise.resolve({ id: dummyListingId }),
    });

    expect(response.status).toBe(401);
  });

  it("DELETE /api/host/listings/[id]: Rejects unauthenticated archive request with 401", async () => {
    const request = new NextRequest(`http://localhost:3000/api/host/listings/${dummyListingId}`, {
      method: "DELETE",
    });

    const response = await handleArchiveListing(request, {
      params: Promise.resolve({ id: dummyListingId }),
    });

    expect(response.status).toBe(401);
  });

  it("POST /api/host/listings/[id]/publish: Rejects unauthenticated publish with 401", async () => {
    const request = new NextRequest(`http://localhost:3000/api/host/listings/${dummyListingId}/publish`, {
      method: "POST",
    });

    const response = await handlePublishListing(request, {
      params: Promise.resolve({ id: dummyListingId }),
    });

    expect(response.status).toBe(401);
  });

  it("POST /api/host/listings/[id]/archive: Rejects unauthenticated archive with 401", async () => {
    const request = new NextRequest(`http://localhost:3000/api/host/listings/${dummyListingId}/archive`, {
      method: "POST",
    });

    const response = await handleArchiveEndpoint(request, {
      params: Promise.resolve({ id: dummyListingId }),
    });

    expect(response.status).toBe(401);
  });

  it("POST /api/host/listings/[id]/photos: Rejects unauthenticated photo upload with 401", async () => {
    const formData = new FormData();
    const fakeFile = new File(["fake-image-content"], "photo.jpg", { type: "image/jpeg" });
    formData.append("file", fakeFile);

    const request = new NextRequest(`http://localhost:3000/api/host/listings/${dummyListingId}/photos`, {
      method: "POST",
      body: formData,
    });

    const response = await handleUploadPhoto(request, {
      params: Promise.resolve({ id: dummyListingId }),
    });

    expect(response.status).toBe(401);
  });

  it("POST /api/host/onboard: Rejects unauthenticated onboarding request with 401", async () => {
    const response = await handleOnboard();
    expect(response.status).toBe(401);

    const body = await response.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("GET /api/host/amenities: Successfully loads verified amenities catalog", async () => {
    const response = await handleGetAmenities();
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.data).toBeDefined();
    expect(body.data.amenities).toBeInstanceOf(Array);
    expect(body.data.amenities.length).toBeGreaterThan(0);
    expect(body.data.amenities[0]).toHaveProperty("key");
    expect(body.data.amenities[0]).toHaveProperty("label");
  });
});
