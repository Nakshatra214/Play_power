import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  isResendConfigured,
  sendEmail,
  sendWelcomeEmail,
  sendBookingConfirmationEmail,
  sendHostBookingAlertEmail,
  sendBookingCancellationEmail,
  resend,
} from "@/lib/email/service";

describe("Resend Email Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reports configuration status correctly", () => {
    expect(typeof isResendConfigured).toBe("boolean");
  });

  it("handles email dispatch when Resend client is available", async () => {
    if (!resend) {
      const res = await sendEmail({
        to: "test@example.com",
        subject: "Test Subject",
        html: "<p>Test</p>",
      });
      expect(res.success).toBe(false);
      expect(res.error).toBe("RESEND_NOT_CONFIGURED");
      return;
    }

    // Mock send method on resend instance
    const sendSpy = vi.spyOn(resend.emails, "send").mockResolvedValueOnce({
      data: { id: "resend_mock_email_123" },
      error: null,
      headers: null,
    } as any);

    const result = await sendEmail({
      to: "nakshatragautam313@gmail.com",
      subject: "Welcome to PlayPower Airbnb!",
      html: "<p>Hello World</p>",
    });

    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(result.success).toBe(true);
    expect(result.id).toBe("resend_mock_email_123");
  });

  it("catches Resend sandbox restrictions gracefully and does not throw", async () => {
    if (!resend) return;

    vi.spyOn(resend.emails, "send").mockResolvedValueOnce({
      data: null,
      error: {
        name: "validation_error",
        message:
          "You can only send testing emails to your own email address (nakshatragautam313@gmail.com). To send to other users, verify a domain.",
      } as any,
      headers: null,
    } as any);

    const result = await sendEmail({
      to: "unverified-guest@example.com",
      subject: "Booking Receipt",
      html: "<p>Receipt</p>",
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain("only send testing emails");
  });

  it("sends welcome email with formatted recipient and subject", async () => {
    if (!resend) return;

    const sendSpy = vi.spyOn(resend.emails, "send").mockResolvedValueOnce({
      data: { id: "welcome_email_id" },
      error: null,
      headers: null,
    } as any);

    const res = await sendWelcomeEmail({
      to: "guest@example.com",
      fullName: "Aditi Rao",
    });

    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "guest@example.com",
        subject: "Welcome to PlayPower Airbnb!",
      })
    );
    expect(res.success).toBe(true);
  });

  it("sends booking confirmation email with detailed receipt attributes", async () => {
    if (!resend) return;

    const sendSpy = vi.spyOn(resend.emails, "send").mockResolvedValueOnce({
      data: { id: "booking_email_id" },
      error: null,
      headers: null,
    } as any);

    const res = await sendBookingConfirmationEmail({
      to: "guest@example.com",
      guestName: "Rohan Verma",
      listingTitle: "Luxury Heritage Villa in Jaipur",
      checkIn: "2026-10-10",
      checkOut: "2026-10-15",
      guestsCount: 4,
      totalPrice: 45000,
      currency: "INR",
      bookingId: "bkg_9876543210",
    });

    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "guest@example.com",
        subject: "Reservation Confirmed: Luxury Heritage Villa in Jaipur",
      })
    );
    expect(res.success).toBe(true);
  });

  it("sends host alert email with booking and guest details", async () => {
    if (!resend) return;

    const sendSpy = vi.spyOn(resend.emails, "send").mockResolvedValueOnce({
      data: { id: "host_alert_id" },
      error: null,
      headers: null,
    } as any);

    const res = await sendHostBookingAlertEmail({
      to: "host@example.com",
      hostName: "Vikram Singh",
      guestName: "Priya Sharma",
      listingTitle: "Goa Beachfront Villa",
      checkIn: "2026-11-01",
      checkOut: "2026-11-05",
      guestsCount: 2,
      totalPrice: 28000,
      currency: "INR",
      bookingId: "bkg_goa_001",
    });

    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "host@example.com",
        subject: "New Booking Alert: Priya Sharma booked Goa Beachfront Villa!",
      })
    );
    expect(res.success).toBe(true);
  });

  it("sends cancellation email with refund status", async () => {
    if (!resend) return;

    const sendSpy = vi.spyOn(resend.emails, "send").mockResolvedValueOnce({
      data: { id: "cancel_email_id" },
      error: null,
      headers: null,
    } as any);

    const res = await sendBookingCancellationEmail({
      to: "guest@example.com",
      userName: "Priya Sharma",
      listingTitle: "Goa Beachfront Villa",
      checkIn: "2026-11-01",
      checkOut: "2026-11-05",
      bookingId: "bkg_goa_001",
      refundAmount: 28000,
      currency: "INR",
    });

    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "guest@example.com",
        subject: "Reservation Cancelled: Goa Beachfront Villa",
      })
    );
    expect(res.success).toBe(true);
  });
});
