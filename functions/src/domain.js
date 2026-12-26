const MENU_ID_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/;

export function normalizeOrderRequest(data) {
  if (!data || !Array.isArray(data.items) || data.items.length === 0 || data.items.length > 20) {
    throw new Error("Choose between 1 and 20 menu items.");
  }

  const seenIds = new Set();
  const items = data.items.map((item) => {
    if (
      !item ||
      typeof item.id !== "string" ||
      !MENU_ID_PATTERN.test(item.id) ||
      seenIds.has(item.id) ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 10
    ) {
      throw new Error("The basket contains an invalid item or quantity.");
    }
    seenIds.add(item.id);
    return { id: item.id, quantity: item.quantity };
  });

  const customer = typeof data.customer === "string" ? data.customer.trim() : "";
  const phone = typeof data.phone === "string" ? data.phone.replace(/\s+/g, "") : "";
  const address = typeof data.address === "string" ? data.address.trim() : "";
  const area = typeof data.area === "string" ? data.area.trim() : "";
  const postalCode = typeof data.postalCode === "string" ? data.postalCode.trim() : "";
  const requestId = typeof data.requestId === "string" ? data.requestId : "";

  if (customer.length < 2 || customer.length > 100) throw new Error("Enter a valid name.");
  if (!/^\+?[0-9]{10,13}$/.test(phone)) throw new Error("Enter a valid phone number.");
  if (address.length < 8 || address.length > 500) throw new Error("Enter a complete delivery address.");
  if (area.length < 2 || area.length > 80) throw new Error("Choose a delivery area.");
  if (!/^[0-9]{6}$/.test(postalCode)) throw new Error("Enter a valid 6-digit PIN code.");
  if (!/^[a-f0-9-]{20,40}$/i.test(requestId)) throw new Error("Refresh checkout and try again.");

  return { items, customer, phone, address, area, postalCode, requestId };
}

export function calculateOrder(submittedItems, menuItems, settings, area) {
  const deliveryAreas = Array.isArray(settings.deliveryAreas) ? settings.deliveryAreas : [];
  const allowedArea = deliveryAreas.find(
    (item) => typeof item === "string" && item.toLowerCase() === area.toLowerCase(),
  );
  if (!allowedArea) throw new Error("Delivery is not available in this area.");

  const subtotal = submittedItems.reduce((sum, submitted) => {
    const dish = menuItems.get(submitted.id);
    if (!dish || dish.available !== true) {
      throw new Error("One or more dishes are no longer available.");
    }
    if (!Number.isFinite(dish.price) || dish.price < 0) {
      throw new Error("A menu item has an invalid price.");
    }
    const price = Math.round(dish.price * 100) / 100;
    return sum + price * submitted.quantity;
  }, 0);

  const minimumOrder = Number.isFinite(settings.minimumOrder) ? settings.minimumOrder : 0;
  if (subtotal < minimumOrder) {
    throw new Error(`The minimum order for this area is ₹${minimumOrder}.`);
  }

  const freeDeliveryAbove = Number.isFinite(settings.freeDeliveryAbove)
    ? settings.freeDeliveryAbove
    : Number.POSITIVE_INFINITY;
  const deliveryFee = subtotal >= freeDeliveryAbove
    ? 0
    : Number.isFinite(settings.deliveryFee)
      ? Math.max(0, settings.deliveryFee)
      : 0;

  const items = submittedItems.map(({ id, quantity }) => {
    const dish = menuItems.get(id);
    return {
      id,
      name: dish.name,
      imageUrl: dish.imageUrl,
      restaurantId: dish.restaurantId,
      price: Math.round(dish.price * 100) / 100,
      quantity,
    };
  });

  return {
    items,
    subtotal: Math.round(subtotal * 100) / 100,
    deliveryFee: Math.round(deliveryFee * 100) / 100,
    total: Math.round((subtotal + deliveryFee) * 100) / 100,
  };
}
