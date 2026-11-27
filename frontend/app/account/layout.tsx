import type { Metadata } from "next";

import AccountSidebar from "@/components/account/AccountSidebar";

export const metadata: Metadata = {
  title: "Cake House Motera",
  description: "Fresh cakes, pastries and custom celebration cakes.",
};

export default function AccountLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-7">
        <AccountSidebar />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
