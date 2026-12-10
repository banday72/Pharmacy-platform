"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import {
  addToCart,
  cartCount,
  cartItemKey,
  removeItem,
  setItemQuantity,
  type CartItem,
} from "@/lib/cart";

type CartContextValue = {
  items: CartItem[];
  count: number;
  add: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: cartCount(items),
      add: (item, quantity = 1) =>
        setItems((list) => addToCart(list, { ...item, quantity })),
      setQuantity: (key, quantity) =>
        setItems((list) => setItemQuantity(list, key, quantity)),
      remove: (key) => setItems((list) => removeItem(list, key)),
      clear: () => setItems([]),
    }),
    [items],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider.");
  return context;
}

export { cartItemKey };
