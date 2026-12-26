import { getApp, getApps, initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { normalizeMenuItem } from "./catalog.js";
import { firebaseConfig, firebaseConfigured } from "./firebase-config.js";

const app = firebaseConfigured
  ? getApps().length
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const auth = app ? getAuth(app) : null;
export const database = app ? getFirestore(app) : null;

function requireFirebase(value, name) {
  if (!value) throw new Error(`Firebase is not configured. Set the ${name} values first.`);
  return value;
}

export async function resendVerificationEmail(user) {
  if (!user) throw new Error("Sign in before requesting an email verification link.");
  await sendEmailVerification(user);
}

function subscribeCollection(queryRef, mapDocument, onItems, onError) {
  return onSnapshot(
    queryRef,
    (snapshot) => onItems(snapshot.docs.map(mapDocument).filter(Boolean)),
    onError,
  );
}

export function subscribeToAdminMenu(onItems, onError) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  return subscribeCollection(
    collection(db, "menuItems"),
    adminMenuItemFromDocument,
    onItems,
    onError,
  );
}

export function subscribeToAdminRestaurants(onItems, onError) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  return subscribeCollection(
    collection(db, "restaurants"),
    restaurantFromDocument,
    onItems,
    onError,
  );
}

function menuItemFromDocument(menuDocument) {
  return normalizeMenuItem(menuDocument.id, menuDocument.data());
}

function adminMenuItemFromDocument(menuDocument) {
  const item = normalizeMenuItem(menuDocument.id, menuDocument.data());
  if (item) return item;

  const data = menuDocument.data();
  const reviewCount = Number.isInteger(data.reviewCount) && data.reviewCount >= 0
    ? data.reviewCount
    : 0;
  const rating = Number.isFinite(data.rating) && data.rating >= 0 && data.rating <= 5
    ? data.rating
    : 0;
  const ratingSum = Number.isFinite(data.ratingSum)
    && data.ratingSum >= 0
    && data.ratingSum <= reviewCount * 5
    ? data.ratingSum
    : rating * reviewCount;
  return {
    id: menuDocument.id,
    name: typeof data.name === "string" ? data.name : "",
    description: typeof data.description === "string" ? data.description : "",
    category: typeof data.category === "string" ? data.category : "",
    price: Number.isFinite(data.price) ? data.price : 0,
    rating,
    ratingSum,
    reviewCount,
    image: typeof data.imageUrl === "string" ? data.imageUrl : "",
    imageUrl: typeof data.imageUrl === "string" ? data.imageUrl : "",
    imagePath: typeof data.imagePath === "string" ? data.imagePath : "",
    restaurantId: typeof data.restaurantId === "string" ? data.restaurantId : "",
    time: typeof data.deliveryTime === "string" ? data.deliveryTime : "25 min",
    tag: typeof data.tag === "string" ? data.tag : "",
    isPopular: data.isPopular === true,
    searchTerms: Array.isArray(data.searchTerms) ? data.searchTerms : [],
    available: data.available === true,
    createdAt: data.createdAt,
  };
}

function restaurantFromDocument(restaurantDocument) {
  const data = restaurantDocument.data();
  if (
    !restaurantDocument.id ||
    typeof data.name !== "string" ||
    typeof data.cuisine !== "string" ||
    typeof data.deliveryTime !== "string"
  ) return null;
  return { id: restaurantDocument.id, ...data };
}

export function subscribeToMenu(onItems, onError) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  return onSnapshot(
    query(collection(db, "menuItems"), where("available", "==", true)),
    (snapshot) => {
      const items = [];
      const invalidItemIds = [];
      snapshot.docs.forEach((menuDocument) => {
        const item = menuItemFromDocument(menuDocument);
        if (item) items.push(item);
        else invalidItemIds.push(menuDocument.id);
      });
      onItems(items, invalidItemIds);
    },
    onError,
  );
}

export function subscribeToRestaurants(onItems, onError) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  return subscribeCollection(
    query(collection(db, "restaurants"), where("available", "==", true)),
    restaurantFromDocument,
    onItems,
    onError,
  );
}

export function subscribeToDeliverySettings(onSettings, onError) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  return onSnapshot(
    doc(db, "settings", "delivery"),
    (snapshot) => onSettings(snapshot.exists() ? snapshot.data() : null),
    onError,
  );
}

export async function getAdminRole(uid) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  const administrator = await getDoc(doc(db, "admins", uid));
  return administrator.exists() && administrator.data().role === "admin";
}

export function subscribeToReviews(itemId, onReviews, onError) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  return subscribeCollection(
    collection(db, "menuItems", itemId, "reviews"),
    (reviewDocument) => ({ id: reviewDocument.id, ...reviewDocument.data() }),
    onReviews,
    onError,
  );
}

export async function createAccount(email, password, displayName) {
  const firebaseAuth = requireFirebase(auth, "VITE_FIREBASE_*");
  const credential = await createUserWithEmailAndPassword(firebaseAuth, email, password);
  await updateProfile(credential.user, { displayName });
  await sendEmailVerification(credential.user);

  const db = requireFirebase(database, "VITE_FIREBASE_*");
  await setDoc(doc(db, "users", credential.user.uid), {
    displayName,
    email: credential.user.email,
    phone: "",
    defaultAddress: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return credential.user;
}

export async function signIn(email, password) {
  const firebaseAuth = requireFirebase(auth, "VITE_FIREBASE_*");
  return signInWithEmailAndPassword(firebaseAuth, email, password);
}

export async function signInWithGoogle() {
  const firebaseAuth = requireFirebase(auth, "VITE_FIREBASE_*");
  const credential = await signInWithPopup(firebaseAuth, new GoogleAuthProvider());
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  const profileReference = doc(db, "users", credential.user.uid);
  const existingProfile = await getDoc(profileReference);
  if (!existingProfile.exists()) {
    await setDoc(profileReference, {
      displayName: credential.user.displayName ?? "",
      email: credential.user.email ?? "",
      phone: "",
      defaultAddress: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  return credential;
}

export async function signOutAccount() {
  const firebaseAuth = requireFirebase(auth, "VITE_FIREBASE_*");
  return signOut(firebaseAuth);
}

export async function sendPasswordReset(email) {
  const firebaseAuth = requireFirebase(auth, "VITE_FIREBASE_*");
  return sendPasswordResetEmail(firebaseAuth, email);
}

export async function saveUserProfile(uid, profile) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  await setDoc(
    doc(db, "users", uid),
    {
      displayName: profile.displayName.trim(),
      phone: profile.phone.trim(),
      defaultAddress: profile.defaultAddress.trim(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  if (auth?.currentUser && auth.currentUser.uid === uid) {
    await updateProfile(auth.currentUser, { displayName: profile.displayName.trim() });
  }
}

export async function toggleFavorite(uid, itemId, isFavorite) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  const favoriteRef = doc(db, "users", uid, "favorites", itemId);
  if (isFavorite) {
    await deleteDoc(favoriteRef);
  } else {
    await setDoc(favoriteRef, { itemId, createdAt: serverTimestamp() });
  }
}

export function subscribeToFavorites(uid, onItems, onError) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  return subscribeCollection(
    collection(db, "users", uid, "favorites"),
    (favoriteDocument) => ({ id: favoriteDocument.id, ...favoriteDocument.data() }),
    onItems,
    onError,
  );
}

export async function saveMenuItem(itemId, item) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  await setDoc(doc(db, "menuItems", itemId), {
    ...item,
    rating: Number.isFinite(item.rating) ? item.rating : 0,
    reviewCount: Number.isFinite(item.reviewCount) ? item.reviewCount : 0,
    ratingSum: Number.isFinite(item.ratingSum) ? item.ratingSum : 0,
    updatedAt: serverTimestamp(),
    createdAt: item.createdAt ?? serverTimestamp(),
  }, { merge: true });
}

export async function saveRestaurant(restaurantId, restaurant) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  await setDoc(doc(db, "restaurants", restaurantId), {
    ...restaurant,
    updatedAt: serverTimestamp(),
    createdAt: restaurant.createdAt ?? serverTimestamp(),
  }, { merge: true });
}

export async function saveDeliverySettings(settings) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  await setDoc(doc(db, "settings", "delivery"), {
    ...settings,
    updatedAt: serverTimestamp(),
  });
}

export async function getUserProfile(uid) {
  const db = requireFirebase(database, "VITE_FIREBASE_*");
  const profile = await getDoc(doc(db, "users", uid));
  return profile.exists() ? profile.data() : null;
}
