"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  QrCode,
  ShieldCheck,
  Smartphone,
  Wallet,
} from "lucide-react";

import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

const GUEST_SESSION_KEY = "alibros-guest-session-id";

type BackendPaymentConfig = {
  upi_id?: string;
  upiId?: string;
  account_name?: string;
  merchant_name?: string;
  qr_image?: string;
  qr_code_url?: string;
  qr_image_url?: string;
  amount?: number | string;
  total_amount?: number | string;
  grand_total?: number | string;
};

function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token") || localStorage.getItem("user_token");
}

function getRequestHeaders() {
  if (typeof window === "undefined") return {};
  const token = getAuthToken();
  const sessionId = localStorage.getItem(GUEST_SESSION_KEY);

  const headers: Record<string, string> = {};
  if (sessionId) headers["X-Session-Id"] = sessionId;
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

function resolveMediaUrl(url?: string): string {
  if (!url) return "";
  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("data:image/")
  ) {
    return url;
  }
  const baseUrl = (process.env.NEXT_PUBLIC_API_URL || "").replace(
    /\/api\/?$/,
    ""
  );
  const cleanPath = url.startsWith("/") ? url : `/${url}`;
  return baseUrl ? `${baseUrl}${cleanPath}` : cleanPath;
}

function PaymentPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [loadingConfig, setLoadingConfig] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [paymentSubmitted, setPaymentSubmitted] = useState(false);
  const [utrReference, setUtrReference] = useState("");

  const [upiId, setUpiId] = useState("");
  const [merchantName, setMerchantName] = useState("ALIBROS Bakery");
  const [backendQrImage, setBackendQrImage] = useState("");
  const [orderAmount, setOrderAmount] = useState<number>(0);
  const [paymentId, setPaymentId] = useState<number | null>(null);

  const paymentIdParam = searchParams.get("payment_id");
  const amountParam = Number(searchParams.get("amount"));

  const fetchUpiAndQrFromBackend = useCallback(async () => {
    try {
      setLoadingConfig(true);

      let resolvedPaymentId = Number(paymentIdParam);
      let fallbackAmount =
        Number.isFinite(amountParam) && amountParam > 0 ? amountParam : 0;

      if (typeof window !== "undefined") {
        try {
          const rawPending = sessionStorage.getItem("alibros-pending-payment");
          if (rawPending) {
            const parsed = JSON.parse(rawPending);
            if (!resolvedPaymentId && Number(parsed?.payment_id) > 0) {
              resolvedPaymentId = Number(parsed.payment_id);
            }
            if (fallbackAmount <= 0 && Number(parsed?.amount) > 0) {
              fallbackAmount = Number(parsed.amount);
            }
          }
        } catch {
          // ignore parse error
        }
      }

      if (resolvedPaymentId > 0) {
        setPaymentId(resolvedPaymentId);
      }

      const res = await axiosInstance.get(ProjectApiList.paymentSettings, {
        headers: getRequestHeaders(),
        params:
          resolvedPaymentId > 0
            ? { payment_id: resolvedPaymentId }
            : undefined,
      });

      const payload: BackendPaymentConfig =
        res?.data?.data ?? res?.data?.payment ?? res?.data ?? {};

      const fetchedUpi = (payload.upi_id || payload.upiId || "").trim();
      const fetchedName = (
        payload.account_name ||
        payload.merchant_name ||
        "ALIBROS Bakery"
      ).trim();

      const rawQr =
        payload.qr_image || payload.qr_code_url || payload.qr_image_url || "";
      const resolvedQr = resolveMediaUrl(rawQr);

      const rawAmount = Number(
        payload.amount ?? payload.total_amount ?? payload.grand_total
      );

      setUpiId(fetchedUpi);
      setMerchantName(fetchedName);
      setBackendQrImage(resolvedQr);

      if (Number.isFinite(rawAmount) && rawAmount > 0) {
        setOrderAmount(rawAmount);
      } else if (fallbackAmount > 0) {
        setOrderAmount(fallbackAmount);
      }
    } catch (error) {
      console.error("Failed to fetch UPI & QR from backend:", error);
      toast.error("Could not load UPI and QR details.");
      if (Number.isFinite(amountParam) && amountParam > 0) {
        setOrderAmount(amountParam);
      }
    } finally {
      setLoadingConfig(false);
    }
  }, [amountParam, paymentIdParam]);

  useEffect(() => {
    fetchUpiAndQrFromBackend();
  }, [fetchUpiAndQrFromBackend]);

  const formattedAmount = useMemo(
    () =>
      orderAmount.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [orderAmount]
  );

  const upiLink = useMemo(() => {
    if (!upiId) return "";
    const params = new URLSearchParams({
      pa: upiId,
      pn: merchantName,
      cu: "INR",
      tn: paymentId
        ? `ALIBROS Bakery Order #${paymentId}`
        : "ALIBROS Bakery Order Payment",
    });
    if (orderAmount > 0) {
      params.set("am", orderAmount.toFixed(2));
    }
    return `upi://pay?${params.toString()}`;
  }, [merchantName, orderAmount, paymentId, upiId]);

  const qrSrc = useMemo(() => {
    if (backendQrImage) return backendQrImage;
    if (!upiLink) return "";
    return `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=12&data=${encodeURIComponent(
      upiLink
    )}`;
  }, [backendQrImage, upiLink]);

  const handleCopyUpi = async () => {
    if (!upiId) return;
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      toast.success("UPI ID copied.");
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Please copy it manually.");
    }
  };

  const handleConfirmAndPlaceOrder = async () => {
    if (!paymentSubmitted || submitting) return;

    try {
      setSubmitting(true);
      const res = await axiosInstance.post(
        ProjectApiList.paymentConfirmUpi,
        {
          payment_id: paymentId || undefined,
          payment_method: "upi",
          upi_id: upiId || undefined,
          utr_number: utrReference.trim() || undefined,
          amount: orderAmount > 0 ? orderAmount : undefined,
        },
        { headers: getRequestHeaders() }
      );

      if (typeof window !== "undefined") {
        sessionStorage.removeItem("alibros-pending-payment");
      }
      window.dispatchEvent(new Event("cart-updated"));

      const orderNumber =
        res?.data?.order?.order_number || res?.data?.order_number;

      toast.success(
        orderNumber
          ? `Payment completed successfully! Order #${orderNumber} has been placed.`
          : "Payment completed successfully! Your order has been placed."
      );
      router.push("/account/orders");
    } catch (error: unknown) {
      console.error("Order placement after UPI payment error:", error);
      const message = (
        error as {
          response?: { data?: { message?: string } };
        }
      )?.response?.data?.message;
      toast.error(
        message || "Could not confirm the order. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#fff9f6] px-4 py-8 text-[#30211e] sm:px-6">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/account/checkout"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#981c32] hover:underline"
        >
          <ArrowLeft size={17} />
          Back to Checkout
        </Link>

        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#a3243c]">
            {merchantName}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Complete UPI Payment
          </h1>
          <p className="mt-2 text-sm text-[#8b7770]">
            QR scan karke ya UPI ID se payment karein, phir niche confirm karke order place karein.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <section className="rounded-3xl border border-[#eeded7] bg-white p-5 sm:p-8">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#fff5f4] text-[#a31f38]">
                <Smartphone size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold">UPI &amp; QR Payment</h2>
                <p className="text-xs text-[#8b7770]">
                  PhonePe, Google Pay, Paytm or BHIM
                </p>
              </div>
            </div>

            {loadingConfig ? (
              <div className="animate-pulse space-y-4 rounded-2xl bg-[#fff9f6] p-6">
                <div className="mx-auto h-56 w-56 rounded-2xl bg-[#f3e5df]" />
                <div className="mx-auto h-6 w-40 rounded bg-[#f3e5df]" />
                <div className="h-14 w-full rounded-xl bg-[#f3e5df]" />
              </div>
            ) : (
              <>
                <div className="rounded-2xl bg-[#fff9f6] p-5 text-center">
                  <p className="font-semibold">
                    Scan QR Code using any UPI App
                  </p>
                  <p className="mt-1 text-sm text-[#8b7770]">
                    Pay to {merchantName}
                  </p>

                  <div className="mx-auto my-5 flex min-h-[244px] min-w-[244px] w-fit items-center justify-center rounded-2xl border border-[#eee0da] bg-white p-3">
                    {qrSrc ? (
                      <img
                        src={qrSrc}
                        alt="UPI payment QR code"
                        width={240}
                        height={240}
                        className="h-[220px] w-[220px] object-contain sm:h-[260px] sm:w-[260px]"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center px-6 py-10 text-[#8b7770]">
                        <QrCode size={36} className="mb-2 text-[#a31f38]" />
                        <p className="text-xs font-medium">
                          QR image backend se available nahi hai
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="text-sm text-[#8b7770]">Total Payable</div>
                  <div className="mt-1 text-3xl font-bold text-[#a31f38]">
                    ₹{formattedAmount}
                  </div>
                </div>

                {/* UPI ID */}
                <div className="mt-5 rounded-2xl border border-[#eaded8] p-4">
                  <p className="text-sm text-[#8b7770]">UPI ID</p>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                    <p className="break-all font-semibold">
                      {upiId || "UPI ID not configured in backend"}
                    </p>
                    {upiId && (
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="flex items-center gap-2 rounded-lg border border-[#ead8d2] bg-white px-3 py-2 text-sm font-medium text-[#981c32] transition hover:bg-[#fff5f2]"
                      >
                        {copiedUpi ? <Check size={16} /> : <Copy size={16} />}
                        {copiedUpi ? "Copied!" : "Copy"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Open UPI App */}
                {upiLink && (
                  <a
                    href={upiLink}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#a31f38] px-5 py-4 font-semibold text-white transition hover:bg-[#86172c]"
                  >
                    <Wallet size={18} />
                    Pay ₹{orderAmount.toLocaleString("en-IN")} via UPI App
                  </a>
                )}

                <p className="mt-3 text-center text-xs leading-5 text-[#8b7770]">
                  Mobile users upar tap karke UPI app open kar sakte hain;
                  desktop users phone se QR scan karein.
                </p>

                {/* Optional UTR / Transaction Ref */}
                <div className="mt-5">
                  <label className="mb-1.5 block text-xs font-semibold text-[#493630]">
                    UPI Ref / UTR Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={utrReference}
                    onChange={(e) => setUtrReference(e.target.value)}
                    placeholder="Enter 12-digit UPI UTR / Transaction ID"
                    className="w-full rounded-xl border border-[#e4d2cd] bg-[#fffaf8] px-4 py-3 text-sm text-[#30211d] outline-none focus:border-[#9a1e2f]"
                  />
                </div>
              </>
            )}

            <div className="mt-6 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <ShieldCheck
                className="mt-0.5 shrink-0 text-amber-700"
                size={20}
              />
              <p className="text-sm leading-6 text-amber-900">
                Payment complete karne ke baad niche checkbox tick karke button
                dabayein — tabhi aapka order place hoga.
              </p>
            </div>

            <label className="mt-6 flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={paymentSubmitted}
                onChange={(e) => setPaymentSubmitted(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#a31f38]"
              />
              <span className="text-sm leading-6">
                Maine UPI payment kar diya hai aur ab main apna order place
                karna chahta hoon.
              </span>
            </label>

            <button
              type="button"
              disabled={!paymentSubmitted || submitting}
              onClick={handleConfirmAndPlaceOrder}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#a31f38] px-6 py-4 font-semibold text-white shadow-lg shadow-[#a31f38]/15 transition hover:bg-[#86172c] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              <CheckCircle2 size={19} />
              {submitting ? "Placing Order..." : "I Have Paid — Place Order"}
            </button>
          </section>

          {/* Order Summary */}
          <aside className="h-fit overflow-hidden rounded-3xl border border-[#eeded7] bg-white lg:sticky lg:top-6">
            <div className="bg-[#f5e9e4] p-6">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-[#a31f38] p-3 text-white">
                  <CreditCard size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-bold">Order Summary</h2>
                  <p className="text-sm text-[#8b7770]">UPI Payment details</p>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-6">
              <div className="flex justify-between text-sm">
                <span className="text-[#8b7770]">Subtotal</span>
                <span>₹{formattedAmount}</span>
              </div>

              <div className="flex justify-between text-sm">
                <span className="text-[#8b7770]">Delivery</span>
                <span className="font-medium text-green-600">Free</span>
              </div>

              <div className="border-t border-[#eeded7] pt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-bold">Total Amount</span>
                  <span className="text-2xl font-bold text-[#a31f38]">
                    ₹{formattedAmount}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[#fff9f6] p-4 text-center">
                <ShieldCheck
                  className="mx-auto mb-2 text-green-700"
                  size={22}
                />
                <p className="text-sm font-medium">Secure UPI Payment</p>
                <p className="mt-1 text-xs text-[#8b7770]">
                  Payment confirmation ke baad order place hoga
                </p>
              </div>

              <Link
                href="/account/checkout"
                className="flex items-center justify-center rounded-xl border border-[#ead8d2] px-5 py-3 text-sm font-semibold text-[#a31f38] transition hover:bg-[#fff5f2]"
              >
                <ArrowLeft size={16} className="mr-2" />
                Return to Checkout
              </Link>
            </div>
          </aside>
        </div>

        <footer className="mt-8 text-center text-xs text-[#a18c84]">
          © {new Date().getFullYear()} {merchantName}. Freshness with love.
        </footer>
      </div>
    </main>
  );
}

export default function PaymentPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#fff9f6] px-4 text-[#30211e]">
          <p>Loading payment details...</p>
        </main>
      }
    >
      <PaymentPageContent />
    </Suspense>
  );
}