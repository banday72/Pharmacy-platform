"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "./cart-provider";

export function CartButton({ className = "" }: { className?: string }) {
  const { count } = useCart();

  return (
    <Link
      href="/checkout"
      className={`relative inline-flex items-center gap-2 rounded-full px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-white hover:text-emerald-800 ${className}`}
      aria-label={`Cart${count ? `, ${count} item${count === 1 ? "" : "s"}` : ", empty"}`}
    >
      <ShoppingCart size={18} />
      <span className="hidden sm:inline">Cart</span>
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-emerald-700 px-1 text-[11px] font-bold text-white">
          {count}
        </span>
      )}
    </Link>
  );
}
