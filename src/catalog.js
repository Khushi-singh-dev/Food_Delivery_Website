export function normalizeMenuItem(id, data) {
  if (!id || !data || typeof data !== "object") return null;

  const name = typeof data.name === "string" ? data.name.trim() : "";
  const category = typeof data.category === "string" ? data.category.trim() : "";
  const image = typeof data.imageUrl === "string" ? data.imageUrl.trim() : "";
  let imageIsSecure = false;
  try {
    imageIsSecure = new URL(image).protocol === "https:";
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
  }

  if (
    !name ||
    !category ||
    !imageIsSecure ||
    !Number.isFinite(data.price) ||
    data.price < 0 ||
    !Number.isFinite(data.rating) ||
    data.rating < 0 ||
    data.rating > 5
  ) {
    return null;
  }

  return {
    id,
    name,
    description: typeof data.description === "string" ? data.description.trim() : "",
    price: data.price,
    rating: data.rating,
    time: typeof data.deliveryTime === "string" ? data.deliveryTime : "25–35 min",
    tag: typeof data.tag === "string" ? data.tag : category,
    category,
    image,
    isPopular: data.isPopular === true || category.toLowerCase() === "popular",
    searchTerms: Array.isArray(data.searchTerms)
      ? data.searchTerms.filter((term) => typeof term === "string")
      : [],
  };
}

export function filterMenuItems(items, query, category) {
  const search = query.trim().toLowerCase();

  return items.filter((item) => {
    const matchesCategory = category === "All"
      || (category === "Popular" ? item.isPopular : item.category === category);
    const searchableText = [
      item.name,
      item.description,
      item.category,
      item.tag,
      ...(item.searchTerms ?? []),
    ].join(" ").toLowerCase();

    return matchesCategory && (!search || searchableText.includes(search));
  });
}
