"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3, CalendarDays, Search, ShoppingBag, Wallet } from "lucide-react";
import { toast } from "sonner";
import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";
import {
  dateMatchesRange,
  formatReportDate,
  formatReportMoney,
  readReportRows,
  ReportEmpty,
  ReportHeader,
  ReportMetric,
} from "../components/ReportPrimitives";

type SalesItem = {
  product_name: string;
  quantity: number | string;
  total: number | string;
};

type SalesOrder = {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  created_at: string;
  payment_status: string;
  payment_method: string;
  status: string;
  grand_total: number | string;
  items?: SalesItem[];
};

const now = new Date();
const defaultFrom = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
const defaultTo = now.toISOString().slice(0, 10);

export default function SalesAnalysisReportPage() {
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState(defaultFrom);
  const [dateTo, setDateTo] = useState(defaultTo);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const response = await axiosInstance.get(ProjectApiList.inventoryOrders);
      setOrders(readReportRows<SalesOrder>(response.data));
    } catch (error) {
      console.error("Sales analysis report fetch failed:", error);
      toast.error("Could not load the sales report.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    axiosInstance
      .get(ProjectApiList.inventoryOrders)
      .then((response) => {
        if (active) setOrders(readReportRows<SalesOrder>(response.data));
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Sales analysis report fetch failed:", error);
        toast.error("Could not load the sales report.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const visibleOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesSearch = [
        order.order_number,
        order.customer_name,
        order.customer_phone,
        order.payment_method,
        order.status,
      ].some((value) => String(value || "").toLowerCase().includes(query));
      return matchesSearch && dateMatchesRange(order.created_at, dateFrom, dateTo);
    });
  }, [orders, search, dateFrom, dateTo]);

  const completedOrders = visibleOrders.filter((order) => order.status !== "cancelled");
  const salesValue = completedOrders.reduce((sum, order) => sum + Number(order.grand_total || 0), 0);
  const paidValue = completedOrders
    .filter((order) => order.payment_status.toLowerCase() === "paid")
    .reduce((sum, order) => sum + Number(order.grand_total || 0), 0);
  const cancelledCount = visibleOrders.filter((order) => order.status === "cancelled").length;

  const productTotals = new Map<string, { quantity: number; sales: number }>();
  completedOrders.forEach((order) => {
    (order.items || []).forEach((item) => {
      const name = item.product_name || "Product";
      const current = productTotals.get(name) || { quantity: 0, sales: 0 };
      current.quantity += Number(item.quantity || 0);
      current.sales += Number(item.total || 0);
      productTotals.set(name, current);
    });
  });
  const topProducts = Array.from(productTotals, ([name, data]) => ({ name, ...data }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  const maxProductQuantity = Math.max(1, ...topProducts.map((product) => product.quantity));

  return (
    <main className="min-h-screen bg-[#f7f5f2] px-4 py-6 sm:px-6 lg:px-8 lg:py-9">
      <div className="mx-auto max-w-[1320px]">
        <ReportHeader
          title="Sales Analysis"
          description="Track order revenue, payments and best-selling products"
          icon={BarChart3}
          loading={loading}
          onRefresh={() => void fetchOrders()}
        />

        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <ReportMetric label="Orders" value={visibleOrders.length} note="In selected period" icon={ShoppingBag} />
          <ReportMetric label="Sales Value" value={formatReportMoney(salesValue)} note="Excludes cancelled orders" icon={BarChart3} />
          <ReportMetric label="Paid Sales" value={formatReportMoney(paidValue)} note="Payment marked paid" icon={Wallet} tone="green" />
          <ReportMetric label="Cancelled" value={cancelledCount} note="Cancelled in this period" icon={CalendarDays} tone="red" />
        </div>

        <section className="mb-5 rounded-2xl border border-[#e9e3de] bg-white p-4 shadow-sm">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className="relative xl:col-span-2">
              <span className="sr-only">Search orders</span>
              <Search size={16} className="absolute left-3.5 top-3 text-[#9b8982]" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search order number, customer or phone..."
                className="w-full rounded-xl border border-[#e8e1dc] bg-[#fcfbfa] py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#9a1e2f]"
              />
            </label>
            <label className="text-xs font-medium text-[#89736c]">
              From
              <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="mt-1 block w-full rounded-xl border border-[#e8e1dc] bg-[#fcfbfa] px-3 py-2 text-sm text-[#30211d]" />
            </label>
            <label className="text-xs font-medium text-[#89736c]">
              To
              <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="mt-1 block w-full rounded-xl border border-[#e8e1dc] bg-[#fcfbfa] px-3 py-2 text-sm text-[#30211d]" />
            </label>
          </div>
        </section>

        <div className="mb-5 grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
          <section className="rounded-2xl border border-[#e9e3de] bg-white p-5 shadow-sm">
            <div className="mb-5">
              <h2 className="font-bold text-[#30211d]">Top products</h2>
              <p className="mt-1 text-xs text-[#89736c]">Ranked by units ordered</p>
            </div>
            {topProducts.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#89736c]">No product sales in this period.</p>
            ) : (
              <div className="space-y-4">
                {topProducts.map((product, index) => (
                  <div key={product.name}>
                    <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                      <span className="min-w-0 truncate font-semibold text-[#493630]">
                        <span className="mr-2 text-[#a6958f]">{String(index + 1).padStart(2, "0")}</span>
                        {product.name}
                      </span>
                      <span className="shrink-0 font-bold text-[#30211d]">{product.quantity} units</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#f2eeeb]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#9a1e2f] to-[#d48270]"
                        style={{ width: `${Math.min(100, (product.quantity / maxProductQuantity) * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-right text-[10px] text-[#89736c]">{formatReportMoney(product.sales)}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-[#e9e3de] bg-white shadow-sm">
            <div className="border-b border-[#eee8e3] px-5 py-4">
              <h2 className="font-bold text-[#30211d]">Sales register</h2>
              <p className="mt-1 text-xs text-[#89736c]">Order-level sales and payment status</p>
            </div>
            {visibleOrders.length === 0 ? (
              <ReportEmpty loading={loading} message="No orders match the selected filters." />
            ) : (
              <div className="max-h-[520px] overflow-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="sticky top-0 bg-[#faf8f6] text-[10px] uppercase tracking-wide text-[#89736c]">
                    <tr>
                      <th className="px-5 py-3.5">Order</th>
                      <th className="px-5 py-3.5">Customer</th>
                      <th className="px-5 py-3.5">Payment</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1ece8]">
                    {visibleOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-[#fcfbfa]">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-[#30211d]">#{order.order_number}</p>
                          <p className="mt-1 text-xs text-[#89736c]">{formatReportDate(order.created_at)}</p>
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-medium text-[#493630]">{order.customer_name || "—"}</p>
                          <p className="mt-1 text-xs text-[#89736c]">{order.customer_phone}</p>
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-medium capitalize text-[#493630]">{order.payment_method || "—"}</span>
                          <p className="mt-1 text-xs capitalize text-[#89736c]">{order.payment_status}</p>
                        </td>
                        <td className="px-5 py-4"><StatusPill value={order.status} /></td>
                        <td className="px-5 py-4 text-right font-bold text-[#30211d]">{formatReportMoney(order.grand_total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function StatusPill({ value }: { value: string }) {
  const cancelled = value.toLowerCase() === "cancelled";
  return (
    <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${
      cancelled ? "bg-red-50 text-red-700" : "bg-[#f7ece9] text-[#8d2736]"
    }`}>
      {value.replaceAll("_", " ")}
    </span>
  );
}
