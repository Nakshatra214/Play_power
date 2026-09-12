import "server-only";
import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/supabase/server";

const apiKey = process.env.RESEND_API_KEY;
const defaultFrom = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";

export const isResendConfigured = Boolean(apiKey);

export const resend = isResendConfigured ? new Resend(apiKey) : null;

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  from?: string;
}

/**
 * Sends a transactional email via Resend with fail-safe error handling.
 * Ensures external email delivery failures never compromise core database transactions.
 */
export async function sendEmail({
  to,
  subject,
  html,
  from = defaultFrom,
}: SendEmailParams): Promise<{ success: boolean; id?: string; error?: string }> {
  if (!resend) {
    console.info(`[Email Service] Resend not configured. Skipping email to ${to} (${subject})`);
    return { success: false, error: "RESEND_NOT_CONFIGURED" };
  }

  try {
    const { data, error } = await resend.emails.send({
      from,
      to,
      subject,
      html,
    });

    if (error) {
      // In Resend free sandbox, sending to unverified recipients produces a friendly warning
      if (
        error.message?.includes("only send testing emails to your own email address") ||
        error.message?.includes("Please use our testing email address") ||
        error.message?.includes("domains like")
      ) {
        console.warn(
          `[Email Service Sandbox Notice] Resend sandbox permits sending only to your verified account email (nakshatragautam313@gmail.com). To send to all guests/hosts, verify your domain at resend.com/domains.`
        );
      } else {
        console.error(`[Email Service Error] Failed to send email to ${to}:`, error.message);
      }
      return { success: false, error: error.message };
    }

    return { success: true, id: data?.id };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`[Email Service Error] Unexpected error sending email to ${to}:`, message);
    return { success: false, error: message };
  }
}

/**
 * 1. Welcome Email for New Signups
 */
export async function sendWelcomeEmail(params: {
  to: string;
  fullName: string;
}): Promise<{ success: boolean; id?: string }> {
  const { to, fullName } = params;
  const subject = "Welcome to PlayPower Airbnb!";
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7f7f7; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 30px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.08); }
          .header { background: #FF385C; padding: 24px; text-align: center; color: #ffffff; }
          .content { padding: 32px 24px; color: #333333; line-height: 1.6; }
          .button { display: inline-block; background: #FF385C; color: #ffffff !important; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 16px; }
          .footer { padding: 20px; background: #fafafa; border-top: 1px solid #eeeeee; text-align: center; font-size: 13px; color: #888888; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 24px;">Welcome to PlayPower</h1>
          </div>
          <div class="content">
            <h2 style="margin-top: 0;">Hi ${fullName},</h2>
            <p>Your account has been created and automatically verified! You are now ready to explore unique stays across India, plan unforgettable vacations, or become a host.</p>
            <p>Ready to discover your next getaway?</p>
            <p style="text-align: center;">
              <a href="https://playpower-airbnb.vercel.app/search" class="button">Explore Stays</a>
            </p>
          </div>
          <div class="footer">
            &copy; ${new Date().getFullYear()} PlayPower Airbnb Marketplace. All rights reserved.
          </div>
        </div>
      </body>
    </html>
  `;

  return sendEmail({ to, subject, html });
}

/**
 * 2. Guest Booking Confirmation Receipt
 */
export async function sendBookingConfirmationEmail(params: {
  to: string;
  guestName: string;
  listingTitle: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  totalPrice: number;
  currency: string;
  bookingId: string;
}): Promise<{ success: boolean; id?: string }> {
  const {
    to,
    guestName,
    listingTitle,
    checkIn,
    checkOut,
    guestsCount,
    totalPrice,
    currency,
    bookingId,
  } = params;

  const subject = `Reservation Confirmed: ${listingTitle}`;
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7f7f7; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 30px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.08); }
          .header { background: #008489; padding: 24px; text-align: center; color: #ffffff; }
          .content { padding: 32px 24px; color: #333333; line-height: 1.6; }
          .receipt-box { background: #f9f9f9; border: 1px solid #e0e0e0; border-radius: 8px; padding: 18px; margin: 20px 0; }
          .row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 15px; }
          .row.total { border-top: 1px solid #dddddd; padding-top: 10px; font-weight: bold; font-size: 17px; }
          .button { display: inline-block; background: #FF385C; color: #ffffff !important; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 16px; }
          .footer { padding: 20px; background: #fafafa; border-top: 1px solid #eeeeee; text-align: center; font-size: 13px; color: #888888; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 22px;">Reservation Confirmed!</h1>
          </div>
          <div class="content">
            <p>Hi <strong>${guestName}</strong>,</p>
            <p>Pack your bags! Your reservation at <strong>${listingTitle}</strong> has been confirmed.</p>
            
            <div class="receipt-box">
              <div class="row"><span>Booking ID:</span> <span>#${bookingId.slice(0, 8)}</span></div>
              <div class="row"><span>Check-in:</span> <span>${checkIn}</span></div>
              <div class="row"><span>Check-out:</span> <span>${checkOut}</span></div>
              <div class="row"><span>Guests:</span> <span>${guestsCount}</span></div>
              <div class="row total"><span>Total Paid:</span> <span>${currency} ${totalPrice.toLocaleString()}</span></div>
            </div>

            <p style="text-align: center;">
              <a href="https://playpower-airbnb.vercel.app/trips/${bookingId}" class="button">View Reservation Details</a>
            </p>
          </div>
          <div class="footer">
            &copy; ${new Date().getFullYear()} PlayPower Airbnb Marketplace &middot; Secure Transactions Powered by Stripe
          </div>
        </div>
      </body>
    </html>
  `;

  return sendEmail({ to, subject, html });
}

/**
 * 3. Host New Reservation Notification Alert
 */
export async function sendHostBookingAlertEmail(params: {
  to: string;
  hostName: string;
  guestName: string;
  listingTitle: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  totalPrice: number;
  currency: string;
  bookingId: string;
}): Promise<{ success: boolean; id?: string }> {
  const {
    to,
    hostName,
    guestName,
    listingTitle,
    checkIn,
    checkOut,
    guestsCount,
    totalPrice,
    currency,
    bookingId,
  } = params;

  const subject = `New Booking Alert: ${guestName} booked ${listingTitle}!`;
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7f7f7; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 30px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.08); }
          .header { background: #FF385C; padding: 24px; text-align: center; color: #ffffff; }
          .content { padding: 32px 24px; color: #333333; line-height: 1.6; }
          .details-box { background: #f9f9f9; border: 1px solid #e0e0e0; border-radius: 8px; padding: 18px; margin: 20px 0; }
          .row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 15px; }
          .button { display: inline-block; background: #008489; color: #ffffff !important; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 16px; }
          .footer { padding: 20px; background: #fafafa; border-top: 1px solid #eeeeee; text-align: center; font-size: 13px; color: #888888; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 22px;">New Reservation Received!</h1>
          </div>
          <div class="content">
            <p>Congratulations <strong>${hostName}</strong>,</p>
            <p>You have received a confirmed reservation for <strong>${listingTitle}</strong>.</p>
            
            <div class="details-box">
              <div class="row"><span>Guest:</span> <span>${guestName}</span></div>
              <div class="row"><span>Dates:</span> <span>${checkIn} &rarr; ${checkOut}</span></div>
              <div class="row"><span>Guests:</span> <span>${guestsCount}</span></div>
              <div class="row"><span>Payout Earnings:</span> <span><strong>${currency} ${totalPrice.toLocaleString()}</strong></span></div>
            </div>

            <p style="text-align: center;">
              <a href="https://playpower-airbnb.vercel.app/host/reservations" class="button">Manage Reservation</a>
            </p>
          </div>
          <div class="footer">
            &copy; ${new Date().getFullYear()} PlayPower Airbnb Marketplace &middot; Host Dashboard
          </div>
        </div>
      </body>
    </html>
  `;

  return sendEmail({ to, subject, html });
}

/**
 * 4. Booking Cancellation Notification
 */
export async function sendBookingCancellationEmail(params: {
  to: string;
  userName: string;
  listingTitle: string;
  checkIn: string;
  checkOut: string;
  bookingId: string;
  refundAmount?: number;
  currency?: string;
}): Promise<{ success: boolean; id?: string }> {
  const { to, userName, listingTitle, checkIn, checkOut, bookingId, refundAmount, currency = "INR" } = params;

  const subject = `Reservation Cancelled: ${listingTitle}`;
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7f7f7; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 30px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.08); }
          .header { background: #484848; padding: 24px; text-align: center; color: #ffffff; }
          .content { padding: 32px 24px; color: #333333; line-height: 1.6; }
          .box { background: #fdf2f2; border: 1px solid #f8b4b4; border-radius: 8px; padding: 18px; margin: 20px 0; }
          .footer { padding: 20px; background: #fafafa; border-top: 1px solid #eeeeee; text-align: center; font-size: 13px; color: #888888; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 22px;">Reservation Cancelled</h1>
          </div>
          <div class="content">
            <p>Hi <strong>${userName}</strong>,</p>
            <p>This email confirms that reservation <strong>#${bookingId.slice(0, 8)}</strong> for <strong>${listingTitle}</strong> (${checkIn} to ${checkOut}) has been cancelled.</p>
            
            ${refundAmount !== undefined && refundAmount > 0 ? `
              <div class="box">
                <strong>Refund Status:</strong> A refund of <strong>${currency} ${refundAmount.toLocaleString()}</strong> has been initiated back to your original payment method.
              </div>
            ` : ''}
          </div>
          <div class="footer">
            &copy; ${new Date().getFullYear()} PlayPower Airbnb Marketplace
          </div>
        </div>
      </body>
    </html>
  `;

  return sendEmail({ to, subject, html });
}

/**
 * Resolves a user's email address and profile name safely from Supabase.
 */
export async function resolveUserContact(userId: string): Promise<{ email: string | null; fullName: string }> {
  try {
    const [userRes, profileRes] = await Promise.all([
      supabaseAdmin.auth.admin.getUserById(userId),
      supabaseAdmin.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
    ]);

    const email = userRes.data?.user?.email || null;
    const fullName =
      profileRes.data?.full_name ||
      userRes.data?.user?.user_metadata?.full_name ||
      (email ? email.split("@")[0] : "Guest");

    return { email, fullName };
  } catch (err) {
    console.warn(`[Email Service] Failed to resolve contact for user ${userId}:`, err);
    return { email: null, fullName: "Guest" };
  }
}

/**
 * Dispatches confirmation receipt to the guest and booking alert to the host.
 * Non-blocking, fails safe if Resend domain is in sandbox or recipient is restricted.
 */
export async function sendPaidBookingEmails(params: {
  bookingId: string;
  guestId: string;
  hostId: string;
  listingTitle: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  totalPrice: number;
  currency: string;
}): Promise<void> {
  try {
    const [guestContact, hostContact] = await Promise.all([
      resolveUserContact(params.guestId),
      resolveUserContact(params.hostId),
    ]);

    const tasks: Promise<unknown>[] = [];

    if (guestContact.email) {
      tasks.push(
        sendBookingConfirmationEmail({
          to: guestContact.email,
          guestName: guestContact.fullName,
          listingTitle: params.listingTitle,
          checkIn: params.checkIn,
          checkOut: params.checkOut,
          guestsCount: params.guestsCount,
          totalPrice: params.totalPrice,
          currency: params.currency,
          bookingId: params.bookingId,
        })
      );
    }

    if (hostContact.email) {
      tasks.push(
        sendHostBookingAlertEmail({
          to: hostContact.email,
          hostName: hostContact.fullName,
          guestName: guestContact.fullName,
          listingTitle: params.listingTitle,
          checkIn: params.checkIn,
          checkOut: params.checkOut,
          guestsCount: params.guestsCount,
          totalPrice: params.totalPrice,
          currency: params.currency,
          bookingId: params.bookingId,
        })
      );
    }

    await Promise.allSettled(tasks);
  } catch (err) {
    console.warn(`[Email Service] Failed to dispatch paid booking emails for booking ${params.bookingId}:`, err);
  }
}

/**
 * Dispatches reservation cancellation email to the guest.
 */
export async function sendCancellationEmailForBooking(params: {
  bookingId: string;
  guestId: string;
  listingTitle: string;
  checkIn: string;
  checkOut: string;
  refundAmount?: number;
  currency?: string;
}): Promise<void> {
  try {
    const guestContact = await resolveUserContact(params.guestId);
    if (guestContact.email) {
      await sendBookingCancellationEmail({
        to: guestContact.email,
        userName: guestContact.fullName,
        listingTitle: params.listingTitle,
        checkIn: params.checkIn,
        checkOut: params.checkOut,
        bookingId: params.bookingId,
        refundAmount: params.refundAmount,
        currency: params.currency,
      });
    }
  } catch (err) {
    console.warn(`[Email Service] Failed to dispatch cancellation email for booking ${params.bookingId}:`, err);
  }
}

