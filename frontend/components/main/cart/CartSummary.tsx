"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgePercent,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { toast } from "sonner";

import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";
import PriceRow from "./PriceRow";

/* =====================================================
   STORAGE KEY
===================================================== */

const GUEST_SESSION_KEY = "alibros-guest-session-id";

function getCartHeaders() {
  if (typeof window === "undefined") return {};

  const token =
    localStorage.getItem("token") || localStorage.getItem("user_token");
  const sessionId = localStorage.getItem(GUEST_SESSION_KEY);

  const headers: Record<string, string> = {};
  if (sessionId) {
    headers["X-Session-Id"] = sessionId;
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  return headers;
}

/* =====================================================
   PROPS
===================================================== */

type CartSummaryProps = {
  subtotal?: number;
  deliveryCharge?: number;
  discount?: number;
  isSyncing?: boolean;
  onCheckout?: () => void | Promise<void>;
};

/* =====================================================
   CART SUMMARY
===================================================== */

export default function CartSummary({
  subtotal,
  deliveryCharge = 0,
  discount = 0,
  isSyncing = false,
  onCheckout,
}: CartSummaryProps) {
  const router = useRouter();

  const [fetchedSubtotal, setFetchedSubtotal] = useState<number>(
    typeof subtotal === "number" ? subtotal : 0
  );
  const [loadingSummary, setLoadingSummary] = useState<boolean>(
    typeof subtotal !== "number"
  );
  const [checkingOut, setCheckingOut] = useState<boolean>(false);

  // Keep the summary synchronized with the parent subtotal.
  useEffect(() => {
    if (typeof subtotal === "number") {
      setFetchedSubtotal(subtotal);
      setLoadingSummary(false);
    }
  }, [subtotal]);

  // Fetch the subtotal from the backend when it is not provided.
  const fetchBackendSummary = useCallback(async () => {
    if (typeof subtotal === "number") return;

    try {
      const response = await axiosInstance.get(ProjectApiList.cartGet, {
        headers: getCartHeaders(),
      });

      const data = response?.data;
      if (typeof data?.total_amount === "number" || typeof data?.total_amount === "string") {
        setFetchedSubtotal(Number(data.total_amount) || 0);
      } else {
        const items = data?.cart?.items ?? data?.items ?? [];
        if (Array.isArray(items)) {
          const calcTotal = items.reduce(
            (sum: number, item: { price?: number | string; quantity?: number }) =>
              sum + (Number(item?.price) || 0) * (Number(item?.quantity) || 1),
            0
          );
          setFetchedSubtotal(calcTotal);
        }
      }
    } catch (error) {
      console.error("CartSummary fetch error:", error);
      toast.error("Could not load your order summary.");
    } finally {
      setLoadingSummary(false);
    }
  }, [subtotal]);

  useEffect(() => {
    if (typeof subtotal === "number") return;

    fetchBackendSummary();

    const handleCartUpdated = () => {
      fetchBackendSummary();
    };

    window.addEventListener("cart-updated", handleCartUpdated);
    return () => {
      window.removeEventListener("cart-updated", handleCartUpdated);
    };
  }, [subtotal, fetchBackendSummary]);

  /* ===================================================
     CALCULATIONS
  =================================================== */

  const activeSubtotal =
    typeof subtotal === "number" ? subtotal : fetchedSubtotal;

  const safeSubtotal = Math.max(
    0,
    Number.isFinite(Number(activeSubtotal)) ? Number(activeSubtotal) : 0
  );
  const safeDelivery = Math.max(0, Number(deliveryCharge) || 0);
  const safeDiscount = Math.max(0, Number(discount) || 0);

  const grandTotal = Math.max(
    0,
    safeSubtotal + safeDelivery - safeDiscount
  );

  const isDisabled =
    safeSubtotal <= 0 || isSyncing || loadingSummary || checkingOut;

  /* ===================================================
     CHECKOUT
  =================================================== */

  const handleCheckout = async () => {
    if (isDisabled) return;

    const token =
      localStorage.getItem("token") || localStorage.getItem("user_token");
    if (!token) {
      toast.error("Please log in to continue to checkout.");
      router.push(
        `/auth/login?redirect=${encodeURIComponent("/account/checkout")}`
      );
      return;
    }

    try {
      setCheckingOut(true);

      if (onCheckout) {
        await onCheckout();
        return;
      }

      router.push("/account/checkout");
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <aside className="overflow-hidden rounded-[24px] border border-[#e7d5cf] bg-white shadow-[0_12px_40px_rgba(67,32,27,0.07)]">
      {/* =================================================
          HEADER
      ================================================== */}

      <div className="flex items-center gap-3 border-b border-[#eadbd5] bg-[#F5E9E5] px-5 py-5 sm:px-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#9a1e2f] text-white">
          <ShoppingBag size={16} strokeWidth={1.8} />
        </div>

        <div>
          <h2 className="font-serif text-[20px] font-semibold text-[#30211d]">
            Order Summary
          </h2>

          <p className="mt-0.5 text-[11px] text-[#89736c]">
            {isSyncing || loadingSummary
              ? "Updating cart total..."
              : "Review your order total"}
          </p>
        </div>
      </div>

      {/* =================================================
          SUMMARY CONTENT
      ================================================== */}

      <div className="px-5 py-5 sm:px-6">
        <div className="space-y-1">
          <PriceRow
            label="Subtotal"
            value={safeSubtotal}
            icon={<PackageCheck size={13} strokeWidth={1.8} />}
          />

          <PriceRow
            label="Delivery"
            value={safeDelivery}
            showFree
            icon={<Truck size={13} strokeWidth={1.8} />}
          />

          {safeDiscount > 0 && (
            <PriceRow
              label="Discount"
              value={safeDiscount}
              isDiscount
              icon={<BadgePercent size={13} strokeWidth={1.8} />}
            />
          )}
        </div>

        <div className="my-5 h-px bg-[#eadbd5]" />

        <PriceRow label="Grand Total" value={grandTotal} isTotal />

        {/* =================================================
            CHECKOUT BUTTON
        ================================================== */}

        <button
          type="button"
          onClick={handleCheckout}
          disabled={isDisabled}
          className="group mt-6 flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-[#9a1e2f] px-5 text-[13px] font-semibold text-white shadow-[0_10px_25px_rgba(154,30,47,0.18)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#801827] hover:shadow-[0_14px_30px_rgba(154,30,47,0.24)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
        >
          {checkingOut
            ? "Proceeding..."
            : isSyncing
            ? "Updating..."
            : "Proceed to Checkout"}

          <ArrowRight
            size={15}
            strokeWidth={1.8}
            className="transition-transform duration-300 group-hover:translate-x-1"
          />
        </button>

        {/* =================================================
            SECURE CHECKOUT
        ================================================== */}

        <div className="mt-4 flex items-center justify-center gap-2">
          <ShieldCheck
            size={13}
            strokeWidth={1.7}
            className="text-[#67806d]"
          />

          <p className="text-[10px] text-[#8d7a74]">
            Secure &amp; safe checkout
          </p>
        </div>

        {/* =================================================
            SMALL NOTE
        ================================================== */}

        <div className="mt-5 rounded-[16px] border border-[#eadbd5] bg-[#fffaf8] px-4 py-3.5">
          <div className="flex items-start gap-2.5">
            <Truck
              size={15}
              strokeWidth={1.7}
              className="mt-0.5 shrink-0 text-[#9a1e2f]"
            />

            <div>
              <p className="text-[11px] font-semibold text-[#493630]">
                Delivery Information
              </p>

              <p className="mt-1 text-[10px] leading-[1.6] text-[#8d7973]">
                Delivery availability and timing will be confirmed during
                checkout.
              </p>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}