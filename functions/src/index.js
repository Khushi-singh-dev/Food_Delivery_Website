import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { defineString } from "firebase-functions/params";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { setGlobalOptions } from "firebase-functions/v2";
import { calculateOrder, normalizeOrderRequest } from "./domain.js";

initializeApp();
setGlobalOptions({ region: "us-central1", maxInstances: 10 });

const bootstrapAdminEmail = defineString("BOOTSTRAP_ADMIN_EMAIL", { default: "" });
const database = getFirestore();

async function requireVerifiedUser(request) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to continue.");
  if (request.auth.token.email_verified !== true) {
    throw new HttpsError("failed-precondition", "Verify your email before continuing.");
  }
  return request.auth;
}

async function requireAdministrator(uid) {
  const adminSnapshot = await database.collection("admins").doc(uid).get();
  if (!adminSnapshot.exists || adminSnapshot.get("role") !== "admin") {
    throw new HttpsError("permission-denied", "Administrator access is required.");
  }
}

function invalidArgument(error) {
  if (error instanceof HttpsError) return error;
  return new HttpsError("invalid-argument", error.message);
}

export const bootstrapAdmin = onCall(async (request) => {
  const email = bootstrapAdminEmail.value().trim().toLowerCase();
  if (!email) {
    throw new HttpsError("failed-precondition", "Administrator setup has not been configured.");
  }
  const user = await requireVerifiedUser(request);
  if (typeof user.token.email !== "string" || user.token.email.toLowerCase() !== email) {
    throw new HttpsError("permission-denied", "This verified account is not the configured administrator.");
  }

  const adminReference = database.collection("admins").doc(user.uid);
  await database.runTransaction(async (transaction) => {
    const administrators = await transaction.get(
      database.collection("admins").limit(1),
    );
    const currentAdmin = await transaction.get(adminReference);
    if (currentAdmin.exists && currentAdmin.get("role") === "admin") return;
    if (!administrators.empty) {
      throw new HttpsError("already-exists", "An administrator is already configured.");
    }
    transaction.create(adminReference, {
      role: "admin",
      email,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  return { success: true };
});

export const placeOrder = onCall(async (request) => {
  const user = await requireVerifiedUser(request);
  let orderRequest;
  try {
    orderRequest = normalizeOrderRequest(request.data);
  } catch (error) {
    throw invalidArgument(error);
  }

  const settingsReference = database.collection("settings").doc("delivery");
  const orderReference = database.collection("orders").doc();
  const requestReference = database
    .collection("users")
    .doc(user.uid)
    .collection("orderRequests")
    .doc(orderRequest.requestId);

  try {
    return await database.runTransaction(async (transaction) => {
      const [previousRequest, settingsSnapshot] = await Promise.all([
        transaction.get(requestReference),
        transaction.get(settingsReference),
      ]);

      if (previousRequest.exists) {
        return { orderId: previousRequest.get("orderId"), alreadyPlaced: true };
      }
      if (!settingsSnapshot.exists || settingsSnapshot.get("enabled") !== true) {
        throw new HttpsError("failed-precondition", "Delivery checkout is not available yet.");
      }

      const menuSnapshots = await Promise.all(
        orderRequest.items.map(({ id }) =>
          transaction.get(database.collection("menuItems").doc(id)),
        ),
      );
      const menuItems = new Map(
        menuSnapshots
          .filter((snapshot) => snapshot.exists)
          .map((snapshot) => [snapshot.id, snapshot.data()]),
      );

      for (const submittedItem of orderRequest.items) {
        const menuItem = menuItems.get(submittedItem.id);
        if (!menuItem || menuItem.available !== true || typeof menuItem.restaurantId !== "string") {
          throw new HttpsError("failed-precondition", "One or more dishes are unavailable.");
        }
      }

      const restaurantIds = [...new Set(
        [...menuItems.values()].map((menuItem) => menuItem.restaurantId),
      )];
      const restaurantSnapshots = await Promise.all(
        restaurantIds.map((id) => transaction.get(database.collection("restaurants").doc(id))),
      );
      if (restaurantSnapshots.some((snapshot) => !snapshot.exists || snapshot.get("available") !== true)) {
        throw new HttpsError("failed-precondition", "A restaurant in this basket is unavailable.");
      }

      let totals;
      try {
        totals = calculateOrder(orderRequest.items, menuItems, settingsSnapshot.data(), orderRequest.area);
      } catch (error) {
        throw new HttpsError("failed-precondition", error.message);
      }

      const order = {
        userId: user.uid,
        customer: orderRequest.customer,
        email: user.token.email,
        phone: orderRequest.phone,
        address: orderRequest.address,
        area: orderRequest.area,
        postalCode: orderRequest.postalCode,
        paymentMethod: "cash-on-delivery",
        paymentStatus: "pending",
        status: "placed",
        items: totals.items,
        subtotal: totals.subtotal,
        deliveryFee: totals.deliveryFee,
        total: totals.total,
        createdAt: FieldValue.serverTimestamp(),
      };

      transaction.create(orderReference, order);
      transaction.create(requestReference, {
        orderId: orderReference.id,
        createdAt: FieldValue.serverTimestamp(),
      });
      return { orderId: orderReference.id, alreadyPlaced: false };
    });
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    console.error("Could not place the order.", error);
    throw new HttpsError("internal", "We could not place your order. Please try again.");
  }
});

export const submitReview = onCall(async (request) => {
  const user = await requireVerifiedUser(request);
  const { itemId, rating, comment } = request.data ?? {};

  if (
    typeof itemId !== "string" ||
    !/^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/.test(itemId) ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    typeof comment !== "string" ||
    comment.trim().length < 3 ||
    comment.trim().length > 1000
  ) {
    throw new HttpsError("invalid-argument", "Enter a rating from 1 to 5 and a short review.");
  }

  const menuReference = database.collection("menuItems").doc(itemId);
  const reviewReference = menuReference.collection("reviews").doc(user.uid);

  try {
    await database.runTransaction(async (transaction) => {
      const [menuSnapshot, previousReview] = await Promise.all([
        transaction.get(menuReference),
        transaction.get(reviewReference),
      ]);
      if (!menuSnapshot.exists || menuSnapshot.get("available") !== true) {
        throw new HttpsError("not-found", "This menu item is no longer available.");
      }

      const item = menuSnapshot.data();
      const reviewCount = Number.isInteger(item.reviewCount) ? item.reviewCount : 0;
      const oldRating = previousReview.exists ? previousReview.get("rating") : 0;
      const ratingSum = Number.isFinite(item.ratingSum)
        ? item.ratingSum
        : (Number(item.rating) || 0) * reviewCount;
      const nextReviewCount = previousReview.exists ? reviewCount : reviewCount + 1;
      const nextRatingSum = ratingSum - oldRating + rating;

      transaction.set(reviewReference, {
        userId: user.uid,
        displayName: typeof user.token.name === "string" ? user.token.name : "yumLicious customer",
        rating,
        comment: comment.trim(),
        createdAt: FieldValue.serverTimestamp(),
      });
      transaction.update(menuReference, {
        ratingSum: nextRatingSum,
        reviewCount: nextReviewCount,
        rating: nextRatingSum / nextReviewCount,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    console.error("Could not save the customer review.", error);
    throw new HttpsError("internal", "We could not save your review. Please try again.");
  }

  return { success: true };
});
