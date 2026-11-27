"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

import {
  CakeSlice,
  ChevronDown,
  Menu,
  ShoppingBag,
  X,
  Package,
  Heart,
  MapPin,
  MessageCircle,
  LogOut,
  User,
} from "lucide-react";

/* =====================================================
   GUEST CART SESSION
===================================================== */

const GUEST_SESSION_KEY = "alibros-guest-session-id";

/* =====================================================
   TYPES
===================================================== */

type CartResponse = {
  cart?: {
    items?: Array<{ quantity?: number }>;
  };
  items?: Array<{ quantity?: number }>;
  total_items?: number;
};

type LoggedInUser = {
  id?: number;
  name?: string;
  email?: string;
  role?: string;
};

/* =====================================================
   MENU CATEGORIES
===================================================== */

const menuCategories = [
  { name: "All Products", href: "/menu" },
  { name: "Cakes", href: "/menu?category=cakes" },
  { name: "Cupcakes", href: "/menu?category=cupcakes" },
  { name: "Pastries", href: "/menu?category=pastries" },
  { name: "Cookies", href: "/menu?category=cookies" },
  { name: "Breads", href: "/menu?category=breads" },
];

function getCartHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const sessionId = localStorage.getItem(GUEST_SESSION_KEY);
  const token =
    localStorage.getItem("token") || localStorage.getItem("user_token");

  if (sessionId) {
    headers["X-Session-Id"] = sessionId;
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

/* =====================================================
   NAVBAR
===================================================== */

export default function Navbar() {
  const pathname = usePathname();

  /* STATES */

  const [menuOpen, setMenuOpen] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [mobileMenuDropdown, setMobileMenuDropdown] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileAccountOpen, setMobileAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  /* AUTH STATES */

  const [loggedInUser, setLoggedInUser] =
    useState<LoggedInUser | null>(null);

  const [authReady, setAuthReady] = useState(false);

  /* ===================================================
     CART COUNT
  =================================================== */

  const updateCartCount = useCallback(async () => {
    try {
      const sessionId = localStorage.getItem(GUEST_SESSION_KEY);
      const token =
        localStorage.getItem("token") || localStorage.getItem("user_token");

      if (!sessionId && !token) {
        setCartCount(0);
        return;
      }

      const response = await axiosInstance.get<CartResponse>(
        ProjectApiList.cartGet,
        { headers: getCartHeaders() }
      );
      const data = response.data;
      const items = data.cart?.items ?? data.items ?? [];
      const totalQuantity =
        typeof data.total_items === "number"
          ? data.total_items
          : Array.isArray(items)
          ? items.reduce(
              (total, item) => total + (Number(item.quantity) || 1),
              0
            )
          : 0;

      setCartCount(Math.max(0, totalQuantity));
    } catch (error) {
      console.error("Navbar cart count error:", error);
      setCartCount(0);
    }
  }, []);

  /* ===================================================
     CART LISTENERS
  =================================================== */

  useEffect(() => {
    void updateCartCount();

    const handleCartUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{ count?: number }>;
      if (typeof customEvent.detail?.count === "number") {
        setCartCount(Math.max(0, customEvent.detail.count));
      } else {
        void updateCartCount();
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === GUEST_SESSION_KEY ||
        event.key === "token" ||
        event.key === "user_token"
      ) {
        void updateCartCount();
      }
    };

    window.addEventListener("cart-updated", handleCartUpdated);
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("cart-updated", handleCartUpdated);
      window.removeEventListener("storage", handleStorage);
    };
  }, [updateCartCount]);

  /* ===================================================
     AUTH / USER CHECK
  =================================================== */

  useEffect(() => {
    const loadUser = () => {
      const token = localStorage.getItem("token");
      const storedUser = localStorage.getItem("user");

      if (!token || !storedUser) {
        setLoggedInUser(null);
        setAuthReady(true);
        return;
      }

      try {
        const parsedUser = JSON.parse(storedUser);
        setLoggedInUser(parsedUser);
      } catch (error) {
        console.error("Navbar user parse error:", error);
        setLoggedInUser(null);
      }

      setAuthReady(true);
    };

    loadUser();

    window.addEventListener("auth-updated", loadUser);
    window.addEventListener("storage", loadUser);

    return () => {
      window.removeEventListener("auth-updated", loadUser);
      window.removeEventListener("storage", loadUser);
    };
  }, []);

  /* ===================================================
     LOGOUT
  =================================================== */

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("user_token");

    setLoggedInUser(null);
    setAccountOpen(false);
    setMobileAccountOpen(false);
    setMenuOpen(false);

    toast.success("Logged out successfully!");

    window.location.href = "/";
  };

  /* ===================================================
     SCROLL EFFECT
  =================================================== */

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 15);
    };

    handleScroll();

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  /* ===================================================
     ROUTE CHANGE
  =================================================== */

  useEffect(() => {
    setMenuOpen(false);
    setMobileMenuDropdown(false);
    setDesktopMenuOpen(false);
    setAccountOpen(false);
    setMobileAccountOpen(false);

    updateCartCount();
  }, [pathname, updateCartCount]);

  /* ===================================================
     MOBILE BODY SCROLL
  =================================================== */

  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  /* ===================================================
     ACTIVE LINK
  =================================================== */

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";

    return pathname.startsWith(href.split("?")[0]);
  };

  const displayName = loggedInUser?.name || "My Account";
  const avatarLetter = displayName.charAt(0).toUpperCase();

  /* ===================================================
     RETURN
  =================================================== */

  return (
    <>
      {/* =================================================
          MAIN NAVBAR
      ================================================== */}

      <header
        className={`sticky top-0 z-50 w-full border-b transition-all duration-300 ${
          scrolled
            ? "border-[#eadbd5] bg-[#fffaf7]/95 shadow-[0_5px_25px_rgba(67,32,27,0.06)] backdrop-blur-xl"
            : "border-[#eadbd5]/70 bg-[#fffaf7]"
        }`}
      >
        <div className="mx-auto flex h-[76px] max-w-[1500px] items-center justify-between px-4 sm:px-6 lg:h-[82px] lg:px-8 xl:px-10">

          {/* LOGO */}

          <Link
            href="/"
            className="group flex shrink-0 items-center gap-2.5"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#9a1e2f] text-white transition-transform duration-300 group-hover:-rotate-6">
              <CakeSlice size={18} strokeWidth={1.7} />
            </div>

            <div>
              <h1 className="font-serif text-[22px] font-semibold leading-none tracking-[-0.3px] text-[#30211d] sm:text-[24px]">
                ALIBROS
              </h1>

              <p className="mt-1 text-[7px] font-bold uppercase tracking-[3.5px] text-[#9a1e2f]">
                Bakery
              </p>
            </div>
          </Link>

          {/* DESKTOP NAVIGATION */}

          <nav className="hidden items-center gap-1 lg:flex">
            <DesktopLink href="/" active={isActive("/")}>
              Home
            </DesktopLink>

            <DesktopLink href="/about" active={isActive("/about")}>
              About
            </DesktopLink>

            {/* MENU DROPDOWN */}

            <div
              className="relative"
              onMouseEnter={() => setDesktopMenuOpen(true)}
              onMouseLeave={() => setDesktopMenuOpen(false)}
            >
              <div
                className={`flex items-center rounded-full text-[13px] font-medium transition-colors duration-300 ${
                  isActive("/menu")
                    ? "bg-[#F5E9E5] text-[#9a1e2f]"
                    : "text-[#594641] hover:bg-[#F5E9E5] hover:text-[#9a1e2f]"
                }`}
              >
                <Link
                  href="/menu"
                  onClick={() => setDesktopMenuOpen(false)}
                  className="py-2.5 pl-4 pr-1"
                >
                  Menu
                </Link>

                <button
                  type="button"
                  aria-label="Toggle menu categories"
                  aria-expanded={desktopMenuOpen}
                  onClick={() => setDesktopMenuOpen((prev) => !prev)}
                  className="py-2.5 pl-1 pr-4"
                >
                  <ChevronDown
                    size={13}
                    strokeWidth={1.8}
                    className={`transition-transform duration-300 ${
                      desktopMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
              </div>

              <AnimatePresence>
                {desktopMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.98 }}
                    transition={{ duration: 0.18 }}
                    className="absolute left-1/2 top-full z-50 w-[220px] -translate-x-1/2 pt-3"
                  >
                    <div className="overflow-hidden rounded-[20px] border border-[#eadbd5] bg-white p-2 shadow-[0_18px_50px_rgba(60,30,25,0.12)]">
                      {menuCategories.map((item) => (
                        <Link
                          key={item.name}
                          href={item.href}
                          onClick={() => setDesktopMenuOpen(false)}
                          className="flex items-center justify-between rounded-[13px] px-4 py-3 text-[12px] font-medium text-[#594641] transition-colors duration-200 hover:bg-[#F5E9E5] hover:text-[#9a1e2f]"
                        >
                          {item.name}
                          <span className="text-[13px]">→</span>
                        </Link>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <DesktopLink
              href="/custom-cakes"
              active={isActive("/custom-cakes")}
            >
              Custom Cakes
            </DesktopLink>

            <DesktopLink href="/contact" active={isActive("/contact")}>
              Contact
            </DesktopLink>
          </nav>

          {/* =================================================
              DESKTOP AUTH / ACCOUNT
          ================================================== */}

          <div className="hidden lg:block">
            {authReady && (
              loggedInUser ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAccountOpen((prev) => !prev)}
                    className="flex items-center gap-2.5 rounded-full border border-[#eadbd5] bg-white px-3 py-2 transition hover:bg-[#F5E9E5]"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#9a1e2f] text-sm font-bold text-white">
                      {avatarLetter}
                    </div>

                    <div className="max-w-[130px] text-left">
                      <p className="truncate text-xs font-semibold text-[#30211d]">
                        {displayName}
                      </p>
                      <p className="text-[10px] text-[#9a1e2f]">
                        My Account
                      </p>
                    </div>

                    <ChevronDown
                      size={15}
                      className={`transition-transform ${
                        accountOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  <AnimatePresence>
                    {accountOpen && (
                      <>
                        <button
                          type="button"
                          aria-label="Close account menu"
                          onClick={() => setAccountOpen(false)}
                          className="fixed inset-0 z-[55] cursor-default"
                        />

                        <motion.div
                          initial={{ opacity: 0, y: 10, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 10, scale: 0.98 }}
                          transition={{ duration: 0.2 }}
                          className="absolute right-0 top-full z-[60] mt-3 w-[250px] overflow-hidden rounded-2xl border border-[#eadbd5] bg-white shadow-[0_20px_60px_rgba(50,25,20,0.15)]"
                        >
                          <div className="flex items-center gap-2.5 bg-[#fcebed] px-3.5 py-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#9a1e2f] text-sm font-bold text-white">
                              {avatarLetter}
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[#30211d]">
                                Hey {loggedInUser.name || "User"}!
                              </p>
                              <p className="truncate text-[11px] text-[#75625c]">
                                {loggedInUser.email || ""}
                              </p>
                            </div>
                          </div>

                          <div className="divide-y divide-[#f0ecea]">
                            <AccountMenuLink
                              icon={<User size={17} />}
                              label="My Account"
                              href="/account"
                              onClick={() => setAccountOpen(false)}
                            />

                            <AccountMenuLink
                              icon={<Package size={17} />}
                              label="My Orders"
                              href="/account/orders"
                              onClick={() => setAccountOpen(false)}
                            />

                            <AccountMenuLink
                              icon={<Heart size={17} />}
                              label="My Favourites"
                              href="/account/wishlist"
                              onClick={() => setAccountOpen(false)}
                            />

                            <AccountMenuLink
                              icon={<MapPin size={17} />}
                              label="Manage Address"
                              href="/account/addresses"
                              onClick={() => setAccountOpen(false)}
                            />

                            <a
                              href="https://wa.me/"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-3 px-4 py-3 text-xs font-medium text-[#403633] transition hover:bg-[#f5e9e5] hover:text-[#9a1e2f]"
                            >
                              <MessageCircle size={17} />
                              WhatsApp
                            </a>
                          </div>

                          <div className="border-t border-[#eee2dd] p-1.5">
                            <button
                              type="button"
                              onClick={handleLogout}
                              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
                            >
                              <LogOut size={16} />
                              Logout
                            </button>
                          </div>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    href="/auth/login"
                    className="rounded-full border border-[#eadbd5] bg-white px-5 py-2.5 text-[13px] font-medium text-[#594641] transition hover:bg-[#F5E9E5]"
                  >
                    Login
                  </Link>

                  <Link
                    href="/auth/register"
                    className="rounded-full bg-[#9a1e2f] px-5 py-2.5 text-[13px] font-medium text-white transition hover:bg-[#7d1725]"
                  >
                    Register
                  </Link>
                </div>
              )
            )}
          </div>

          {/* RIGHT ACTIONS */}

          <div className="flex items-center gap-2">
            {/* MOBILE MY ACCOUNT ICON + COMPACT DROPDOWN */}

            {authReady && (
              <div className="relative lg:hidden">
                {loggedInUser ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setMobileAccountOpen((prev) => !prev)}
                      aria-label="My Account"
                      aria-expanded={mobileAccountOpen}
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-[#eadbd5] bg-white text-[#493630] transition-colors duration-300 hover:border-[#9a1e2f] hover:text-[#9a1e2f]"
                    >
                      <User size={18} strokeWidth={1.7} />
                    </button>

                    <AnimatePresence>
                      {mobileAccountOpen && (
                        <>
                          <button
                            type="button"
                            aria-label="Close mobile account menu"
                            onClick={() => setMobileAccountOpen(false)}
                            className="fixed inset-0 z-[55] cursor-default"
                          />

                          <motion.div
                            initial={{ opacity: 0, y: 8, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 8, scale: 0.98 }}
                            transition={{ duration: 0.18 }}
                            className="absolute  -right-10 top-full z-[60]  mt-2.5 w-[235px] overflow-hidden rounded-2xl border border-[#eadbd5] bg-white shadow-[0_18px_45px_rgba(50,25,20,0.15)]"
                          >
                            <div className="flex items-center gap-2 bg-[#fcebed] px-3 py-2.5">
                              <div className="flex h-8 w-8  shrink-0 items-center justify-center rounded-full bg-[#9a1e2f] text-xs font-bold text-white">
                                {avatarLetter}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-[#30211d]">
                                  {loggedInUser.name || "My Account"}
                                </p>
                                <p className="truncate text-[10px] text-[#75625c]">
                                  {loggedInUser.email || ""}
                                </p>
                              </div>
                            </div>

                            <div className="divide-y divide-[#f0ecea]">
                              <AccountMenuLink
                                icon={<User size={16} />}
                                label="My Account"
                                href="/account"
                                onClick={() => setMobileAccountOpen(false)}
                              />
                              <AccountMenuLink
                                icon={<Package size={16} />}
                                label="My Orders"
                                href="/account/orders"
                                onClick={() => setMobileAccountOpen(false)}
                              />
                              <AccountMenuLink
                                icon={<Heart size={16} />}
                                label="My Favourites"
                                href="/account/wishlist"
                                onClick={() => setMobileAccountOpen(false)}
                              />
                              <AccountMenuLink
                                icon={<MapPin size={16} />}
                                label="Manage Address"
                                href="/account/addresses"
                                onClick={() => setMobileAccountOpen(false)}
                              />
                            </div>

                            <div className="border-t border-[#eee2dd] p-1.5">
                              <button
                                type="button"
                                onClick={handleLogout}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50"
                              >
                                <LogOut size={15} />
                                Logout
                              </button>
                            </div>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>
                  </>
                ) : (
                  <Link
                    href="/auth/login"
                    aria-label="My Account Login"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[#eadbd5] bg-white text-[#493630] transition-colors duration-300 hover:border-[#9a1e2f] hover:text-[#9a1e2f]"
                  >
                    <User size={18} strokeWidth={1.7} />
                  </Link>
                )}
              </div>
            )}

            {/* CART */}

            <Link
              href="/cart"
              aria-label={`Shopping cart with ${cartCount} items`}
              className="group relative flex h-11 w-11 items-center justify-center rounded-full border border-[#eadbd5] bg-white text-[#493630] transition-all duration-300 hover:border-[#9a1e2f] hover:bg-[#9a1e2f] hover:text-white"
            >
              <ShoppingBag size={18} strokeWidth={1.7} />

              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-[20px] min-w-[20px] items-center justify-center rounded-full border-2 border-[#fffaf7] bg-[#9a1e2f] px-1 text-[8px] font-bold text-white group-hover:border-[#9a1e2f] group-hover:bg-white group-hover:text-[#9a1e2f]">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </Link>

            {/* MOBILE MENU BUTTON */}

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#eadbd5] bg-white text-[#493630] transition-colors duration-300 hover:border-[#9a1e2f] hover:text-[#9a1e2f] lg:hidden"
            >
              <Menu size={19} strokeWidth={1.7} />
            </button>
          </div>
        </div>
      </header>

      {/* =================================================
          MOBILE DRAWER (ONLY NAVIGATION LINKS & CART)
      ================================================== */}

      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Close menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
              className="fixed inset-0 z-[60] bg-black/35 backdrop-blur-[2px] lg:hidden"
            />

            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="fixed bottom-0 right-0 top-0 z-[70] flex w-[88%] max-w-[380px] flex-col bg-[#fffaf7] shadow-[-15px_0_50px_rgba(50,25,20,0.15)] lg:hidden"
            >
              {/* MOBILE HEADER */}

              <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-[#eadbd5] px-5">
                <Link
                  href="/"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#9a1e2f] text-white">
                    <CakeSlice size={16} strokeWidth={1.7} />
                  </div>

                  <div>
                    <h2 className="font-serif text-[20px] font-semibold leading-none text-[#30211d]">
                      ALIBROS
                    </h2>
                    <p className="mt-1 text-[6px] font-bold uppercase tracking-[3px] text-[#9a1e2f]">
                      Bakery
                    </p>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#eadbd5] bg-white text-[#493630] transition-colors hover:border-[#9a1e2f] hover:text-[#9a1e2f]"
                >
                  <X size={18} strokeWidth={1.7} />
                </button>
              </div>

              {/* MOBILE LINKS */}

              <div className="flex-1 overflow-y-auto px-4 py-5">
                <MobileLink
                  href="/"
                  active={isActive("/")}
                  onClick={() => setMenuOpen(false)}
                >
                  Home
                </MobileLink>

                <MobileLink
                  href="/about"
                  active={isActive("/about")}
                  onClick={() => setMenuOpen(false)}
                >
                  About
                </MobileLink>

                {/* MOBILE MENU DROPDOWN */}

                <div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuDropdown((prev) => !prev)}
                    className={`flex w-full items-center justify-between rounded-xl px-4 py-3.5 text-[14px] font-medium transition-colors ${
                      isActive("/menu")
                        ? "bg-[#F5E9E5] text-[#9a1e2f]"
                        : "text-[#403633] hover:bg-[#F5E9E5] hover:text-[#9a1e2f]"
                    }`}
                  >
                    Menu

                    <ChevronDown
                      size={16}
                      className={`transition-transform duration-300 ${
                        mobileMenuDropdown ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  <AnimatePresence>
                    {mobileMenuDropdown && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="ml-4  mt-1 space-y-1 border-l border-[#eadbd5] py-2 pl-3">
                          {menuCategories.map((item) => (
                            <Link
                              key={item.name}
                              href={item.href}
                              onClick={() => setMenuOpen(false)}
                              className="block rounded-lg px-3 py-2.5 text-[12px] font-medium text-[#75625c] transition-colors hover:bg-[#F5E9E5] hover:text-[#9a1e2f]"
                            >
                              {item.name}
                            </Link>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <MobileLink
                  href="/custom-cakes"
                  active={isActive("/custom-cakes")}
                  onClick={() => setMenuOpen(false)}
                >
                  Custom Cakes
                </MobileLink>

                <MobileLink
                  href="/contact"
                  active={isActive("/contact")}
                  onClick={() => setMenuOpen(false)}
                >
                  Contact
                </MobileLink>

                {/* DIVIDER */}

                <div className="my-3 h-px bg-[#eee2dd]" />

                {/* MY CART */}

                <Link
                  href="/cart"
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center justify-between rounded-xl px-4 py-3.5 text-[14px] font-medium transition-colors ${
                    pathname === "/cart"
                      ? "bg-[#F5E9E5] text-[#9a1e2f]"
                      : "text-[#403633] hover:bg-[#F5E9E5] hover:text-[#9a1e2f]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <ShoppingBag size={17} strokeWidth={1.7} />
                    My Cart
                  </span>

                  {cartCount > 0 && (
                    <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-[#f8e8e9] px-2 text-[10px] font-bold text-[#8f1728]">
                      {cartCount > 99 ? "99+" : cartCount}
                    </span>
                  )}
                </Link>
              </div>

              {/* MOBILE BOTTOM */}

              <div className="shrink-0 border-t border-[#eadbd5] bg-[#F5E9E5]/50 px-5 py-4">
                <p className="text-center text-[10px] leading-5 text-[#8a7771]">
                  Freshly baked with care at Alibros Bakery.
                </p>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

/* =====================================================
   ACCOUNT MENU LINK
===================================================== */

function AccountMenuLink({
  icon,
  label,
  href,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  href: string;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-3 px-4 py-3 text-xs font-medium text-[#403633] transition hover:bg-[#f5e9e5] hover:text-[#9a1e2f]"
    >
      <span className="shrink-0">{icon}</span>
      <span>{label}</span>
    </Link>
  );
}

/* =====================================================
   DESKTOP LINK
===================================================== */

function DesktopLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`rounded-full px-4 py-2.5 text-[13px] font-medium transition-colors duration-300 ${
        active
          ? "bg-[#F5E9E5] text-[#9a1e2f]"
          : "text-[#594641] hover:bg-[#F5E9E5] hover:text-[#9a1e2f]"
      }`}
    >
      {children}
    </Link>
  );
}

/* =====================================================
   MOBILE LINK
===================================================== */

function MobileLink({
  href,
  active,
  onClick,
  children,
}: {
  href: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`block rounded-xl px-4 py-3.5 text-[14px] font-medium transition-colors ${
        active
          ? "bg-[#F5E9E5] text-[#9a1e2f]"
          : "text-[#403633] hover:bg-[#F5E9E5] hover:text-[#9a1e2f]"
      }`}
    >
      {children}
    </Link>
  );
}