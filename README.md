# yumLicious

A responsive React and Firebase food-menu project. The current Firebase Spark setup supports Google and email/password sign-in, a live Firestore menu, restaurant and delivery settings, customer profiles, and saved favourites.

**Preview limitation:** this is not connected to a real restaurant. Checkout saves demo orders in the current browser only. Review submissions, live rating totals, order tracking for restaurant staff, and image uploads are disabled until the project adds the corresponding trusted backend services.

- [GitHub Pages](https://khushi-singh-dev.github.io/Food_Delivery_Website/)
- [Vercel project import](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FKhushi-singh-dev%2FFood_Delivery_Website)

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and add the Firebase web-app configuration.
3. Run `npm run dev`.

Run frontend tests with `npm test` and create a production build with `npm run build`.

## Firebase Spark setup

Enable **Email/Password**, **Google**, and **Cloud Firestore** in Firebase Console. Add the deployed site domains under **Authentication → Settings → Authorized domains**. No Cloud Functions or Cloud Storage are required for the currently enabled features.

Required frontend variables are `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID`. `VITE_FIREBASE_STORAGE_BUCKET` and `VITE_FIREBASE_MESSAGING_SENDER_ID` may also be set from project settings, but this version does not upload files to Storage.

Deploy the Firestore security rules and indexes from the repository root:

```bash
firebase deploy --only firestore:rules,firestore:indexes --project food-delivery-website-6ca10
```

### Set up admin access

1. Sign in to the app with your account and open `/admin`.
2. Copy the displayed Firebase Auth UID.
3. In Firebase Console → Firestore, create the document `admins/<your-uid>` with a string field `role` set to `admin`.
4. Return to the app and refresh admin access.

Only add accounts you control to the `admins` collection. Client-side writes to admin roles are denied by Firestore rules.

### Add live menu data

As an admin, add a restaurant, then publish menu items with a public HTTPS image URL. Alternatively, create documents directly in Firestore.

Restaurant documents in `restaurants` need `name`, `cuisine`, `description`, `deliveryTime`, `areas` (a list), and `available` (boolean).

Menu documents in `menuItems` need `name`, `description`, `category`, `price` (number), `restaurantId` (restaurant document ID), `imageUrl` (HTTPS URL), `deliveryTime`, `tag`, and `available` (boolean). Set `available` to `true` to list the item. The app calculates category choices and search matches from the live documents.

If Firebase is connected but no available menu items are published yet, the home page shows clearly labeled sample dishes and a sample kitchen. These preview dishes can be searched, added to the browser-only basket, and saved as favourites when signed in; they are not live Firestore menu items.

Delivery settings are stored at `settings/delivery`; the admin dashboard can edit those values. They are only a preview estimate and do not activate real delivery.

## Preview-only features and future upgrade

- **Checkout and order history:** local to the current browser and clearly marked demo; no order is submitted, payment collected, or delivery arranged.
- **Reviews:** existing public review documents can be read, but customers cannot submit reviews and live rating aggregates are paused.
- **Admin orders:** no incoming-order feed or status updates in this preview.
- **Images:** use public HTTPS image URLs. Storage uploads are not used.

For verified order totals, review aggregation, and image uploads, enable and configure the required backend services later. Cloud Functions deployment requires the Firebase Blaze plan; do not deploy the `functions` directory on Spark. Never enable billing unless you intend to use paid services and have reviewed their costs.

## Deploy the frontend

### GitHub Pages

The GitHub Actions workflow deploys the site on pushes to `main`. In repository settings, choose **Pages → Build and deployment → GitHub Actions**. Add the four required `VITE_FIREBASE_*` variables above under **Settings → Secrets and variables → Actions → Variables**.

### Vercel

In Vercel **Project Settings → Environment Variables**, add those same four required values (and optional values if desired), then trigger a redeploy. The Firebase rules deployment is separate from frontend hosting.

## Tech

- React, React Router and Vite
- Firebase Authentication and Cloud Firestore
- Firestore security rules and indexes
- Lucide icons and responsive CSS
