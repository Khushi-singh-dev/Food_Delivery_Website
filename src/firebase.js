import { getApp, getApps, initializeApp } from "firebase/app";
import { collection, getFirestore, onSnapshot, query, where } from "firebase/firestore";
import { normalizeMenuItem } from "./catalog.js";
import { firebaseConfig, firebaseConfigured } from "./firebase-config.js";

const app = firebaseConfigured
  ? getApps().length
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

const database = app ? getFirestore(app) : null;

export function subscribeToMenu(onItems, onError) {
  if (!database) {
    throw new Error("Firebase is not configured. Set the VITE_FIREBASE_* values first.");
  }

  const availableMenu = query(
    collection(database, "menuItems"),
    where("available", "==", true),
  );

  return onSnapshot(
    availableMenu,
    (snapshot) => {
      const items = [];
      const invalidItemIds = [];

      snapshot.forEach((menuDocument) => {
        const item = normalizeMenuItem(menuDocument.id, menuDocument.data());
        if (item) items.push(item);
        else invalidItemIds.push(menuDocument.id);
      });

      if (invalidItemIds.length) {
        console.error("Some published menu items have invalid fields:", invalidItemIds);
      }

      onItems(items, invalidItemIds);
    },
    onError,
  );
}
