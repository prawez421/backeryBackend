"use client";

import { useEffect, useMemo, useState } from "react";
import { FileText, IndianRupee, Search, Truck, Wallet } from "lucide-react";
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

type PurchaseRow = {
  id: number;
  unique_id?: string;
  invoice_number: string;
  purchase_date: string;
  vendor_id: number;
  vendor?: { vendor_name?: string; name?: string } | null;
  items?: Array<{ id: number; product?: { product_name?: string } }>;
  subtotal: number | string;
  discount: number | string;
  tax: number | string;
  grand_total: number | string;
  paid_amount: number | string;
  due_amount: number | string;
  payment_status: string;
  status: string;
};

const today = new Date();
const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
  .toISOString()
  .slice(0, 10);

export default function VendorPurchasesReportPage() {
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [vendorFilter, setVendorFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState(monthStart);
  const [dateTo, setDateTo] = useState(today.toISOString().slice(0, 10));

  const fetchPurchases = async () => {
    try {
      setLoading(true);
      const response = await axiosInstance.get(ProjectApiList.purchaseList, {
        params: { per_page: 1000 },
      });
      setPurchases(readReportRows<PurchaseRow>(response.data));
    } catch (error) {
      console.error("Vendor purchase report fetch failed:", error);
      toast.error("Could not load the vendor purchase report.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    axiosInstance
      .get(ProjectApiList.purchaseList, { params: { per_page: 1000 } })
      .then((response) => {
        if (active) setPurchases(readReportRows<PurchaseRow>(response.data));
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Vendor purchase report fetch failed:", error);
        toast.error("Could not load the vendor purchase report.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const vendors = useMemo(() => {
    const map = new Map<number, string>();
    purchases.forEach((purchase) => {
      if (purchase.vendor_id) {
        map.set(
          purchase.vendor_id,
          purchase.vendor?.vendor_name || purchase.vendor?.name || "Vendor"
        );
      }
    });
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [purchases]);

  const visiblePurchases = useMemo(() => {
    const query = search.trim().toLowerCase();
    return purchases.filter((purchase) => {
      const vendorName = purchase.vendor?.vendor_name || purchase.vendor?.name || "";
      const matchesSearch = [
        purchase.invoice_number,
        purchase.unique_id,
        vendorName,
        purchase.status,
        purchase.payment_status,
      ].some((value) => String(value || "").toLowerCase().includes(query));
      return (
        matchesSearch &&
        (vendorFilter === "all" || String(purchase.vendor_id) === vendorFilter) &&
        dateMatchesRange(purchase.purchase_date, dateFrom, dateTo)
      );
    });
  }, [purchases, search, vendorFilter, dateFrom, dateTo]);

  const totalSpend = visiblePurchases.reduce(
    (sum, purchase) => sum + Number(purchase.grand_total || 0),
    0
  );
  const paidTotal = visiblePurchases.reduce(
    (sum, purchase) => sum + Number(purchase.paid_amount || 0),
    0
  );
  const dueTotal = visiblePurchases.reduce(
    (sum, purchase) => sum + Number(purchase.due_amount || 0),
    0
  );

  return (
    <main className="min-h-screen bg-[#f7f5f2] px-4 py-6 sm:px-6 lg:px-8 lg:py-9">
      <div className="mx-auto max-w-[1320px]">
        <ReportHeader
          title="Vendor Purchases"
          description="Review purchase invoices, vendor payments and outstanding dues"
          icon={Truck}
          loading={loading}
          onRefresh={() => void fetchPurchases()}
        />

        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <ReportMetric label="Invoices" value={visiblePurchases.length} note="Matching records" icon={FileText} />
          <ReportMetric label="Purchase Value" value={formatReportMoney(totalSpend)} note="Total invoice value" icon={IndianRupee} />
          <ReportMetric label="Paid" value={formatReportMoney(paidTotal)} note="Paid to vendors" icon={Wallet} tone="green" />
          <ReportMetric label="Outstanding" value={formatReportMoney(dueTotal)} note="Amount still due" icon={Wallet} tone="amber" />
        </div>

        <section className="mb-5 rounded-2xl border border-[#e9e3de] bg-white p-4 shadow-sm">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className="relative xl:col-span-1">
              <span className="sr-only">Search purchase records</span>
              <Search size={16} className="absolute left-3.5 top-3 text-[#9b8982]" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Invoice, vendor or status..."
                className="w-full rounded-xl border border-[#e8e1dc] bg-[#fcfbfa] py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#9a1e2f]"
              />
            </label>
            <select
              value={vendorFilter}
              onChange={(event) => setVendorFilter(event.target.value)}
              className="rounded-xl border border-[#e8e1dc] bg-[#fcfbfa] px-3 py-2.5 text-sm outline-none focus:border-[#9a1e2f]"
            >
              <option value="all">All vendors</option>
              {vendors.map((vendor) => (
                <option key={vendor.id} value={String(vendor.id)}>{vendor.name}</option>
              ))}
            </select>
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

        <section className="overflow-hidden rounded-2xl border border-[#e9e3de] bg-white shadow-sm">
          <div className="border-b border-[#eee8e3] px-5 py-4">
            <h2 className="font-bold text-[#30211d]">Purchase register</h2>
            <p className="mt-1 text-xs text-[#89736c]">{visiblePurchases.length} invoices in selected period</p>
          </div>
          {visiblePurchases.length === 0 ? (
            <ReportEmpty loading={loading} message="No purchase invoices match these filters." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-[#faf8f6] text-[10px] uppercase tracking-wide text-[#89736c]">
                  <tr>
                    <th className="px-5 py-3.5">Date / Invoice</th>
                    <th className="px-5 py-3.5">Vendor</th>
                    <th className="px-5 py-3.5">Items</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Total</th>
                    <th className="px-5 py-3.5 text-right">Paid</th>
                    <th className="px-5 py-3.5 text-right">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1ece8]">
                  {visiblePurchases.map((purchase) => (
                    <tr key={purchase.id} className="transition hover:bg-[#fcfbfa]">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#30211d]">{purchase.invoice_number}</p>
                        <p className="mt-1 text-xs text-[#89736c]">{formatReportDate(purchase.purchase_date)}</p>
                      </td>
                      <td className="px-5 py-4 font-medium text-[#493630]">
                        {purchase.vendor?.vendor_name || purchase.vendor?.name || "—"}
                      </td>
                      <td className="px-5 py-4 text-[#6e5953]">{purchase.items?.length ?? 0}</td>
                      <td className="px-5 py-4">
                        <div className="flex flex-col items-start gap-1">
                          <ReportBadge value={purchase.status || "Received"} />
                          <span className="text-[10px] text-[#89736c]">{purchase.payment_status}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right font-bold text-[#30211d]">{formatReportMoney(purchase.grand_total)}</td>
                      <td className="px-5 py-4 text-right text-emerald-700">{formatReportMoney(purchase.paid_amount)}</td>
                      <td className="px-5 py-4 text-right text-amber-700">{formatReportMoney(purchase.due_amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function ReportBadge({ value }: { value: string }) {
  return (
    <span className="rounded-full bg-[#f7ece9] px-2.5 py-1 text-[10px] font-bold text-[#8d2736]">
      {value}
    </span>
  );
}
