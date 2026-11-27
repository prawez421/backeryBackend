"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Clock3,
  CreditCard,
  MapPin,
  MessageSquareText,
  Package,
  RefreshCw,
  ShoppingBag,
  Truck,
} from "lucide-react";

import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

type OrderItem = {
  id: number;
  product_name: string;
  cake_message?: string | null;
  quantity: number;
  price: number | string;
  total: number | string;
};

type Order = {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone?: string | null;
  address_line: string;
  landmark?: string | null;
  city: string;
  pincode: string;
  delivery_date: string;
  delivery_slot?: string | null;
  delivery_note?: string | null;
  payment_method: string;
  payment_status: string;
  utr_number?: string | null;
  status: string;
  grand_total: number | string;
  created_at: string;
  items?: OrderItem[];
};

const ACCENT = "#b44c36";
const ACCENT_DARK = "#933b28";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token") || localStorage.getItem("user_token");
}

function formatCurrency(value: number | string): string {
  const amount = Number(value);
  return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatLabel(value?: string | null): string {
  if (!value) return "Pending";
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getStatusColor(status: string) {
  const value = status?.toLowerCase();

  if (["delivered", "paid", "confirmed", "completed"].includes(value)) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }

  if (["cancelled", "canceled", "failed", "rejected"].includes(value)) {
    return "bg-red-50 text-red-700 border-red-200";
  }

  return "bg-amber-50 text-amber-700 border-amber-200";
}

function getStatusIcon(status: string) {
  const value = status?.toLowerCase();

  if (["delivered", "completed"].includes(value)) {
    return <CheckCircle2 size={14} />;
  }

  if (["cancelled", "canceled", "failed", "rejected"].includes(value)) {
    return <CircleAlert size={14} />;
  }

  if (["confirmed", "processing", "shipped", "out_for_delivery"].includes(value)) {
    return <Truck size={14} />;
  }

  return <Clock3 size={14} />;
}

/* -----------------------------------------------
   ORDER TRACKING (SHOWN ON ORDER CLICK)
------------------------------------------------ */

const TRACKING_STEPS = [
  {
    key: "confirmed",
    label: "Confirmed",
    description: "Your order has been confirmed.",
    icon: CheckCircle2,
  },
  {
    key: "preparing",
    label: "Preparing",
    description: "Your fresh order is being prepared.",
    icon: ChefHat,
  },
  {
    key: "out_for_delivery",
    label: "Out for Delivery",
    description: "Your order is on its way to you.",
    icon: Truck,
  },
  {
    key: "delivered",
    label: "Delivered",
    description: "Your order has been delivered. Enjoy!",
    icon: Package,
  },
];

function normalizeOrderStatus(status?: string) {
  const value = (status || "").toLowerCase().replace(/[\s-]+/g, "_");

  if (["confirmed", "confirm", "accepted", "order_confirmed"].includes(value)) {
    return "confirmed";
  }

  if (
    [
      "preparing",
      "processing",
      "in_progress",
      "baking",
      "being_prepared",
      "preparation",
    ].includes(value)
  ) {
    return "preparing";
  }

  if (
    [
      "out_for_delivery",
      "shipped",
      "dispatched",
      "on_the_way",
      "ready_for_delivery",
    ].includes(value)
  ) {
    return "out_for_delivery";
  }

  if (["delivered", "completed"].includes(value)) {
    return "delivered";
  }

  return value;
}

function OrderTrackingPanel({ order }: { order: Order }) {
  const currentStatus = normalizeOrderStatus(order.status);

  const cancelled = ["cancelled", "canceled", "failed", "rejected"].includes(
    currentStatus
  );

  const currentIndex = TRACKING_STEPS.findIndex(
    (step) => step.key === currentStatus
  );

  const activeIndex =
    currentStatus === "delivered" ? TRACKING_STEPS.length - 1 : currentIndex;

  return (
    <div className="border-t border-[#efe4df] bg-[#fdfaf8] px-5 py-6 sm:px-7">
      {cancelled ? (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
          <CircleAlert className="mt-0.5 shrink-0 text-red-600" size={20} />
          <div>
            <p className="font-semibold text-red-700">Order Cancelled</p>
            <p className="mt-1 text-sm text-red-600">
              This order is no longer being processed.
            </p>
          </div>
        </div>
      ) : (
        <div className="mb-6 rounded-2xl border border-[#ece0da] bg-white p-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h4 className="text-sm font-bold tracking-wide text-[#2d201c]">
              Live Order Tracking
            </h4>

            <span className="rounded-full bg-[#fdf3f0] px-3 py-1 text-xs font-semibold text-[#b44c36]">
              {activeIndex >= 0
                ? `Step ${activeIndex + 1} of ${TRACKING_STEPS.length}`
                : "Awaiting update"}
            </span>
          </div>

          <div className="grid grid-cols-4">
            {TRACKING_STEPS.map((step, index) => {
              const Icon = step.icon;
              const completed = activeIndex >= 0 && index <= activeIndex;
              const current = index === activeIndex;

              return (
                <div
                  key={step.key}
                  className="relative flex flex-col items-center text-center"
                >
                  {index !== 0 && (
                    <div
                      className={`absolute right-1/2 top-[18px] h-[2px] w-full transition-colors ${
                        activeIndex >= index ? "bg-[#b44c36]" : "bg-[#e9dcd6]"
                      }`}
                    />
                  )}

                  <div
                    className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full border-2 transition-all ${
                      completed
                        ? "border-[#b44c36] bg-[#b44c36] text-white"
                        : "border-[#e5d6cf] bg-[#fdfaf8] text-[#b4a299]"
                    } ${current ? "ring-4 ring-[#b44c36]/15" : ""}`}
                  >
                    <Icon size={15} />
                  </div>

                  <p
                    className={`mt-2.5 text-[10px] font-bold leading-4 sm:text-xs ${
                      completed ? "text-[#b44c36]" : "text-[#9f8b82]"
                    }`}
                  >
                    {step.label}
                  </p>

                  <p className="mt-1 hidden max-w-[125px] text-[11px] leading-4 text-[#85726b] sm:block">
                    {step.description}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-5 rounded-xl bg-[#fdf6f3] px-4 py-3">
            <p className="text-sm font-semibold text-[#b44c36]">
              {activeIndex >= 0
                ? TRACKING_STEPS[activeIndex].description
                : "Your order status will update here shortly."}
            </p>
          </div>
        </div>
      )}

      {/* Full Order Details */}
      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#ece0da] bg-white p-4">
              <div className="flex items-center gap-2 text-[#b44c36]">
                <CalendarDays size={16} />
                <span className="text-xs font-bold uppercase tracking-wide">
                  Delivery Schedule
                </span>
              </div>
              <p className="mt-2 font-semibold text-[#2d201c]">
                {order.delivery_date}
              </p>
              {order.delivery_slot && (
                <p className="mt-1 text-xs text-[#85726b]">
                  {order.delivery_slot}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[#ece0da] bg-white p-4">
              <div className="flex items-center gap-2 text-[#b44c36]">
                <CreditCard size={16} />
                <span className="text-xs font-bold uppercase tracking-wide">
                  Payment Details
                </span>
              </div>
              <p className="mt-2 font-semibold text-[#2d201c]">
                {formatLabel(order.payment_method)}
              </p>
              <span
                className={`mt-1.5 inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusColor(
                  order.payment_status
                )}`}
              >
                {formatLabel(order.payment_status)}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#ece0da] bg-white p-4">
            <div className="mb-1.5 flex items-center gap-2 text-[#b44c36]">
              <MapPin size={16} />
              <span className="text-xs font-bold uppercase tracking-wide">
                Delivery Address
              </span>
            </div>
            <p className="font-semibold text-[#2d201c]">
              {order.customer_name}
              {order.customer_phone && (
                <span className="ml-2 text-xs font-normal text-[#85726b]">
                  {order.customer_phone}
                </span>
              )}
            </p>
            <p className="mt-1 text-sm leading-6 text-[#6f5d56]">
              {order.address_line}
              {order.landmark ? `, ${order.landmark}` : ""}, {order.city} -{" "}
              {order.pincode}
            </p>
          </div>

          {order.delivery_note && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#ece0da] bg-white p-4 text-xs leading-5 text-[#6f5d56]">
              <MessageSquareText
                size={15}
                className="mt-0.5 shrink-0 text-[#b44c36]"
              />
              <p>
                <span className="font-semibold text-[#2d201c]">
                  Delivery Note:
                </span>{" "}
                {order.delivery_note}
              </p>
            </div>
          )}
        </div>

        {/* Items & Summary */}
        <div className="rounded-2xl border border-[#ece0da] bg-white p-4">
          <div className="mb-3 flex items-center gap-2 text-[#b44c36]">
            <Package size={16} />
            <span className="text-xs font-bold uppercase tracking-wide">
              Items Ordered
            </span>
          </div>

          {order.items && order.items.length > 0 ? (
            <div className="space-y-2.5">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-xl bg-[#fdfaf8] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#2d201c]">
                      {item.product_name}
                    </p>
                    <p className="mt-0.5 text-[#85726b]">
                      Qty {item.quantity} × {formatCurrency(item.price)}
                    </p>
                    {item.cake_message && (
                      <p className="mt-1 font-medium text-[#b44c36]">
                        Message: &ldquo;{item.cake_message}&rdquo;
                      </p>
                    )}
                  </div>
                  <p className="shrink-0 font-bold text-[#2d201c]">
                    {formatCurrency(item.total)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#85726b]">Item details not available.</p>
          )}

          {order.utr_number && (
            <div className="mt-4 rounded-xl bg-[#fdfaf8] px-3.5 py-2.5 text-xs">
              <span className="text-[#85726b]">UTR Reference: </span>
              <span className="break-all font-bold text-[#2d201c]">
                {order.utr_number}
              </span>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-[#f0e5e0] pt-3">
            <span className="text-xs font-bold uppercase tracking-wide text-[#85726b]">
              Grand Total
            </span>
            <span className="font-serif text-xl font-bold text-[#b44c36]">
              {formatCurrency(order.grand_total)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -----------------------------------------------
   MY ORDERS PAGE
------------------------------------------------ */

function AccountOrdersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const statusFilter = searchParams.get("status") || "all";

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  const fetchOrders = useCallback(async (): Promise<Order[]> => {
    const token = getToken();

    if (!token) {
      router.replace("/auth/login?redirect=/account/orders");
      return [];
    }

    const response = await axiosInstance.get(ProjectApiList.myOrders, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const userOrders =
      response.data?.orders ??
      response.data?.data?.orders ??
      response.data?.data ??
      [];

    return Array.isArray(userOrders) ? userOrders : [];
  }, [router]);

  useEffect(() => {
    let active = true;

    fetchOrders()
      .then((data) => {
        if (active) setOrders(data);
      })
      .catch((error: unknown) => {
        console.error("Could not load account orders:", error);

        const status = (error as { response?: { status?: number } })?.response
          ?.status;

        if (status === 401) {
          router.replace("/auth/login?redirect=/account/orders");
          return;
        }

        toast.error("Unable to load your orders. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchOrders, router]);

  const refreshOrders = () => {
    setLoading(true);

    fetchOrders()
      .then(setOrders)
      .catch((error: unknown) => {
        console.error("Could not refresh account orders:", error);

        const status = (error as { response?: { status?: number } })?.response
          ?.status;

        if (status === 401) {
          router.replace("/auth/login?redirect=/account/orders");
          return;
        }

        toast.error("Unable to refresh your orders. Please try again.");
      })
      .finally(() => setLoading(false));
  };

  const toggleOrderTracking = (orderId: number) => {
    setSelectedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  const totalOrders = orders.length;
  const deliveredOrders = orders.filter(
    (order) => normalizeOrderStatus(order.status) === "delivered"
  ).length;
  const pendingOrders = orders.filter((order) => {
    const status = normalizeOrderStatus(order.status);
    return !["delivered", "cancelled", "canceled"].includes(status);
  }).length;
  const filteredOrders = orders.filter((order) => {
    const status = normalizeOrderStatus(order.status);
    if (statusFilter === "all") return true;
    if (statusFilter === "pending") return ["pending", "confirmed"].includes(status);
    if (statusFilter === "preparing") return status === "preparing";
    if (statusFilter === "out_for_delivery") return status === "out_for_delivery";
    if (statusFilter === "delivered") return status === "delivered";
    return true;
  });

  return (
    <main className="min-h-screen bg-[#f9f6f4] px-4 py-7 text-[#2d201c] sm:px-6 lg:px-10">
      <div className="mx-auto max-w-5xl">
        {/* Top Banner */}
        <div className="mb-8 flex flex-col justify-between gap-5 rounded-3xl border border-[#eadfd9] bg-white p-6 shadow-2xs sm:flex-row sm:items-center sm:p-8">
          <div>
            <span
              style={{ color: ACCENT }}
              className="text-[11px] font-bold uppercase tracking-[2.5px]"
            >
              ALIBROS BAKERY
            </span>
            <h1 className="mt-1.5 font-serif text-3xl font-semibold text-[#2d201c] sm:text-4xl">
              My Orders
            </h1>
            <p className="mt-1.5 text-sm text-[#7f6d65]">
              Click any order to view live tracking and full delivery details.
            </p>
          </div>

          <button
            type="button"
            onClick={refreshOrders}
            disabled={loading}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-[#e3d4cd] bg-[#fdfaf8] px-5 py-2.5 text-sm font-semibold text-[#2d201c] transition hover:border-[#b44c36] hover:text-[#b44c36] disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {/* Summary Strip */}
        <div className="mb-7 grid grid-cols-3 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-[#eadfd9] bg-white p-4">
            <p className="text-xs font-medium text-[#85726b]">Total Orders</p>
            <p className="mt-1 text-2xl font-bold text-[#2d201c]">
              {loading ? "—" : totalOrders}
            </p>
          </div>
          <div className="rounded-2xl border border-[#eadfd9] bg-white p-4">
            <p className="text-xs font-medium text-[#85726b]">Active</p>
            <p
              style={{ color: ACCENT }}
              className="mt-1 text-2xl font-bold"
            >
              {loading ? "—" : pendingOrders}
            </p>
          </div>
          <div className="rounded-2xl border border-[#eadfd9] bg-white p-4">
            <p className="text-xs font-medium text-[#85726b]">Delivered</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {loading ? "—" : deliveredOrders}
            </p>
          </div>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-28 animate-pulse rounded-2xl border border-[#eadfd9] bg-white"
              />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          /* Empty State */
          <div className="rounded-3xl border border-[#eadfd9] bg-white px-6 py-16 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#fdf3f0]">
              <ShoppingBag size={28} style={{ color: ACCENT }} />
            </div>
            <h2 className="mt-4 font-serif text-2xl font-semibold text-[#2d201c]">
              {orders.length === 0 ? "No orders found" : "No orders in this status"}
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-[#7f6d65]">
              {orders.length === 0
                ? "You haven't placed any orders yet. Explore our fresh bakery menu to place your first order."
                : "Try another order status to see your order history."}
            </p>
            <Link
              href="/menu"
              style={{ backgroundColor: ACCENT }}
              className="mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition hover:opacity-95"
            >
              Browse Menu
              <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          /* Orders List (Collapsed by default; click to open tracking) */
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const isExpanded = selectedOrderId === order.id;
              const placedDate = new Date(order.created_at).toLocaleDateString(
                "en-IN",
                {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                }
              );
              const totalUnits =
                order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

              return (
                <div
                  key={order.id}
                  className={`overflow-hidden rounded-2xl border bg-white transition ${
                    isExpanded
                      ? "border-[#b44c36] shadow-md"
                      : "border-[#eadfd9] hover:border-[#d5bfb5]"
                  }`}
                >
                  {/* Clickable Order Summary Row */}
                  <button
                    type="button"
                    onClick={() => toggleOrderTracking(order.id)}
                    className="flex w-full flex-wrap items-center justify-between gap-4 px-5 py-4 text-left sm:px-7 sm:py-5"
                  >
                    <div className="min-w-[180px] space-y-1">
                      <div className="flex items-center gap-2.5">
                        <span className="text-base font-bold text-[#2d201c]">
                          #{order.order_number}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusColor(
                            order.status
                          )}`}
                        >
                          {getStatusIcon(order.status)}
                          {formatLabel(order.status)}
                        </span>
                      </div>
                      <p className="text-xs text-[#85726b]">
                        Placed on {placedDate} · Delivery: {order.delivery_date}
                        {totalUnits > 0 ? ` · ${totalUnits} item(s)` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-4 sm:gap-6">
                      <div className="text-right">
                        <p className="text-[11px] font-medium text-[#85726b]">
                          Total
                        </p>
                        <p className="font-serif text-lg font-bold text-[#2d201c]">
                          {formatCurrency(order.grand_total)}
                        </p>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                          isExpanded
                            ? "bg-[#b44c36] text-white"
                            : "bg-[#fdf3f0] text-[#b44c36]"
                        }`}
                      >
                        {isExpanded ? "Hide Tracking" : "Track Order"}
                        <ChevronDown
                          size={15}
                          className={`transition-transform duration-200 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </span>
                    </div>
                  </button>

                  {/* Tracking & Full Details (Shown only after clicking order) */}
                  {isExpanded && <OrderTrackingPanel order={order} />}
                </div>
              );
            })}
          </div>
        )}

        {/* Help Footer Card */}
        {!loading && filteredOrders.length > 0 && (
          <div className="mt-8 flex flex-col justify-between gap-4 rounded-2xl border border-[#eadfd9] bg-white p-5 sm:flex-row sm:items-center sm:px-6">
            <div>
              <p className="text-sm font-bold text-[#2d201c]">
                Need help with an order?
              </p>
              <p className="mt-0.5 text-xs text-[#85726b]">
                Reach out to our team for delivery or cake customization support.
              </p>
            </div>
            <Link
              href="/contact"
              style={{ backgroundColor: ACCENT_DARK }}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-95"
            >
              Contact Support
              <ChevronRight size={15} />
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}

export default function AccountOrdersPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-[65vh] rounded-2xl bg-[#f9f6f4] px-4 py-8 text-sm text-[#7f6d65]">
          Loading your orders...
        </main>
      }
    >
      <AccountOrdersContent />
    </Suspense>
  );
}