"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import Sidebar from "@/components/inventory/Sidebar";
import Navbar from "@/components/inventory/Navbar";
import { getToken, getUser } from "@/app/api/axiosInstance";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;

    Promise.resolve().then(() => {
      if (!active) return;

      const user = getUser() as { role?: string } | null;
      const role = String(user?.role || "").trim().toLowerCase();

      if (role === "manager") {
        setAuthorized(true);
        return;
      }

      setAuthorized(false);
      if (!getToken()) {
        router.replace("/auth/login?redirect=/inventory");
      } else if (role === "user") {
        router.replace("/menu");
      } else {
        router.replace("/");
      }
    });

    return () => {
      active = false;
    };
  }, [router]);

  if (!authorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-orange-50/30">
        <div className="flex items-center gap-3 rounded-xl border border-orange-100 bg-white px-5 py-4 text-sm text-gray-600 shadow-sm">
          <LoaderCircle size={18} className="animate-spin text-orange-600" />
          Checking inventory access...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-orange-50/30">
      {/* Sidebar Component */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Content Wrapper */}
      <div className="min-h-screen lg:ml-64">
        <Navbar onMenuClick={() => setSidebarOpen(true)} />

        <main className="p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}