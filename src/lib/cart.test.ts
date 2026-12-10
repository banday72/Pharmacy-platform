import test from "node:test";
import assert from "node:assert/strict";
import {
  addToCart,
  cartCount,
  cartItemKey,
  cartTotal,
  clampQuantity,
  groupByBranch,
  removeItem,
  setItemQuantity,
  type CartItem,
} from "./cart";

function item(overrides: Partial<CartItem> = {}): CartItem {
  return {
    medicineId: "med-1",
    brandName: "Crocin",
    genericName: "Paracetamol",
    strength: "500 mg",
    dosageForm: "tablet",
    prescriptionClass: "OTC",
    branchId: "branch-1",
    branchName: "Main",
    pharmacyName: "Demo Pharmacy",
    city: "Delhi",
    price: "20.00",
    currency: "INR",
    quantity: 1,
    ...overrides,
  };
}

test("clampQuantity keeps values within 1..50", () => {
  assert.equal(clampQuantity(0), 1);
  assert.equal(clampQuantity(-3), 1);
  assert.equal(clampQuantity(7), 7);
  assert.equal(clampQuantity(120), 50);
  assert.equal(clampQuantity(Number.NaN), 1);
  assert.equal(clampQuantity(3.9), 3);
});

test("addToCart appends new items and merges duplicate branch+medicine", () => {
  const first = addToCart([], item());
  assert.equal(first.length, 1);
  assert.equal(first[0].quantity, 1);

  const second = addToCart(first, item({ quantity: 2 }));
  assert.equal(second.length, 1);
  assert.equal(second[0].quantity, 3);

  const otherBranch = addToCart(second, item({ branchId: "branch-2", quantity: 1 }));
  assert.equal(otherBranch.length, 2);
});

test("setItemQuantity updates, removes on zero, and clamps", () => {
  const start = addToCart([], item({ quantity: 2 }));
  const key = cartItemKey(start[0]);

  assert.equal(setItemQuantity(start, key, 5)[0].quantity, 5);
  assert.equal(setItemQuantity(start, key, 999)[0].quantity, 50);
  assert.equal(setItemQuantity(start, key, 0).length, 0);
});

test("removeItem drops the matching key only", () => {
  const start = addToCart(addToCart([], item()), item({ branchId: "branch-2" }));
  const remaining = removeItem(start, cartItemKey(start[0]));
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].branchId, "branch-2");
});

test("cartCount sums quantities and cartTotal multiplies price", () => {
  const start = addToCart(addToCart([], item({ quantity: 2 })), item({ branchId: "branch-2", quantity: 3, price: "15.50" }));
  assert.equal(cartCount(start), 5);
  assert.equal(cartTotal(start), 2 * 20 + 3 * 15.5);
});

test("groupByBranch groups items by branch and keeps header data", () => {
  const start = addToCart(
    addToCart([], item()),
    item({ branchId: "branch-2", pharmacyName: "Other", branchName: "Second", city: "Mumbai" }),
  );
  const groups = groupByBranch(start);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].branchId, "branch-1");
  assert.equal(groups[1].pharmacyName, "Other");
  assert.equal(groups[1].items.length, 1);
});
