export type CartItem = {
  medicineId: string;
  brandName: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  prescriptionClass: string;
  branchId: string;
  branchName: string;
  pharmacyName: string;
  city: string;
  price: string;
  currency: string;
  quantity: number;
};

export type CartGroup = {
  branchId: string;
  pharmacyName: string;
  branchName: string;
  city: string;
  currency: string;
  items: CartItem[];
};

const MAX_QUANTITY = 50;

export function clampQuantity(quantity: number) {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(quantity)));
}

export function cartItemKey(item: Pick<CartItem, "branchId" | "medicineId">) {
  return `${item.branchId}:${item.medicineId}`;
}

export function addToCart(items: CartItem[], item: CartItem): CartItem[] {
  const key = cartItemKey(item);
  const existing = items.find((entry) => cartItemKey(entry) === key);
  if (!existing) {
    return [...items, { ...item, quantity: clampQuantity(item.quantity) }];
  }
  return items.map((entry) =>
    cartItemKey(entry) === key ? { ...entry, quantity: clampQuantity(entry.quantity + item.quantity) } : entry,
  );
}

export function setItemQuantity(items: CartItem[], key: string, quantity: number): CartItem[] {
  if (quantity <= 0) return items.filter((entry) => cartItemKey(entry) !== key);
  return items.map((entry) =>
    cartItemKey(entry) === key ? { ...entry, quantity: clampQuantity(quantity) } : entry,
  );
}

export function removeItem(items: CartItem[], key: string): CartItem[] {
  return items.filter((entry) => cartItemKey(entry) !== key);
}

export function cartCount(items: CartItem[]) {
  return items.reduce((total, item) => total + item.quantity, 0);
}

export function cartTotal(items: CartItem[]) {
  return items.reduce((total, item) => total + Number(item.price) * item.quantity, 0);
}

export function groupByBranch(items: CartItem[]): CartGroup[] {
  const groups = new Map<string, CartGroup>();
  for (const item of items) {
    const group = groups.get(item.branchId);
    if (group) {
      group.items.push(item);
      continue;
    }
    groups.set(item.branchId, {
      branchId: item.branchId,
      pharmacyName: item.pharmacyName,
      branchName: item.branchName,
      city: item.city,
      currency: item.currency,
      items: [item],
    });
  }
  return [...groups.values()];
}
