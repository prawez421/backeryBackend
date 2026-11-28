"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  MapPin,
  MessageSquareText,
  Package,
  RefreshCw,
  Search,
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

function formatCurrency(value: number | string | null | undefined) {
  const amount = Number(value ?? 0);
  return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string) {
  if (!value) return "Date not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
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
  const [search, setSearch] = useState("");
  
  // Track which order card is currently expanded
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);

  const toggleOrderDetails = (orderId: number) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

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

  const filteredOrders = orders.filter((order) => {
    const matchesStatus =
      filterStatus === "all" ||
      (filterStatus === "paid" && order.payment_status === "paid") ||
      (filterStatus === "pending_pay" && order.payment_status !== "paid") ||
      (filterStatus === "cancelled" && order.status === "cancelled") ||
      (filterStatus !== "paid" &&
        filterStatus !== "pending_pay" &&
        filterStatus !== "cancelled" &&
        order.status === filterStatus);

    const value = search.trim().toLowerCase();
    const matchesSearch =
      !value ||
      [
        order.order_number,
        order.customer_name,
        order.customer_phone,
        order.customer_email,
        order.city,
        order.pincode,
        order.payment_method,
        order.status,
      ].some((field) => String(field || "").toLowerCase().includes(value));

    return matchesStatus && matchesSearch;
  });

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f5f2] px-4 py-8 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1320px] animate-pulse space-y-6">
          <div className="h-36 rounded-3xl bg-white shadow-sm" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-28 rounded-2xl bg-white shadow-sm" />
            ))}
          </div>
          <div className="h-72 rounded-3xl bg-white shadow-sm" />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f5f2]">
      <section className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-9">
        <header className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-[#4a1f25] via-[#702530] to-[#9a1e2f] px-6 py-7 text-white shadow-lg shadow-[#6f2430]/10 sm:px-8 sm:py-8">
          <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border-[34px] border-white/[0.06]" />
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
                <ShoppingBag size={26} />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[2px] text-rose-100/80">
                  Sales management
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                  Order Overview
                </h1>
                <p className="mt-1 text-sm text-rose-100/75">
                  Click on any order to view full items and delivery details
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={refreshOrders}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <RefreshCw size={15} />
                Refresh
              </button>

              <Link
                href="/inventory"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#702530] transition hover:bg-rose-50"
              >
                <ArrowLeft size={15} />
                Back to Inventory
              </Link>
            </div>
          </div>
        </header>

        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Orders"
            value={statistics.total_orders}
            note="Orders received"
            icon={<ShoppingBag size={19} />}
            tone="burgundy"
          />
          <SummaryCard
            title="In Progress"
            value={orders.filter((order) => ["pending", "confirmed", "baking", "out_for_delivery"].includes(order.status)).length}
            note="Being prepared or delivered"
            icon={<Clock size={19} />}
            tone="amber"
          />
          <SummaryCard
            title="Delivered"
            value={orders.filter((order) => order.status === "delivered").length}
            note="Successfully completed"
            icon={<CheckCircle2 size={19} />}
            tone="green"
          />
          <SummaryCard
            title="Cancelled"
            value={statistics.cancelled_orders}
            note="Cancelled orders"
            icon={<XCircle size={19} />}
            tone="red"
          />
        </div>

        {branchSummary.length > 0 && (
          <section className="mb-6 rounded-2xl border border-[#e9e3de] bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#30211d]">Branch Summary</h2>
                <p className="mt-1 text-xs text-[#89736c]">Order totals by branch</p>
              </div>
              <Package size={18} className="text-[#9a1e2f]" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {branchSummary.map((branch) => (
                <div
                  key={branch.branch_code}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#eee8e3] bg-[#fcfbfa] p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#30211d]">{branch.branch_name}</p>
                    <p className="mt-1 text-[11px] text-[#89736c]">{branch.branch_code}</p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#f5e9e5] px-2.5 py-1.5 text-xs font-bold text-[#8d2736]">
                    {branch.total_orders} orders
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="mb-6 rounded-2xl border border-[#e9e3de] bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-md">
              <Search size={17} className="absolute left-3.5 top-3 text-[#9b8982]" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search order, customer, phone or pincode..."
                className="w-full rounded-xl border border-[#e8e1dc] bg-[#fcfbfa] py-2.5 pl-10 pr-4 text-sm text-[#30211d] outline-none transition placeholder:text-[#a6958f] focus:border-[#9a1e2f] focus:bg-white focus:ring-4 focus:ring-[#9a1e2f]/10"
              />
            </div>
            <p className="text-xs text-[#89736c]">
              Showing <strong className="text-[#30211d]">{filteredOrders.length}</strong> of{" "}
              <strong className="text-[#30211d]">{orders.length}</strong> orders
            </p>
          </div>

          <div className="mt-4 flex gap-2 overflow-x-auto border-t border-[#f0ebe7] pt-4">
            {[
              { id: "all", label: "All orders", count: statistics.total_orders },
              { id: "paid", label: "Paid", count: orders.filter((o) => o.payment_status === "paid").length },
              { id: "pending_pay", label: "Payment pending", count: orders.filter((o) => o.payment_status !== "paid").length },
              { id: "delivered", label: "Delivered", count: orders.filter((o) => o.status === "delivered").length },
              { id: "cancelled", label: "Cancelled", count: statistics.cancelled_orders },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  filterStatus === tab.id
                    ? "bg-[#762635] text-white shadow-sm"
                    : "bg-[#f7f5f2] text-[#6e5953] hover:bg-[#f1e9e5]"
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                    filterStatus === tab.id ? "bg-white/15 text-white" : "bg-white text-[#89736c]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* EMPTY STATE */}
        {filteredOrders.length === 0 ? (
          <div className="rounded-[24px] border border-[#eadbd5] bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#F5E9E5] text-[#9a1e2f]">
              <ShoppingBag size={24} />
            </div>
            <h2 className="font-serif text-2xl font-semibold text-[#30211d]">
              No Orders Found
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#89736c]">
              {search || filterStatus !== "all"
                ? "Search ya filter criteria badal kar dobara dekhein."
                : "Orders yahan dikhai denge jab customer order place karega."}
            </p>
          </div>
        ) : (
          /* ORDERS LIST (ACCORDION) */
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const formattedDate = formatDate(order.created_at);
              const isExpanded = expandedOrderId === order.id;

              return (
                <article
                  key={order.id}
                  className={`overflow-hidden rounded-2xl border bg-white transition-all ${
                    isExpanded
                      ? "border-[#d8c3bd] shadow-md"
                      : "border-[#e9e3de] shadow-sm hover:border-[#dfd4ce] hover:shadow-md"
                  }`}
                >
                  {/* CLICKABLE HEADER BAR */}
                  <button
                    type="button"
                    onClick={() => toggleOrderDetails(order.id)}
                    aria-expanded={isExpanded}
                    className={`flex w-full cursor-pointer flex-wrap items-center justify-between gap-4 px-5 py-4 text-left transition-colors sm:px-6 ${
                      isExpanded
                        ? "border-b border-[#eee8e3] bg-[#fcfbfa]"
                        : "hover:bg-[#fcfbfa]/70"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f7ece9] text-[#8d2736]">
                        <Package size={20} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#9b8982]">
                          Order number
                        </p>
                        <h2 className="truncate text-base font-bold text-[#30211d]">
                          #{order.order_number}
                        </h2>
                        <p className="mt-0.5 text-xs text-[#89736c]">
                          Placed {formattedDate}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                      <PaymentBadge status={order.payment_status} />
                      <OrderStatusBadge status={order.status} />

                      <div className="ml-1 border-l border-[#eee8e3] pl-3 sm:pl-4">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9b8982]">
                          Order total
                        </p>
                        <p className="text-lg font-bold text-[#8d2736]">
                          {formatCurrency(order.grand_total)}
                        </p>
                      </div>

                      {/* EXPAND / COLLAPSE ICON */}
                      <div
                        className={`ml-1 flex h-8 w-8 items-center justify-center rounded-full border border-[#eee8e3] bg-white text-[#89736c] transition-transform duration-200 ${
                          isExpanded ? "rotate-180 bg-[#f7ece9] text-[#8d2736]" : ""
                        }`}
                      >
                        <ChevronDown size={16} />
                      </div>
                    </div>
                  </button>

                  {/* EXPANDABLE ORDER BODY */}
                  {isExpanded && (
                    <div className="grid grid-cols-1 gap-5 p-5 sm:p-6 lg:grid-cols-[1.2fr_0.8fr]">
                      {/* ITEMS */}
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <p className="flex items-center gap-2 text-sm font-bold text-[#30211d]">
                            <Package size={16} className="text-[#9a1e2f]" />
                            Items
                          </p>
                          <span className="rounded-full bg-[#f7f5f2] px-2.5 py-1 text-[11px] font-semibold text-[#6e5953]">
                            {order.items?.length ?? 0} items
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          {(order.items ?? []).map((item) => (
                            <div
                              key={item.id}
                              className="flex items-start justify-between gap-3 rounded-xl border border-[#eee8e3] bg-[#fcfbfa] px-4 py-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#30211d]">
                                  {item.product_name}
                                </p>
                                <p className="mt-1 text-xs text-[#8a7771]">
                                  {formatCurrency(item.price)} <span className="px-1">×</span>
                                  {item.quantity}
                                </p>
                                {item.cake_message && (
                                  <p className="mt-2 inline-flex items-start gap-1.5 rounded-lg bg-[#f7ece9] px-2.5 py-1.5 text-[11px] font-medium text-[#8d2736]">
                                    <MessageSquareText size={13} className="mt-0.5 shrink-0" />
                                    <span>&ldquo;{item.cake_message}&rdquo;</span>
                                  </p>
                                )}
                              </div>
                              <p className="shrink-0 text-sm font-bold text-[#30211d]">
                                {formatCurrency(item.total)}
                              </p>
                            </div>
                          ))}
                        </div>

                        <div className="mt-4 space-y-2 border-t border-dashed border-[#e7ddd7] pt-4 text-xs">
                          <div className="flex justify-between text-[#6e5953]">
                            <span>Subtotal</span>
                            <span>{formatCurrency(order.subtotal)}</span>
                          </div>
                          {Number(order.discount) > 0 && (
                            <div className="flex justify-between text-emerald-700">
                              <span>Discount</span>
                              <span>-{formatCurrency(order.discount)}</span>
                            </div>
                          )}
                          {Number(order.delivery_charge) > 0 && (
                            <div className="flex justify-between text-[#6e5953]">
                              <span>Delivery</span>
                              <span>{formatCurrency(order.delivery_charge)}</span>
                            </div>
                          )}
                          <div className="flex justify-between border-t border-[#eee8e3] pt-2 text-sm font-bold text-[#30211d]">
                            <span>Total paid</span>
                            <span className="text-[#8d2736]">{formatCurrency(order.grand_total)}</span>
                          </div>
                        </div>
                      </div>

                      {/* DELIVERY & PAYMENT INFO */}
                      <div className="rounded-2xl border border-[#eee8e3] bg-[#fcfbfa] p-4 sm:p-5">
                        <h3 className="mb-4 text-sm font-bold text-[#30211d]">
                          Customer & delivery
                        </h3>
                        <div className="space-y-4">
                          <div className="flex items-start gap-3">
                            <MapPin
                              size={17}
                              className="mt-0.5 shrink-0 text-[#9a1e2f]"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#30211d]">
                                {order.customer_name}
                              </p>
                              <p className="mt-0.5 text-xs text-[#6e5953]">{order.customer_phone}</p>
                              {order.customer_email && (
                                <p className="mt-0.5 break-all text-xs text-[#8a7771]">
                                  {order.customer_email}
                                </p>
                              )}
                              <p className="mt-2 text-xs leading-5 text-[#6e5953]">
                                {order.address_line}
                                {order.landmark ? `, ${order.landmark}` : ""},{" "}
                                {order.city} - {order.pincode}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-start gap-3 rounded-xl bg-white p-3 text-xs text-[#5d4741]">
                            <CalendarDays
                              size={16}
                              className="mt-0.5 shrink-0 text-[#9a1e2f]"
                            />
                            <div>
                              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9b8982]">
                                Delivery schedule
                              </p>
                              <p className="mt-1 font-semibold text-[#30211d]">
                                {formatDate(order.delivery_date)}
                                {order.delivery_slot ? ` · ${order.delivery_slot}` : ""}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-start gap-3 rounded-xl bg-white p-3 text-xs text-[#5d4741]">
                            <CreditCard
                              size={16}
                              className="mt-0.5 shrink-0 text-[#9a1e2f]"
                            />
                            <div className="min-w-0">
                              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9b8982]">
                                Payment
                              </p>
                              <p className="mt-1 font-semibold uppercase text-[#30211d]">
                                {order.payment_method}
                              </p>
                              {order.utr_number && (
                                <p className="mt-1 break-all text-[11px] text-[#6e5953]">
                                  UTR: {order.utr_number}
                                </p>
                              )}
                            </div>
                          </div>

                          {order.branches && order.branches.length > 0 && (
                            <div className="rounded-xl bg-white p-3 text-xs text-[#5d4741]">
                              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#9b8982]">
                                Branch
                              </p>
                              {order.branches
                                .map((branch) => `${branch.branch_name} (${branch.branch_code})`)
                                .join(", ")}
                            </div>
                          )}

                          {order.delivery_note && (
                            <div className="flex items-start gap-2 rounded-xl border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-[#5d4741]">
                              <MessageSquareText
                                size={14}
                                className="mt-0.5 shrink-0 text-amber-700"
                              />
                              <span>
                                <strong>Delivery note:</strong> {order.delivery_note}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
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
  const normalizedStatus = status.toLowerCase();
  if (normalizedStatus === "paid") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-800">
        <CheckCircle2 size={12} />
        Paid
      </span>
    );
  }

  if (normalizedStatus === "failed") {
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
  const normalizedStatus = status.toLowerCase();
  const formatted = status
    ? status
        .split("_")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
    : "Pending";
  const tone =
    normalizedStatus === "delivered"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : normalizedStatus === "cancelled"
        ? "border-red-200 bg-red-50 text-red-800"
        : normalizedStatus === "out_for_delivery"
          ? "border-blue-200 bg-blue-50 text-blue-800"
          : "border-amber-200 bg-amber-50 text-amber-800";

  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-bold ${tone}`}>
      {formatted}
    </span>
  );
}

function SummaryCard({
  title,
  value,
  note,
  icon,
  tone,
}: {
  title: string;
  value: number;
  note: string;
  icon: React.ReactNode;
  tone: "burgundy" | "amber" | "green" | "red";
}) {
  const styles = {
    burgundy: "bg-[#f7ece9] text-[#8d2736]",
    amber: "bg-amber-50 text-amber-700",
    green: "bg-emerald-50 text-emerald-700",
    red: "bg-red-50 text-red-700",
  };

  return (
    <div className="rounded-2xl border border-[#e9e3de] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#89736c]">{title}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[#30211d]">{value}</p>
          <p className="mt-1 text-[11px] text-[#a08f88]">{note}</p>
        </div>
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${styles[tone]}`}>
          {icon}
        </span>
      </div>
    </div>
  );
}