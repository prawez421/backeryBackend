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
  LogIn,
  MapPin,
  PackageCheck,
  QrCode,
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

type SavedAddress = {
  id: number;
  label: string;
  recipient_name: string;
  phone: string;
  address_line: string;
  landmark?: string | null;
  city: string;
  state?: string | null;
  pincode: string;
  is_default: boolean;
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

export default function CheckoutPage() {
  const router = useRouter();

  const todayStr = useMemo(() => {
    return new Date().toISOString().split("T")[0];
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
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [savedAddressesLoaded, setSavedAddressesLoaded] = useState(false);
  const [savedAddressesLoadFailed, setSavedAddressesLoadFailed] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState("");

  // Delivery Date & Slot
  const [deliveryDate, setDeliveryDate] = useState(todayStr);
  const [deliverySlot, setDeliverySlot] = useState(DELIVERY_SLOTS[0]);
  const [deliveryNote, setDeliveryNote] = useState("");

  // Sirf UPI / QR payment mode
  const paymentMethod = "upi" as const;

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
          if (u?.phone) {
            const phone = String(u.phone).replace(/\D/g, "").slice(-10);
            setCustomerPhone((prev) => prev || phone);
          }
        }
      } catch {
        // ignore invalid JSON in localStorage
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

  useEffect(() => {
    if (!isLoggedIn) return;

    let active = true;
    const loadSavedAddresses = async () => {
      try {
        const response = await axiosInstance.get<{
          data?: SavedAddress[];
        }>(ProjectApiList.accountAddresses);
        const addresses = response.data?.data;

        if (!Array.isArray(addresses)) {
          throw new Error("Invalid saved addresses response.");
        }

        if (active) setSavedAddresses(addresses);
      } catch (error) {
        console.error("Could not load saved addresses:", error);
        if (active) {
          setSavedAddressesLoadFailed(true);
          toast.error("Could not load saved addresses.");
        }
      } finally {
        if (active) setSavedAddressesLoaded(true);
      }
    };

    void loadSavedAddresses();
    return () => {
      active = false;
    };
  }, [isLoggedIn]);

  const handleSavedAddressChange = (addressId: string) => {
    setSelectedAddressId(addressId);

    const address = savedAddresses.find(
      (savedAddress) => String(savedAddress.id) === addressId
    );
    if (!address) {
      setCustomerName("");
      setCustomerPhone("");
      setAddressLine("");
      setLandmark("");
      setCity("");
      setPincode("");
      return;
    }

    setCustomerName(address.recipient_name);
    setCustomerPhone(address.phone.replace(/\D/g, "").slice(-10));
    setAddressLine(address.address_line);
    setLandmark(address.landmark ?? "");
    setCity(address.city);
    setPincode(address.pincode.replace(/\D/g, "").slice(0, 6));
  };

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
        toast.error("Your cart is empty.");
        router.replace("/cart");
        return;
      }

      setItems(mapped);
    } catch (err) {
      console.error("Checkout cart load error:", err);
      toast.error("Unable to load your cart.");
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

  const handleProceedToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (items.length === 0) {
      toast.error("Your cart is empty.");
      router.replace("/cart");
      return;
    }

    const token = getAuthToken();
    if (!token || !isLoggedIn) {
      toast.error(
        "Please log in before placing your order. UPI and QR payments are available."
      );
      router.push("/auth/login?redirect=/account/checkout");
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

    if (!/^\d{10}$/.test(customerPhone.trim())) {
      toast.error("Please enter a valid 10-digit phone number.");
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
      const backendAmount = Number(res?.data?.amount ?? grandTotal);

      if (!Number.isInteger(paymentId) || paymentId <= 0) {
        throw new Error("Payment session could not be initialized.");
      }

      sessionStorage.setItem(
        "alibros-pending-payment",
        JSON.stringify({
          payment_id: paymentId,
          amount: Number.isFinite(backendAmount) && backendAmount > 0 ? backendAmount : grandTotal,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
        })
      );

      toast.info("Opening the UPI and QR payment page...");
      router.push(
        `/account/payment?payment_id=${paymentId}&amount=${encodeURIComponent(
          String(
            Number.isFinite(backendAmount) && backendAmount > 0
              ? backendAmount
              : grandTotal
          )
        )}`
      );
    } catch (error: unknown) {
      console.error("Prepare UPI payment error:", error);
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
        toast.error("Please log in before placing your order.");
        router.push("/auth/login?redirect=/account/checkout");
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
            : "Could not open the payment page.")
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
        

        <form
          onSubmit={handleProceedToPayment}
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] xl:gap-8"
        >
          {/* LEFT: ADDRESS + DELIVERY DATE + UPI/QR */}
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

              {isLoggedIn && (
                <div className="mb-5">
                  <label
                    htmlFor="saved-address"
                    className="mb-1.5 block text-xs font-semibold text-[#493630]"
                  >
                    Choose a saved address
                  </label>
                  <select
                    id="saved-address"
                    value={selectedAddressId}
                    onChange={(event) =>
                      handleSavedAddressChange(event.target.value)
                    }
                    disabled={!savedAddressesLoaded}
                    className="w-full rounded-xl border border-[#e4d2cd] bg-[#fffaf8] px-4 py-3 text-sm text-[#30211d] outline-none focus:border-[#9a1e2f] disabled:opacity-60"
                  >
                    <option value="">
                      {savedAddressesLoaded
                        ? "Enter a new address"
                        : "Loading saved addresses..."}
                    </option>
                    {savedAddresses.map((address) => (
                      <option key={address.id} value={String(address.id)}>
                        {address.label}
                        {address.is_default ? " (Default)" : ""} —{" "}
                        {address.address_line}, {address.city},{" "}
                        {address.pincode}
                      </option>
                    ))}
                  </select>
                  {savedAddressesLoaded &&
                    !savedAddressesLoadFailed &&
                    savedAddresses.length === 0 && (
                    <p className="mt-2 text-xs text-[#89736c]">
                      No saved addresses yet.{" "}
                      <Link
                        href="/account/addresses"
                        className="font-semibold text-[#9a1e2f] hover:underline"
                      >
                        Add one in My Addresses
                      </Link>
                      .
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#493630]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => {
                      setSelectedAddressId("");
                      setCustomerName(e.target.value);
                    }}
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
                    onChange={(e) => {
                      setSelectedAddressId("");
                      setCustomerPhone(e.target.value.replace(/\D/g, ""));
                    }}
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
                    onChange={(e) => {
                      setSelectedAddressId("");
                      setAddressLine(e.target.value);
                    }}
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
                    onChange={(e) => {
                      setSelectedAddressId("");
                      setLandmark(e.target.value);
                    }}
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
                      onChange={(e) => {
                        setSelectedAddressId("");
                        setCity(e.target.value);
                      }}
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
                      onChange={(e) => {
                        setSelectedAddressId("");
                        setPincode(e.target.value.replace(/\D/g, ""));
                      }}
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

            {/* 3. PAYMENT METHOD (SIRF UPI / QR) */}
            <div className="rounded-[24px] border border-[#eadbd5] bg-white p-5 shadow-[0_8px_30px_rgba(67,32,27,0.04)] sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5E9E5] text-[#9a1e2f]">
                  <Smartphone size={18} />
                </div>
                <div>
                  <h2 className="font-serif text-[20px] font-semibold text-[#30211d]">
                    3. Payment Method (UPI / QR)
                  </h2>
                  <p className="text-xs text-[#89736c]">
                    Pay &amp; Place Order click karte hi UPI / QR payment page open hoga
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#9a1e2f] bg-[#fcebed]/50 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#9a1e2f] text-white">
                    <QrCode size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#30211d]">
                      UPI &amp; QR Code Payment
                    </p>
                    <p className="text-xs text-[#75625c]">
                      GPay, PhonePe, Paytm, BHIM ya QR scan se payment karein
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#9a1e2f] shadow-xs">
                  Selected
                </span>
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
                  <span className="font-semibold text-[#2f8a59]">Free</span>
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
                {submitting ? "Opening Payment..." : "Pay & Place Order"}
              </button>

              <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-[#8d7a74]">
                <ShieldCheck size={13} className="text-[#67806d]" />
                <span>UPI &amp; QR Verification Required to Confirm Order</span>
              </div>
            </div>
          </aside>
        </form>
      </section>
    </main>
  );
}