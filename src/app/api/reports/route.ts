import { NextRequest, NextResponse } from "next/server";
import { requireUser, assertNotSuspended, AuthError } from "@/lib/auth/server";
import { createReport, getUserSubmittedReports, ReportError } from "@/lib/data/reports";
import { createReportSchema, formatZodError } from "@/lib/validation/schemas";
import { reportRateLimiter } from "@/lib/security/rate-limiter";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    await assertNotSuspended(user.id);

    // Rate limiting: 10 reports per 15 minutes per user
    const rl = await reportRateLimiter.check(`report:${user.id}`, 10, 900_000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many reports submitted. Please try again later.",
          },
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = createReportSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 422 });
    }

    const result = await createReport({
      reporterId: user.id,
      targetType: parsed.data.targetType,
      targetId: parsed.data.targetId,
      reason: parsed.data.reason,
      description: parsed.data.description,
    });

    return NextResponse.json(
      {
        success: true,
        reportId: result.id,
        message: "Report submitted successfully for moderation review.",
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    if (err instanceof ReportError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    console.error("Unexpected error in POST /api/reports:", err);
    return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Failed to submit report." } }, { status: 500 });
  }
}

export async function GET() {
  try {
    const user = await requireUser();
    const reports = await getUserSubmittedReports(user.id);

    return NextResponse.json({ reports });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    console.error("Unexpected error in GET /api/reports:", err);
    return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Failed to load reports." } }, { status: 500 });
  }
}
