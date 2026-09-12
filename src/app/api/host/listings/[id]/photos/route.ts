import { NextRequest, NextResponse } from "next/server";
import { requireHost, assertListingOwnership } from "@/lib/auth/server";
import { hostRateLimiter } from "@/lib/security/rate-limiter";
import { supabaseAdmin } from "@/lib/supabase/server";
import { addListingPhoto } from "@/lib/data/host-listings";
import { handleHostApiError } from "@/lib/api/error-response";
import { isValidUuid, sanitizeText } from "@/lib/validation/sanitizer";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const ALLOWED_MIME_TYPES = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/jpg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const { id: listingId } = await params;
    if (!listingId || !isValidUuid(listingId)) {
      return NextResponse.json(
        { error: { code: "BAD_REQUEST", message: "Invalid listing ID format." } },
        { status: 400 }
      );
    }
    const profile = await requireHost();

    // 1. Rate limiting
    const rateCheck = await hostRateLimiter.check(`host-upload-photo:${profile.id}`, 30, 60_000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many upload requests. Please wait." } },
        { status: 429 }
      );
    }

    // 2. Authorize host ownership
    await assertListingOwnership(listingId, profile.id);

    // 3. Parse Multipart Form Data
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const rawRoomLabel = (formData.get("roomLabel") as string) || null;
    const rawCaption = (formData.get("caption") as string) || null;
    const roomLabel = rawRoomLabel ? sanitizeText(rawRoomLabel) : null;
    const caption = rawCaption ? sanitizeText(rawCaption) : null;
    const isHero = formData.get("isHero") === "true";

    if (!file || typeof file === "string") {
      return NextResponse.json(
        { error: { code: "FILE_REQUIRED", message: "No image file provided." } },
        { status: 400 }
      );
    }

    // 4. Validate MIME type
    const extension = ALLOWED_MIME_TYPES.get(file.type.toLowerCase());
    if (!extension) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_FILE_TYPE",
            message: "Unsupported file type. Only JPEG, PNG, and WEBP images are allowed.",
          },
        },
        { status: 400 }
      );
    }

    // 5. Validate file size
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        {
          error: {
            code: "FILE_TOO_LARGE",
            message: "File size exceeds the 5MB limit.",
          },
        },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: { code: "EMPTY_FILE", message: "File is empty." } },
        { status: 400 }
      );
    }

    // 6. Generate server-safe path (never trust client filename)
    const fileUuid = crypto.randomUUID();
    const storageKey = `listings/${listingId}/${fileUuid}.${extension}`;
    const fileBuffer = Buffer.from(await file.arrayBuffer());

    // 7. Upload to Supabase Storage
    const { error: uploadError } = await supabaseAdmin.storage
      .from("listing-photos")
      .upload(storageKey, fileBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Supabase storage upload error:", uploadError);
      return NextResponse.json(
        { error: { code: "UPLOAD_FAILED", message: "Failed to upload file to storage." } },
        { status: 500 }
      );
    }

    // 8. Construct authoritative public URL
    const publicUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/listing-photos/${storageKey}`;

    // 9. Save in DB with ownership check
    try {
      const savedPhoto = await addListingPhoto(listingId, profile.id, {
        storagePath: publicUrl,
        roomLabel,
        caption,
        isHero,
      });

      return NextResponse.json({ data: { photo: savedPhoto } }, { status: 201 });
    } catch (dbErr: unknown) {
      // Orphan cleanup on DB failure
      console.error("DB photo insert failed, cleaning up uploaded file:", dbErr);
      await supabaseAdmin.storage.from("listing-photos").remove([storageKey]);
      throw dbErr;
    }
  } catch (err: unknown) {
    return handleHostApiError(err, "Failed to process photo upload.");
  }
}
