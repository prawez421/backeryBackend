"use client";

import type { ReactNode } from "react";

/* =====================================================
   PROPS
===================================================== */

type PriceRowProps = {
  label: string;
  value: number | string;
  subtitle?: string;

  // Use for negative values such as discounts.
  isDiscount?: boolean;

  // Highlight the grand total.
  isTotal?: boolean;

  // Display "Free" when the value is zero.
  showFree?: boolean;

  // Backend sync ke dauran loading state
  isLoading?: boolean;

  // Optional icon / extra text
  icon?: ReactNode;
};

/* =====================================================
   PRICE ROW
===================================================== */

export default function PriceRow({
  label,
  value,
  subtitle = "Final payable amount",
  isDiscount = false,
  isTotal = false,
  showFree = false,
  isLoading = false,
  icon,
}: PriceRowProps) {
  const numericValue = Number(value);
  const safeValue = Number.isFinite(numericValue) ? numericValue : 0;

  /* ===================================================
     FORMAT PRICE
  =================================================== */

  const formattedPrice = Math.abs(safeValue).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

  /* ===================================================
     VALUE TEXT
  =================================================== */

  const getValueText = () => {
    if (showFree && safeValue === 0) {
      return "Free";
    }

    if (isDiscount) {
      return `- ₹${formattedPrice}`;
    }

    return `₹${formattedPrice}`;
  };

  /* ===================================================
     GRAND TOTAL ROW
  =================================================== */

  if (isTotal) {
    return (
      <div
        className="
          flex
          items-center
          justify-between
          gap-4
          border-t
          border-[#e5d2cc]
          pt-5
        "
      >
        {/* LABEL */}

        <div>
          <p
            className="
              font-serif
              text-[19px]
              font-semibold
              text-[#30211d]

              sm:text-[20px]
            "
          >
            {label}
          </p>

          <p
            className="
              mt-1
              text-[10px]
              text-[#9a8780]
            "
          >
            {subtitle}
          </p>
        </div>

        {/* TOTAL */}

        {isLoading ? (
          <div className="h-7 w-24 animate-pulse rounded-lg bg-[#F5E9E5]" />
        ) : (
          <p
            className="
              font-serif
              text-[24px]
              font-semibold
              text-[#9a1e2f]

              sm:text-[27px]
            "
          >
            ₹{formattedPrice}
          </p>
        )}
      </div>
    );
  }

  /* ===================================================
     NORMAL PRICE ROW
  =================================================== */

  return (
    <div
      className="
        flex
        items-center
        justify-between
        gap-4
        py-2
      "
    >
      {/* LEFT */}

      <div
        className="
          flex
          items-center
          gap-2
        "
      >
        {icon && (
          <span
            className="
              flex
              h-7
              w-7
              items-center
              justify-center
              rounded-full
              bg-[#F5E9E5]
              text-[#9a1e2f]
            "
          >
            {icon}
          </span>
        )}

        <span
          className="
            text-[12px]
            font-medium
            text-[#75625c]

            sm:text-[13px]
          "
        >
          {label}
        </span>
      </div>

      {/* RIGHT */}

      {isLoading ? (
        <div className="h-4 w-16 animate-pulse rounded bg-[#F5E9E5]" />
      ) : (
        <span
          className={`
            text-[12px]
            font-semibold

            sm:text-[13px]

            ${
              isDiscount
                ? "text-[#2f8a59]"
                : showFree && safeValue === 0
                ? "text-[#2f8a59]"
                : "text-[#30211d]"
            }
          `}
        >
          {getValueText()}
        </span>
      )}
    </div>
  );
}