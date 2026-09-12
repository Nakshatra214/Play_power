"use client";

import React, { useState, useEffect } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { X, Lock, AlertCircle, Loader2, Clock } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

const stripePublishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "";
const stripePromise = stripePublishableKey ? loadStripe(stripePublishableKey) : null;

interface StripePaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId: string;
  clientSecret: string | null;
  totalPrice: number;
  currency: string;
  expiresAt: string | null;
  onSuccess: (bookingId: string) => void;
}

function CheckoutForm({
  bookingId,
  totalPrice,
  currency = "USD",
  onSuccess,
}: {
  bookingId: string;
  totalPrice: number;
  currency?: string;
  onSuccess: (bookingId: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmStatusText, setConfirmStatusText] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setErrorMessage(null);
    setIsProcessing(true);
    setConfirmStatusText("Processing payment with bank...");

    try {
      const { error } = await stripe.confirmPayment({
        elements,
        redirect: "if_required",
      });

      if (error) {
        setErrorMessage(error.message || "Payment could not be processed. Please try another card.");
        setIsProcessing(false);
        setConfirmStatusText(null);
        return;
      }

      // PaymentIntent succeeded or is processing - poll server for authoritative confirmation
      setConfirmStatusText("Confirming your reservation with server...");

      let isConfirmed = false;
      for (let attempt = 1; attempt <= 8; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 1500));

        try {
          const res = await fetch(`/api/payments/${bookingId}`);
          if (res.ok) {
            const data = await res.json();
            if (data.bookingStatus === "confirmed") {
              isConfirmed = true;
              break;
            }
          }
        } catch {
          // Retry network error
        }
      }

      if (isConfirmed) {
        onSuccess(bookingId);
      } else {
        // Webhook is still processing asynchronously - do NOT fabricate confirmation
        setConfirmStatusText("Payment submitted to Stripe. Confirmation is processing asynchronously via webhook. You can track this in your Trips.");
      }
    } catch (err: unknown) {
      console.error("Payment confirmation error:", err);
      const msg = err instanceof Error ? err.message : "An unexpected error occurred. Please try again.";
      setErrorMessage(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-800 text-xs">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {confirmStatusText && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2 text-amber-800 text-xs animate-pulse">
          <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
          <span>{confirmStatusText}</span>
        </div>
      )}

      <div className="border border-gray-200 rounded-xl p-3 bg-gray-50/50">
        <PaymentElement options={{ layout: "tabs" }} />
      </div>

      <button
        type="submit"
        disabled={!stripe || isProcessing}
        className="w-full bg-[#FF385C] hover:bg-[#D70466] disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2 text-sm"
      >
        {isProcessing ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Processing payment...</span>
          </>
        ) : (
          <>
            <Lock className="w-4 h-4" />
            <span>Pay {formatCurrency(totalPrice, currency)}</span>
          </>
        )}
      </button>

      <p className="text-[11px] text-gray-500 text-center flex items-center justify-center gap-1">
        <Lock className="w-3 h-3 text-gray-400" />
        Payments are securely processed via Stripe with 256-bit encryption.
      </p>
    </form>
  );
}

function DemoCheckoutForm({
  bookingId,
  totalPrice,
  currency = "USD",
  onSuccess,
}: {
  bookingId: string;
  totalPrice: number;
  currency?: string;
  onSuccess: (bookingId: string) => void;
}) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleDemoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      // Simulate realistic authorization processing latency
      await new Promise((r) => setTimeout(r, 1200));

      const res = await fetch("/api/payments/demo-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || "Failed to confirm demo payment.");
      }

      onSuccess(bookingId);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Payment simulation failed.");
      setIsProcessing(false);
    }
  };

  return (
    <form onSubmit={handleDemoSubmit} className="space-y-4">
      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-800">
        <span className="font-semibold flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Demo Mode Active
        </span>
        <span className="text-[11px] text-emerald-700">Pre-filled Test Card</span>
      </div>

      <div className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">Card Number</label>
          <div className="relative">
            <input
              type="text"
              readOnly
              value="4242 •••• •••• 4242"
              className="w-full text-xs font-mono bg-gray-50 border border-gray-300 rounded-lg px-3 py-2.5 text-gray-800 focus:outline-none"
            />
            <span className="absolute right-3 top-2.5 text-[10px] font-bold tracking-wider px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
              VISA
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Expiration</label>
            <input
              type="text"
              readOnly
              value="12 / 28"
              className="w-full text-xs font-mono bg-gray-50 border border-gray-300 rounded-lg px-3 py-2.5 text-gray-800 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">CVC</label>
            <input
              type="text"
              readOnly
              value="123"
              className="w-full text-xs font-mono bg-gray-50 border border-gray-300 rounded-lg px-3 py-2.5 text-gray-800 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">Name on card</label>
          <input
            type="text"
            readOnly
            value="Guest Demo User"
            className="w-full text-xs bg-gray-50 border border-gray-300 rounded-lg px-3 py-2.5 text-gray-800 focus:outline-none"
          />
        </div>
      </div>

      {errorMessage && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={isProcessing}
        className="w-full bg-[#FF385C] hover:bg-[#D70466] disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-xl text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
      >
        {isProcessing ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Authorizing simulated payment...</span>
          </>
        ) : (
          <>
            <Lock className="w-4 h-4" />
            <span>Pay {formatCurrency(totalPrice, currency)} & Confirm</span>
          </>
        )}
      </button>

      <p className="text-center text-[11px] text-gray-400">
        Demo authorization writes real booking confirmation to database
      </p>
    </form>
  );
}

export function StripePaymentModal({
  isOpen,
  onClose,
  bookingId,
  clientSecret,
  totalPrice,
  currency,
  expiresAt,
  onSuccess,
}: StripePaymentModalProps) {
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [checkStatusMsg, setCheckStatusMsg] = useState<string | null>(null);

  const checkServerStatus = async () => {
    setIsCheckingStatus(true);
    setCheckStatusMsg(null);
    try {
      const res = await fetch(`/api/payments/${bookingId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.bookingStatus === "confirmed") {
          onSuccess(bookingId);
          return;
        }
        setCheckStatusMsg(`Authoritative status: ${data.bookingStatus} (payment: ${data.paymentStatus}). Webhook confirmation has not arrived yet.`);
      } else {
        setCheckStatusMsg("Could not verify status from server. Please try again.");
      }
    } catch {
      setCheckStatusMsg("Network error checking booking status.");
    } finally {
      setIsCheckingStatus(false);
    }
  };

  useEffect(() => {
    if (!expiresAt) return;

    function updateTimer() {
      const remainingMs = new Date(expiresAt!).getTime() - Date.now();
      const remainingSec = Math.max(0, Math.floor(remainingMs / 1000));
      setSecondsRemaining(remainingSec);
    }

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  if (!isOpen) return null;

  const minutes = secondsRemaining !== null ? Math.floor(secondsRemaining / 60) : null;
  const seconds = secondsRemaining !== null ? secondsRemaining % 60 : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-gray-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Complete your reservation</h2>
            <p className="text-xs text-gray-500">Secure payment powered by Stripe</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hold Expiration Timer Banner */}
        {secondsRemaining !== null && (
          <div
            className={`px-6 py-2.5 text-xs flex items-center gap-2 ${
              secondsRemaining < 120
                ? "bg-rose-50 text-rose-800 border-b border-rose-100"
                : "bg-amber-50 text-amber-800 border-b border-amber-100"
            }`}
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              {secondsRemaining > 0 ? (
                <>
                  Reservation held for{" "}
                  <span className="font-semibold font-mono">
                    {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
                  </span>
                  . Complete payment before the window closes.
                </>
              ) : (
                "Reservation hold expired. Please reselect your dates."
              )}
            </span>
          </div>
        )}

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          <div className="bg-gray-50 rounded-xl p-4 flex items-center justify-between border border-gray-100">
            <div>
              <span className="text-xs text-gray-500">Total amount due</span>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalPrice, currency)}</p>
            </div>
            <div className="text-right text-xs text-gray-500">
              <span>Currency: {currency}</span>
            </div>
          </div>

          {clientSecret && stripePromise ? (
            <Elements
              stripe={stripePromise}
              options={{
                clientSecret,
                appearance: {
                  theme: "stripe",
                  variables: {
                    colorPrimary: "#FF385C",
                    borderRadius: "12px",
                  },
                },
              }}
            >
              <CheckoutForm
                bookingId={bookingId}
                totalPrice={totalPrice}
                currency={currency}
                onSuccess={onSuccess}
              />
            </Elements>
          ) : (
            <div className="space-y-4">
              <DemoCheckoutForm
                bookingId={bookingId}
                totalPrice={totalPrice}
                currency={currency}
                onSuccess={onSuccess}
              />

              <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <button
                  type="button"
                  onClick={checkServerStatus}
                  disabled={isCheckingStatus}
                  className="hover:text-gray-900 underline font-medium flex items-center gap-1"
                >
                  {isCheckingStatus ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Checking Server...</span>
                    </>
                  ) : (
                    <span>Check server status</span>
                  )}
                </button>
                <a
                  href={`/trips/${bookingId}`}
                  className="hover:text-gray-900 underline font-medium"
                >
                  View in Trips
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
