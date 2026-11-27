"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Heart, MapPin, Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";

import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

type AccountUser = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
};

type Address = {
  id: number;
  label: string;
  recipient_name: string;
  phone: string;
  address_line: string;
  landmark?: string | null;
  city: string;
  state?: string | null;
  pincode: string;
  is_default: boolean;
};

type WishlistItem = {
  id: number;
  product_id: number;
  product_name: string;
  description?: string | null;
  branch_code?: string | null;
};

type PaymentRecord = {
  id: number;
  order_id: number;
  gateway?: string | null;
  gateway_payment_id?: string | null;
  method?: string | null;
  amount: number | string;
  currency: string;
  status: string;
  created_at: string;
  order?: { order_number?: string; status?: string };
};

type Coupon = {
  id: number;
  code: string;
  title: string;
  description?: string | null;
  discount_type: "fixed" | "percentage";
  discount_value: number | string;
  minimum_order_amount: number | string;
  expires_at?: string | null;
};

type Review = {
  id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  rating: number;
  comment?: string | null;
  created_at: string;
};

type OrderForAccount = {
  id: number;
  order_number: string;
  status: string;
  items?: Array<{ product_id: number; product_name: string }>;
};

type AccountNotification = {
  id: string;
  title: string;
  message: string;
  created_at: string;
};

type SupportTicket = {
  id: number;
  order_id?: number | null;
  subject: string;
  message: string;
  status: string;
  created_at: string;
};

function useAccountData<T>(endpoint: string, emptyValue: T) {
  const [data, setData] = useState<T>(emptyValue);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    const response = await axiosInstance.get(endpoint);
    return (response.data?.data ?? response.data) as T;
  }, [endpoint]);

  useEffect(() => {
    let active = true;
    fetchData()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((error: unknown) => {
        console.error(`Could not load account data from ${endpoint}:`, error);
        toast.error("Data load nahi ho saka. Dobara try karein.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [endpoint, fetchData]);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await fetchData());
    } catch (error) {
      console.error(`Could not reload account data from ${endpoint}:`, error);
      toast.error("Data load nahi ho saka. Dobara try karein.");
    } finally {
      setLoading(false);
    }
  }, [endpoint, fetchData]);

  return { data, loading, reload };
}

function SectionFrame({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-[65vh] bg-[#fffaf7] px-4 py-6 text-[#30211d] sm:px-6 lg:rounded-2xl lg:border lg:border-[#eadbd5] lg:px-8 lg:py-8">
      <header className="mb-6 border-b border-[#eadbd5] pb-5">
        <p className="text-[10px] font-bold uppercase tracking-[2px] text-[#9a1e2f]">
          My Account
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold">{title}</h1>
        <p className="mt-1 text-sm text-[#89736c]">{description}</p>
      </header>
      {children}
    </main>
  );
}

function LoadingState() {
  return (
    <div className="animate-pulse rounded-2xl border border-[#eadbd5] bg-white p-8 text-sm text-[#89736c]">
      Loading your account information...
    </div>
  );
}

function ErrorState() {
  return (
    <div className="rounded-2xl border border-[#eadbd5] bg-white p-8 text-center text-sm text-[#89736c]">
      No information to show yet.
    </div>
  );
}

function ProfileSection() {
  const { data: user, loading } = useAccountData<AccountUser | null>(
    ProjectApiList.accountProfile,
    null
  );
  const [saving, setSaving] = useState(false);

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSaving(true);
    try {
      await axiosInstance.put(ProjectApiList.accountProfile, {
        name: formData.get("name"),
        email: formData.get("email"),
        phone: formData.get("phone"),
      });
      toast.success("Profile updated.");
    } catch (error) {
      console.error("Could not update account profile:", error);
      toast.error("Profile update nahi ho saka.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionFrame title="My Profile" description="Keep your contact details up to date.">
      {loading ? (
        <LoadingState />
      ) : user ? (
        <form
          key={user.id}
          onSubmit={saveProfile}
          className="max-w-2xl space-y-4 rounded-2xl border border-[#eadbd5] bg-white p-5 sm:p-7"
        >
          <label className="block text-sm font-semibold">
            Full name
            <input
              name="name"
              required
              defaultValue={user.name}
              className="mt-1.5 w-full rounded-xl border border-[#e6d7d1] px-4 py-3 font-normal outline-none focus:border-[#9a1e2f]"
            />
          </label>
          <label className="block text-sm font-semibold">
            Email address
            <input
              name="email"
              type="email"
              required
              defaultValue={user.email}
              className="mt-1.5 w-full rounded-xl border border-[#e6d7d1] px-4 py-3 font-normal outline-none focus:border-[#9a1e2f]"
            />
          </label>
          <label className="block text-sm font-semibold">
            Phone
            <input
              name="phone"
              type="tel"
              defaultValue={user.phone ?? ""}
              className="mt-1.5 w-full rounded-xl border border-[#e6d7d1] px-4 py-3 font-normal outline-none focus:border-[#9a1e2f]"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#9a1e2f] px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>
      ) : (
        <ErrorState />
      )}
    </SectionFrame>
  );
}

function AddressSection() {
  const { data: addresses, loading, reload } = useAccountData<Address[]>(
    ProjectApiList.accountAddresses,
    []
  );
  const [editing, setEditing] = useState<Address | null>(null);
  const [saving, setSaving] = useState(false);

  const saveAddress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const raw = Object.fromEntries(new FormData(form).entries());
    const payload = { ...raw, is_default: raw.is_default === "on" };
    setSaving(true);
    try {
      if (editing) {
        await axiosInstance.put(`${ProjectApiList.accountAddresses}/${editing.id}`, payload);
        toast.success("Address updated.");
      } else {
        await axiosInstance.post(ProjectApiList.accountAddresses, payload);
        toast.success("Address saved.");
      }
      setEditing(null);
      form.reset();
      await reload();
    } catch (error) {
      console.error("Could not save address:", error);
      toast.error("Address save nahi ho saka.");
    } finally {
      setSaving(false);
    }
  };

  const deleteAddress = async (addressId: number) => {
    try {
      await axiosInstance.delete(`${ProjectApiList.accountAddresses}/${addressId}`);
      toast.success("Address removed.");
      await reload();
    } catch (error) {
      console.error("Could not remove address:", error);
      toast.error("Address remove nahi ho saka.");
    }
  };

  const fields: Array<{ name: keyof Address; label: string; required?: boolean }> = [
    { name: "label", label: "Address label", required: true },
    { name: "recipient_name", label: "Recipient name", required: true },
    { name: "phone", label: "Phone", required: true },
    { name: "address_line", label: "Address", required: true },
    { name: "landmark", label: "Landmark" },
    { name: "city", label: "City", required: true },
    { name: "state", label: "State" },
    { name: "pincode", label: "PIN code", required: true },
  ];

  return (
    <SectionFrame title="My Addresses" description="Save and update your delivery addresses.">
      <form
        key={editing?.id ?? "new"}
        onSubmit={saveAddress}
        className="mb-6 grid gap-4 rounded-2xl border border-[#eadbd5] bg-white p-5 sm:grid-cols-2 sm:p-6"
      >
        {fields.map((field) => (
          <label key={field.name} className="text-sm font-semibold">
            {field.label}
            <input
              name={field.name}
              required={field.required}
              defaultValue={editing?.[field.name] as string | undefined}
              className="mt-1.5 w-full rounded-xl border border-[#e6d7d1] px-4 py-3 font-normal outline-none focus:border-[#9a1e2f]"
            />
          </label>
        ))}
        <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
          <input type="checkbox" name="is_default" defaultChecked={editing?.is_default ?? false} />
          Set as my default address
        </label>
        <div className="flex gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#9a1e2f] px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? "Saving..." : editing ? "Update Address" : "Add Address"}
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-full border border-[#e6d7d1] px-5 py-3 text-sm font-semibold"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <LoadingState />
      ) : addresses.length === 0 ? (
        <ErrorState />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {addresses.map((address) => (
            <article key={address.id} className="rounded-2xl border border-[#eadbd5] bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{address.label}{address.is_default ? " · Default" : ""}</p>
                  <p className="mt-1 text-sm text-[#6e5953]">{address.recipient_name} · {address.phone}</p>
                  <p className="mt-2 text-sm text-[#6e5953]">
                    {address.address_line}{address.landmark ? `, ${address.landmark}` : ""}, {address.city}
                    {address.state ? `, ${address.state}` : ""} - {address.pincode}
                  </p>
                </div>
                <MapPin size={18} className="shrink-0 text-[#9a1e2f]" />
              </div>
              <div className="mt-4 flex gap-2 border-t border-[#f0e3df] pt-3">
                <button
                  type="button"
                  onClick={() => setEditing(address)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#e6d7d1] px-3 py-1.5 text-xs font-semibold"
                >
                  <Pencil size={13} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => deleteAddress(address.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600"
                >
                  <Trash2 size={13} /> Remove
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </SectionFrame>
  );
}

function WishlistSection() {
  const { data: items, loading, reload } = useAccountData<WishlistItem[]>(
    ProjectApiList.accountWishlist,
    []
  );

  const removeItem = async (productId: number) => {
    try {
      await axiosInstance.delete(`${ProjectApiList.accountWishlist}/${productId}`);
      toast.success("Removed from wishlist.");
      await reload();
    } catch (error) {
      console.error("Could not remove wishlist item:", error);
      toast.error("Wishlist item remove nahi ho saka.");
    }
  };

  return (
    <SectionFrame title="Wishlist" description="Products you have saved for later.">
      {loading ? <LoadingState /> : items.length === 0 ? <ErrorState /> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <article key={item.id} className="rounded-2xl border border-[#eadbd5] bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{item.product_name}</p>
                  {item.branch_code && <p className="mt-1 text-xs text-[#89736c]">Branch: {item.branch_code}</p>}
                  {item.description && <p className="mt-2 line-clamp-2 text-sm text-[#6e5953]">{item.description}</p>}
                </div>
                <Heart size={18} className="shrink-0 fill-[#9a1e2f] text-[#9a1e2f]" />
              </div>
              <button
                type="button"
                onClick={() => removeItem(item.product_id)}
                className="mt-4 rounded-full border border-red-200 px-4 py-2 text-xs font-semibold text-red-600"
              >
                Remove from Wishlist
              </button>
            </article>
          ))}
        </div>
      )}
    </SectionFrame>
  );
}

function PaymentsSection() {
  const { data: payments, loading } = useAccountData<PaymentRecord[]>(
    ProjectApiList.accountPayments,
    []
  );
  return (
    <SectionFrame title="Payments" description="Payment records for your orders.">
      {loading ? <LoadingState /> : payments.length === 0 ? <ErrorState /> : (
        <div className="space-y-3">
          {payments.map((payment) => (
            <article key={payment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#eadbd5] bg-white p-5">
              <div>
                <p className="font-semibold">Order {payment.order?.order_number ?? `#${payment.order_id}`}</p>
                <p className="mt-1 text-xs text-[#89736c]">
                  {payment.method ?? payment.gateway ?? "Payment"} · {new Date(payment.created_at).toLocaleDateString("en-IN")}
                </p>
                {payment.gateway_payment_id && <p className="mt-1 break-all text-xs text-[#89736c]">Ref: {payment.gateway_payment_id}</p>}
              </div>
              <div className="text-right">
                <p className="font-bold">₹{Number(payment.amount).toLocaleString("en-IN")}</p>
                <span className="text-xs font-semibold capitalize text-[#9a1e2f]">{payment.status}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </SectionFrame>
  );
}

function CouponsSection() {
  const { data: coupons, loading } = useAccountData<Coupon[]>(
    ProjectApiList.accountCoupons,
    []
  );

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Coupon code copied.");
    } catch (error) {
      console.error("Could not copy coupon code:", error);
      toast.error("Coupon code copy nahi ho saka.");
    }
  };

  return (
    <SectionFrame title="Coupons & Offers" description="Active offers available for your next order.">
      {loading ? <LoadingState /> : coupons.length === 0 ? <ErrorState /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {coupons.map((coupon) => (
            <article key={coupon.id} className="rounded-2xl border border-dashed border-[#c89a8d] bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-serif text-xl font-semibold">{coupon.title}</p>
                  <p className="mt-1 text-sm text-[#6e5953]">
                    {coupon.discount_type === "percentage"
                      ? `${Number(coupon.discount_value)}% off`
                      : `₹${Number(coupon.discount_value).toLocaleString("en-IN")} off`}
                    {Number(coupon.minimum_order_amount) > 0
                      ? ` on orders over ₹${Number(coupon.minimum_order_amount).toLocaleString("en-IN")}`
                      : ""}
                  </p>
                </div>
                <span className="rounded-full bg-[#f8e9e5] px-3 py-1 text-xs font-bold text-[#9a1e2f]">
                  {coupon.code}
                </span>
              </div>
              {coupon.description && <p className="mt-3 text-sm text-[#89736c]">{coupon.description}</p>}
              {coupon.expires_at && <p className="mt-3 text-xs text-[#89736c]">Expires {new Date(coupon.expires_at).toLocaleDateString("en-IN")}</p>}
              <button
                type="button"
                onClick={() => copyCode(coupon.code)}
                className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#e6d7d1] px-4 py-2 text-xs font-semibold"
              >
                <Copy size={14} /> Copy code
              </button>
            </article>
          ))}
        </div>
      )}
    </SectionFrame>
  );
}

function ReviewsSection() {
  const { data: reviews, loading, reload } = useAccountData<Review[]>(
    ProjectApiList.accountReviews,
    []
  );
  const { data: orders } = useAccountData<OrderForAccount[]>(ProjectApiList.myOrders, []);
  const [saving, setSaving] = useState(false);
  const eligibleProducts = orders
    .filter((order) => order.status.toLowerCase() === "delivered")
    .flatMap((order) =>
      (order.items ?? []).map((item) => ({
        order_id: order.id,
        order_number: order.order_number,
        product_id: item.product_id,
        product_name: item.product_name,
      }))
    );

  const saveReview = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const selectedProduct = String(form.get("product"));
    const [orderId, productId] = selectedProduct.split(":").map(Number);
    setSaving(true);
    try {
      await axiosInstance.post(ProjectApiList.accountReviews, {
        order_id: orderId,
        product_id: productId,
        rating: Number(form.get("rating")),
        comment: form.get("comment"),
      });
      formElement.reset();
      toast.success("Review saved.");
      await reload();
    } catch (error) {
      console.error("Could not save review:", error);
      toast.error("Review save nahi ho saka.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionFrame title="My Reviews" description="Review products from your delivered orders.">
      <form onSubmit={saveReview} className="mb-6 grid gap-3 rounded-2xl border border-[#eadbd5] bg-white p-5 sm:grid-cols-2">
        <label className="text-sm font-semibold">
          Delivered product
          <select name="product" required className="mt-1.5 w-full rounded-xl border border-[#e6d7d1] bg-white px-3 py-3 font-normal">
            <option value="">Select a product</option>
            {eligibleProducts.map((item, index) => (
              <option key={`${item.order_id}-${item.product_id}-${index}`} value={`${item.order_id}:${item.product_id}`}>
                {item.product_name} · Order {item.order_number}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Rating
          <select name="rating" required className="mt-1.5 w-full rounded-xl border border-[#e6d7d1] bg-white px-3 py-3 font-normal">
            {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} star{rating === 1 ? "" : "s"}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Comment
          <textarea name="comment" rows={2} className="mt-1.5 w-full rounded-xl border border-[#e6d7d1] px-3 py-2.5 font-normal" />
        </label>
        <button
          type="submit"
          disabled={saving || eligibleProducts.length === 0}
          className="rounded-full bg-[#9a1e2f] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2 sm:justify-self-start"
        >
          {saving ? "Saving..." : "Submit Review"}
        </button>
      </form>

      {loading ? <LoadingState /> : reviews.length === 0 ? <ErrorState /> : (
        <div className="space-y-3">
          {reviews.map((review) => (
            <article key={review.id} className="rounded-2xl border border-[#eadbd5] bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold">{review.product_name}</p>
                <span className="inline-flex items-center gap-1 text-sm font-bold text-amber-600">
                  <Star size={15} className="fill-current" /> {review.rating}/5
                </span>
              </div>
              {review.comment && <p className="mt-2 text-sm text-[#6e5953]">{review.comment}</p>}
            </article>
          ))}
        </div>
      )}
    </SectionFrame>
  );
}

function NotificationsSection() {
  const { data: notifications, loading } = useAccountData<AccountNotification[]>(
    ProjectApiList.accountNotifications,
    []
  );
  return (
    <SectionFrame title="Notifications" description="Updates about your recent orders and payments.">
      {loading ? <LoadingState /> : notifications.length === 0 ? <ErrorState /> : (
        <div className="space-y-3">
          {notifications.map((notification) => (
            <article key={notification.id} className="rounded-2xl border border-[#eadbd5] bg-white p-5">
              <p className="font-semibold">{notification.title}</p>
              <p className="mt-1 text-sm capitalize text-[#6e5953]">{notification.message}</p>
              <p className="mt-2 text-xs text-[#89736c]">{new Date(notification.created_at).toLocaleString("en-IN")}</p>
            </article>
          ))}
        </div>
      )}
    </SectionFrame>
  );
}

function SupportSection() {
  const { data: tickets, loading, reload } = useAccountData<SupportTicket[]>(
    ProjectApiList.accountSupport,
    []
  );
  const { data: orders } = useAccountData<OrderForAccount[]>(ProjectApiList.myOrders, []);
  const [saving, setSaving] = useState(false);

  const submitTicket = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const orderId = form.get("order_id");
    setSaving(true);
    try {
      await axiosInstance.post(ProjectApiList.accountSupport, {
        order_id: orderId ? Number(orderId) : null,
        subject: form.get("subject"),
        message: form.get("message"),
      });
      formElement.reset();
      toast.success("Support request submitted.");
      await reload();
    } catch (error) {
      console.error("Could not submit support request:", error);
      toast.error("Support request submit nahi ho saki.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionFrame title="Help & Support" description="Send a support request and follow its status.">
      <form onSubmit={submitTicket} className="mb-6 max-w-2xl space-y-3 rounded-2xl border border-[#eadbd5] bg-white p-5">
        <label className="block text-sm font-semibold">
          Related order (optional)
          <select name="order_id" className="mt-1.5 w-full rounded-xl border border-[#e6d7d1] bg-white px-3 py-3 font-normal">
            <option value="">Not related to a specific order</option>
            {orders.map((order) => <option key={order.id} value={order.id}>{order.order_number}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Subject
          <input name="subject" required maxLength={180} className="mt-1.5 w-full rounded-xl border border-[#e6d7d1] px-4 py-3 font-normal" />
        </label>
        <label className="block text-sm font-semibold">
          Message
          <textarea name="message" required maxLength={5000} rows={4} className="mt-1.5 w-full rounded-xl border border-[#e6d7d1] px-4 py-3 font-normal" />
        </label>
        <button type="submit" disabled={saving} className="rounded-full bg-[#9a1e2f] px-6 py-3 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? "Sending..." : "Send Request"}
        </button>
      </form>
      {loading ? <LoadingState /> : tickets.length === 0 ? <ErrorState /> : (
        <div className="space-y-3">
          {tickets.map((ticket) => (
            <article key={ticket.id} className="rounded-2xl border border-[#eadbd5] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{ticket.subject}</p>
                <span className="rounded-full bg-[#f8e9e5] px-3 py-1 text-xs font-semibold capitalize text-[#9a1e2f]">
                  {ticket.status.replace(/_/g, " ")}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-[#6e5953]">{ticket.message}</p>
              {ticket.order_id && (
                <Link href="/account/orders" className="mt-2 inline-block text-xs font-semibold text-[#9a1e2f]">
                  Related order #{ticket.order_id}
                </Link>
              )}
            </article>
          ))}
        </div>
      )}
    </SectionFrame>
  );
}

const sectionComponents: Record<string, () => React.JSX.Element> = {
  profile: ProfileSection,
  addresses: AddressSection,
  wishlist: WishlistSection,
  payments: PaymentsSection,
  coupons: CouponsSection,
  reviews: ReviewsSection,
  notifications: NotificationsSection,
  support: SupportSection,
};

export default function AccountSectionPage({ section }: { section: string }) {
  const Section = sectionComponents[section];
  if (!Section) {
    return (
      <SectionFrame title="Page not found" description="This account section does not exist.">
        <Link href="/account" className="font-semibold text-[#9a1e2f]">Return to My Account</Link>
      </SectionFrame>
    );
  }
  return <Section />;
}
