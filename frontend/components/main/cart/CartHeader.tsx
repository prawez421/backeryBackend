"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { toast } from "sonner";

import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

type CartHeaderProps = {
  totalItems?: number;
};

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

export default function CartHeader({ totalItems }: CartHeaderProps) {
  const [count, setCount] = useState<number>(
    typeof totalItems === "number" ? totalItems : 0
  );

  const [loadingCount, setLoadingCount] = useState<boolean>(
    typeof totalItems !== "number"
  );

  // Keep the header count synchronized with the parent value.
  useEffect(() => {
    if (typeof totalItems === "number") {
      setCount(totalItems);
      setLoadingCount(false);
    }
  }, [totalItems]);

  const fetchBackendCartCount = useCallback(async () => {
    if (typeof totalItems === "number") return;

    try {
      const response = await axiosInstance.get(ProjectApiList.cartGet, {
        headers: getCartHeaders(),
      });

      const data = response?.data;
      let nextCount = 0;

      if (typeof data?.total_items === "number") {
        nextCount = data.total_items;
      } else {
        const items = data?.cart?.items ?? data?.items ?? [];
        if (Array.isArray(items)) {
          nextCount = items.reduce(
            (sum: number, item: { quantity?: number }) =>
              sum + (Number(item?.quantity) || 1),
            0
          );
        }
      }

      setCount(nextCount);
    } catch (error) {
      console.error("CartHeader count fetch error:", error);
      toast.error("Could not load your cart count.");
    } finally {
      setLoadingCount(false);
    }
  }, [totalItems]);

  useEffect(() => {
    if (typeof totalItems === "number") return;

    fetchBackendCartCount();

    const handleCartUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{ count?: number }>;
      if (typeof customEvent?.detail?.count === "number") {
        setCount(customEvent.detail.count);
        setLoadingCount(false);
      } else {
        fetchBackendCartCount();
      }
    };

    window.addEventListener("cart-updated", handleCartUpdated);
    return () => {
      window.removeEventListener("cart-updated", handleCartUpdated);
    };
  }, [totalItems, fetchBackendCartCount]);

  return (
    <div
      className="
        mb-6
        flex
        flex-col
        gap-4
        border-b
        border-[#eadbd5]
        pb-5

        sm:flex-row
        sm:items-end
        sm:justify-between
      "
    >
      {/* =========================================
          LEFT SIDE
      ========================================== */}

      <div>
        {/* SMALL LABEL */}

        <div
          className="
            mb-2
            flex
            items-center
            gap-2
          "
        >
          <div
            className="
              flex
              h-7
              w-7
              items-center
              justify-center
              rounded-full
              bg-[#F5E9E5]
              text-[#9a1e2f]
            "
          >
            <ShoppingBag size={13} strokeWidth={1.8} />
          </div>

          <span
            className="
              text-[10px]
              font-bold
              uppercase
              tracking-[2px]
              text-[#9a1e2f]
            "
          >
            Your Order
          </span>
        </div>

        {/* TITLE */}

        <div className="flex items-center gap-3">
          <h1
            className="
              font-serif
              text-[32px]
              font-semibold
              leading-none
              tracking-[-0.8px]
              text-[#2f211d]

              sm:text-[38px]
              lg:text-[42px]
            "
          >
            My Cart
          </h1>

          {/* ITEM COUNT */}

          {!loadingCount && count > 0 && (
            <span
              className="
                flex
                h-7
                min-w-7
                items-center
                justify-center
                rounded-full
                bg-[#9a1e2f]
                px-2
                text-[10px]
                font-bold
                text-white
              "
            >
              {count}
            </span>
          )}
        </div>

        {/* DESCRIPTION */}

        <p
          className="
            mt-2
            text-[12px]
            text-[#806d67]

            sm:text-[13px]
          "
        >
          {loadingCount
            ? "Loading your shopping cart..."
            : count > 0
            ? `${count} ${
                count === 1 ? "item" : "items"
              } in your shopping cart.`
            : "Your shopping cart is currently empty."}
        </p>
      </div>

      {/* =========================================
          CONTINUE SHOPPING
      ========================================== */}

      <Link
        href="/menu"
        className="
          group
          inline-flex
          w-fit
          items-center
          justify-center
          gap-2.5
          rounded-full
          border
          border-[#dfcbc5]
          bg-white
          px-5
          py-3

          text-[12px]
          font-semibold
          text-[#3c2b26]

          transition-all
          duration-300

          hover:border-[#9a1e2f]
          hover:bg-[#9a1e2f]
          hover:text-white
        "
      >
        <ArrowLeft
          size={15}
          strokeWidth={1.8}
          className="
            transition-transform
            duration-300
            group-hover:-translate-x-1
          "
        />
        Continue Shopping
      </Link>
    </div>
  );
}