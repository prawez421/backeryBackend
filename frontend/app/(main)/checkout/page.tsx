"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  LogIn,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Truck,
} from "lucide-react";

import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

const GUEST_SESSION_KEY = "alibros-guest-session-id";

type CheckoutCartItem = {
  id: number | string;
  product_id: number | string;
  name: string;
  price: number;
  quantity: number;
};

type BackendItem = {
  id: number | string;
  product_id: number | string;
  quantity: number;
  price: number | string;
  product?: { name?: string; title?: string; price?: number | string };
};

type RazorpaySuccessResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
  modal?: {
    ondismiss?: () => void;
  };
};

type RazorpayInstance = {
  open: () => void;
};

const DELIVERY_SLOTS = [
  "10:00 AM - 01:00 PM",
  "01:00 PM - 04:00 PM",
  "04:00 PM - 07:00 PM",
  "07:00 PM - 09:30 PM",
];

function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token") || localStorage.getItem("user_token");
}

function getCartHeaders() {
  if (typeof window === "undefined") return {};
  const token = getAuthToken();
  const sessionId = localStorage.getItem(GUEST_SESSION_KEY);

  const headers: Record<string, string> = {};
  if (sessionId) headers["X-Session-Id"] = sessionId;
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }

    const win = window as unknown as {
      Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
    };

    if (win.Razorpay) {
      resolve(true);
      return;
    }

    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const router = useRouter();

  const todayStr = useMemo(() => {
    const d = new Date();
    return d.toISOString().split("T")[0];
  }, []);

  const [items, setItems] = useState<CheckoutCartItem[]>([]);
  const [loadingCart, setLoadingCart] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);

  // Address Form
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [landmark, setLandmark] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");

  // Delivery Date & Slot
  const [deliveryDate, setDeliveryDate] = useState(todayStr);
  const [deliverySlot, setDeliverySlot] = useState(DELIVERY_SLOTS[0]);
  const [deliveryNote, setDeliveryNote] = useState("");

  // Payment (Cash / COD removed -> UPI / Online only)
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "online">("upi");

  // Auth check & prefill logged-in user details
  useEffect(() => {
    const syncAuth = () => {
      const token = getAuthToken();
      const rawUser = localStorage.getItem("user");

      if (!token) {
        setIsLoggedIn(false);
        return;
      }

      setIsLoggedIn(true);

      try {
        if (rawUser) {
          const u = JSON.parse(rawUser);
          if (u?.name) setCustomerName((prev) => prev || u.name);
          if (u?.email) setCustomerEmail((prev) => prev || u.email);
          if (u?.phone) setCustomerPhone((prev) => prev || u.phone);
        }
      } catch {
        // ignore parse error
      }
    };

    syncAuth();
    window.addEventListener("auth-updated", syncAuth);
    window.addEventListener("storage", syncAuth);

    return () => {
      window.removeEventListener("auth-updated", syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, []);

  // Backend se Cart Items load karein
  const loadCart = useCallback(async () => {
    try {
      setLoadingCart(true);
      const res = await axiosInstance.get(ProjectApiList.cartGet, {
        headers: getCartHeaders(),
      });

      const rawItems: BackendItem[] =
        res?.data?.cart?.items ?? res?.data?.items ?? [];

      const mapped = rawItems.map((item) => ({
        id: item.id,
        product_id: item.product_id,
        name:
          item.product?.name ||
          item.product?.title ||
          `Product #${item.product_id}`,
        price: Number(item.price ?? item.product?.price ?? 0) || 0,
        quantity: Math.max(1, Number(item.quantity) || 1),
      }));

      if (mapped.length === 0) {
        router.replace("/cart");
        return;
      }

      setItems(mapped);
    } catch (err) {
      console.error("Checkout cart load error:", err);
      toast.error("Cart load nahi ho saka.");
      router.replace("/cart");
    } finally {
      setLoadingCart(false);
    }
  }, [router]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [items]
  );
  const deliveryCharge = 0;
  const discount = 0;
  const grandTotal = Math.max(0, subtotal + deliveryCharge - discount);

  const openRazorpayCheckout = async (paymentId: number) => {
    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded) {
      toast.error("The payment gateway could not be loaded. Please try again.");
      return;
    }

    const payRes = await axiosInstance.post(
      ProjectApiList.paymentCreateOrder,
      { payment_id: paymentId },
      { headers: getCartHeaders() }
    );

    const {
      key,
      razorpay_order_id,
      amount,
      currency,
      customer,
    } = payRes.data || {};

    if (!key || !razorpay_order_id) {
      throw new Error("The payment session could not be created.");
    }

    const win = window as unknown as {
      Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
    };

    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve();
      };

      const rzp = new win.Razorpay({
        key,
        amount,
        currency: currency || "INR",
        name: "Alibros Bakery",
        description: "Secure payment for your bakery order",
        order_id: razorpay_order_id,
        prefill: {
          name: customer?.name || customerName.trim(),
          email: customer?.email || customerEmail.trim(),
          contact: customer?.phone || customerPhone.trim(),
        },
        theme: {
          color: "#9a1e2f",
        },
        handler: async (response: RazorpaySuccessResponse) => {
          try {
            const verifyRes = await axiosInstance.post(
              ProjectApiList.paymentVerify,
              {
                payment_id: paymentId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              },
              { headers: getCartHeaders() }
            );

            const orderNumber = verifyRes.data?.order?.order_number;
            window.dispatchEvent(new Event("cart-updated"));
            toast.success(
              orderNumber
                ? `Payment successful. Order #${orderNumber} is confirmed.`
                : "Payment successful. Your order is confirmed."
            );
            router.push("/account/orders");
          } catch (verifyErr) {
            console.error("Payment verification error:", verifyErr);
            const message = (
              verifyErr as {
                response?: { data?: { message?: string } };
              }
            )?.response?.data?.message;
            toast.error(
              message ||
                "Payment was received, but the order could not be confirmed. Please contact support."
            );
          } finally {
            finish();
          }
        },
        modal: {
          ondismiss: () => {
            toast.error("Payment was cancelled. Your cart is unchanged.");
            finish();
          },
        },
      });

      rzp.open();
    });
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || items.length === 0) return;

    const token = getAuthToken();
    if (!token || !isLoggedIn) {
      toast.error(
        "Alert: Pehle login karein, uske baad hi order place hoga! (Cash option available nahi hai)"
      );
      router.push("/auth/login?redirect=/checkout");
      return;
    }

    if (
      !customerName.trim() ||
      !customerPhone.trim() ||
      !addressLine.trim() ||
      !city.trim() ||
      !pincode.trim()
    ) {
      toast.error("Please fill all required delivery address fields.");
      return;
    }

    if (!/^\d{6}$/.test(pincode.trim())) {
      toast.error("Please enter a valid 6-digit pincode.");
      return;
    }

    if (!deliveryDate) {
      toast.error("Please select a delivery date.");
      return;
    }

    try {
      setSubmitting(true);
      const sessionId =
        typeof window !== "undefined"
          ? localStorage.getItem(GUEST_SESSION_KEY)
          : null;

      const res = await axiosInstance.post(
        ProjectApiList.checkoutPreparePayment,
        {
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          customer_email: customerEmail.trim() || null,
          address_line: addressLine.trim(),
          landmark: landmark.trim() || null,
          city: city.trim(),
          pincode: pincode.trim(),
          delivery_date: deliveryDate,
          delivery_slot: deliverySlot,
          delivery_note: deliveryNote.trim() || null,
          payment_method: paymentMethod,
          session_id: sessionId,
        },
        { headers: getCartHeaders() }
      );

      const paymentId = Number(res?.data?.checkout_payment_id);
      if (!Number.isInteger(paymentId) || paymentId <= 0) {
        throw new Error("Checkout could not be prepared for payment.");
      }

      toast.info("Complete payment to place your order.");
      await openRazorpayCheckout(paymentId);
    } catch (error: unknown) {
      console.error("Place order / payment error:", error);
      const errData = (
        error as {
          response?: {
            status?: number;
            data?: {
              message?: string;
              errors?: Record<string, string[]>;
            };
          };
        }
      )?.response;

      if (errData?.status === 401) {
        toast.error("Pehle login karein, uske baad hi order place hoga.");
        router.push("/auth/login?redirect=/checkout");
        return;
      }

      const firstValidationError = errData?.data?.errors
        ? Object.values(errData.data.errors).flat()[0]
        : undefined;

      toast.error(
        firstValidationError ||
          errData?.data?.message ||
          (error instanceof Error
            ? error.message
            : "Your payment could not be processed.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingCart) {
    return (
      <main className="min-h-screen bg-[#fffaf7] px-4 py-12">
        <div className="mx-auto max-w-[1300px] animate-pulse space-y-6">
          <div className="h-10 w-56 rounded-xl bg-[#F5E9E5]" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
            <div className="h-[520px] rounded-[24px] bg-white" />
            <div className="h-[420px] rounded-[24px] bg-white" />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fffaf7]">
      <section className="mx-auto max-w-[1350px] px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
        {/* TOP HEADER */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#eadbd5] pb-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[2px] text-[#9a1e2f]">
              Final Step
            </p>
            <h1 className="mt-1 font-serif text-[32px] font-semibold leading-none text-[#2f211d] sm:text-[40px]">
              Checkout
            </h1>
          </div>

          <Link
            href="/cart"
            className="inline-flex items-center gap-2 rounded-full border border-[#dfcbc5] bg-white px-5 py-2.5 text-xs font-semibold text-[#3c2b26] transition hover:border-[#9a1e2f] hover:bg-[#9a1e2f] hover:text-white"
          >
            <ArrowLeft size={14} />
            Back to Cart
          </Link>
        </div>

        {/* LOGIN ALERT MESSAGE WHEN NOT LOGGED IN */}
        {!isLoggedIn && (
          <div
            role="alert"
            className="mb-6 flex flex-col justify-between gap-4 rounded-[20px] border border-red-200 bg-red-50/90 px-5 py-4 text-red-900 shadow-sm sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                size={20}
                className="mt-0.5 shrink-0 text-red-600"
              />
              <div>
                <p className="text-sm font-bold text-red-800">
                  Alert: Pehle login karein, uske baad hi order hoga!
                </p>
                <p className="mt-0.5 text-xs text-red-700">
                  Bina login ke order place nahi ho sakta. Saath hi Cash on
                  Delivery (Cash) ka option bhi is checkout mein nahi rahega —
                  sirf online/UPI payment hi hoga.
                </p>
              </div>
            </div>

            <Link
              href="/auth/login?redirect=/checkout"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#9a1e2f] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#801827]"
            >
              <LogIn size={14} />
              Login Now
            </Link>
          </div>
        )}

        <form
          onSubmit={handlePlaceOrder}
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] xl:gap-8"
        >
          {/* LEFT: ADDRESS + DELIVERY DATE + PAYMENT */}
          <div className="space-y-6">
            {/* 1. DELIVERY ADDRESS */}
            <div className="rounded-[24px] border border-[#eadbd5] bg-white p-5 shadow-[0_8px_30px_rgba(67,32,27,0.04)] sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5E9E5] text-[#9a1e2f]">
                  <MapPin size={18} />
                </div>
                <div>
                  <h2 className="font-serif text-[20px] font-semibold text-[#30211d]">
                    1. Delivery Address
                  </h2>
                  <p className="text-xs text-[#89736c]">
                    Where should we deliver your freshly baked order?
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#493630]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-[#e4d2cd] bg-[#fffaf8] px-4 py-3 text-sm text-[#30211d] outline-none focus:border-[#9a1e2f]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#493630]">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={customerPhone}
                    onChange={(e) =>
                      setCustomerPhone(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="Enter 10-digit mobile number"
                    className="w-full rounded-xl border border-[#e4d2cd] bg-[#fffaf8] px-4 py-3 text-sm text-[#30211d] outline-none focus:border-[#9a1e2f]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-[#493630]">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="For order updates"
                    className="w-full rounded-xl border border-[#e4d2cd] bg-[#fffaf8] px-4 py-3 text-sm text-[#30211d] outline-none focus:border-[#9a1e2f]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-[#493630]">
                    House / Flat No., Street, Area *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                    placeholder="Complete delivery address"
                    className="w-full rounded-xl border border-[#e4d2cd] bg-[#fffaf8] px-4 py-3 text-sm text-[#30211d] outline-none focus:border-[#9a1e2f]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#493630]">
                    Landmark (Optional)
                  </label>
                  <input
                    type="text"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="Near temple, school, etc."
                    className="w-full rounded-xl border border-[#e4d2cd] bg-[#fffaf8] px-4 py-3 text-sm text-[#30211d] outline-none focus:border-[#9a1e2f]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#493630]">
                      City *
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City"
                      className="w-full rounded-xl border border-[#e4d2cd] bg-[#fffaf8] px-4 py-3 text-sm text-[#30211d] outline-none focus:border-[#9a1e2f]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#493630]">
                      Pincode *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={pincode}
                      onChange={(e) =>
                        setPincode(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="6-digit pincode"
                      className="w-full rounded-xl border border-[#e4d2cd] bg-[#fffaf8] px-4 py-3 text-sm text-[#30211d] outline-none focus:border-[#9a1e2f]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 2. DELIVERY DATE & TIME SLOT */}
            <div className="rounded-[24px] border border-[#eadbd5] bg-white p-5 shadow-[0_8px_30px_rgba(67,32,27,0.04)] sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5E9E5] text-[#9a1e2f]">
                  <CalendarDays size={18} />
                </div>
                <div>
                  <h2 className="font-serif text-[20px] font-semibold text-[#30211d]">
                    2. Delivery Date &amp; Time
                  </h2>
                  <p className="text-xs text-[#89736c]">
                    Choose your preferred delivery date and time slot
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#493630]">
                    Delivery Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={todayStr}
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full rounded-xl border border-[#e4d2cd] bg-[#fffaf8] px-4 py-3 text-sm text-[#30211d] outline-none focus:border-[#9a1e2f]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#493630]">
                    Time Slot
                  </label>
                  <div className="relative">
                    <Clock
                      size={15}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9a1e2f]"
                    />
                    <select
                      value={deliverySlot}
                      onChange={(e) => setDeliverySlot(e.target.value)}
                      className="w-full rounded-xl border border-[#e4d2cd] bg-[#fffaf8] py-3 pl-10 pr-4 text-sm text-[#30211d] outline-none focus:border-[#9a1e2f]"
                    >
                      {DELIVERY_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-[#493630]">
                    Cake Message / Delivery Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={deliveryNote}
                    onChange={(e) => setDeliveryNote(e.target.value)}
                    placeholder="e.g., Happy Birthday Rahul, call on arrival"
                    className="w-full rounded-xl border border-[#e4d2cd] bg-[#fffaf8] px-4 py-3 text-sm text-[#30211d] outline-none focus:border-[#9a1e2f]"
                  />
                </div>
              </div>
            </div>

            {/* 3. PAYMENT METHOD (CASH REMOVED) */}
            <div className="rounded-[24px] border border-[#eadbd5] bg-white p-5 shadow-[0_8px_30px_rgba(67,32,27,0.04)] sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5E9E5] text-[#9a1e2f]">
                  <CreditCard size={18} />
                </div>
                <div>
                  <h2 className="font-serif text-[20px] font-semibold text-[#30211d]">
                    3. Payment Method
                  </h2>
                  <p className="text-xs text-[#89736c]">
                    Cash payment is not available; select UPI or Online payment
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <PaymentOption
                  active={paymentMethod === "upi"}
                  onClick={() => setPaymentMethod("upi")}
                  icon={<Smartphone size={18} />}
                  title="UPI Payment"
                  subtitle="GPay / PhonePe / Paytm / BHIM"
                />

                <PaymentOption
                  active={paymentMethod === "online"}
                  onClick={() => setPaymentMethod("online")}
                  icon={<CreditCard size={18} />}
                  title="Card / NetBanking"
                  subtitle="Debit / Credit Card / Online"
                />
              </div>
            </div>
          </div>

          {/* RIGHT: 4. ORDER SUMMARY */}
          <aside className="overflow-hidden rounded-[24px] border border-[#e7d5cf] bg-white shadow-[0_12px_40px_rgba(67,32,27,0.07)] lg:sticky lg:top-[100px]">
            <div className="flex items-center gap-3 border-b border-[#eadbd5] bg-[#F5E9E5] px-5 py-5 sm:px-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#9a1e2f] text-white">
                <ShoppingBag size={16} />
              </div>
              <div>
                <h2 className="font-serif text-[20px] font-semibold text-[#30211d]">
                  4. Order Summary
                </h2>
                <p className="text-[11px] text-[#89736c]">
                  {items.length} {items.length === 1 ? "item" : "items"} in order
                </p>
              </div>
            </div>

            <div className="px-5 py-5 sm:px-6">
              {/* ITEMS LIST */}
              <div className="max-h-[240px] space-y-3 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 border-b border-[#f3eae7] pb-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#30211d]">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#8a7771]">
                        ₹{item.price.toLocaleString("en-IN")} × {item.quantity}
                      </p>
                    </div>
                    <p className="shrink-0 font-semibold text-[#30211d]">
                      ₹{(item.price * item.quantity).toLocaleString("en-IN")}
                    </p>
                  </div>
                ))}
              </div>

              {/* TOTALS */}
              <div className="mt-4 space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#75625c]">
                  <span className="flex items-center gap-1.5">
                    <PackageCheck size={14} className="text-[#9a1e2f]" />
                    Subtotal
                  </span>
                  <span className="font-semibold text-[#30211d]">
                    ₹{subtotal.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[#75625c]">
                  <span className="flex items-center gap-1.5">
                    <Truck size={14} className="text-[#9a1e2f]" />
                    Delivery
                  </span>
                  <span className="font-semibold text-[#2f8a59]">
                    Free
                  </span>
                </div>
              </div>

              <div className="my-4 h-px bg-[#eadbd5]" />

              <div className="flex items-center justify-between">
                <div>
                  <p className="font-serif text-[19px] font-semibold text-[#30211d]">
                    Grand Total
                  </p>
                  <p className="text-[10px] text-[#9a8780]">
                    Inclusive of all taxes
                  </p>
                </div>
                <p className="font-serif text-[25px] font-semibold text-[#9a1e2f]">
                  ₹{grandTotal.toLocaleString("en-IN")}
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-6 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#9a1e2f] px-5 text-[13px] font-semibold text-white shadow-[0_10px_25px_rgba(154,30,47,0.2)] transition hover:bg-[#801827] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CheckCircle2 size={16} />
                {submitting ? "Processing..." : "Pay & Place Order"}
              </button>

              <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-[#8d7a74]">
                <ShieldCheck size={13} className="text-[#67806d]" />
                <span>100% Fresh &amp; Safe Bakery Checkout</span>
              </div>
            </div>
          </aside>
        </form>
      </section>
    </main>
  );
}

function PaymentOption({
  active,
  onClick,
  icon,
  title,
  subtitle,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
        active
          ? "border-[#9a1e2f] bg-[#fcebed]/60 shadow-sm"
          : "border-[#e4d2cd] bg-[#fffaf8] hover:border-[#cfaea5]"
      }`}
    >
      <div
        className={`mb-2.5 flex h-9 w-9 items-center justify-center rounded-full ${
          active
            ? "bg-[#9a1e2f] text-white"
            : "bg-[#F5E9E5] text-[#9a1e2f]"
        }`}
      >
        {icon}
      </div>
      <p className="text-xs font-bold text-[#30211d]">{title}</p>
      <p className="mt-0.5 text-[10px] text-[#8a7771]">{subtitle}</p>
    </button>
  );
}