import assert from "node:assert/strict";
import test from "node:test";
import { filterMenuItems, normalizeMenuItem, resolveFavoriteItems } from "./catalog.js";

test("normalizes a published menu item with live price, rating, and image", () => {
  const item = normalizeMenuItem("berry-cheesecake", {
    name: "Berry cheesecake",
    category: "Desserts",
    restaurantId: "sweet-kitchen",
    description: "Creamy cheesecake with fresh berries",
    price: 215,
    rating: 4.7,
    ratingSum: 9.4,
    reviewCount: 2,
    imageUrl: "https://images.example.com/berry-cheesecake.jpg",
    available: true,
    searchTerms: ["cheesecake", "berry", "dessert"],
    isPopular: true,
  });

  assert.equal(item.name, "Berry cheesecake");
  assert.equal(item.category, "Desserts");
  assert.equal(item.price, 215);
  assert.equal(item.rating, 4.7);
  assert.equal(item.ratingSum, 9.4);
  assert.equal(item.reviewCount, 2);
  assert.equal(item.image, "https://images.example.com/berry-cheesecake.jpg");
  assert.equal(item.imageUrl, item.image);
  assert.equal(item.available, true);
  assert.deepEqual(item.searchTerms, ["cheesecake", "berry", "dessert"]);
  assert.equal(item.isPopular, true);
});

test("rejects published items without trustworthy price, rating, or HTTPS image", () => {
  const validItem = {
    name: "Berry cheesecake",
    category: "Desserts",
    restaurantId: "sweet-kitchen",
    price: 215,
    rating: 4.7,
    imageUrl: "https://images.example.com/berry-cheesecake.jpg",
  };

  assert.equal(normalizeMenuItem("missing-price", { ...validItem, price: undefined }), null);
  assert.equal(normalizeMenuItem("bad-rating", { ...validItem, rating: 5.1 }), null);
  assert.equal(normalizeMenuItem("unsafe-image", { ...validItem, imageUrl: "http://example.com/cake.jpg" }), null);
  assert.equal(normalizeMenuItem("missing-restaurant", { ...validItem, restaurantId: "" }), null);
});

test("searches dynamic names, aliases, and categories", () => {
  const items = [
    normalizeMenuItem("tiramisu", {
      name: "Tiramisu cup",
      category: "Desserts",
      restaurantId: "sweet-kitchen",
      price: 180,
      rating: 4.8,
      imageUrl: "https://images.example.com/tiramisu.jpg",
      searchTerms: ["coffee dessert", "mascarpone"],
    }),
    normalizeMenuItem("samosa", {
      name: "Crispy samosa",
      category: "Snacks",
      restaurantId: "sweet-kitchen",
      price: 45,
      rating: 4.4,
      imageUrl: "https://images.example.com/samosa.jpg",
      isPopular: true,
    }),
  ];

  assert.deepEqual(filterMenuItems(items, "mascarpone", "All").map((item) => item.id), ["tiramisu"]);
  assert.deepEqual(filterMenuItems(items, "", "Desserts").map((item) => item.id), ["tiramisu"]);
  assert.deepEqual(filterMenuItems(items, "", "Popular").map((item) => item.id), ["samosa"]);
});

test("resolves saved sample dishes when the live menu is empty", () => {
  const samples = [
    { id: "sample-pizza", name: "Sample pizza" },
    { id: "sample-dessert", name: "Sample dessert" },
  ];

  assert.deepEqual(
    resolveFavoriteItems([], new Set(["sample-dessert"]), samples),
    [samples[1]],
  );
});

test("prefers live menu details over a matching sample favorite", () => {
  const liveDish = { id: "shared-id", name: "Live dish" };
  const sampleDish = { id: "shared-id", name: "Sample dish" };

  assert.deepEqual(
    resolveFavoriteItems([liveDish], new Set(["shared-id"]), [sampleDish]),
    [liveDish],
  );
});
