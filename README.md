# Shopin

A small shopping app built with React (Vite) and Firebase (Authentication + Firestore).

**Pages**
- **Home**: categories, trending items, and the full item grid with search
- **Cart**: quantities, totals, and checkout (saves an order)
- **Profile**: sign in / create account (email + Google), edit details, see orders

## Setup

1. Create a project at https://console.firebase.google.com
2. **Authentication** → Sign-in method → enable **Email/Password** and **Google**
3. **Firestore Database** → Create database
4. Project settings → Your apps → add a **Web app**, then copy the config values
5. In this folder:
   ```bash
   cp .env.example .env     # paste your Firebase values
   npm install
   npm run dev
   ```
6. Seed products: temporarily set `allow write: if true;` for `/products` in the Firestore rules, open the app,
   click **Load sample products**, then restore the rules from `firestore.rules`.

## Data model

```
products/{id}                 name, category, price, emoji, tint, sold, trending
users/{uid}                   name, email, phone, address, createdAt
users/{uid}/cart/{productId}  name, price, emoji, tint, qty
users/{uid}/orders/{id}       items[], total, shipping, createdAt
```

Deploy rules with `firebase deploy --only firestore:rules` (uses `firestore.rules`).

## Refreshing sample data
The home page shows discount badges when a product has an `oldPrice`. If you seeded products earlier, delete the
documents in the `products` collection (Firebase Console → Firestore) and click **Load sample products** again.
