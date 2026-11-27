
"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";

import {
    CakeSlice,
    PackageSearch,
    SearchX,
    Sparkles,
} from "lucide-react";

import ProductCard from "./ProductCard";
import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

/* =====================================================
   PRODUCT TYPE
===================================================== */

export type Product = {
    id: number;
    purchaseItemId?: number;
    branchCode: string;

    categoryId: number | null;
    subcategoryId: number | null;

    name: string;
    category: string;
    subcategory?: string;

    price: number;
    oldPrice?: number;

    image: string;
    description: string;

    badge?: string;
    featured?: boolean;
};

/* =====================================================
   API RESPONSE TYPE
===================================================== */

/* =====================================================
   CATEGORY LABELS
===================================================== */

const categoryLabels: Record<string, string> = {
    all: "All Bakery Products",
    cakes: "Our Cakes",
    birthday: "Birthday Cakes",
    anniversary: "Anniversary Cakes",
    wedding: "Wedding Cakes",
    chocolate: "Chocolate Cakes",
    photo: "Photo Cakes",
    designer: "Designer Cakes",
    bento: "Bento Cakes",
    pastries: "Fresh Pastries",
    cupcakes: "Cupcakes",
    cookies: "Cookies",
    breads: "Fresh Breads",
    desserts: "Desserts",
    snacks: "Bakery Snacks",
};

/* =====================================================
   HELPERS
===================================================== */

const formatSlug = (value?: string | null) => {
    return (value || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
};

/* =====================================================
   MAIN COMPONENT
===================================================== */

type ProductsGridProps = {
    products: Product[];
    loading: boolean;
    errorMessage?: string;
    selectedBranch: string;
};

export default function ProductsGrid({
    products,
    loading,
    errorMessage = "",
    selectedBranch,
}: ProductsGridProps) {
    const searchParams = useSearchParams();
    const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set());

    useEffect(() => {
        const token =
            localStorage.getItem("token") || localStorage.getItem("user_token");
        if (!token) return;

        let active = true;
        axiosInstance
            .get(ProjectApiList.accountWishlist)
            .then((response) => {
                const items = response.data?.data;
                if (active && Array.isArray(items)) {
                    setWishlistIds(
                        new Set(
                            items
                                .map((item: { product_id?: number | string }) =>
                                    Number(item.product_id)
                                )
                                .filter((id: number) => Number.isFinite(id))
                        )
                    );
                }
            })
            .catch((error: unknown) => {
                console.error("Could not load wishlist state:", error);
            });

        return () => {
            active = false;
        };
    }, []);

    /* ===================================================
       URL FILTERS
    =================================================== */

    const activeCategory =
        searchParams.get("category") || "all";

    const activeSubCategory =
        searchParams.get("subcategory") || "";

    const search =
        searchParams.get("search")?.trim().toLowerCase() || "";

    const sort =
        searchParams.get("sort") || "featured";

    /* ===================================================
       FILTER + SEARCH + SORT
    =================================================== */

    const filteredProducts = useMemo(() => {
        let result = [...products];

        /* ===============================================
           BRANCH FILTER
        =============================================== */

        if (selectedBranch !== "all") {
            result = result.filter(
                (product) =>
                    product.branchCode === selectedBranch
            );
        }

        /* ===============================================
           CATEGORY FILTER
        =============================================== */

        if (activeCategory !== "all") {
            const categoryId = Number(activeCategory);

            if (
                activeCategory.trim() !== "" &&
                Number.isFinite(categoryId)
            ) {
                result = result.filter(
                    (product) =>
                        product.categoryId === categoryId
                );
            } else {
                const categorySlug =
                    formatSlug(activeCategory);

                result = result.filter(
                    (product) =>
                        product.category === categorySlug
                );
            }
        }

        /* ===============================================
           SUBCATEGORY FILTER
        =============================================== */

        if (activeSubCategory) {
            const subcategoryId =
                Number(activeSubCategory);

            if (
                activeSubCategory.trim() !== "" &&
                Number.isFinite(subcategoryId)
            ) {
                result = result.filter(
                    (product) =>
                        product.subcategoryId === subcategoryId
                );
            } else {
                const subcategorySlug =
                    formatSlug(activeSubCategory);

                result = result.filter(
                    (product) =>
                        product.subcategory === subcategorySlug
                );
            }
        }

        /* ===============================================
           SEARCH FILTER
        =============================================== */

        if (search) {
            result = result.filter((product) => {
                const searchableText = [
                    product.name,
                    product.category,
                    product.subcategory || "",
                    product.description,
                ]
                    .join(" ")
                    .toLowerCase();

                return searchableText.includes(search);
            });
        }

        /* ===============================================
           SORT PRODUCTS
        =============================================== */

        switch (sort) {
            case "name-asc":
                result.sort((a, b) =>
                    a.name.localeCompare(b.name)
                );
                break;

            case "name-desc":
                result.sort((a, b) =>
                    b.name.localeCompare(a.name)
                );
                break;

            case "price-low":
                result.sort(
                    (a, b) => a.price - b.price
                );
                break;

            case "price-high":
                result.sort(
                    (a, b) => b.price - a.price
                );
                break;

            default:
                result.sort(
                    (a, b) =>
                        Number(Boolean(b.featured)) -
                        Number(Boolean(a.featured))
                );
                break;
        }

        return result;

    }, [
        products,
        selectedBranch,
        activeCategory,
        activeSubCategory,
        search,
        sort,
    ]);

    /* =====================================================
       SECTION TITLE
    ===================================================== */

    const sectionTitle = activeSubCategory
        ? "Sub Category Products"
        : activeCategory === "all"
            ? "All Bakery Products"
            : categoryLabels[activeCategory] ||
              "Category Products";

    /* =====================================================
       LOADING
    ===================================================== */

    if (loading) {
        return (
            <div className="flex min-h-[300px] items-center justify-center">
                <div className="text-center">
                    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#eadbd5] border-t-[#9a1e2f]" />

                    <p className="mt-4 text-sm text-[#8a7771]">
                        Loading bakery products...
                    </p>
                </div>
            </div>
        );
    }

    /* =====================================================
       ERROR
    ===================================================== */

    if (errorMessage) {
        return (
            <div className="flex min-h-[300px] flex-col items-center justify-center text-center">
                <SearchX
                    size={35}
                    className="text-[#9a1e2f]"
                />

                <p className="mt-4 text-sm text-[#69544e]">
                    {errorMessage}
                </p>

                <button
                    onClick={() => window.location.reload()}
                    className="mt-4 rounded-full bg-[#281916] px-5 py-2 text-xs font-semibold text-white"
                >
                    Retry
                </button>
            </div>
        );
    }

    /* =====================================================
       RETURN UI
    ===================================================== */

    return (
        <div>
            {/* GRID HEADER */}

            <motion.div
                key={`${selectedBranch}-${activeCategory}-${activeSubCategory}`}
                initial={{
                    opacity: 0,
                    y: 15,
                }}
                animate={{
                    opacity: 1,
                    y: 0,
                }}
                transition={{
                    duration: 0.4,
                }}
                className="
                    mb-6
                    flex
                    flex-col
                    gap-3
                    sm:flex-row
                    sm:items-end
                    sm:justify-between
                "
            >
                {/* LEFT */}

                <div>
                    <div className="mb-2 flex items-center gap-2">
                        <Sparkles
                            size={10}
                            className="text-[#9a1e2f]"
                        />

                        <span className="text-[7px] font-bold uppercase tracking-[2px] text-[#9a1e2f]">
                            Alibros Selection
                        </span>
                    </div>

                    <h2
                        className="
                            font-serif
                            text-[27px]
                            font-semibold
                            tracking-[-0.5px]
                            text-[#30211d]
                            sm:text-[31px]
                        "
                    >
                        {sectionTitle}
                    </h2>

                    <p className="mt-1.5 text-[9px] leading-5 text-[#8a7771] sm:text-[10px]">
                        Freshly prepared bakery favourites made
                        for everyday treats and special moments.
                    </p>

                    {selectedBranch !== "all" && (
                        <p className="mt-2 text-[9px] font-semibold text-[#9a1e2f]">
                            Branch: {selectedBranch}
                        </p>
                    )}
                </div>

                {/* PRODUCT COUNT */}

                <div
                    className="
                        flex
                        w-fit
                        items-center
                        gap-2
                        rounded-full
                        border
                        border-[#e5d3cd]
                        bg-[#fffaf7]
                        px-4
                        py-2
                    "
                >
                    <PackageSearch
                        size={12}
                        className="text-[#9a1e2f]"
                    />

                    <span className="text-[8px] font-semibold text-[#69544e]">
                        {filteredProducts.length}{" "}
                        {filteredProducts.length === 1
                            ? "Product"
                            : "Products"}
                    </span>
                </div>
            </motion.div>

            {/* PRODUCTS GRID */}

            {filteredProducts.length > 0 ? (
                <motion.div
                    key={`${selectedBranch}-${activeCategory}-${activeSubCategory}-${search}-${sort}`}
                    initial="hidden"
                    animate="visible"
                    variants={{
                        hidden: {},

                        visible: {
                            transition: {
                                staggerChildren: 0.06,
                            },
                        },
                    }}
                    className="
                        grid
                        grid-cols-1
                        gap-5
                        sm:grid-cols-2
                        xl:grid-cols-3
                    "
                >
                    {filteredProducts.map((product) => (
                        <motion.div
                            key={product.id}
                            variants={{
                                hidden: {
                                    opacity: 0,
                                    y: 25,
                                },

                                visible: {
                                    opacity: 1,
                                    y: 0,

                                    transition: {
                                        duration: 0.45,
                                        ease: "easeOut",
                                    },
                                },
                            }}
                        >
                            <ProductCard
                                product={product}
                                isWishlisted={wishlistIds.has(product.id)}
                                onWishlistChanged={(productId, liked) => {
                                    setWishlistIds((current) => {
                                        const next = new Set(current);
                                        if (liked) next.add(productId);
                                        else next.delete(productId);
                                        return next;
                                    });
                                }}
                            />
                        </motion.div>
                    ))}
                </motion.div>
            ) : (
                /* EMPTY STATE */

                <motion.div
                    initial={{
                        opacity: 0,
                        y: 20,
                    }}
                    animate={{
                        opacity: 1,
                        y: 0,
                    }}
                    className="
                        flex
                        min-h-[380px]
                        flex-col
                        items-center
                        justify-center
                        rounded-[26px]
                        border
                        border-dashed
                        border-[#dfc9c2]
                        bg-[#fffaf7]
                        px-5
                        text-center
                    "
                >
                    <div
                        className="
                            flex
                            h-16
                            w-16
                            items-center
                            justify-center
                            rounded-full
                            bg-[#f4e4e1]
                            text-[#9a1e2f]
                        "
                    >
                        <SearchX size={24} />
                    </div>

                    <p className="mt-5 text-[7px] font-bold uppercase tracking-[2px] text-[#9a1e2f]">
                        Nothing Found
                    </p>

                    <h3 className="mt-2 font-serif text-[23px] font-semibold text-[#34231f]">
                        No sweet treats found.
                    </h3>

                    <p className="mt-2 max-w-[350px] text-[9px] leading-[1.8] text-[#8b7771]">
                        Try another search or choose a different
                        bakery category from the menu.
                    </p>

                    <div
                        className="
                            mt-5
                            flex
                            h-10
                            w-10
                            items-center
                            justify-center
                            rounded-full
                            bg-[#281916]
                            text-white
                        "
                    >
                        <CakeSlice size={15} />
                    </div>
                </motion.div>
            )}
        </div>
    );
}
