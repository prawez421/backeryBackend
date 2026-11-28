"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Package,
  RefreshCw,
  Search,
  ShoppingBag,
  Eye,
  CheckCircle,
  XCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";

import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";
import { STORAGE_URL } from "@/app/api/BaseUrls";

type Category = {
  id: number;
  category_name: string;
};

type Product = {
  id: number;
  unique_id?: string;
  product_name: string;
  product_image: string | null;
  product_images?: string[] | string | null;
  description?: string | null;
  status: "Active" | "Inactive";
  category?: { id: number; category_name: string } | null;
  sub_category?: { id: number; sub_category_name: string } | null;
  brand?: { id: number; brand_name: string } | null;
  unit?: { id: number; unit_name: string } | null;
  purchase_items?: Array<{
    id: number;
    quantity?: number | string;
    selling_price?: number | string;
    mrp?: number | string;
  }>;
  purchaseItems?: Array<{
    id: number;
    quantity?: number | string;
    selling_price?: number | string;
    mrp?: number | string;
  }>;
};

const getImageUrl = (path?: string | null) => {
  if (!path) return "/images/product-placeholder.png";
  if (/^https?:\/\//i.test(path)) return path;
  return `${STORAGE_URL}/${path.replace(/^\/+/, "")}`;
};

const getProductImage = (product: Product) => {
  if (product.product_image) return getImageUrl(product.product_image);

  if (Array.isArray(product.product_images)) {
    return getImageUrl(product.product_images[0]);
  }

  if (typeof product.product_images === "string") {
    try {
      const images = JSON.parse(product.product_images);
      if (Array.isArray(images)) return getImageUrl(images[0]);
    } catch {
      return getImageUrl(product.product_images);
    }
  }

  return "/images/product-placeholder.png";
};

const getPrice = (product: Product) => {
  const item = product.purchase_items?.[0] || product.purchaseItems?.[0];
  return Number(item?.selling_price || 0);
};

const getMrp = (product: Product) => {
  const item = product.purchase_items?.[0] || product.purchaseItems?.[0];
  return Number(item?.mrp || 0);
};

export default function SellProductCatalogPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const perPage = 12;

  const fetchCatalog = async () => {
    try {
      setLoading(true);
      const response = await axiosInstance.get(ProjectApiList.productList, {
        params: { per_page: 1000 },
      });

      const result = response.data?.data;
      const rows = Array.isArray(result)
        ? result
        : Array.isArray(result?.data)
          ? result.data
          : [];

      setProducts(
        rows.map((item: Product) => ({
          ...item,
          status: item.status === "Inactive" ? "Inactive" : "Active",
        }))
      );

      const masterCategories = response.data?.masters?.categories;
      setCategories(Array.isArray(masterCategories) ? masterCategories : []);
    } catch (error: unknown) {
      console.error("Sell catalog fetch error:", error);
      toast.error("Products load nahi ho paaye.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    const loadCatalog = async () => {
      try {
        setLoading(true);
        const response = await axiosInstance.get(ProjectApiList.productList, {
          params: { per_page: 1000 },
        });
        if (!active) return;

        const result = response.data?.data;
        const rows = Array.isArray(result)
          ? result
          : Array.isArray(result?.data)
            ? result.data
            : [];

        setProducts(
          rows.map((item: Product) => ({
            ...item,
            status: item.status === "Inactive" ? "Inactive" : "Active",
          }))
        );

        const masterCategories = response.data?.masters?.categories;
        setCategories(Array.isArray(masterCategories) ? masterCategories : []);
      } catch (error: unknown) {
        if (!active) return;
        console.error("Sell catalog fetch error:", error);
        toast.error("Products load nahi ho paaye.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const value = search.trim().toLowerCase();

    return products.filter((product) => {
      const categoryName = product.category?.category_name || "";
      const matchesSearch = [
        product.product_name,
        product.unique_id,
        categoryName,
        product.sub_category?.sub_category_name,
        product.brand?.brand_name,
      ].some((field) => String(field || "").toLowerCase().includes(value));

      const matchesCategory =
        categoryFilter === "All" ||
        String(product.category?.id) === categoryFilter;

      const matchesStatus =
        statusFilter === "All" || product.status === statusFilter;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [products, search, categoryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / perPage));
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * perPage,
    currentPage * perPage
  );

  const activeCount = products.filter((product) => product.status === "Active").length;
  const inactiveCount = products.filter((product) => product.status === "Inactive").length;

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Sell Products</h1>
          <p className="mt-1 text-sm text-slate-500">
            Products catalog for sales and order management
          </p>
        </div>
        <Link
          href="/inventory/sell/orders"
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <ShoppingBag size={18} />
          View Orders
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard title="Total Products" value={products.length} icon={<Package size={22} />} color="blue" />
        <StatCard title="Active Products" value={activeCount} icon={<CheckCircle size={22} />} color="green" />
        <StatCard title="Inactive Products" value={inactiveCount} icon={<XCircle size={22} />} color="red" />
      </div>

      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search size={17} className="absolute left-3 top-3 text-slate-400" />
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search product..."
            className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(event) => {
            setCategoryFilter(event.target.value);
            setCurrentPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none"
        >
          <option value="All">All Categories</option>
          {categories.map((category) => (
            <option key={category.id} value={String(category.id)}>
              {category.category_name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setCurrentPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none"
        >
          <option value="All">All Status</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>

        <button
          onClick={fetchCatalog}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm hover:bg-slate-50"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-500">
          Loading products...
        </div>
      ) : paginatedProducts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-500">
          No products found
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {paginatedProducts.map((product) => (
            <article
              key={product.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="relative h-44 bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getProductImage(product)}
                  alt={product.product_name}
                  className="h-full w-full object-cover"
                />
                <span
                  className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    product.status === "Active"
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {product.status}
                </span>
              </div>

              <div className="p-4">
                <p className="text-xs font-medium text-blue-600">
                  {product.category?.category_name || "Uncategorized"}
                </p>
                <h2 className="mt-1 line-clamp-1 font-semibold text-slate-800">
                  {product.product_name}
                </h2>

                <p className="mt-1 line-clamp-2 min-h-10 text-xs leading-5 text-slate-500">
                  {product.description || "No description available"}
                </p>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="space-y-1">
                    <div>
                      <p className="text-xs text-slate-400">MRP</p>
                      <p className="font-semibold text-slate-500 line-through">
                        {getMrp(product)
                          ? `₹${getMrp(product).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
                          : "Not set"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Selling Price</p>
                      <p className="font-bold text-slate-900">
                        {getPrice(product)
                          ? `₹${getPrice(product).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
                          : "Not set"}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/menu?id=${product.id}`}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye size={14} />
                    View
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {filteredProducts.length > 0 && (
        <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">
            Showing {paginatedProducts.length} of {filteredProducts.length} products
          </p>
          <div className="flex items-center gap-2">
            <button
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((page) => page - 1)}
              className="rounded-lg border border-slate-300 p-2 disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-xs font-medium text-slate-600">
              {currentPage} / {totalPages}
            </span>
            <button
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((page) => page + 1)}
              className="rounded-lg border border-slate-300 p-2 disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: "blue" | "green" | "red";
}) {
  const colors = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-green-50 text-green-600",
    red: "bg-red-50 text-red-600",
  };

  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <p className="text-xs font-medium uppercase text-slate-500">{title}</p>
        <p className="mt-2 text-2xl font-bold text-slate-800">{value}</p>
      </div>
      <div className={`rounded-lg p-3 ${colors[color]}`}>{icon}</div>
    </div>
  );
}
