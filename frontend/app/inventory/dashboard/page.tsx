"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  Boxes,
  CalendarDays,
  ClipboardList,
  LoaderCircle,
  PackagePlus,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

type DashboardItem = {
  product_name?: string | null;
  quantity?: number | string | null;
  price?: number | string | null;
  total?: number | string | null;
  product?: {
    product_name?: string | null;
  } | null;
};

type DashboardOrder = {
  id: number;
  order_number?: string | number | null;
  customer_name?: string | null;
  created_at?: string | null;
  status?: string | null;
  grand_total?: number | string | null;
  items?: DashboardItem[] | null;
};

type DashboardData = {
  productCount: number;
  purchaseCount: number;
  orders: DashboardOrder[];
};

const EMPTY_ORDERS: DashboardOrder[] = [];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readTotal(payload: unknown, label: string): number {
  let current = payload;

  for (let depth = 0; depth < 6; depth += 1) {
    if (!isRecord(current)) break;

    const total = current.total;
    if (
      (typeof total === "number" || typeof total === "string") &&
      String(total).trim() !== "" &&
      Number.isFinite(Number(total))
    ) {
      return Number(total);
    }

    current = current.data;
  }

  throw new Error(`${label} response did not include a total count.`);
}

function readOrders(payload: unknown): DashboardOrder[] {
  if (!isRecord(payload) || !Array.isArray(payload.orders)) {
    throw new Error("Orders response did not include an orders list.");
  }

  return payload.orders.filter(
    (order): order is DashboardOrder =>
      isRecord(order) && typeof order.id === "number"
  );
}

function reportDashboardError(error: unknown): string {
  console.error("Inventory dashboard fetch failed:", error);
  const message = "Dashboard data load nahi ho paya. Dobara try karein.";
  toast.error(message);
  return message;
}

function numericValue(value: number | string | null | undefined): number {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
}

function formatMoney(value: number): string {
  return `₹${value.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function isCancelled(order: DashboardOrder): boolean {
  const status = (order.status || "").toLowerCase();
  return status === "cancelled" || status === "canceled";
}

function orderSales(order: DashboardOrder): number {
  if (order.items?.length) {
    return order.items.reduce((sum, item) => {
      if (item.total != null) return sum + numericValue(item.total);
      return sum + numericValue(item.quantity) * numericValue(item.price);
    }, 0);
  }

  return numericValue(order.grand_total);
}

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function statusStyle(status: string): string {
  const normalized = status.toLowerCase();
  if (normalized.includes("cancel")) return "bg-rose-50 text-rose-700 ring-rose-100";
  if (normalized.includes("deliver") || normalized.includes("complete")) {
    return "bg-emerald-50 text-emerald-700 ring-emerald-100";
  }
  if (normalized.includes("pending")) return "bg-amber-50 text-amber-700 ring-amber-100";
  if (
    normalized.includes("process") ||
    normalized.includes("prepar") ||
    normalized.includes("confirm")
  ) {
    return "bg-sky-50 text-sky-700 ring-sky-100";
  }
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

function MetricCard({
  label,
  value,
  caption,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  caption: string;
  icon: typeof Boxes;
  tone: string;
}) {
  return (
    <article className="rounded-2xl border border-[#eee5df] bg-white p-5 shadow-[0_8px_24px_rgba(66,36,28,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#89766e]">{label}</p>
          <p className="mt-3 text-2xl font-bold tracking-tight text-[#34231e]">
            {value}
          </p>
        </div>
        <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}>
          <Icon size={20} />
        </span>
      </div>
      <p className="mt-4 text-xs text-[#9b8c85]">{caption}</p>
    </article>
  );
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadDashboard = useCallback(async (): Promise<DashboardData> => {
    const [productResponse, purchaseResponse, orderResponse] =
      await Promise.all([
        axiosInstance.get(ProjectApiList.productList, {
          params: { per_page: 1 },
        }),
        axiosInstance.get(ProjectApiList.purchaseList, {
          params: { per_page: 1 },
        }),
        axiosInstance.get(ProjectApiList.inventoryOrders),
      ]);

    return {
      productCount: readTotal(productResponse.data, "Products"),
      purchaseCount: readTotal(purchaseResponse.data, "Purchases"),
      orders: readOrders(orderResponse.data),
    };
  }, []);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");

    try {
      setDashboard(await loadDashboard());
    } catch (error) {
      setErrorMessage(reportDashboardError(error));
    } finally {
      setLoading(false);
    }
  }, [loadDashboard]);

  useEffect(() => {
    let active = true;

    loadDashboard()
      .then((data) => {
        if (active) {
          setDashboard(data);
          setErrorMessage("");
        }
      })
      .catch((error: unknown) => {
        if (active) setErrorMessage(reportDashboardError(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadDashboard]);

  const orders = dashboard?.orders ?? EMPTY_ORDERS;
  const activeOrders = useMemo(
    () => orders.filter((order) => !isCancelled(order)),
    [orders]
  );
  const totalSales = activeOrders.reduce(
    (sum, order) => sum + orderSales(order),
    0
  );

  const dailySales = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (6 - index));
      return {
        key: dateKey(date),
        label: date.toLocaleDateString("en-IN", { weekday: "short" }),
        amount: 0,
      };
    });
    const salesByDate = new Map(days.map((day) => [day.key, 0]));

    activeOrders.forEach((order) => {
      if (!order.created_at) return;
      const createdAt = new Date(order.created_at);
      if (Number.isNaN(createdAt.getTime())) return;
      const key = dateKey(createdAt);
      if (salesByDate.has(key)) {
        salesByDate.set(key, (salesByDate.get(key) || 0) + orderSales(order));
      }
    });

    return days.map((day) => ({
      ...day,
      amount: salesByDate.get(day.key) || 0,
    }));
  }, [activeOrders]);

  const weeklySales = dailySales.reduce((sum, day) => sum + day.amount, 0);
  const maxDailySales = Math.max(1, ...dailySales.map((day) => day.amount));

  const orderStatuses = useMemo(() => {
    const counts = new Map<string, number>();
    orders.forEach((order) => {
      const status = (order.status || "Unknown").trim() || "Unknown";
      counts.set(status, (counts.get(status) || 0) + 1);
    });
    return Array.from(counts, ([status, count]) => ({ status, count }))
      .sort((left, right) => right.count - left.count)
      .slice(0, 4);
  }, [orders]);

  const topProducts = useMemo(() => {
    const totals = new Map<string, { quantity: number; sales: number }>();
    activeOrders.forEach((order) => {
      (order.items || []).forEach((item) => {
        const name = item.product_name || item.product?.product_name || "Product";
        const current = totals.get(name) || { quantity: 0, sales: 0 };
        current.quantity += numericValue(item.quantity);
        current.sales += item.total != null
          ? numericValue(item.total)
          : numericValue(item.quantity) * numericValue(item.price);
        totals.set(name, current);
      });
    });

    return Array.from(totals, ([name, values]) => ({ name, ...values }))
      .sort((left, right) => right.quantity - left.quantity)
      .slice(0, 5);
  }, [activeOrders]);

  if (loading && !dashboard) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl border border-[#eee5df] bg-white px-6 py-5 text-sm font-medium text-[#725c53] shadow-sm">
          <LoaderCircle className="animate-spin text-[#8d2938]" size={20} />
          Loading your inventory dashboard...
        </div>
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-rose-100 bg-white p-8 text-center shadow-sm">
        <p className="font-semibold text-[#34231e]">{errorMessage}</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void fetchDashboard();
          }}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#842938] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#6e202e]"
        >
          <RefreshCw size={16} />
          Retry
        </button>
      </div>
    );
  }

  return (
    <main className="min-h-full bg-[#f7f5f2] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1440px]">
        <header className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-[#4a1f25] via-[#702530] to-[#9a1e2f] px-6 py-7 text-white shadow-lg shadow-[#6f2430]/10 sm:px-8">
          <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border-[34px] border-white/[0.06]" />
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[2px] text-rose-100/80">
                Inventory overview
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                Bakery Dashboard
              </h1>
              <p className="mt-2 text-sm text-rose-100/75">
                Live snapshot of products, purchases and customer orders.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void fetchDashboard();
                }}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
              >
                <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
                Refresh
              </button>
              <Link
                href="/inventory/purchase/createPurchase"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#702530] transition hover:bg-rose-50"
              >
                <PackagePlus size={16} />
                New Purchase
              </Link>
            </div>
          </div>
        </header>

        {errorMessage && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <span>{errorMessage} Pichla loaded data dikhaya ja raha hai.</span>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void fetchDashboard();
              }}
              className="font-semibold underline underline-offset-2"
            >
              Try again
            </button>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Products"
            value={dashboard.productCount.toLocaleString("en-IN")}
            caption="Products in your inventory"
            icon={Boxes}
            tone="bg-[#f7ece9] text-[#8d2736]"
          />
          <MetricCard
            label="Purchase Records"
            value={dashboard.purchaseCount.toLocaleString("en-IN")}
            caption="Purchases recorded"
            icon={ClipboardList}
            tone="bg-amber-50 text-amber-700"
          />
          <MetricCard
            label="Customer Orders"
            value={orders.length.toLocaleString("en-IN")}
            caption="Orders across your branch"
            icon={ShoppingBag}
            tone="bg-sky-50 text-sky-700"
          />
          <MetricCard
            label="Net Sales"
            value={formatMoney(totalSales)}
            caption="Excludes cancelled orders"
            icon={TrendingUp}
            tone="bg-emerald-50 text-emerald-700"
          />
        </section>

        <section className="mb-6 grid gap-5 xl:grid-cols-[1.45fr_0.85fr]">
          <article className="rounded-2xl border border-[#eee5df] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-[#8d2938]">
                  <BarChart3 size={18} />
                  <h2 className="font-bold text-[#34231e]">Sales overview</h2>
                </div>
                <p className="mt-1 text-xs text-[#89766e]">
                  Order sales for the last seven days
                </p>
              </div>
              <span className="rounded-full bg-[#f7ece9] px-3 py-1.5 text-xs font-semibold text-[#8d2938]">
                <CalendarDays size={13} className="mr-1.5 inline" />
                Last 7 days
              </span>
            </div>

            <div className="mt-8 grid h-48 grid-cols-7 gap-3 border-b border-[#f0e9e4] pb-2 sm:gap-5">
              {dailySales.map((day) => (
                <div key={day.key} className="flex min-w-0 flex-col items-center justify-end gap-2">
                  <span className="max-w-full truncate text-[10px] font-medium text-[#8f7e76]">
                    {day.amount > 0 ? formatMoney(day.amount) : ""}
                  </span>
                  <div className="flex h-full w-full items-end justify-center">
                    <div
                      className="w-full max-w-10 rounded-t-lg bg-gradient-to-t from-[#8d2938] to-[#d07d6c] transition-opacity hover:opacity-80"
                      style={{
                        height: `${day.amount > 0 ? Math.max(8, (day.amount / maxDailySales) * 100) : 3}%`,
                      }}
                      title={`${day.label}: ${formatMoney(day.amount)}`}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[#8f7e76]">{day.label}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs text-[#89766e]">Sales this week</p>
                <p className="mt-1 text-2xl font-bold text-[#34231e]">{formatMoney(weeklySales)}</p>
              </div>
              <p className="text-xs text-[#9b8c85]">Calculated from non-cancelled order items</p>
            </div>
          </article>

          <article className="rounded-2xl border border-[#eee5df] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2">
              <ClipboardList size={18} className="text-[#8d2938]" />
              <h2 className="font-bold text-[#34231e]">Order status</h2>
            </div>
            <p className="mt-1 text-xs text-[#89766e]">Current orders by status</p>

            {orders.length === 0 ? (
              <p className="mt-10 rounded-xl bg-[#faf8f6] px-4 py-8 text-center text-sm text-[#89766e]">
                No orders found yet.
              </p>
            ) : (
              <div className="mt-7 space-y-5">
                {orderStatuses.map(({ status, count }) => {
                  const percentage = (count / orders.length) * 100;
                  return (
                    <div key={status}>
                      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                        <span className="truncate font-medium capitalize text-[#5d4941]">{status}</span>
                        <span className="shrink-0 font-semibold text-[#34231e]">
                          {count} <span className="font-normal text-[#9b8c85]">({Math.round(percentage)}%)</span>
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#f1ece8]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#8d2938] to-[#d07d6c]"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <Link
              href="/inventory/sell/orders"
              className="mt-7 flex items-center justify-between rounded-xl bg-[#faf5f2] px-4 py-3 text-sm font-semibold text-[#7d2935] transition hover:bg-[#f7ece9]"
            >
              Open sales orders
              <ArrowUpRight size={17} />
            </Link>
          </article>
        </section>

        <section className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
          <article className="overflow-hidden rounded-2xl border border-[#eee5df] bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0e9e4] px-5 py-4 sm:px-6">
              <div>
                <h2 className="font-bold text-[#34231e]">Recent orders</h2>
                <p className="mt-1 text-xs text-[#89766e]">Latest customer activity</p>
              </div>
              <Link
                href="/inventory/sell/orders"
                className="text-xs font-semibold text-[#8d2938] hover:text-[#641d2a]"
              >
                View all orders <ArrowUpRight size={14} className="ml-1 inline" />
              </Link>
            </div>

            {orders.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-[#89766e]">
                New orders will appear here.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-[#faf8f6] text-[10px] uppercase tracking-wide text-[#89766e]">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Order</th>
                      <th className="px-5 py-3.5 font-semibold">Customer</th>
                      <th className="px-5 py-3.5 font-semibold">Products</th>
                      <th className="px-5 py-3.5 font-semibold">Status</th>
                      <th className="px-5 py-3.5 text-right font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1ece8]">
                    {orders.slice(0, 6).map((order) => {
                      const status = order.status || "Unknown";
                      const itemNames = (order.items || [])
                        .map((item) => item.product_name || item.product?.product_name)
                        .filter((name): name is string => Boolean(name));
                      const uniqueNames = Array.from(new Set(itemNames));
                      const productSummary = uniqueNames.slice(0, 2).join(", ");
                      const extraCount = uniqueNames.length - 2;

                      return (
                        <tr key={order.id} className="transition hover:bg-[#fcfbfa]">
                          <td className="whitespace-nowrap px-5 py-4">
                            <p className="font-semibold text-[#8d2938]">
                              #{order.order_number || order.id}
                            </p>
                            <p className="mt-1 text-[11px] text-[#9b8c85]">
                              {formatDate(order.created_at)}
                            </p>
                          </td>
                          <td className="max-w-40 truncate px-5 py-4 font-medium text-[#493630]">
                            {order.customer_name || "Customer"}
                          </td>
                          <td className="max-w-52 px-5 py-4 text-xs text-[#89766e]">
                            <span className="line-clamp-2">
                              {productSummary || "—"}
                              {extraCount > 0 ? ` +${extraCount} more` : ""}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ring-1 ring-inset ${statusStyle(status)}`}>
                              {status}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 text-right font-bold text-[#34231e]">
                            {formatMoney(orderSales(order))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </article>

          <article className="rounded-2xl border border-[#eee5df] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2">
              <TrendingUp size={18} className="text-[#8d2938]" />
              <h2 className="font-bold text-[#34231e]">Best sellers</h2>
            </div>
            <p className="mt-1 text-xs text-[#89766e]">Ranked by units ordered</p>

            {topProducts.length === 0 ? (
              <p className="mt-8 rounded-xl bg-[#faf8f6] px-4 py-8 text-center text-sm text-[#89766e]">
                Product sales will show here when orders arrive.
              </p>
            ) : (
              <div className="mt-6 space-y-5">
                {topProducts.map((product, index) => {
                  const maxQuantity = Math.max(...topProducts.map((item) => item.quantity), 1);
                  return (
                    <div key={product.name}>
                      <div className="mb-2 flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f7ece9] text-xs font-bold text-[#8d2938]">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <p className="line-clamp-2 text-sm font-semibold text-[#493630]">{product.name}</p>
                        </div>
                        <span className="shrink-0 text-xs font-bold text-[#34231e]">
                          {product.quantity.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="ml-11 h-1.5 overflow-hidden rounded-full bg-[#f1ece8]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#8d2938] to-[#d07d6c]"
                          style={{ width: `${Math.min(100, (product.quantity / maxQuantity) * 100)}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-right text-[11px] text-[#89766e]">
                        {formatMoney(product.sales)} sales
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            <Link
              href="/inventory/master_setup/products"
              className="mt-6 flex items-center justify-between rounded-xl border border-[#eee5df] px-4 py-3 text-sm font-semibold text-[#604b43] transition hover:border-[#d9c7bd] hover:bg-[#fcfbfa]"
            >
              Browse products
              <Boxes size={17} />
            </Link>
          </article>
        </section>
      </div>
    </main>
  );
}
