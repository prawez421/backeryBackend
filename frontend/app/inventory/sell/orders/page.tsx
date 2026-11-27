"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  MessageSquareText,
  Package,
  RefreshCw,
  ShoppingBag,
  XCircle,
} from "lucide-react";

import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

type OrderItemType = {
  id: number | string;
  product_id?: number | string | null;
  product_name: string;
  cake_message?: string | null;
  quantity: number;
  price: number | string;
  total: number | string;
};

type OrderBranch = {
  branch_code: string;
  branch_name: string;
};

type BranchSummary = OrderBranch & {
  total_orders: number;
  cancelled_orders: number;
};

type OrderType = {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  address_line: string;
  landmark?: string | null;
  city: string;
  pincode: string;
  delivery_date: string;
  delivery_slot?: string | null;
  delivery_note?: string | null;
  payment_method: string;
  payment_status: "pending" | "paid" | "failed" | string;
  utr_number?: string | null;
  subtotal: number | string;
  delivery_charge: number | string;
  discount: number | string;
  grand_total: number | string;
  status:
    | "pending"
    | "confirmed"
    | "baking"
    | "out_for_delivery"
    | "delivered"
    | "cancelled"
    | string;
  created_at: string;
  items?: OrderItemType[];
  branches?: OrderBranch[];
};

type OrderStatistics = {
  total_orders: number;
  cancelled_orders: number;
};

function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token") || localStorage.getItem("user_token");
}

function getAuthHeaders() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export default function MyOrdersPage() {
  const router = useRouter();

  const [orders, setOrders] = useState<OrderType[]>([]);
  const [statistics, setStatistics] = useState<OrderStatistics>({
    total_orders: 0,
    cancelled_orders: 0,
  });
  const [branchSummary, setBranchSummary] = useState<BranchSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const requestOrders = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      toast.error("Orders dekhne ke liye pehle login karein.");
      router.replace("/auth/login?redirect=/inventory/sell/orders");
      return null;
    }

    return axiosInstance.get(ProjectApiList.inventoryOrders, {
      headers: getAuthHeaders(),
    });
  }, [router]);

  useEffect(() => {
    let active = true;

    requestOrders()
      .then((response) => {
        if (!active || !response) return;
        const list: OrderType[] =
          response.data?.orders ?? response.data?.data?.orders ?? response.data?.data ?? [];
        setOrders(Array.isArray(list) ? list : []);
        setStatistics({
          total_orders: Number(response.data?.statistics?.total_orders ?? list.length),
          cancelled_orders: Number(response.data?.statistics?.cancelled_orders ?? 0),
        });
        setBranchSummary(
          Array.isArray(response.data?.branches) ? response.data.branches : []
        );
      })
      .catch((error: unknown) => {
        console.error("Fetch orders error:", error);
        const status = (error as { response?: { status?: number } })?.response
          ?.status;
        if (status === 401) {
          router.replace("/auth/login?redirect=/inventory/sell/orders");
          return;
        }
        if (status === 403) {
          toast.error("Inventory orders sirf admin ya assigned branch manager dekh sakte hain.");
          return;
        }
        toast.error("Orders load nahi ho sake.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [requestOrders, router]);

  const refreshOrders = () => {
    setLoading(true);
    requestOrders()
      .then((response) => {
        if (!response) return;
        const list: OrderType[] =
          response.data?.orders ?? response.data?.data?.orders ?? response.data?.data ?? [];
        setOrders(Array.isArray(list) ? list : []);
        setStatistics({
          total_orders: Number(response.data?.statistics?.total_orders ?? list.length),
          cancelled_orders: Number(response.data?.statistics?.cancelled_orders ?? 0),
        });
        setBranchSummary(
          Array.isArray(response.data?.branches) ? response.data.branches : []
        );
      })
      .catch((error: unknown) => {
        console.error("Fetch orders error:", error);
        const status = (error as { response?: { status?: number } })?.response
          ?.status;
        if (status === 401) {
          router.replace("/auth/login?redirect=/inventory/sell/orders");
          return;
        }
        if (status === 403) {
          toast.error("Inventory orders sirf admin ya assigned branch manager dekh sakte hain.");
          return;
        }
        toast.error("Orders load nahi ho sake.");
      })
      .finally(() => setLoading(false));
  };

  const filteredOrders = orders.filter((o) => {
    if (filterStatus === "all") return true;
    if (filterStatus === "paid") return o.payment_status === "paid";
    if (filterStatus === "pending_pay") return o.payment_status !== "paid";
    if (filterStatus === "cancelled") return o.status === "cancelled";
    return o.status === filterStatus;
  });

  if (loading) {
    return (
      <main className="min-h-screen bg-[#fffaf7] px-4 py-12">
        <div className="mx-auto max-w-[1150px] animate-pulse space-y-5">
          <div className="h-10 w-52 rounded-xl bg-[#F5E9E5]" />
          <div className="h-44 rounded-[24px] bg-white" />
          <div className="h-44 rounded-[24px] bg-white" />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fffaf7]">
      <section className="mx-auto max-w-[1150px] px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
        {/* HEADER */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#eadbd5] pb-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[2px] text-[#9a1e2f]">
              Inventory Overview
            </p>
            <h1 className="mt-1 font-serif text-[32px] font-semibold leading-none text-[#2f211d] sm:text-[40px]">
              Customer Orders
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={refreshOrders}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dfcbc5] bg-white px-4 py-2.5 text-xs font-semibold text-[#3c2b26] transition hover:border-[#9a1e2f] hover:text-[#9a1e2f]"
            >
              <RefreshCw size={13} />
              Refresh
            </button>

            <Link
              href="/inventory"
              className="inline-flex items-center gap-2 rounded-full bg-[#9a1e2f] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#801827]"
            >
              <ArrowLeft size={14} />
              Inventory Home
            </Link>
          </div>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#eadbd5] bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-[#89736c]">
              Total Orders
            </p>
            <p className="mt-2 text-3xl font-bold text-[#30211d]">
              {statistics.total_orders}
            </p>
          </div>
          <div className="rounded-2xl border border-red-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-red-600">
              Cancelled Orders
            </p>
            <p className="mt-2 text-3xl font-bold text-red-700">
              {statistics.cancelled_orders}
            </p>
          </div>
        </div>

        <section className="mb-6 rounded-2xl border border-[#eadbd5] bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-[#6e5953]">
            Branch-wise Orders
          </h2>
          {branchSummary.length === 0 ? (
            <p className="text-sm text-[#89736c]">Branch-wise order data available nahi hai.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {branchSummary.map((branch) => (
                <div
                  key={branch.branch_code}
                  className="rounded-xl border border-[#f0e3df] bg-[#fffaf8] p-4"
                >
                  <p className="font-semibold text-[#30211d]">{branch.branch_name}</p>
                  <p className="mt-1 text-xs text-[#89736c]">
                    Branch code: {branch.branch_code}
                  </p>
                  <div className="mt-3 flex justify-between gap-3 text-sm">
                    <span className="text-[#5d4741]">Orders: {branch.total_orders}</span>
                    <span className="font-semibold text-red-700">
                      Cancelled: {branch.cancelled_orders}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* FILTER TABS */}
        <div className="mb-6 flex flex-wrap gap-2">
          {[
            { id: "all", label: `All (${statistics.total_orders})` },
            {
              id: "paid",
              label: `Paid (${orders.filter((o) => o.payment_status === "paid").length})`,
            },
            {
              id: "pending_pay",
              label: `Payment Pending (${orders.filter((o) => o.payment_status !== "paid").length})`,
            },
            {
              id: "delivered",
              label: `Delivered (${orders.filter((o) => o.status === "delivered").length})`,
            },
            {
              id: "cancelled",
              label: `Cancelled (${statistics.cancelled_orders})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                filterStatus === tab.id
                  ? "bg-[#9a1e2f] text-white shadow-sm"
                  : "border border-[#e4d2cd] bg-white text-[#5d4741] hover:border-[#9a1e2f]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* EMPTY STATE */}
        {filteredOrders.length === 0 ? (
          <div className="rounded-[24px] border border-[#eadbd5] bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#F5E9E5] text-[#9a1e2f]">
              <ShoppingBag size={24} />
            </div>
            <h2 className="font-serif text-2xl font-semibold text-[#30211d]">
              No Orders Found
            </h2>
            <p className="mx-auto mt-2 max-w-md text-xs text-[#89736c]">
              Abhi tak is category mein koi order nahi hai. Fresh cakes aur
              bakery items order karne ke liye menu dekhein.
            </p>
            <Link
              href="/menu"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#9a1e2f] px-6 py-3 text-xs font-semibold text-white transition hover:bg-[#801827]"
            >
              Explore Bakery Menu
            </Link>
          </div>
        ) : (
          /* ORDERS LIST */
          <div className="space-y-5">
            {filteredOrders.map((order) => {
              const formattedDate = new Date(order.created_at).toLocaleDateString(
                "en-IN",
                {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                }
              );

              return (
                <article
                  key={order.id}
                  className="overflow-hidden rounded-[24px] border border-[#eadbd5] bg-white shadow-[0_8px_30px_rgba(67,32,27,0.04)]"
                >
                  {/* ORDER TOP BAR */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0e3df] bg-[#F5E9E5]/70 px-5 py-4 sm:px-6">
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#89736c]">
                          Order ID
                        </p>
                        <p className="text-sm font-bold text-[#30211d]">
                          #{order.order_number}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#89736c]">
                          Placed On
                        </p>
                        <p className="text-xs font-medium text-[#493630]">
                          {formattedDate}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#89736c]">
                          Subtotal
                        </p>
                        <p className="text-xs font-semibold text-[#493630]">
                          ₹{Number(order.subtotal ?? order.grand_total).toLocaleString("en-IN")}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#89736c]">
                          Grand Total
                        </p>
                        <p className="font-serif text-base font-bold text-[#9a1e2f]">
                          ₹{Number(order.grand_total).toLocaleString("en-IN")}
                        </p>
                      </div>
                    </div>

                    {/* STATUS BADGES */}
                    <div className="flex flex-wrap items-center gap-2">
                      <PaymentBadge status={order.payment_status} />
                      <OrderStatusBadge status={order.status} />
                    </div>
                  </div>

                  {/* ORDER BODY */}
                  <div className="grid grid-cols-1 gap-6 px-5 py-5 sm:px-6 lg:grid-cols-[1.3fr_1fr]">
                    {/* ITEMS */}
                    <div>
                      <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6e5953]">
                        <Package size={14} className="text-[#9a1e2f]" />
                        Ordered Items ({order.items?.length ?? 0})
                      </p>

                      <div className="space-y-2.5">
                        {(order.items ?? []).map((item) => (
                          <div
                            key={item.id}
                            className="flex items-start justify-between gap-3 rounded-xl border border-[#f3eae7] bg-[#fffaf8] px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-[#30211d]">
                                {item.product_name}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#8a7771]">
                                ₹{Number(item.price).toLocaleString("en-IN")} ×{" "}
                                {item.quantity}
                              </p>
                              {item.cake_message && (
                                <p className="mt-1 text-[11px] font-medium text-[#9a1e2f]">
                                  Cake Message: &ldquo;{item.cake_message}&rdquo;
                                </p>
                              )}
                            </div>
                            <p className="shrink-0 font-bold text-[#30211d]">
                              ₹{Number(item.total).toLocaleString("en-IN")}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* DELIVERY & PAYMENT INFO */}
                    <div className="flex flex-col justify-between rounded-2xl border border-[#f0e3df] bg-[#fffaf8] p-4 text-xs">
                      <div className="space-y-3">
                        <div className="flex items-start gap-2.5">
                          <MapPin
                            size={15}
                            className="mt-0.5 shrink-0 text-[#9a1e2f]"
                          />
                          <div>
                            <p className="font-bold text-[#30211d]">
                              {order.customer_name} ({order.customer_phone})
                            </p>
                            {order.customer_email && (
                              <p className="text-[11px] text-[#8a7771]">
                                {order.customer_email}
                              </p>
                            )}
                            <p className="mt-0.5 text-[#6e5953]">
                              {order.address_line}
                              {order.landmark ? `, ${order.landmark}` : ""},{" "}
                              {order.city} - {order.pincode}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 text-[#5d4741]">
                          <CalendarDays
                            size={15}
                            className="shrink-0 text-[#9a1e2f]"
                          />
                          <span>
                            Delivery: <strong>{order.delivery_date}</strong>
                            {order.delivery_slot
                              ? ` (${order.delivery_slot})`
                              : ""}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5 text-[#5d4741]">
                          <CreditCard
                            size={15}
                            className="shrink-0 text-[#9a1e2f]"
                          />
                          <span>
                            Payment:{" "}
                            <strong className="uppercase">
                              {order.payment_method}
                            </strong>
                            {order.utr_number ? ` • UTR: ${order.utr_number}` : ""}
                          </span>
                        </div>

                        {order.branches && order.branches.length > 0 && (
                          <div className="text-[#5d4741]">
                            <strong>Branch:</strong>{" "}
                            {order.branches
                              .map((branch) => `${branch.branch_name} (${branch.branch_code})`)
                              .join(", ")}
                          </div>
                        )}

                        {order.delivery_note && (
                          <div className="flex items-start gap-2 rounded-lg bg-[#F5E9E5]/70 px-3 py-2 text-[11px] text-[#5d4741]">
                            <MessageSquareText
                              size={14}
                              className="mt-0.5 shrink-0 text-[#9a1e2f]"
                            />
                            <span>Note: {order.delivery_note}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

function PaymentBadge({ status }: { status: string }) {
  if (status === "paid") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-800">
        <CheckCircle2 size={12} />
        Paid
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-[11px] font-bold text-red-800">
        <XCircle size={12} />
        Payment Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-800">
      <Clock size={12} />
      Payment Pending
    </span>
  );
}

function OrderStatusBadge({ status }: { status: string }) {
  const formatted = status
    ? status
        .split("_")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
    : "Pending";

  return (
    <span className="inline-flex items-center rounded-full border border-[#dfcbc5] bg-white px-3 py-1 text-[11px] font-semibold text-[#3c2b26]">
      Status: {formatted}
    </span>
  );
}