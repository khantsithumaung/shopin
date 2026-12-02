# Shopin

A dropshipping store for Thailand built with React (Vite) and Firebase. Products are sourced from **Shopee Thailand**
through the official Shopee Affiliate Open API, sold on Shopin with your markup, and fulfilled from an admin order queue.

## How the dropshipping flow works

1. **Import**: in **Admin → Import from Shopee**, search Shopee, tick products, choose a category and markup, and import.
   The server re-reads each price from Shopee and sets your retail price (cost + markup, rounded up to a price ending in 9).
2. **Sell**: shoppers browse, add to cart (no account needed), sign in, enter a Thai address and place a
   cash-on-delivery order. The order total is calculated on the server, never in the browser.
3. **Fulfil**: in **Admin → Orders**, each new order shows the delivery address (one-click copy), a **Buy on Shopee ↗**
   link per item, and your profit. Buy it on Shopee with the customer's address, paste the Shopee order number and
   tracking number, and move the order to *Confirmed → Shipped → Delivered*. The customer sees each step under **Profile → Orders**.
4. **Stay in sync**: every night at 03:00 (Bangkok) prices, ratings and sales are refreshed from Shopee and items that
   disappeared from Shopee are hidden. You can also run **Products → Sync Shopee prices now**.

Supplier details (Shopee links, cost, markup) are stored in `productSources`, which only admins can read, so shoppers
never see where products come from or what you paid.

> Shopee has no API for placing orders with another seller, so the "buy on Shopee" step is done by you in the
> Shopee app or website. Check the Shopee Affiliate Program terms for your use case before going live.

## Pages

- **Home**: category strip, banner and live stats card, deals of the day, recently viewed, "Best of" boxes, and the full catalogue with sort, price filter and search (filters live in the URL).
- **Product** (`/product/:id`): large image, price and savings, quantity, delivery estimate, highlights, similar products. Phone layout has a sticky *Add to cart / Buy now* bar.
- **Cart**: quantity steppers, *Save for later*, unavailable-item handling, free-delivery progress, delivery estimate, saved Thai address, price breakdown, cash-on-delivery checkout.
- **Profile**: sign in / create account (email or Google), saved address, order tracking timeline.
- **Admin** (`/admin`): Orders queue, Import from Shopee, Products (price edit, show/hide, margins), Settings (markup, delivery fee, free-delivery threshold).

## Setup

1. Create a Firebase project (Blaze plan is needed for Cloud Functions) and enable **Authentication** (Email/Password and Google) and **Firestore**.
2. Web config:
   ```bash
   cp .env.example .env     # paste your Firebase web app values
   npm install
   ```
3. Functions:
   ```bash
   cd functions && npm install && npm test && cd ..
   # Until you have Shopee keys, set both to "mock" to use demo search results
   firebase functions:secrets:set SHOPEE_APP_ID
   firebase functions:secrets:set SHOPEE_APP_SECRET
   ```
4. Deploy rules, indexes, functions and hosting:
   ```bash
   npm run deploy
   ```
5. Make yourself an admin: sign in once, copy your UID from **Authentication → Users**, then in Firestore create a
   document `admins/<your uid>` (any field, e.g. `role: "owner"`). Reload the site and **Admin** appears in the header.

### Getting Shopee keys

Apply to the Shopee Affiliate Program at affiliate.shopee.co.th. Once approved, open **Open API** in the affiliate
dashboard to get your **App ID** and **Secret**, then set them with the two `secrets:set` commands above and
redeploy functions (`firebase deploy --only functions`). The admin page stops showing "Demo mode" once they're live.

### Local development

```bash
npm run emulators          # Auth, Firestore, Functions locally
# in .env: VITE_USE_EMULATORS=true
npm run dev
```

## Data model

```
products/{id}                 name, category, price, oldPrice, image, emoji, rating, sold, highlights[], description, active, source
productSources/{id}           (admin only) itemId, shopId, shopName, supplierPrice, productLink, markupPct, lastSyncedAt
settings/store                markupPct, shippingFee, freeShippingOver
admins/{uid}                  presence = admin
orders/{id}                   uid, items[], subtotal, shipping, total, address{}, payment, status, statusHistory[], supplierOrderNo, tracking
users/{uid}                   name, phone, address{name, phone, line1, district, province, postcode}
users/{uid}/cart/{productId}  qty, later
```

## Performance notes

- One shared product listener (`ProductsContext`) for the whole app, with Firestore's offline cache, so repeat visits render instantly and navigation never refetches.
- Product, Cart, Profile and Admin are lazy-loaded route chunks; Product and Cart are prefetched when the browser is idle. The Cloud Functions SDK only loads at checkout or in admin.
- Vendor code (React, Firebase, Firestore) is split into long-cached chunks; hashed assets are served with a 1-year cache header.
- Product cards are memoised, images are lazy-loaded at Shopee's thumbnail size, the deals countdown re-renders only itself, and search filtering uses `useDeferredValue` so typing stays smooth.

## Upgrading from the previous version

- Products need `active: true` to appear. Open **Admin → Products** and switch on any older products.
- Orders now live in a top-level `orders` collection. Older orders under `users/{uid}/orders` are no longer shown.
- Prices are in Thai baht. Re-seed the sample products or import from Shopee.
