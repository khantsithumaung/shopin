import { test } from "node:test";
import assert from "node:assert/strict";
import { validateItems, validateAddress, quote } from "./order.js";
import { sign, retailPrice, listPrice, searchOffers, normalize } from "./shopee.js";

const addr = { name: "Somchai", phone: "081-234-5678", line1: "12 Sukhumvit Rd", district: "Watthana", province: "Bangkok", postcode: "10110" };

test("address validation", () => {
  assert.equal(validateAddress(addr), null);
  assert.match(validateAddress({ ...addr, phone: "12345" }), /phone/);
  assert.match(validateAddress({ ...addr, postcode: "1011" }), /Postcode/);
  assert.match(validateAddress({ ...addr, province: " " }), /province/);
});

test("item validation", () => {
  assert.equal(validateItems([{ id: "sp_1_2", qty: 2 }]), null);
  assert.ok(validateItems([]));
  assert.ok(validateItems([{ id: "a", qty: 0 }]));
  assert.ok(validateItems([{ id: "a", qty: 1.5 }]));
  assert.ok(validateItems([{ id: "../x", qty: 1 }]));
  assert.ok(validateItems([{ id: "a", qty: 1 }, { id: "a", qty: 1 }]));
});

test("quote applies free-shipping threshold", () => {
  const s = { shippingFee: 40, freeShippingOver: 499 };
  assert.deepEqual(quote([{ price: 200, qty: 2 }], s), { subtotal: 400, shipping: 40, total: 440 });
  assert.deepEqual(quote([{ price: 250, qty: 2 }], s), { subtotal: 500, shipping: 0, total: 500 });
});

test("pricing rounds up to a price ending in 9", () => {
  assert.equal(retailPrice(289, 35), 399); // 390.15 → 399
  assert.equal(retailPrice(100, 0), 109);
  assert.equal(retailPrice(98, 0), 99);
  assert.ok(retailPrice(289, 35) >= 289 * 1.35);
  assert.equal(listPrice(399, 0), null);
  assert.equal(listPrice(399, 50), 799);
});

test("signature is sha256(appId + ts + payload + secret)", () => {
  // printf '%s' '1231700000000{"query":"{x}"}sec' | sha256sum
  assert.equal(sign("123", 1700000000, '{"query":"{x}"}', "sec"), "2d613d699b1a34e2a34cddafe6b9d288ab944e8fb061087cab12dc9ad5b9cd00");
});

test("mock search works without keys", async () => {
  const r = await searchOffers({ appId: "mock", secret: "mock" }, { keyword: "shoes" });
  assert.equal(r.mock, true);
  assert.ok(r.nodes.length > 0);
});

test("normalize maps API fields", () => {
  const n = normalize({ itemId: 1, shopId: 2, productName: "X", priceMin: "129.00", priceDiscountRate: 20, ratingStar: "4.86", sales: 10 });
  assert.equal(n.supplierPrice, 129);
  assert.equal(n.rating, 4.9);
  assert.equal(n.itemId, "1");
});
