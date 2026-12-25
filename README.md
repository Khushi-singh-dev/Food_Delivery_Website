# yumLicious

A responsive food-ordering experience built with React and Vite. Browse the menu, search and filter dishes, build a basket, and try the demo checkout.

[Live demo](https://khushi-singh-dev.github.io/Food_Delivery_Website/)

## Run locally

```bash
npm install
npm run dev
```

Create a production build with `npm run build`, or preview it locally with `npm run preview`.
Run the catalog validation tests with `npm test`.

## Deploy to GitHub Pages

The included GitHub Actions workflow builds and deploys the site when changes are pushed to `main`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. The build includes a not-found fallback so app routes continue to work when opened directly.

## Features

- Responsive menu, category filters, and dish search
- Persistent basket with quantity controls and delivery estimate
- Demo checkout and order history stored in this browser's local storage
- About and contact pages, accessible navigation, and small-screen menu
- Live-updating Firestore menu catalog; category filters follow the published menu

## Tech

- React and React Router
- Firebase Firestore
- Vite
- Lucide icons
- CSS with responsive layouts and reduced-motion support

## Firebase

The menu connects to Firestore when Firebase is configured. Until then, the home page clearly labels the bundled dishes as a sample preview.

1. Copy `.env.example` to `.env.local` and fill in the public web-app values from Firebase project settings.
2. Create a Firestore collection named `menuItems`.
3. Add menu documents with these fields:

```json
{
  "name": "Chocolate brownie",
  "description": "Warm chocolate brownie with vanilla cream",
  "category": "Desserts",
  "price": 150,
  "rating": 4.8,
  "imageUrl": "https://your-firebase-storage-image-url",
  "available": true,
  "isPopular": false,
  "searchTerms": ["brownie", "chocolate", "dessert"],
  "deliveryTime": "20–25 min"
}
```

For GitHub Pages, also set repository Actions variables named `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID`; local `.env.local` values are ignored by git and are not uploaded.

Only documents with `available: true` are displayed. New or changed documents update the menu, search, categories, images, prices, and ratings automatically. Prices and ratings must be real numeric values in Firestore; the app does not invent them. Search discovers dishes in this published catalog, not every food on the internet. Firestore is not a full-text search engine, so a very large catalog may need a dedicated search service.

Configure Firestore rules to permit public reads of available menu documents and deny client writes. The client only reads this catalog; authentication, cloud order storage, contact-message storage, and payment processing are not included. Firebase web config is public client configuration—never put a service-account key in the app or `.env.local`.

## Project structure

```text
src/
  App.jsx
  main.jsx
  style.css
img/
package.json
vite.config.js
```
