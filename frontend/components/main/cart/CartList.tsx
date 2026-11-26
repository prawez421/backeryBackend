"use client";

import { Trash2 } from "lucide-react";
import CartItem, { type CartProduct } from "./CartItem";

/* =====================================================
   PROPS
===================================================== */

type CartListProps = {
  items: CartProduct[];
  onIncrease: (id: number | string) => void | Promise<void>;
  onDecrease: (id: number | string) => void | Promise<void>;
  onRemove: (id: number | string) => void | Promise<void>;
  onClearCart?: () => void | Promise<void>;
  busyItemId?: number | string | null;
  clearingCart?: boolean;
};

/* =====================================================
   CART LIST
===================================================== */

export default function CartList({
  items,
  onIncrease,
  onDecrease,
  onRemove,
  onClearCart,
  busyItemId = null,
  clearingCart = false,
}: CartListProps) {
  return (
    <div className="w-full">
      {/* ===============================================
          TOP INFO
      ================================================ */}

      <div className="mb-4 hidden items-center justify-between rounded-[16px] border border-[#eadbd5] bg-[#F5E9E5] px-5 py-3 sm:flex">
        <p className="text-[11px] font-semibold uppercase tracking-[1.4px] text-[#6e5751]">
          Cart Items
        </p>

        <div className="flex items-center gap-4">
          <p className="text-[11px] font-medium text-[#8b746e]">
            {items.length} {items.length === 1 ? "Product" : "Products"}
          </p>

          {onClearCart && items.length > 0 && (
            <button
              type="button"
              disabled={clearingCart}
              onClick={onClearCart}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dfcbc5] bg-white px-3 py-1 text-[11px] font-semibold text-[#9a1e2f] transition-colors hover:border-[#9a1e2f] hover:bg-[#9a1e2f] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 size={12} strokeWidth={1.8} />
              {clearingCart ? "Clearing..." : "Clear Cart"}
            </button>
          )}
        </div>
      </div>

      {/* ===============================================
          PRODUCTS
      ================================================ */}

      <div className="space-y-4">
        {items.map((item) => (
          <CartItem
            key={item.id}
            item={item}
            isUpdating={clearingCart || busyItemId === item.id}
            onIncrease={onIncrease}
            onDecrease={onDecrease}
            onRemove={onRemove}
          />
        ))}
      </div>
    </div>
  );
}