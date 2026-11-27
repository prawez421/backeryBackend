"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Bell, Heart, MapPin, Package, UserRound } from "lucide-react";
import { toast } from "sonner";

import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

type OrderSummary = {
  id: number;
  status: string;
  grand_total: number | string;
};

type AccountSummary = {
  name: string;
  email: string;
};

const cards = [
  { title: "My Profile", description: "Update your personal details", href: "/account/profile", icon: UserRound },
  { title: "My Addresses", description: "Manage delivery addresses", href: "/account/addresses", icon: MapPin },
  { title: "Wishlist", description: "Your saved bakery favourites", href: "/account/wishlist", icon: Heart },
  { title: "Notifications", description: "Recent order updates", href: "/account/notifications", icon: Bell },
];

export default function AccountHomePage() {
  const [profile, setProfile] = useState<AccountSummary | null>(null);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    Promise.all([
      axiosInstance.get(ProjectApiList.accountProfile),
      axiosInstance.get(ProjectApiList.myOrders),
    ])
      .then(([profileResponse, orderResponse]) => {
        if (!active) return;
        const orderData =
          orderResponse.data?.orders ??
          orderResponse.data?.data?.orders ??
          orderResponse.data?.data ??
          [];
        setProfile(profileResponse.data?.data ?? profileResponse.data);
        setOrders(Array.isArray(orderData) ? orderData : []);
      })
      .catch((error: unknown) => {
        console.error("Could not load account overview:", error);
        toast.error("Account overview load nahi ho saka.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const activeOrders = orders.filter(
    (order) => !["delivered", "cancelled", "canceled"].includes(order.status.toLowerCase())
  ).length;

  return (
    <main className="min-h-[65vh] bg-[#fffaf7] px-4 py-6 text-[#30211d] sm:px-6 lg:rounded-2xl lg:border lg:border-[#eadbd5] lg:px-8 lg:py-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[#eadbd5] pb-5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[2px] text-[#9a1e2f]">
            Customer Account
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">
            {profile?.name ? `Welcome, ${profile.name}` : "My Account"}
          </h1>
          {profile?.email && <p className="mt-1 text-sm text-[#89736c]">{profile.email}</p>}
        </div>
        <Link
          href="/account/orders"
          className="inline-flex items-center gap-2 rounded-full bg-[#9a1e2f] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#801827]"
        >
          View My Orders
          <ArrowRight size={15} />
        </Link>
      </div>

      <div className="mb-7 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#eadbd5] bg-white p-5">
          <div className="flex items-center gap-3 text-[#9a1e2f]">
            <Package size={20} />
            <p className="text-sm font-semibold text-[#6e5953]">Total Orders</p>
          </div>
          <p className="mt-2 text-3xl font-bold">{loading ? "—" : orders.length}</p>
        </div>
        <div className="rounded-2xl border border-[#eadbd5] bg-white p-5">
          <div className="flex items-center gap-3 text-[#9a1e2f]">
            <Package size={20} />
            <p className="text-sm font-semibold text-[#6e5953]">Active Orders</p>
          </div>
          <p className="mt-2 text-3xl font-bold">{loading ? "—" : activeOrders}</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {cards.map(({ title, description, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="group flex items-center justify-between rounded-2xl border border-[#eadbd5] bg-white p-5 transition hover:border-[#c89a8d] hover:shadow-sm"
          >
            <span className="flex items-center gap-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f8e9e5] text-[#9a1e2f]">
                <Icon size={20} />
              </span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="mt-1 block text-xs text-[#89736c]">{description}</span>
              </span>
            </span>
            <ArrowRight size={17} className="text-[#9a1e2f] transition group-hover:translate-x-1" />
          </Link>
        ))}
      </div>
    </main>
  );
}
