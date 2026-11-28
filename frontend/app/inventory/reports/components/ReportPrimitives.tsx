import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, RefreshCw } from "lucide-react";

export function formatReportMoney(value: unknown) {
  const amount = Number(value ?? 0);
  return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

export function formatReportDate(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function readReportRows<T>(response: unknown): T[] {
  if (!response || typeof response !== "object") return [];
  const body = response as Record<string, unknown>;
  let data = body.data;

  while (data && typeof data === "object" && !Array.isArray(data)) {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.data)) return record.data as T[];
    if (Array.isArray(record.orders)) return record.orders as T[];
    if (Array.isArray(record.purchases)) return record.purchases as T[];
    data = record.data;
  }

  if (Array.isArray(data)) return data as T[];
  if (Array.isArray(body.orders)) return body.orders as T[];
  if (Array.isArray(body.purchases)) return body.purchases as T[];
  return [];
}

export function ReportHeader({
  title,
  description,
  icon: Icon,
  loading,
  onRefresh,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <header className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-[#4a1f25] via-[#702530] to-[#9a1e2f] px-6 py-7 text-white shadow-lg shadow-[#6f2430]/10 sm:px-8">
      <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border-[34px] border-white/[0.06]" />
      <div className="relative flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            <Icon size={25} />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[2px] text-rose-100/80">
              Inventory reports
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
            <p className="mt-1 text-sm text-rose-100/75">{description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <Link
            href="/inventory"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#702530] transition hover:bg-rose-50"
          >
            <ArrowLeft size={15} />
            Inventory
          </Link>
        </div>
      </div>
    </header>
  );
}

export function ReportMetric({
  label,
  value,
  note,
  icon: Icon,
  tone = "burgundy",
}: {
  label: string;
  value: string | number;
  note: string;
  icon: LucideIcon;
  tone?: "burgundy" | "green" | "amber" | "blue" | "red";
}) {
  const tones = {
    burgundy: "bg-[#f7ece9] text-[#8d2736]",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    blue: "bg-blue-50 text-blue-700",
    red: "bg-red-50 text-red-700",
  };

  return (
    <div className="rounded-2xl border border-[#e9e3de] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#89736c]">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#30211d]">{value}</p>
          <p className="mt-1 text-[11px] text-[#a08f88]">{note}</p>
        </div>
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon size={19} />
        </span>
      </div>
    </div>
  );
}

export function ReportEmpty({
  loading,
  message = "No report data found",
}: {
  loading: boolean;
  message?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#e9e3de] bg-white px-5 py-14 text-center text-sm text-[#89736c]">
      {loading ? "Loading report..." : message}
    </div>
  );
}

export function dateMatchesRange(
  value: string | null | undefined,
  from: string,
  to: string
) {
  if (!from && !to) return true;
  if (!value) return false;
  const date = value.slice(0, 10);
  return (!from || date >= from) && (!to || date <= to);
}
