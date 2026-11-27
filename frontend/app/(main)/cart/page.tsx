"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import axiosInstance from "@/app/api/axiosInstance";
import { STORAGE_URL } from "@/app/api/BaseUrls";
import ProjectApiList from "@/app/api/ProjectApiList";

import CartHeader from "@/components/main/cart/CartHeader";
import CartList from "@/components/main/cart/CartList";
import CartSummary from "@/components/main/cart/CartSummary";
import EmptyCart from "@/components/main/cart/EmptyCart";

import type { CartProduct } from "@/components/main/cart/CartItem";

/* =====================================================
   GUEST SESSION STORAGE KEY
===================================================== */

const GUEST_SESSION_KEY = "alibros-guest-session-id";

type BackendCartItem = {
  id: number | string;
  product_id: number | string;
  quantity: number;
  price: number | string;
  product?: {
    id?: number | string;
    name?: string;
    title?: string;
    product_name?: string;
    price?: number | string;
    image?: string;
    thumbnail?: string;
    product_image?: string;
    product_images?: string[];
    description?: string;
    category?: { name?: string; category_name?: string } | string;
    sub_category?: { name?: string; sub_category_name?: string } | string;
    subCategory?: { name?: string; sub_category_name?: string } | string;
    unit?: { name?: string; unit_name?: string; short_name?: string } | string;
  };
};

type CartResponseData = {
  cart?: {
    items?: BackendCartItem[];
  };
  items?: BackendCartItem[];
  total_items?: number;
};

/* =====================================================
   HELPER: GUEST SESSION ID & HEADERS
===================================================== */

function getGuestSessionId(): string {
  if (typeof window === "undefined") return "";
  let sessionId = localStorage.getItem(GUEST_SESSION_KEY);
  if (!sessionId) {
    sessionId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `guest_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(GUEST_SESSION_KEY, sessionId);
  }
  return sessionId;
}

function getCartHeaders() {
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("token") || localStorage.getItem("user_token")
      : null;

  const headers: Record<string, string> = {};
  const sessionId = getGuestSessionId();

  if (sessionId) {
    headers["X-Session-Id"] = sessionId;
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  return headers;
}

function normalizeImageUrl(path: string): string {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return `${STORAGE_URL}/${path.replace(/^\/+/, "")}`;
}

/* =====================================================
   HELPER: MAP BACKEND ITEM -> CartProduct
===================================================== */

function mapCartItems(rawItems: BackendCartItem[]): CartProduct[] {
  return rawItems
    .map((item) => {
      const prod = item.product || {};
      const name =
        prod.name ||
        prod.title ||
        prod.product_name ||
        `Product #${item.product_id}`;
      const price = Number(item.price ?? prod.price ?? 0);
      const quantity = Math.max(1, Number(item.quantity) || 1);
      const firstGalleryImage = Array.isArray(prod.product_images)
        ? prod.product_images[0]
        : "";
      const image =
        prod.image ||
        prod.thumbnail ||
        prod.product_image ||
        firstGalleryImage ||
        "";
      const normalizedImage = normalizeImageUrl(image);
      const categoryValue =
        typeof prod.category === "string"
          ? prod.category
          : prod.category?.category_name || prod.category?.name || "";
      const subcategoryValue =
        typeof prod.sub_category === "string"
          ? prod.sub_category
          : typeof prod.subCategory === "string"
          ? prod.subCategory
          : prod.sub_category?.sub_category_name ||
            prod.sub_category?.name ||
            prod.subCategory?.sub_category_name ||
            prod.subCategory?.name ||
            "";
      const unitName =
        typeof prod.unit === "string"
          ? prod.unit
          : prod.unit?.short_name ||
            prod.unit?.unit_name ||
            prod.unit?.name ||
            "";

      return {
        id: item.id,
        product_id: item.product_id,
        name,
        price: Number.isFinite(price) ? price : 0,
        quantity,
        image: normalizedImage,
        description: prod.description || "",
        category: categoryValue,
        subcategory: subcategoryValue,
        unit: unitName,
      } as CartProduct;
    })
    .filter((item) => item && item.id !== undefined && item.name);
}

function syncCartBadge(
  items: CartProduct[],
  explicitTotal?: number,
  dispatchEvent = true,
  source = "cart-page"
) {
  if (typeof window === "undefined") return;
  const total =
    typeof explicitTotal === "number"
      ? explicitTotal
      : items.reduce((sum, item) => sum + (item.quantity || 1), 0);

  if (dispatchEvent) {
    window.dispatchEvent(
      new CustomEvent("cart-updated", { detail: { count: total, source } })
    );
  }
}

/* =====================================================
   CART PAGE
===================================================== */

export default function CartPage() {
  const router = useRouter();

  const [cartItems, setCartItems] = useState<CartProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyItemId, setBusyItemId] = useState<number | string | null>(null);

  /* ===================================================
     FETCH CART FROM BACKEND
  =================================================== */

  const fetchCart = useCallback(async (showSkeleton = false) => {
    if (showSkeleton) setLoading(true);

    try {
      const response = await axiosInstance.get<CartResponseData>(
        ProjectApiList.cartGet,
        {
          headers: getCartHeaders(),
        }
      );

      const data = response.data;
      const rawItems =
        data?.cart?.items ??
        data?.items ??
        (Array.isArray(data) ? data : []);

      const mapped = mapCartItems(rawItems);
      setCartItems(mapped);
      syncCartBadge(mapped, data?.total_items, true, "cart-page");
    } catch (error) {
      console.error("Cart fetch error:", error);
      setCartItems([]);
      syncCartBadge([], 0, false);
      toast.error("Could not load your cart. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCart(true);

    const handleCartUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{ source?: string }>;
      if (customEvent.detail?.source === "cart-page") return;
      fetchCart(false);
    };

    window.addEventListener("cart-updated", handleCartUpdated);
    return () => {
      window.removeEventListener("cart-updated", handleCartUpdated);
    };
  }, [fetchCart]);

  /* ===================================================
     INCREASE QUANTITY
  =================================================== */

  const handleIncrease = async (id: number | string) => {
    if (busyItemId === id) return;

    const target = cartItems.find((item) => item.id === id);
    if (!target) return;

    const nextQty = (target.quantity || 1) + 1;
    const prevItems = [...cartItems];

    const optimistic = cartItems.map((item) =>
      item.id === id ? { ...item, quantity: nextQty } : item
    );
    setCartItems(optimistic);
    syncCartBadge(optimistic);
    setBusyItemId(id);

    try {
      await axiosInstance.put(
        ProjectApiList.cartUpdateItem(id),
        { quantity: nextQty },
        { headers: getCartHeaders() }
      );
      await fetchCart(false);
    } catch (error) {
      console.error("Increase quantity error:", error);
      setCartItems(prevItems);
      syncCartBadge(prevItems);
      toast.error("Could not update quantity.");
    } finally {
      setBusyItemId(null);
    }
  };

  /* ===================================================
     DECREASE QUANTITY
  =================================================== */

  const handleDecrease = async (id: number | string) => {
    if (busyItemId === id) return;

    const target = cartItems.find((item) => item.id === id);
    if (!target) return;

    const currentQty = target.quantity || 1;
    if (currentQty <= 1) return;

    const nextQty = currentQty - 1;
    const prevItems = [...cartItems];

    const optimistic = cartItems.map((item) =>
      item.id === id ? { ...item, quantity: nextQty } : item
    );
    setCartItems(optimistic);
    syncCartBadge(optimistic);
    setBusyItemId(id);

    try {
      await axiosInstance.put(
        ProjectApiList.cartUpdateItem(id),
        { quantity: nextQty },
        { headers: getCartHeaders() }
      );
      await fetchCart(false);
    } catch (error) {
      console.error("Decrease quantity error:", error);
      setCartItems(prevItems);
      syncCartBadge(prevItems);
      toast.error("Could not update quantity.");
    } finally {
      setBusyItemId(null);
    }
  };

  /* ===================================================
     REMOVE PRODUCT
  =================================================== */

  const handleRemove = async (id: number | string) => {
    if (busyItemId === id) return;

    const prevItems = [...cartItems];
    const optimistic = cartItems.filter((item) => item.id !== id);

    setCartItems(optimistic);
    syncCartBadge(optimistic);
    setBusyItemId(id);

    try {
      await axiosInstance.delete(ProjectApiList.cartRemoveItem(id), {
        headers: getCartHeaders(),
      });
      toast.success("Item removed from cart.");
      await fetchCart(false);
    } catch (error) {
      console.error("Remove cart item error:", error);
      setCartItems(prevItems);
      syncCartBadge(prevItems);
      toast.error("Could not remove the item.");
    } finally {
      setBusyItemId(null);
    }
  };

  /* ===================================================
     TOTAL ITEMS & SUBTOTAL
  =================================================== */

  const totalItems = useMemo(() => {
    return cartItems.reduce((total, item) => total + (item.quantity || 1), 0);
  }, [cartItems]);

  const subtotal = useMemo(() => {
    return cartItems.reduce(
      (total, item) => total + item.price * (item.quantity || 1),
      0
    );
  }, [cartItems]);

  const deliveryCharge = 0;
  const discount = 0;

  /* ===================================================
     CHECKOUT
  =================================================== */

  const handleCheckout = () => {
    if (cartItems.length === 0) return;
    router.push("/account/checkout");
  };

  /* ===================================================
     LOADING
  =================================================== */

  if (loading) {
    return (
      <main className="min-h-screen bg-[#fffaf7]">
        <div className="mx-auto max-w-[1450px] px-4 py-10 sm:px-6 lg:px-10 lg:py-12">
          <CartLoading />
        </div>
      </main>
    );
  }

  /* ===================================================
     PAGE
  =================================================== */

  return (
    <main className="min-h-screen bg-[#fffaf7]">
      <section className="mx-auto max-w-[1450px] px-4 py-8 sm:px-6 sm:py-10 lg:px-10 lg:py-12">
        <CartHeader totalItems={totalItems} />

        {cartItems.length === 0 ? (
          <EmptyCart />
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-8">
            <div className="min-w-0">
              <CartList
                items={cartItems}
                busyItemId={busyItemId}
                onIncrease={handleIncrease}
                onDecrease={handleDecrease}
                onRemove={handleRemove}
              />
            </div>

            <div className="lg:sticky lg:top-[100px]">
              <CartSummary
                subtotal={subtotal}
                deliveryCharge={deliveryCharge}
                discount={discount}
                onCheckout={handleCheckout}
              />
            </div>
          </div>
        )}
      </section>
    </main>
  );
}

/* =====================================================
   LOADING SKELETON
===================================================== */

function CartLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex items-end justify-between border-b border-[#eadbd5] pb-5">
        <div>
          <div className="h-4 w-[120px] rounded-full bg-[#F5E9E5]" />
          <div className="mt-3 h-10 w-[200px] rounded-xl bg-[#F5E9E5]" />
          <div className="mt-3 h-3 w-[160px] rounded-full bg-[#F5E9E5]" />
        </div>

        <div className="hidden h-11 w-[170px] rounded-full bg-[#F5E9E5] sm:block" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_390px]">
        <div className="space-y-4">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-[170px] rounded-[22px] border border-[#eadbd5] bg-white p-4"
            >
              <div className="flex h-full gap-4">
                <div className="h-full w-[140px] rounded-[18px] bg-[#F5E9E5]" />
                <div className="flex-1 py-2">
                  <div className="h-3 w-[90px] rounded-full bg-[#F5E9E5]" />
                  <div className="mt-3 h-6 w-[220px] max-w-full rounded-lg bg-[#F5E9E5]" />
                  <div className="mt-3 h-3 w-[280px] max-w-full rounded-full bg-[#F5E9E5]" />
                  <div className="mt-5 h-5 w-[90px] rounded-lg bg-[#F5E9E5]" />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="h-[420px] rounded-[24px] border border-[#eadbd5] bg-white" />
      </div>
    </div>
  );
}