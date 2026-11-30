"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";
import { STORAGE_URL } from "@/app/api/BaseUrls";
import {
    clearVerifiedPincode,
    getVerifiedPincode,
    rememberVerifiedPincode,
} from "./pincodeVerification";
import {
    AlertCircle,
    CheckCircle2,
    Heart,
    Loader2,
    MapPin,
    Minus,
    Package,
    Plus,
    ShoppingBag,
    ShoppingCart,
    Sparkles,
    Star,
} from "lucide-react";

/* ================= TYPES ================= */

export type PurchaseItem = {
    id: number;
    quantity?: number | string;

    selling_price?: number | string | null;
    mrp?: number | string | null;

    // Backend calculated fields
    discount_amount?: number | string;
    discount_percent?: number | string;
    is_available?: boolean;
    max_quantity?: number | string;

    stock?: number | string | null;

    selected_attributes?: Record<string, unknown> | unknown[] | null;
    created_at?: string;
};

export type ApiProduct = {
    id: number;
    branch_code?: string | null;
    category_id?: number | string | null;
    sub_category_id?: number | string | null;
    unique_id?: string;
    product_name: string;
    product_image?: string | null;
    product_images?: string[] | string | null;
    description?: string | null;
    chef_note?: string | null;
    status?: string;

    category?: {
        id?: number | string;
        category_name?: string;
    } | null;
    sub_category?: {
        id?: number | string;
        category_id?: number | string;
        sub_category_name?: string;
    } | null;
    brand?: { brand_name?: string } | null;

    stock?: number | string | null;
    current_stock?: number | string | null;
    stock_quantity?: number | string | null;
    purchase_items?: PurchaseItem[] | null;

    rating?: number | string;
    review_count?: number | string;
    review_images?: string[] | null;
};

type Product = {
    id: number;
    uniqueId: string;
    name: string;
    description: string;
    chefNote: string;
    images: string[];
    brand: string;
    category: string;

    stock: number | null;
    purchaseItems: PurchaseItem[];

    rating?: number;
    reviewCount?: number;
    reviewImages: string[];
};

type BackendCartItem = {
    id: number | string;
    product_id: number | string;
    purchase_item_id: number | string | null;
    quantity: number;
    cake_message?: string | null;
};

type CartResponse = {
    cart?: {
        items?: BackendCartItem[];
    };
    items?: BackendCartItem[];
    total_items?: number;
};

/* ================= CONFIG ================= */

const PLACEHOLDER = "/images/product-placeholder.png";
const GUEST_SESSION_KEY = "alibros-guest-session-id";

function getGuestSessionId(): string {
    let sessionId = localStorage.getItem(GUEST_SESSION_KEY);

    if (!sessionId) {
        sessionId =
            typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                ? crypto.randomUUID()
                : `guest_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem(GUEST_SESSION_KEY, sessionId);
    }

    return sessionId;
}

function getCartHeaders(sessionId: string): Record<string, string> {
    const token =
        localStorage.getItem("token") || localStorage.getItem("user_token");
    const headers: Record<string, string> = {
        "X-Session-Id": sessionId,
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return headers;
}

/* ================= HELPERS ================= */

function toNumber(value: unknown): number | undefined {
    if (value === null || value === undefined || value === "") return undefined;

    const number = Number(value);

    return Number.isFinite(number) ? number : undefined;
}

function money(value: number | string | null | undefined): string {
    const amount = Number(value ?? 0);

    if (!Number.isFinite(amount) || amount <= 0) {
        return "Price unavailable";
    }

    return `₹${amount.toLocaleString("en-IN", {
        maximumFractionDigits: 2,
    })}`;
}

function imageUrl(path?: string | null): string {
    if (!path) return PLACEHOLDER;

    if (/^https?:\/\//i.test(path)) return path;

    return `${STORAGE_URL}/${path.replace(/^\/+/, "")}`;
}

function readCartItems(data: CartResponse): BackendCartItem[] {
    const items = data.cart?.items ?? data.items ?? [];
    return Array.isArray(items) ? items : [];
}

function dispatchCartUpdated(count?: number) {
    window.dispatchEvent(
        new CustomEvent("cart-updated", {
            detail: { count, source: "product-details" },
        })
    );
}

/* ================= IMAGES ================= */

function getImages(item: ApiProduct): string[] {
    let images: string[] = [];

    if (Array.isArray(item.product_images)) {
        images = item.product_images;
    } else if (typeof item.product_images === "string") {
        try {
            const parsed = JSON.parse(item.product_images);

            images = Array.isArray(parsed)
                ? parsed.filter((x): x is string => typeof x === "string")
                : item.product_images.split(",").map((x) => x.trim());
        } catch {
            images = item.product_images.split(",").map((x) => x.trim());
        }
    }

    const unique = Array.from(
        new Set(
            [item.product_image, ...images]
                .filter((x): x is string => Boolean(x?.trim()))
                .map(imageUrl)
        )
    );

    return unique.length ? unique : [PLACEHOLDER];
}

/* ================= ATTRIBUTES ================= */

function getAttributes(
    item: PurchaseItem
): { name: string; value: string }[] {
    const attrs = item.selected_attributes;

    if (!attrs) return [];

    if (Array.isArray(attrs)) {
        return attrs.map((attr, index) => {
            if (attr && typeof attr === "object") {
                const obj = attr as Record<string, unknown>;

                return {
                    name: String(
                        obj.attribute_name ??
                            obj.name ??
                            `Option ${index + 1}`
                    ),
                    value: String(obj.attribute_value ?? obj.value ?? ""),
                };
            }

            return {
                name: `Option ${index + 1}`,
                value: String(attr),
            };
        });
    }

    return Object.entries(attrs).map(([key, val]) => {
        if (val && typeof val === "object") {
            const obj = val as Record<string, unknown>;

            return {
                name: String(obj.attribute_name ?? key),
                value: String(obj.attribute_value ?? obj.value ?? ""),
            };
        }

        return {
            name: key,
            value: String(val),
        };
    });
}

/* ================= FORMAT PRODUCT ================= */

function formatProduct(item: ApiProduct): Product {
    const purchases = item.purchase_items || [];

    return {
        id: Number(item.id),
        uniqueId: item.unique_id || `PRD-${item.id}`,
        name: item.product_name || "Product",
        description: item.description?.trim() || "",
        chefNote: item.chef_note?.trim() || "",
        images: getImages(item),
        brand: item.brand?.brand_name || "",
        category: item.category?.category_name || "",

        // Backend data
        stock: toNumber(item.stock) ?? null,
        // Price data directly from backend
        purchaseItems: purchases,

        rating: toNumber(item.rating),
        reviewCount: toNumber(item.review_count),
        reviewImages: item.review_images || [],
    };
}

/* ================= LOADER ================= */

function LoadingScreen() {
    return (
        <div className="flex min-h-screen items-center justify-center bg-white">
            <Loader2 size={36} className="animate-spin text-red-600" />
        </div>
    );
}

/* ================= CONTENT ================= */

type ProductDetailsProps = {
    productData: ApiProduct | null;
    loading: boolean;
    error: string;
};

function ProductDetailsContent({
    productData,
    loading,
    error,
}: ProductDetailsProps) {
    const router = useRouter();
    const product = useMemo(
        () => (productData ? formatProduct(productData) : null),
        [productData]
    );

    const [selectedImage, setSelectedImage] = useState(
        product?.images[0] || PLACEHOLDER
    );
    const [selectedPurchase, setSelectedPurchase] =
        useState<PurchaseItem | null>(
            product?.purchaseItems[0] || null
        );

    const [cartItems, setCartItems] = useState<BackendCartItem[]>([]);
    const [cartLoading, setCartLoading] = useState(true);
    const [updatingCart, setUpdatingCart] = useState(false);
    const [cakeMessage, setCakeMessage] = useState("");
    const [pincode, setPincode] = useState("");
    const [deliveryLoading, setDeliveryLoading] = useState(false);

    const [deliveryStatus, setDeliveryStatus] = useState<{
        type: "info" | "error";
        text: string;
    } | null>(null);

    const [actionError, setActionError] = useState("");
    const [liked, setLiked] = useState(false);
    const [wishlistBusy, setWishlistBusy] = useState(false);
    const [adding, setAdding] = useState(false);
    const deliveryVerified = deliveryStatus?.type === "info";

    useEffect(() => {
        const verifiedPincode = getVerifiedPincode();
        if (!verifiedPincode) return;

        let active = true;

        const restoreDeliveryStatus = async () => {
            setDeliveryLoading(true);
            try {
                const response = await axiosInstance.get(
                    ProjectApiList.pincodeCheck(verifiedPincode)
                );
                if (!active) return;

                if (response.data?.available === true) {
                    setPincode(verifiedPincode);
                    setDeliveryStatus({
                        type: "info",
                        text: "Delivery is available for this pincode.",
                    });
                    return;
                }

                clearVerifiedPincode();
                setDeliveryStatus({
                    type: "error",
                    text: response.data?.message ||
                        "Sorry, delivery is not available for this pincode.",
                });
            } catch (error) {
                console.error("Saved pincode verification failed:", error);
                if (!active) return;

                clearVerifiedPincode();
                setDeliveryStatus({
                    type: "error",
                    text: "Unable to check delivery availability. Please try again.",
                });
            } finally {
                if (active) setDeliveryLoading(false);
            }
        };

        void restoreDeliveryStatus();
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        const token =
            localStorage.getItem("token") || localStorage.getItem("user_token");
        if (!token || !product) return;

        let active = true;
        axiosInstance
            .get(ProjectApiList.accountWishlist)
            .then((response) => {
                const items = response.data?.data;
                if (active && Array.isArray(items)) {
                    setLiked(
                        items.some(
                            (item: { product_id?: number | string }) =>
                                Number(item.product_id) === product.id
                        )
                    );
                }
            })
            .catch((wishlistError: unknown) => {
                console.error("Could not load wishlist state:", wishlistError);
            });

        return () => {
            active = false;
        };
    }, [product]);

    const handleWishlist = async () => {
        if (!product || wishlistBusy) return;

        const token =
            localStorage.getItem("token") || localStorage.getItem("user_token");
        if (!token) {
            toast.error("Please log in to save wishlist items.");
            router.push(`/auth/login?redirect=${encodeURIComponent(`/menu?id=${product.id}`)}`);
            return;
        }

        setWishlistBusy(true);
        try {
            if (liked) {
                await axiosInstance.delete(
                    `${ProjectApiList.accountWishlist}/${product.id}`
                );
                setLiked(false);
                toast.success("Removed from wishlist.");
            } else {
                await axiosInstance.post(ProjectApiList.accountWishlist, {
                    product_id: product.id,
                });
                setLiked(true);
                toast.success("Added to wishlist.");
            }
        } catch (wishlistError) {
            console.error("Wishlist update failed:", wishlistError);
            toast.error("Could not update your wishlist. Please try again.");
        } finally {
            setWishlistBusy(false);
        }
    };

    /* ================= LOAD BACKEND CART ================= */

    useEffect(() => {
        let isMounted = true;

        const loadCart = async () => {
            try {
                const sessionId = getGuestSessionId();
                const response = await axiosInstance.get<CartResponse>(
                    ProjectApiList.cartGet,
                    { headers: getCartHeaders(sessionId) }
                );

                if (isMounted) {
                    setCartItems(readCartItems(response.data));
                }
            } catch (error) {
                console.error("Product details cart fetch error:", error);
                if (isMounted) {
                    toast.error("Could not load your cart.");
                }
            } finally {
                if (isMounted) {
                    setCartLoading(false);
                }
            }
        };

        const handleCartUpdated = (event: Event) => {
            const customEvent = event as CustomEvent<{ source?: string }>;
            if (customEvent.detail?.source === "product-details") return;
            void loadCart();
        };

        void loadCart();
        window.addEventListener("cart-updated", handleCartUpdated);

        return () => {
            isMounted = false;
            window.removeEventListener("cart-updated", handleCartUpdated);
        };
    }, []);

    /* ================= BACKEND PRICE & STOCK ================= */

    // No price/discount calculation here.
    // All these values are coming from Laravel API.

    const sellingPrice = Number(
        selectedPurchase?.selling_price ?? 0
    );

    const mrp = Number(selectedPurchase?.mrp ?? 0);

    const discount = Number(
        selectedPurchase?.discount_percent ?? 0
    );

    const savings = Number(
        selectedPurchase?.discount_amount ?? 0
    );

    const effectiveStock =
        toNumber(selectedPurchase?.stock) ??
        product?.stock ??
        null;

    const maxQuantity = Number(
        selectedPurchase?.max_quantity ?? 0
    );

    const outOfStock = selectedPurchase
        ? selectedPurchase.is_available === false ||
          effectiveStock !== null && effectiveStock <= 0
        : true;

    /* ================= CURRENT CART KEY ================= */

    const currentCartItem = useMemo(() => {
        if (!product || !selectedPurchase) return null;

        const normalizedMessage = cakeMessage.trim().toLowerCase();
        return (
            cartItems.find(
                (item) =>
                    Number(item.product_id) === product.id &&
                    Number(item.purchase_item_id) === selectedPurchase.id &&
                    (item.cake_message || "").trim().toLowerCase() ===
                        normalizedMessage
            ) ?? null
        );
    }, [cartItems, cakeMessage, product, selectedPurchase]);

    const cartQty = currentCartItem?.quantity ?? 0;

    /* ================= DELIVERY CHECK ================= */

    async function handleCheckDelivery(
        e: React.FormEvent<HTMLFormElement>
    ) {
        e.preventDefault();
        const checkedPincode = pincode;

        if (!/^\d{6}$/.test(checkedPincode)) {
            setDeliveryStatus({
                type: "error",
                text: "Please enter a valid 6-digit PIN code.",
            });
            return;
        }

        try {
            setDeliveryLoading(true);
            const response = await axiosInstance.get(
                ProjectApiList.pincodeCheck(checkedPincode)
            );
            const available = response.data?.available === true;

            if (available) {
                rememberVerifiedPincode(checkedPincode);
            } else {
                clearVerifiedPincode();
            }

            setPincode(checkedPincode);
            setDeliveryStatus({
                type: available ? "info" : "error",
                text: available
                    ? "Delivery is available for this pincode."
                    : response.data?.message ||
                      "Sorry, delivery is not available for this pincode.",
            });
        } catch (error) {
            console.error("Pincode delivery check failed:", error);
            clearVerifiedPincode();
            setDeliveryStatus({
                type: "error",
                text: "Unable to check delivery availability. Please try again.",
            });
        } finally {
            setDeliveryLoading(false);
        }
    }

    /* ================= CART QUANTITY ================= */

    async function handleChangeCartQty(delta: number) {
        if (!currentCartItem || updatingCart) return;

        if (delta > 0 && !deliveryVerified) {
            const errorMessage = "Please verify delivery availability before adding items.";
            setActionError(errorMessage);
            toast.error(errorMessage);
            return;
        }

        setActionError("");
        const nextQuantity = currentCartItem.quantity + delta;

        if (nextQuantity > maxQuantity) {
            const errorMessage = `Maximum ${maxQuantity} item(s) allowed.`;
            setActionError(errorMessage);
            toast.error(errorMessage);
            return;
        }

        setUpdatingCart(true);

        try {
            const sessionId = getGuestSessionId();
            const requestConfig = {
                headers: getCartHeaders(sessionId),
            };
            const response =
                nextQuantity <= 0
                    ? await axiosInstance.delete<CartResponse>(
                          ProjectApiList.cartRemoveItem(currentCartItem.id),
                          requestConfig
                      )
                    : await axiosInstance.put<CartResponse>(
                          ProjectApiList.cartUpdateItem(currentCartItem.id),
                          { quantity: nextQuantity },
                          requestConfig
                      );

            setCartItems(readCartItems(response.data));
            dispatchCartUpdated(response.data.total_items);
        } catch (error) {
            console.error("Product details cart update error:", error);
            const errorMessage = "Could not update cart quantity.";
            setActionError(errorMessage);
            toast.error(errorMessage);
        } finally {
            setUpdatingCart(false);
        }
    }

    /* ================= ADD TO CART / BUY NOW ================= */

    async function addToCart(buyNow = false) {
        if (!product || !selectedPurchase || adding || cartLoading) return;

        setActionError("");

        if (!deliveryVerified) {
            setActionError("Please verify delivery availability before adding items.");
            return;
        }

        if (sellingPrice <= 0) {
            setActionError("Price is not available for this option.");
            return;
        }

        if (outOfStock) {
            setActionError("This product is out of stock.");
            return;
        }

        const message = cakeMessage.trim();
        const currentQuantity = currentCartItem?.quantity ?? 0;

        if (currentQuantity + 1 > maxQuantity) {
            setActionError(
                `Maximum ${maxQuantity} item(s) allowed.`
            );
            return;
        }

        setAdding(true);

        try {
            const sessionId = getGuestSessionId();
            const response = await axiosInstance.post<CartResponse>(
                ProjectApiList.cartAdd,
                {
                    product_id: product.id,
                    purchase_item_id: selectedPurchase.id,
                    quantity: 1,
                    cake_message: message,
                    session_id: sessionId,
                },
                {
                    headers: getCartHeaders(sessionId),
                }
            );
            setCartItems(readCartItems(response.data));
            dispatchCartUpdated(response.data.total_items);

            if (buyNow) {
                router.push("/cart");
            }
        } catch (err) {
            console.error("Cart error:", err);
            const errorMessage = "Could not add item to cart. Please try again.";
            setActionError(errorMessage);
            toast.error(errorMessage);
        } finally {
            setAdding(false);
        }
    }

    /* ================= STATES ================= */

    if (loading) return <LoadingScreen />;

    if (error || !product) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white px-4 text-center">
                <Package size={42} className="text-gray-400" />

                <h2 className="text-xl font-bold text-gray-900">
                    Product Not Found
                </h2>

                <p className="max-w-md text-sm text-gray-500">
                    {error}
                </p>

                <button
                    type="button"
                    onClick={() => router.push("/menu")}
                    className="rounded-lg bg-red-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
                >
                    Back to Menu
                </button>
            </div>
        );
    }

    /* ================= UI ================= */

    return (
        <main className="min-h-screen bg-white px-4 py-6 sm:px-6 lg:py-8">
            <div className="mx-auto max-w-[1440px]">

                {/* BREADCRUMB */}
                <nav className="mb-6 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                    <button
                        type="button"
                        onClick={() => router.push("/menu")}
                        className="hover:text-red-600"
                    >
                        Menu
                    </button>

                    <span>/</span>
                    <span>{product.category || "Products"}</span>
                    <span>/</span>

                    <span className="font-semibold text-red-600">
                        {product.name}
                    </span>
                </nav>

                <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">

                    {/* PRODUCT IMAGES */}
                    <section className="lg:sticky lg:top-6 lg:col-span-6">
                        <div className="grid grid-cols-[68px_minmax(0,1fr)] gap-3 sm:grid-cols-[88px_minmax(0,1fr)]">

                            {/* THUMBNAILS */}
                            <div className="flex max-h-[540px] flex-col gap-2.5 overflow-y-auto">
                                {product.images.map((img, index) => (
                                    <button
                                        key={`${img}-${index}`}
                                        type="button"
                                        onClick={() => setSelectedImage(img)}
                                        className={`aspect-square overflow-hidden rounded-xl border-2 ${
                                            selectedImage === img
                                                ? "border-red-600 ring-2 ring-red-100"
                                                : "border-gray-200"
                                        }`}
                                    >
                                        <img
                                            src={img}
                                            alt={`${product.name} ${index + 1}`}
                                            onError={(e) => {
                                                e.currentTarget.src = PLACEHOLDER;
                                            }}
                                            className="h-full w-full object-cover"
                                        />
                                    </button>
                                ))}
                            </div>

                            {/* MAIN IMAGE */}
                            <div className="group relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-2xl border border-rose-100 bg-gradient-to-b from-[#fff8f8] to-[#fff1f1] sm:min-h-[540px]">

                                {discount > 0 && (
                                    <span className="absolute bottom-4 left-4 z-10 rounded-lg bg-amber-400 px-3 py-1 text-xs font-extrabold text-gray-900">
                                        {discount}% OFF
                                    </span>
                                )}

                                {/* WISHLIST */}
                                <button
                                    type="button"
                                    onClick={handleWishlist}
                                    disabled={wishlistBusy || !product}
                                    aria-label="Toggle wishlist"
                                    className="absolute right-4 top-4 z-10 rounded-full bg-white p-2.5 shadow-md"
                                >
                                    <Heart
                                        size={20}
                                        fill={liked ? "#dc2626" : "none"}
                                        className={
                                            liked
                                                ? "text-red-600"
                                                : "text-gray-700"
                                        }
                                    />
                                </button>

                                <img
                                    src={selectedImage}
                                    alt={product.name}
                                    onError={(e) => {
                                        e.currentTarget.src = PLACEHOLDER;
                                    }}
                                    className="max-h-[520px] w-full object-contain p-4 transition-transform duration-300 group-hover:scale-105"
                                />
                            </div>
                        </div>
                    </section>

                    {/* PRODUCT INFO */}
                    <section className="min-w-0 lg:col-span-6">

                        {/* BRAND & CATEGORY */}
                        {(product.brand || product.category) && (
                            <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                                {product.brand}

                                {product.brand && product.category && " • "}

                                <span className="text-red-600">
                                    {product.category}
                                </span>
                            </div>
                        )}

                        {/* PRODUCT NAME */}
                        <h1 className="text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl">
                            {product.name}
                        </h1>

                        {/* RATING */}
                        {product.rating !== undefined && (
                            <div className="mt-2.5 flex items-center gap-2 text-sm">
                                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">
                                    {product.rating.toFixed(1)}
                                    <Star size={12} fill="currentColor" />
                                </span>

                                {product.reviewCount !== undefined && (
                                    <span className="text-xs text-gray-500">
                                        {product.reviewCount} Reviews
                                    </span>
                                )}
                            </div>
                        )}

                        {/* PRICE */}
                        <div className="mt-5 rounded-xl border border-gray-100 bg-gray-50 p-4">
                            <div className="flex flex-wrap items-baseline gap-3">

                                {/* SELLING PRICE */}
                                <span className="text-3xl font-extrabold text-gray-900">
                                    {money(sellingPrice)}
                                </span>

                                {/* MRP */}
                                {mrp > sellingPrice && sellingPrice > 0 && (
                                    <span className="text-base text-gray-400 line-through">
                                        {money(mrp)}
                                    </span>
                                )}

                                {/* BACKEND DISCOUNT */}
                                {discount > 0 && (
                                    <span className="rounded-md bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                                        Save {money(savings)} ({discount}% OFF)
                                    </span>
                                )}

                                {/* BACKEND STOCK */}
                                {effectiveStock !== null && (
                                    <span
                                        className={`ml-auto rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                            outOfStock
                                                ? "bg-red-100 text-red-700"
                                                : effectiveStock <= 5
                                                  ? "bg-amber-100 text-amber-700"
                                                  : "bg-emerald-100 text-emerald-700"
                                        }`}
                                    >
                                        {outOfStock
                                            ? "Out of Stock"
                                            : effectiveStock <= 5
                                              ? `Only ${effectiveStock} left`
                                              : "In Stock"}
                                    </span>
                                )}
                            </div>

                            <p className="mt-1 text-[11px] text-gray-500">
                                Inclusive of all taxes
                            </p>
                        </div>

        {/* DESCRIPTION */}
        {product.description && (
            <p className="mt-4 text-sm leading-relaxed text-gray-600">
                {product.description}
            </p>
        )}

        {/* VARIANTS */}
        {product.purchaseItems.length > 0 && (
            <div className="mt-6">
                <h2 className="mb-2.5 text-sm font-bold text-gray-900">
                    Select Weight / Variant
                </h2>

                <div className="flex flex-wrap gap-2.5">
                    {product.purchaseItems.map((item) => {
                        const attrs = getAttributes(item);
                        const active = selectedPurchase?.id === item.id;

                        const label = attrs.length
                            ? attrs.map((a) => a.value).filter(Boolean).join(" / ")
                            : `Option ${item.id}`;

                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                    setSelectedPurchase(item);
                                    setActionError("");
                                }}
                                className={`flex flex-col items-start rounded-xl border-2 px-4 py-2.5 text-left ${
                                    active
                                        ? "border-red-600 bg-red-50 text-red-700"
                                        : "border-gray-200 text-gray-700 hover:border-gray-300"
                                }`}
                            >
                                <span className="text-xs font-bold">
                                    {label}
                                </span>

                                <span className="mt-0.5 text-xs font-semibold">
                                    {money(item.selling_price)}
                                </span>

                                {Number(item.discount_percent ?? 0) > 0 && (
                                    <span className="text-[10px] font-semibold text-emerald-600">
                                        {item.discount_percent}% OFF
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>
        )}

        {/* CAKE MESSAGE */}
        <div className="mt-6">
            <div className="mb-2 flex items-center justify-between">
                <label
                    htmlFor="cake-message"
                    className="text-sm font-semibold text-gray-900"
                >
                    Message on Cake (Optional)
                </label>

                <span className="text-xs text-gray-400">
                    {cakeMessage.length}/25
                </span>
            </div>

            <input
                id="cake-message"
                type="text"
                maxLength={25}
                value={cakeMessage}
                onChange={(e) => setCakeMessage(e.target.value)}
                placeholder="e.g. Happy Birthday Rahul!"
                className="h-11 w-full rounded-xl border border-gray-300 px-3.5 text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
            />
        </div>

        {/* DELIVERY CHECK */}
        <form
            onSubmit={handleCheckDelivery}
            className="mt-5 rounded-xl border border-orange-100 bg-[#fff7f2] p-4"
        >
            <label
                htmlFor="delivery-pincode"
                className="flex items-center gap-2 text-sm font-semibold text-gray-900"
            >
                <MapPin size={16} className="text-red-600" />
                Check Delivery Availability
            </label>

            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                <input
                    id="delivery-pincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    disabled={deliveryLoading}
                    value={pincode}
                    onChange={(e) => {
                        setPincode(e.target.value.replace(/\D/g, ""));
                        setDeliveryStatus(null);
                        clearVerifiedPincode();
                    }}
                    placeholder="Enter 6-digit PIN code"
                    className="h-10 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none focus:border-red-500"
                />

                <button
                    type="submit"
                    disabled={deliveryLoading}
                    className="h-10 rounded-lg bg-gray-900 px-4 text-xs font-bold text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {deliveryLoading ? "Checking..." : "Check"}
                </button>
            </div>

            {!deliveryStatus && !deliveryLoading && (
                <p className="mt-2.5 text-xs text-gray-500">
                    Verify your PIN code to enable cart actions.
                </p>
            )}

            {deliveryStatus && (
                <p
                    className={`mt-2.5 flex items-center gap-1.5 text-xs font-medium ${
                        deliveryStatus.type === "error"
                            ? "text-red-600"
                            : "text-emerald-700"
                    }`}
                >
                    {deliveryStatus.type === "error" ? (
                        <AlertCircle size={14} />
                    ) : (
                        <CheckCircle2 size={14} className="text-emerald-600" />
                    )}

                    {deliveryStatus.text}
                </p>
            )}
        </form>

        {/* ACTION ERROR */}
        {actionError && (
            <p
                role="alert"
                className="mt-4 flex items-center gap-1.5 rounded-lg bg-red-50 p-3 text-xs font-semibold text-red-600"
            >
                <AlertCircle size={15} />
                {actionError}
            </p>
        )}

        {/* CART ACTIONS */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">

            {/* QUANTITY STEPPER */}
            {cartQty > 0 && !outOfStock ? (
                <div className="flex h-12 flex-1 items-center justify-between rounded-full border border-gray-200 bg-white px-3 shadow-xs">
                    <button
                        type="button"
                        onClick={() => handleChangeCartQty(-1)}
                        disabled={updatingCart}
                        aria-label="Decrease cart quantity"
                        className="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <Minus size={18} strokeWidth={1.75} />
                    </button>

                    <span className="text-base font-bold text-gray-900">
                        {cartQty}
                    </span>

                    <button
                        type="button"
                        onClick={() => handleChangeCartQty(1)}
                        disabled={
                            updatingCart ||
                            !deliveryVerified ||
                            cartQty >= maxQuantity
                        }
                        aria-label="Increase cart quantity"
                        className="flex h-9 w-9 items-center justify-center rounded-full text-gray-700 transition hover:bg-gray-100 hover:text-gray-900 disabled:opacity-40"
                    >
                        <Plus size={18} strokeWidth={1.75} />
                    </button>
                </div>
            ) : (
                /* ADD TO CART */
                <button
                    type="button"
                    onClick={() => addToCart(false)}
                    disabled={
                        adding ||
                        cartLoading ||
                        updatingCart ||
                        !deliveryVerified ||
                        !selectedPurchase ||
                        sellingPrice <= 0 ||
                        outOfStock
                    }
                    className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-red-600 bg-white px-5 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-300 disabled:text-gray-400"
                >
                    {adding ? (
                        <>
                            <Loader2 size={18} className="animate-spin" />
                            Adding to Cart...
                        </>
                    ) : (
                        <>
                            <ShoppingCart size={18} />
                            Add to Cart
                        </>
                    )}
                </button>
            )}

            {/* BUY NOW */}
            <button
                type="button"
                onClick={() => addToCart(true)}
                disabled={
                    adding ||
                    cartLoading ||
                    updatingCart ||
                    !deliveryVerified ||
                    !selectedPurchase ||
                    sellingPrice <= 0 ||
                    outOfStock
                }
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600"
            >
                {adding ? (
                    <Loader2 size={18} className="animate-spin" />
                ) : (
                    <ShoppingBag size={18} />
                )}

                {adding ? "Processing..." : "Buy Now"}
            </button>
        </div>

        {/* CHEF NOTE */}
        {product.chefNote && (
            <div className="mt-6 rounded-xl border border-pink-100 bg-pink-50/70 p-4">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
                    <Sparkles size={15} className="text-red-600" />
                    In Our Chef&apos;s Words
                </h2>

                <p className="mt-1.5 text-xs leading-relaxed text-gray-600">
                    {product.chefNote}
                </p>
            </div>
        )}

        {/* SKU */}
        <div className="mt-4 flex items-center gap-2 text-xs text-gray-400">
            <span className="font-medium text-gray-500">SKU:</span>
            <span>{product.uniqueId}</span>
        </div>

        {/* CUSTOMER REVIEW IMAGES */}
        {product.reviewImages.length > 0 && (
            <div className="mt-7 border-t border-gray-100 pt-6">
                <h2 className="text-base font-bold text-gray-900">
                    Customer Photos
                </h2>

                <div className="mt-3 flex flex-wrap gap-2.5">
                    {product.reviewImages.map((img, index) => (
                        <img
                            key={`${img}-${index}`}
                            src={imageUrl(img)}
                            alt={`Customer review ${index + 1}`}
                            onError={(e) => {
                                e.currentTarget.style.display = "none";
                            }}
                            className="h-16 w-16 rounded-xl border border-gray-200 object-cover transition hover:scale-105"
                        />
                    ))}
                </div>
        </div>
    )}
    </section>
    </div>
    </div>
    </main>
    );
}

/* ================= EXPORT ================= */

export default function ProductDetails(props: ProductDetailsProps) {
    return <ProductDetailsContent {...props} />;
}