"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";

import axiosInstance from "@/app/api/axiosInstance";
import { STORAGE_URL } from "@/app/api/BaseUrls";
import ProjectApiList from "@/app/api/ProjectApiList";
import MenuSidebar, {
  type Category,
} from "@/components/main/menu/MenuSidebar";
import MenuSearch from "@/components/main/menu/MenuSearch";
import ProductsGrid, {
  type Product,
} from "@/components/main/menu/ProductsGrid";
import ProductDetails, {
  type ApiProduct,
} from "@/components/main/menu/product-details";

function MenuLoading() {
  return (
    <div className="flex min-h-[300px] items-center justify-center">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#f5e9e5] border-t-[#9a1e2f]" />
    </div>
  );
}

function formatSlug(value?: string | null) {
  return (value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function getImageUrl(image?: string | null) {
  if (!image) return "/images/product-placeholder.png";

  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  return `${STORAGE_URL}/${image.replace(/^\//, "")}`;
}

function getProductImage(product: ApiProduct) {
  const primaryImage = product.product_image?.trim();
  if (primaryImage) return primaryImage;

  let images: unknown = product.product_images;

  if (typeof images === "string") {
    try {
      images = JSON.parse(images);
    } catch {
      images = [images];
    }
  }

  const imageList = Array.isArray(images) ? images : [images];

  return imageList.find(
    (image): image is string =>
      typeof image === "string" && image.trim() !== ""
  );
}

function isApiProduct(value: unknown): value is ApiProduct {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    "product_name" in value
  );
}

function extractProduct(data: unknown): ApiProduct | null {
  if (isApiProduct(data)) return data;
  if (!data || typeof data !== "object") return null;

  const nested = (data as Record<string, unknown>).data;
  return isApiProduct(nested) ? nested : null;
}

function extractProducts(data: unknown): ApiProduct[] {
  if (Array.isArray(data)) return data.filter(isApiProduct);
  if (!data || typeof data !== "object") return [];

  const response = data as Record<string, unknown>;
  const nested = response.data;

  if (Array.isArray(nested)) return nested.filter(isApiProduct);
  if (Array.isArray(response.products)) {
    return response.products.filter(isApiProduct);
  }

  if (nested && typeof nested === "object") {
    const nestedResponse = nested as Record<string, unknown>;

    if (Array.isArray(nestedResponse.data)) {
      return nestedResponse.data.filter(isApiProduct);
    }
    if (Array.isArray(nestedResponse.products)) {
      return nestedResponse.products.filter(isApiProduct);
    }
  }

  return [];
}

function formatProducts(apiProducts: ApiProduct[]): Product[] {
  return apiProducts.map((item) => {
    const purchase = item.purchase_items?.[0];
    const categoryName = item.category?.category_name || "";
    const subcategoryName = item.sub_category?.sub_category_name || "";
    const categoryId = item.category?.id ?? item.category_id;
    const subcategoryId =
      item.sub_category?.id ?? item.sub_category_id;

    return {
      id: Number(item.id),
      purchaseItemId: purchase?.id,
      branchCode: item.branch_code || "",
      categoryId: categoryId != null ? Number(categoryId) : null,
      subcategoryId:
        subcategoryId != null ? Number(subcategoryId) : null,
      name: item.product_name || "",
      category: formatSlug(categoryName),
      subcategory: formatSlug(subcategoryName),
      price: Number(purchase?.selling_price || 0),
      oldPrice: Number(purchase?.mrp || 0),
      image: getImageUrl(getProductImage(item)),
      description: item.description || "",
    };
  });
}

function MenuContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const productId = searchParams.get("id");
  const selectedBranch = searchParams.get("branch") || "all";
  const activeCategory = searchParams.get("category") || "all";
  const activeSubCategory = searchParams.get("subcategory") || "";

  const [apiProducts, setApiProducts] = useState<ApiProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [categoriesError, setCategoriesError] = useState("");
  const [detailResult, setDetailResult] = useState<{
    id: string;
    product: ApiProduct | null;
    error: string;
  }>({ id: "", product: null, error: "" });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    if (productId) {
      const id = Number(productId);

      if (!Number.isInteger(id) || id <= 0) {
        return () => controller.abort();
      }

      const loadProductDetails = async () => {
        try {
          const response = await axiosInstance.get(
            ProjectApiList.menuProductDetails(id),
            { signal: controller.signal }
          );
          const product = extractProduct(response.data);

          if (!product) {
            throw new Error("Invalid product details response.");
          }

          if (!controller.signal.aborted) {
            setDetailResult({ id: productId, product, error: "" });
          }
        } catch (error) {
          if (controller.signal.aborted) return;
          console.error("Menu product details fetch error:", error);

          const message =
            axios.isAxiosError(error) && error.response?.status === 404
              ? "Product not found."
              : "Product details load nahi ho paayi.";

          setDetailResult({ id: productId, product: null, error: message });
        }
      };

      void loadProductDetails();
      return () => controller.abort();
    }

    const loadProducts = async () => {
      try {
        const response = await axiosInstance.get(
          ProjectApiList.menuProducts,
          { signal: controller.signal }
        );
        const result = extractProducts(response.data);

        if (!controller.signal.aborted) {
          setApiProducts(result);
          setProductsError("");
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Menu products fetch error:", error);
        setProductsError(
          "Products load nahi ho paaye. Please try again."
        );
      } finally {
        if (!controller.signal.aborted) setProductsLoading(false);
      }
    };

    const loadCategories = async () => {
      try {
        const response = await axiosInstance.get(
          ProjectApiList.menuCategories,
          { signal: controller.signal }
        );
        const result = response.data?.data;

        if (!Array.isArray(result)) {
          throw new Error("Invalid menu categories response.");
        }

        const activeCategories = result
          .filter((category: Category) => category.status === "Active")
          .map((category: Category) => ({
            ...category,
            sub_categories: Array.isArray(category.sub_categories)
              ? category.sub_categories.filter(
                  (subCategory) => subCategory.status === "Active"
                )
              : [],
          }));

        if (!controller.signal.aborted) {
          setCategories(activeCategories);
          setCategoriesError("");
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Menu categories fetch error:", error);
        setCategoriesError("Categories load nahi ho paayi.");
      } finally {
        if (!controller.signal.aborted) setCategoriesLoading(false);
      }
    };

    void loadProducts();
    void loadCategories();

    return () => controller.abort();
  }, [productId]);

  const products = useMemo(
    () => formatProducts(apiProducts),
    [apiProducts]
  );

  const validProductId =
    !!productId &&
    Number.isInteger(Number(productId)) &&
    Number(productId) > 0;
  const detailMatches = detailResult.id === productId;
  const selectedProduct = detailMatches ? detailResult.product : null;
  const productDetailsLoading =
    !!productId && validProductId && !detailMatches;
  const productDetailsError = !productId
    ? ""
    : !validProductId
      ? "Invalid product ID."
      : detailMatches
        ? detailResult.error
        : "";

  const updateQuery = (changes: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());

    Object.entries(changes).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });

    const query = params.toString();
    router.push(query ? `/menu?${query}` : "/menu", {
      scroll: false,
    });
  };

  const handleBranchChange = (branchCode: string) => {
    updateQuery({
      branch: branchCode === "all" ? null : branchCode,
      category: null,
      subcategory: null,
      page: null,
    });
  };

  const handleCategoryChange = (
    categoryId: string,
    subCategoryId?: string
  ) => {
    updateQuery({
      category: categoryId === "all" ? null : categoryId,
      subcategory:
        categoryId === "all" ? null : subCategoryId || null,
      page: null,
    });
  };

  const handleCustomCake = () => {
    router.push("/custom-cakes");
  };

  const sidebarProps = {
    categories,
    loading: categoriesLoading,
    error: categoriesError,
    selectedBranch,
    activeCategory,
    activeSubCategory,
    onBranchChange: handleBranchChange,
    onCategoryChange: handleCategoryChange,
    onCustomCake: handleCustomCake,
  };

  if (productId) {
    return (
      <ProductDetails
        key={`${productId}-${selectedProduct ? "ready" : "loading"}`}
        productData={selectedProduct}
        loading={productDetailsLoading}
        error={productDetailsError}
      />
    );
  }

  return (
    <main className="min-h-screen bg-[#fffaf7]">
      <section
        id="menu-products"
        className="relative flex min-h-screen items-start bg-[#fffaf7] py-4"
      >
        <aside className="sticky left-[10px] top-[92px] z-30 hidden h-[calc(100vh-108px)] w-[280px] shrink-0 self-start lg:block xl:w-[300px]">
          <div className="h-full w-full overflow-x-hidden overflow-y-auto rounded-[24px] [&::-webkit-scrollbar]:w-[4px] [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#d8c4be]">
            <MenuSidebar key={activeCategory} {...sidebarProps} />
          </div>
        </aside>

        <div className="lg:hidden">
          <MenuSidebar
            key={activeCategory}
            {...sidebarProps}
            mobileOpen={mobileSidebarOpen}
            onMobileClose={() => setMobileSidebarOpen(false)}
          />
        </div>

        <div className="w-full min-w-0 px-3 sm:px-4 lg:pl-5 lg:pr-5 xl:pr-6">
          <MenuSearch
            totalProducts={products.length}
            onOpenSidebar={() => setMobileSidebarOpen(true)}
          />
          <ProductsGrid
            products={products}
            loading={productsLoading}
            errorMessage={productsError}
            selectedBranch={selectedBranch}
          />
        </div>
      </section>
    </main>
  );
}

export default function MenuPage() {
  return (
    <Suspense fallback={<MenuLoading />}>
      <MenuContent />
    </Suspense>
  );
}
