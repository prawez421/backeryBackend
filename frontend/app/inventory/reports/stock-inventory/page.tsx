"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Package, Search, ShoppingCart, TrendingDown } from "lucide-react";
import { toast } from "sonner";
import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";
import {
  formatReportMoney,
  readReportRows,
  ReportEmpty,
  ReportHeader,
  ReportMetric,
} from "../components/ReportPrimitives";

type ProductRow = {
  id: number;
  unique_id?: string;
  product_name: string;
  status: string;
  category?: { category_name?: string } | null;
  unit?: { unit_name?: string } | null;
};

type PurchaseRow = {
  status?: string;
  items?: Array<{
    product_id: number | string;
    quantity: number | string;
    purchase_price?: number | string;
    product?: ProductRow | null;
  }>;
};

type OrderRow = {
  status: string;
  items?: Array<{
    product_id: number | string;
    quantity: number | string;
  }>;
};

type InventoryProduct = ProductRow & {
  purchased: number;
  ordered: number;
  estimatedStock: number;
  purchaseValue: number;
};

async function loadInventoryData(): Promise<InventoryProduct[]> {
  const [productResponse, purchaseResponse, orderResponse] = await Promise.all([
    axiosInstance.get(ProjectApiList.productList, { params: { per_page: 1000 } }),
    axiosInstance.get(ProjectApiList.purchaseList, { params: { per_page: 1000 } }),
    axiosInstance.get(ProjectApiList.inventoryOrders),
  ]);

  const productRows = readReportRows<ProductRow>(productResponse.data);
  const purchaseRows = readReportRows<PurchaseRow>(purchaseResponse.data);
  const orderRows = readReportRows<OrderRow>(orderResponse.data);
  const purchasedByProduct = new Map<number, { quantity: number; value: number }>();
  const orderedByProduct = new Map<number, number>();

  purchaseRows.forEach((purchase) => {
    if (["cancelled", "void"].includes(String(purchase.status || "").toLowerCase())) return;
    (purchase.items || []).forEach((item) => {
      const productId = Number(item.product_id || item.product?.id);
      if (!Number.isFinite(productId)) return;
      const current = purchasedByProduct.get(productId) || { quantity: 0, value: 0 };
      const quantity = Number(item.quantity || 0);
      current.quantity += quantity;
      current.value += quantity * Number(item.purchase_price || 0);
      purchasedByProduct.set(productId, current);
    });
  });

  orderRows.forEach((order) => {
    if (String(order.status).toLowerCase() === "cancelled") return;
    (order.items || []).forEach((item) => {
      const productId = Number(item.product_id);
      if (!Number.isFinite(productId)) return;
      orderedByProduct.set(
        productId,
        (orderedByProduct.get(productId) || 0) + Number(item.quantity || 0)
      );
    });
  });

  return productRows.map((product) => {
    const purchased = purchasedByProduct.get(Number(product.id)) || {
      quantity: 0,
      value: 0,
    };
    const ordered = orderedByProduct.get(Number(product.id)) || 0;
    return {
      ...product,
      purchased: purchased.quantity,
      ordered,
      estimatedStock: Math.max(0, purchased.quantity - ordered),
      purchaseValue: purchased.value,
    };
  });
}

export default function StockInventoryReportPage() {
  const [products, setProducts] = useState<InventoryProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const fetchInventory = async () => {
    try {
      setLoading(true);
      setProducts(await loadInventoryData());
    } catch (error) {
      console.error("Stock inventory report fetch failed:", error);
      toast.error("Could not load the stock inventory report.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    loadInventoryData()
      .then((rows) => {
        if (active) setProducts(rows);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Stock inventory report fetch failed:", error);
        toast.error("Could not load the stock inventory report.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) =>
      [product.product_name, product.unique_id, product.category?.category_name]
        .some((value) => String(value || "").toLowerCase().includes(query))
    );
  }, [products, search]);

  const totalPurchased = filteredProducts.reduce((sum, product) => sum + product.purchased, 0);
  const totalOrdered = filteredProducts.reduce((sum, product) => sum + product.ordered, 0);
  const totalEstimated = filteredProducts.reduce((sum, product) => sum + product.estimatedStock, 0);
  const lowStockCount = filteredProducts.filter((product) => product.estimatedStock <= 5).length;

  return (
    <main className="min-h-screen bg-[#f7f5f2] px-4 py-6 sm:px-6 lg:px-8 lg:py-9">
      <div className="mx-auto max-w-[1320px]">
        <ReportHeader
          title="Stock Inventory"
          description="Review recorded purchases, customer orders and estimated stock"
          icon={Package}
          loading={loading}
          onRefresh={() => void fetchInventory()}
        />

        <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
          <AlertTriangle size={17} className="mt-0.5 shrink-0" />
          <p>
            <strong>Estimated stock:</strong> calculated as recorded purchase quantity minus non-cancelled order quantity.
            This report is an estimate because stock adjustments are not tracked separately.
          </p>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <ReportMetric label="Products" value={filteredProducts.length} note="Products in catalog" icon={Package} />
          <ReportMetric label="Units Purchased" value={totalPurchased.toLocaleString("en-IN")} note="From purchase records" icon={ShoppingCart} tone="blue" />
          <ReportMetric label="Units Ordered" value={totalOrdered.toLocaleString("en-IN")} note="Excludes cancelled orders" icon={TrendingDown} tone="amber" />
          <ReportMetric label="Estimated Available" value={totalEstimated.toLocaleString("en-IN")} note={`${lowStockCount} products at or below 5 units`} icon={Package} tone={lowStockCount ? "red" : "green"} />
        </div>

        <section className="overflow-hidden rounded-2xl border border-[#e9e3de] bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-[#eee8e3] px-5 py-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-bold text-[#30211d]">Product stock register</h2>
              <p className="mt-1 text-xs text-[#89736c]">Showing {filteredProducts.length} products</p>
            </div>
            <label className="relative w-full sm:max-w-sm">
              <span className="sr-only">Search products</span>
              <Search size={16} className="absolute left-3.5 top-3 text-[#9b8982]" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search product or category..."
                className="w-full rounded-xl border border-[#e8e1dc] bg-[#fcfbfa] py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#9a1e2f]"
              />
            </label>
          </div>

          {filteredProducts.length === 0 ? (
            <ReportEmpty loading={loading} message="No products found." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead className="bg-[#faf8f6] text-[10px] uppercase tracking-wide text-[#89736c]">
                  <tr>
                    <th className="px-5 py-3.5">Product</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5 text-right">Purchased</th>
                    <th className="px-5 py-3.5 text-right">Ordered</th>
                    <th className="px-5 py-3.5 text-right">Available</th>
                    <th className="px-5 py-3.5 text-right">Purchase Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1ece8]">
                  {filteredProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-[#fcfbfa]">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#30211d]">{product.product_name}</p>
                        <p className="mt-1 text-xs text-[#89736c]">{product.unique_id || `#${product.id}`}</p>
                      </td>
                      <td className="px-5 py-4 text-[#6e5953]">{product.category?.category_name || "—"}</td>
                      <td className="px-5 py-4 text-right text-[#493630]">{product.purchased.toLocaleString("en-IN")} {product.unit?.unit_name || ""}</td>
                      <td className="px-5 py-4 text-right text-[#493630]">{product.ordered.toLocaleString("en-IN")} {product.unit?.unit_name || ""}</td>
                      <td className="px-5 py-4 text-right">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                          product.estimatedStock <= 5
                            ? "bg-amber-50 text-amber-800"
                            : "bg-emerald-50 text-emerald-800"
                        }`}>
                          {product.estimatedStock.toLocaleString("en-IN")} {product.unit?.unit_name || ""}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right font-medium text-[#30211d]">{formatReportMoney(product.purchaseValue)}</td>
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
