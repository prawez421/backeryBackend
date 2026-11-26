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
  Package,
  RefreshCw,
  ShoppingBag,
  XCircle,
} from "lucide-react";

import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

type OrderItemType = {
  id: number | string;
  product_id: number | string;
  product_name: string;
  quantity: number;
  price: number | string;
  total: number | string;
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
  subtotal: number | string;
  delivery_charge: number | string;
  discount: number | string;
  grand_total: number | string;
  status: "pending" | "confirmed" | "preparing" | "delivered" | "cancelled" | string;
  created_at: string;
  items?: OrderItemType[];
};

type RazorpaySuccessResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
  modal?: {
    ondismiss?: () => void;
  };
};

type RazorpayInstance = {
  open: () => void;
};

function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token") || localStorage.getItem("user_token");
}

function getAuthHeaders() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    const win = window as unknown as {
      Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
    };
    if (win.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function MyOrdersPage() {
  const router = useRouter();

  const [orders, setOrders] = useState<OrderType[]>([]);
  const [loading, setLoading] = useState(true);
  const [payingOrderId, setPayingOrderId] = useState<number | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const fetchOrders = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      toast.error("Orders dekhne ke liye pehle login karein.");
      router.replace("/auth/login?redirect=/account/orders");
      return;
    }

    try {
      setLoading(true);
      const res = await axiosInstance.get(ProjectApiList.myOrders, {
        headers: getAuthHeaders(),
      });

      const list: OrderType[] = res?.data?.orders ?? res?.data?.data ?? [];
      setOrders(Array.isArray(list) ? list : []);
    } catch (error: unknown) {
      console.error("Fetch orders error:", error);
      const status = (error as { response?: { status?: number } })?.response
        ?.status;
      if (status === 401) {
        router.replace("/auth/login?redirect=/account/orders");
        return;
      }
      toast.error("Orders load nahi ho sake.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleRetryPayment = async (order: OrderType) => {
    if (payingOrderId) return;

    try {
      setPayingOrderId(order.id);

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error("Payment gateway load nahi ho saka.");
        return;
      }

      const payRes = await axiosInstance.post(
        ProjectApiList.paymentCreateOrder,
        { order_id: order.id },
        { headers: getAuthHeaders() }
      );

      const {
        key,
        payment_id,
        razorpay_order_id,
        amount,
        currency,
        order_number,
        customer,
      } = payRes.data || {};

      if (!key || !razorpay_order_id || !payment_id) {
        toast.error("The payment order could not be created.");
        return;
      }

      const win = window as unknown as {
        Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
      };

      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          resolve();
        };

        const rzp = new win.Razorpay({
          key,
          amount,
          currency: currency || "INR",
          name: "Alibros Bakery",
          description: `Order #${order_number || order.order_number}`,
          order_id: razorpay_order_id,
          prefill: {
            name: customer?.name || order.customer_name,
            email: customer?.email || order.customer_email || "",
            contact: customer?.phone || order.customer_phone,
          },
          theme: { color: "#9a1e2f" },
          handler: async (response: RazorpaySuccessResponse) => {
            try {
              await axiosInstance.post(
                ProjectApiList.paymentVerify,
                {
                  payment_id,
                  ...response,
                },
                { headers: getAuthHeaders() }
              );
              toast.success("Payment successful. The order is confirmed.");
              fetchOrders();
            } catch (verifyError: unknown) {
              const message = (
                verifyError as {
                  response?: { data?: { message?: string } };
                }
              )?.response?.data?.message;
              toast.error(message || "Payment verification failed.");
            } finally {
              finish();
            }
          },
          modal: {
            ondismiss: () => {
              toast.error("Payment was cancelled.");
              finish();
            },
          },
        });

        rzp.open();
      });
    } catch (error: unknown) {
      const msg = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;
      toast.error(msg || "Payment start nahi ho saka.");
    } finally {
      setPayingOrderId(null);
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (filterStatus === "all") return true;
    if (filterStatus === "paid") return o.payment_status === "paid";
    if (filterStatus === "pending_pay") return o.payment_status !== "paid";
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
              Your Account
            </p>
            <h1 className="mt-1 font-serif text-[32px] font-semibold leading-none text-[#2f211d] sm:text-[40px]">
              My Orders
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={fetchOrders}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dfcbc5] bg-white px-4 py-2.5 text-xs font-semibold text-[#3c2b26] transition hover:border-[#9a1e2f] hover:text-[#9a1e2f]"
            >
              <RefreshCw size={13} />
              Refresh
            </button>

            <Link
              href="/menu"
              className="inline-flex items-center gap-2 rounded-full bg-[#9a1e2f] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#801827]"
            >
              <ArrowLeft size={14} />
              Order More
            </Link>
          </div>
        </div>

        {/* FILTER TABS */}
        <div className="mb-6 flex flex-wrap gap-2">
          {[
            { id: "all", label: `All (${orders.length})` },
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
              const isPaid = order.payment_status === "paid";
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
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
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
                          Total Amount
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
                            className="flex items-center justify-between rounded-xl border border-[#f3eae7] bg-[#fffaf8] px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-[#30211d]">
                                {item.product_name}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#8a7771]">
                                ₹{Number(item.price).toLocaleString("en-IN")} ×{" "}
                                {item.quantity}
                              </p>
                            </div>
                            <p className="font-bold text-[#30211d]">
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
                          <span className="uppercase">
                            Method: <strong>{order.payment_method}</strong>
                          </span>
                        </div>

                        {order.delivery_note && (
                          <p className="rounded-lg bg-[#F5E9E5]/70 px-3 py-2 text-[11px] text-[#5d4741]">
                            Note: {order.delivery_note}
                          </p>
                        )}
                      </div>

                      {/* RETRY PAYMENT BUTTON IF UNPAID */}
                      {!isPaid && order.status !== "cancelled" && (
                        <button
                          type="button"
                          onClick={() => handleRetryPayment(order)}
                          disabled={payingOrderId === order.id}
                          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#9a1e2f] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#801827] disabled:opacity-60"
                        >
                          <CreditCard size={14} />
                          {payingOrderId === order.id
                            ? "Opening Payment..."
                            : `Pay Now (₹${Number(order.grand_total).toLocaleString("en-IN")})`}
                        </button>
                      )}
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
  const label = status ? status.charAt(0).toUpperCase() + status.slice(1) : "Pending";
  return (
    <span className="inline-flex items-center rounded-full border border-[#dfcbc5] bg-white px-3 py-1 text-[11px] font-semibold text-[#3c2b26]">
      Status: {label}
    </span>
  );
}