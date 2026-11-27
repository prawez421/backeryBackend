"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  CircleHelp,
  CreditCard,
  Heart,
  MapPin,
  Menu,
  Package,
  Star,
  TicketPercent,
  UserRound,
  X,
  LogOut,
} from "lucide-react";
import { toast } from "sonner";

import axiosInstance, { removeAuth } from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

const orderLinks = [
  { label: "All Orders", href: "/account/orders?status=all" },
  { label: "Pending", href: "/account/orders?status=pending" },
  { label: "Preparing", href: "/account/orders?status=preparing" },
  { label: "Out for Delivery", href: "/account/orders?status=out_for_delivery" },
  { label: "Delivered", href: "/account/orders?status=delivered" },
];

const accountLinks = [
  { label: "My Profile", href: "/account/profile", icon: UserRound },
  { label: "My Addresses", href: "/account/addresses", icon: MapPin },
  { label: "Wishlist", href: "/account/wishlist", icon: Heart },
  { label: "Payments", href: "/account/payments", icon: CreditCard },
  { label: "Coupons & Offers", href: "/account/coupons", icon: TicketPercent },
  { label: "My Reviews", href: "/account/reviews", icon: Star },
  { label: "Notifications", href: "/account/notifications", icon: Bell },
  { label: "Help & Support", href: "/account/support", icon: CircleHelp },
];

export default function AccountSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [ordersExpanded, setOrdersExpanded] = useState(true);
  const [activeOrderStatus, setActiveOrderStatus] = useState("all");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const closeMobile = () => setMobileOpen(false);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      await axiosInstance.post(ProjectApiList.logout);
      removeAuth();
      if (typeof window !== "undefined") {
        localStorage.removeItem("user_token");
      }
      toast.success("You have been logged out.");
      router.replace("/auth/login");
    } catch (error) {
      console.error("Account logout failed:", error);
      toast.error("Logout nahi ho saka. Dobara try karein.");
    } finally {
      setLoggingOut(false);
    }
  };

  const navigation = (
    <nav className="space-y-1">
      <Link
        href="/account"
        onClick={closeMobile}
        className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold ${
          pathname === "/account"
            ? "bg-[#f8e9e5] text-[#9a1e2f]"
            : "text-[#51413c] hover:bg-[#fcf4f1]"
        }`}
      >
        <UserRound size={18} />
        My Account
      </Link>

      <div>
        <button
          type="button"
          onClick={() => setOrdersExpanded((expanded) => !expanded)}
          aria-expanded={ordersExpanded}
          className={`flex w-full items-center justify-between rounded-xl px-3 py-3 text-sm font-semibold ${
            pathname.startsWith("/account/orders")
              ? "bg-[#f8e9e5] text-[#9a1e2f]"
              : "text-[#51413c] hover:bg-[#fcf4f1]"
          }`}
        >
          <span className="flex items-center gap-3">
            <Package size={18} />
            My Orders
          </span>
          <ChevronDown
            size={16}
            className={ordersExpanded ? "rotate-180 transition-transform" : "transition-transform"}
          />
        </button>

        {ordersExpanded && (
          <div className="ml-5 mt-1 space-y-1 border-l border-[#eadbd5] pl-3">
            {orderLinks.map((item) => {
              const status = new URLSearchParams(item.href.split("?")[1]).get("status") || "all";
              const isActive = pathname === "/account/orders" && activeOrderStatus === status;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    setActiveOrderStatus(status);
                    closeMobile();
                  }}
                  className={`block rounded-lg px-3 py-2 text-xs font-medium ${
                    isActive
                      ? "bg-[#9a1e2f] text-white"
                      : "text-[#6b5b55] hover:bg-[#fcf4f1] hover:text-[#9a1e2f]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {accountLinks.map(({ label, href, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={closeMobile}
            className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${
              active
                ? "bg-[#f8e9e5] text-[#9a1e2f]"
                : "text-[#51413c] hover:bg-[#fcf4f1]"
            }`}
          >
            <Icon size={18} />
            {label}
          </Link>
        );
      })}

      <button
        type="button"
        onClick={handleLogout}
        disabled={loggingOut}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
      >
        <LogOut size={18} />
        {loggingOut ? "Logging out..." : "Logout"}
      </button>
    </nav>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="mb-4 inline-flex items-center gap-2 rounded-xl border border-[#eadbd5] bg-white px-4 py-2.5 text-sm font-semibold text-[#43332e] lg:hidden"
      >
        <Menu size={17} />
        My Account Menu
      </button>

      {mobileOpen && (
        <button
          type="button"
          aria-label="Close account menu"
          onClick={closeMobile}
          className="fixed inset-0 z-[70] bg-black/40 lg:hidden"
        />
      )}

      <aside
        className={`z-[80] w-[280px] shrink-0 rounded-2xl border border-[#eadbd5] bg-white p-3 shadow-sm lg:sticky lg:top-24 lg:block lg:h-fit lg:w-64 ${
          mobileOpen
            ? "fixed inset-y-0 left-0 overflow-y-auto rounded-none"
            : "hidden lg:block"
        }`}
      >
        <div className="mb-3 flex items-center justify-between border-b border-[#f0e3df] px-3 pb-3 pt-1">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[1.7px] text-[#9a1e2f]">
              Account Panel
            </p>
            <p className="mt-1 font-serif text-lg font-semibold text-[#30211d]">
              My Account
            </p>
          </div>
          <button
            type="button"
            aria-label="Close account menu"
            onClick={closeMobile}
            className="rounded-lg p-2 text-[#6b5b55] hover:bg-[#fcf4f1] lg:hidden"
          >
            <X size={18} />
          </button>
        </div>
        {navigation}
      </aside>
    </>
  );
}
