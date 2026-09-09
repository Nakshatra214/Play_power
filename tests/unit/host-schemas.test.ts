import { describe, it, expect } from "vitest";
import {
  createListingDraftSchema,
  updateListingSchema,
  reorderPhotosSchema,
  validatePublishReadiness,
} from "@/lib/validation/schemas";

describe("Stage 3 Host Validation: createListingDraftSchema", () => {
  it("accepts a minimal draft with only a valid title", () => {
    const result = createListingDraftSchema.safeParse({
      title: "Cozy Mountain Cabin",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("Cozy Mountain Cabin");
      expect(result.data.guests).toBe(1);
      expect(result.data.pricePerNight).toBe(100);
      expect(result.data.currency).toBe("USD");
      expect(result.data.propertyType).toBe("Entire villa");
    }
  });

  it("rejects an empty title for draft creation", () => {
    const result = createListingDraftSchema.safeParse({
      title: "",
    });

    expect(result.success).toBe(false);
  });

  it("rejects a title exceeding maximum length (100 chars)", () => {
    const result = createListingDraftSchema.safeParse({
      title: "A".repeat(101),
    });

    expect(result.success).toBe(false);
  });

  it("strips client-provided host_id or role if attempted", () => {
    const payload = {
      title: "Legitimate Cabin",
      host_id: "malicious-host-uuid",
      role: "admin",
      status: "published",
    };

    const result = createListingDraftSchema.safeParse(payload);
    expect(result.success).toBe(true);
    if (result.success) {
      // Must not parse unauthorized injection fields
      expect((result.data as Record<string, unknown>).host_id).toBeUndefined();
      expect((result.data as Record<string, unknown>).role).toBeUndefined();
      expect((result.data as Record<string, unknown>).status).toBeUndefined();
    }
  });
});

describe("Stage 3 Host Validation: updateListingSchema", () => {
  it("allows partial updates to individual listing attributes", () => {
    const result = updateListingSchema.safeParse({
      pricePerNight: 285,
      guests: 6,
      amenityIds: ["b0000000-0000-0000-0000-000000000001"],
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.pricePerNight).toBe(285);
      expect(result.data.guests).toBe(6);
      expect(result.data.amenityIds).toHaveLength(1);
    }
  });

  it("rejects negative or sub-minimum price per night (< $10)", () => {
    const result = updateListingSchema.safeParse({
      pricePerNight: 5,
    });

    expect(result.success).toBe(false);
  });

  it("rejects invalid guest capacity (< 1)", () => {
    const result = updateListingSchema.safeParse({
      guests: 0,
    });

    expect(result.success).toBe(false);
  });
});

describe("Stage 3 Photo Ordering: reorderPhotosSchema", () => {
  it("validates valid photo reordering and hero assignment", () => {
    const result = reorderPhotosSchema.safeParse({
      photos: [
        { id: "b0000000-0000-0000-0000-000000000001", displayOrder: 0, isHero: true },
        { id: "b0000000-0000-0000-0000-000000000002", displayOrder: 1, isHero: false },
        { id: "b0000000-0000-0000-0000-000000000003", displayOrder: 2, isHero: false },
      ],
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.photos).toHaveLength(3);
      expect(result.data.photos[0].isHero).toBe(true);
    }
  });

  it("rejects payloads missing photo id or displayOrder", () => {
    const result = reorderPhotosSchema.safeParse({
      photos: [{ id: "b0000000-0000-0000-0000-000000000001" }],
    });

    expect(result.success).toBe(false);
  });
});

describe("Stage 3 Publish Validation: validatePublishReadiness", () => {
  const completeListing = {
    title: "Luxury Aspen Ski Chalet",
    description: "Experience the ultimate alpine getaway in our private architectural retreat nestled high in the Rockies.",
    propertyType: "Entire chalet",
    addressLine: "742 Evergreen Terrace",
    city: "Aspen",
    country: "United States",
    guests: 8,
    bedrooms: 4,
    beds: 5,
    bathrooms: 4.5,
    pricePerNight: 650,
    photosCount: 5,
  };

  it("approves publication when all requirements are satisfied", () => {
    const result = validatePublishReadiness(completeListing);
    expect(result.ready).toBe(true);
    expect(result.missingFields).toHaveLength(0);
    expect(Object.keys(result.errors)).toHaveLength(0);
  });

  it("rejects publication if title is less than 5 characters", () => {
    const result = validatePublishReadiness({
      ...completeListing,
      title: "Cozy",
    });

    expect(result.ready).toBe(false);
    expect(result.missingFields).toContain("title");
    expect(result.errors.title).toBeDefined();
  });

  it("rejects publication if description is less than 20 characters", () => {
    const result = validatePublishReadiness({
      ...completeListing,
      description: "Short desc",
    });

    expect(result.ready).toBe(false);
    expect(result.missingFields).toContain("description");
  });

  it("rejects publication if photosCount is 0", () => {
    const result = validatePublishReadiness({
      ...completeListing,
      photosCount: 0,
    });

    expect(result.ready).toBe(false);
    expect(result.missingFields).toContain("photos");
    expect(result.errors.photos).toBe("At least one listing photo is required to publish");
  });

  it("rejects publication if city or country is missing", () => {
    const result = validatePublishReadiness({
      ...completeListing,
      city: "",
    });

    expect(result.ready).toBe(false);
    expect(result.missingFields).toContain("city");
  });

  it("rejects publication if price is below $10", () => {
    const result = validatePublishReadiness({
      ...completeListing,
      pricePerNight: 8,
    });

    expect(result.ready).toBe(false);
    expect(result.missingFields).toContain("pricePerNight");
  });
});
