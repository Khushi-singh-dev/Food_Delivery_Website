import assert from "node:assert/strict";
import test from "node:test";
import { calculateOrder, normalizeOrderRequest } from "../src/domain.js";

test("validates customer details and item quantities from a checkout request", () => {
  const normalized = normalizeOrderRequest({
    items: [{ id: "chocolate-brownie", quantity: 2 }],
    customer: "Khushi Singh",
    phone: "+919876543210",
    address: "42 Example Road, Andheri",
    area: "Mumbai",
    postalCode: "400001",
    requestId: "4b1e6939-79a0-421a-85d9-e43d203098be",
  });
  assert.equal(normalized.items[0].quantity, 2);
  assert.equal(normalized.postalCode, "400001");

  assert.throws(
    () => normalizeOrderRequest({ ...normalized, items: [{ id: "chocolate-brownie", quantity: 11 }] }),
    /invalid item or quantity/,
  );
  assert.throws(
    () => normalizeOrderRequest({ ...normalized, items: [normalized.items[0], normalized.items[0]] }),
    /invalid item or quantity/,
  );
});

test("calculates order totals from current catalog prices and delivery rules", () => {
  const order = calculateOrder(
    [{ id: "chocolate-brownie", quantity: 2 }],
    new Map([["chocolate-brownie", {
      name: "Chocolate brownie",
      imageUrl: "https://example.com/brownie.webp",
      restaurantId: "sweet-kitchen",
      price: 150,
      available: true,
    }]]),
    { deliveryAreas: ["Mumbai"], minimumOrder: 100, deliveryFee: 30, freeDeliveryAbove: 399 },
    "mumbai",
  );
  assert.equal(order.subtotal, 300);
  assert.equal(order.deliveryFee, 30);
  assert.equal(order.total, 330);
  assert.equal(order.items[0].name, "Chocolate brownie");
});

test("rejects unavailable dishes, unserved areas, and below-minimum orders", () => {
  const dishes = new Map([["brownie", { name: "Brownie", price: 90, available: true }]]);
  const settings = { deliveryAreas: ["Mumbai"], minimumOrder: 100, deliveryFee: 20 };

  assert.throws(() => calculateOrder([{ id: "missing", quantity: 1 }], dishes, settings, "Mumbai"), /no longer available/);
  assert.throws(() => calculateOrder([{ id: "brownie", quantity: 1 }], dishes, settings, "Pune"), /not available in this area/);
  assert.throws(() => calculateOrder([{ id: "brownie", quantity: 1 }], dishes, settings, "Mumbai"), /minimum order/);
});
