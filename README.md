# Shopin

A dropshipping-style store for Thailand built with React (Vite) and Firebase. It runs entirely on Firebase's
**free Spark plan**: no Cloud Functions, no paid APIs, no payment card needed.

Shoppers pay **cash on delivery** in Thai baht. You add products from any supplier yourself and fulfil orders from the
admin order queue.

## How it works

1. **Add products**: in **Admin → Add product**, enter name, category, price, photos (links), highlights, description and
   optional options (size, colour…) with their own prices. Your **cost** and **supplier link** are private, so only admins see them,
   and Shopin shows your margin. Or load the sample products from the home page to try things out.
2. **Sell**: shoppers browse, pick an option, add to cart (no account needed), sign in, enter a Thai address and place a
   cash-on-delivery order.
3. **Fulfil** (Admin → Orders): each new order shows the delivery address (one-click copy), a **Buy from supplier ↗**
   link per item and your profit. Buy it from your supplier with the customer's address, paste the supplier order number and
   tracking number, and move the order through *Confirmed → Shipped → Delivered*. The customer sees each step under **Profile → Orders**.

### How checkout stays safe without a server

On the free plan the browser writes the order, so `firestore.rules` checks every order before the database accepts it:

- every item is a real, visible product, and its price equals the product's (or chosen option's) current price
- quantities are 1–20, with up to 10 different items per order
- subtotal, delivery fee (from **Admin → Settings**) and total all add up
- the address is complete (Thai phone number, 5-digit postcode), payment is cash on delivery, status starts as pending
- only admins can change an order afterwards, and only its status, tracking and notes, never items or totals

If a price changes while someone is checking out, the database refuses the order and the shopper is asked to refresh.

## Pages

- **Home**: category strip, banner and stats card, deals of the day, recently viewed, "Best of" boxes, and the full catalogue with sort, price filter and search (filters live in the URL).
- **Product** (`/product/:id`): photo gallery, option picker (the choice is kept in the link as `?v=`), price and savings, quantity, delivery estimate, highlights, description, similar products. Phone layout has a sticky *Add to cart / Buy now* bar.
- **Cart**: quantity steppers, *Save for later*, unavailable-item handling, free-delivery progress, saved Thai address, price breakdown, cash-on-delivery checkout.
- **Profile**: sign in / create account (email or Google), saved address, order tracking timeline.
- **Admin** (`/admin`): Orders queue, Add product, Products (edit, show/hide, margins), Settings (delivery fee, free-delivery threshold).

## Setup (free)

1. In the Firebase console, enable **Authentication** (Email/Password and Google) and create a **Firestore** database.
2. Create `.env` next to `package.json` with your web app config (Project settings → Your apps):
   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   VITE_USE_EMULATORS=false
   ```
3. Install and run:
   ```bash
   npm install
   npm run dev
   ```
4. Deploy the database rules and indexes (free):
   ```bash
   firebase deploy --only firestore
   ```
5. Make yourself an admin: sign in once, copy your UID from **Authentication → Users**, then in Firestore create a
   document `admins/<your uid>` (any field, e.g. `role: "owner"`). Reload the site and **Admin** appears in the header.
6. Optional: publish the site on Firebase Hosting (free): `npm run deploy`.

## Data model

```
products/{id}                 name, category, price, oldPrice, image, images[], emoji, highlights[], description,
                              variants[{id, name, price, image, active}], variantPrices{optionId: price}, active
productSources/{id}           (admin only) supplierPrice, productLink
settings/store                shippingFee, freeShippingOver
admins/{uid}                  presence = admin
orders/{id}                   uid, items[{id, variantId, variantName, name, price, qty, image, emoji}], subtotal, shipping,
                              total, address{}, payment, status, statusHistory[], supplierOrderNo, tracking
users/{uid}                   name, phone, address{name, phone, line1, district, province, postcode}
users/{uid}/cart/{lineKey}    qty, later   (lineKey = productId or productId__optionId)
```

`variantPrices` is written by the admin product form next to `variants`; the security rules read it to check option prices.
If you edit products directly in the Firebase console, keep the two in sync.

## Free-plan limits

The Spark plan includes 50,000 document reads and 20,000 writes per day, which is plenty for a small store. If you
outgrow it later, the paid-plan version with automatic supplier integrations can be brought back.

## Performance notes

- One shared product listener for the whole app, with Firestore's offline cache, so repeat visits render instantly and navigation never refetches.
- Product, Cart, Profile and Admin are lazy-loaded; Product and Cart are prefetched when the browser is idle.
- Vendor code (React, Firebase, Firestore) is split into long-cached chunks; hashed assets get a 1-year cache header on Hosting.
- Product cards are memoised, images are lazy-loaded, and search filtering uses `useDeferredValue` so typing stays smooth.
