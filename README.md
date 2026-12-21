# Dyra Diamonds — App + Admin Panel (Full MERN)

Current Shopify website (dyrajewellery.myshopify.com) stays as-is.
This project is the new mobile app + admin panel website.

- **Mobile app:** React Native (Expo) — customers (retail prices) and
  wholesalers (admin-created login only, wholesale prices + MOQ) in one app.
- **Admin panel website:** React + Vite — dashboard, products, categories,
  wholesalers, orders + status, customers.
- **Backend:** Node.js + Express API. **Database:** MongoDB.
- **Payment:** Cash on Delivery works now. Online card payment is a
  placeholder, connected last after gateway approval. No card details taken.

## Approved defaults (Manu, 21 Dec 2026)
Products/prices/images imported from the Shopify website (10 products).
Wholesale price default = 25% less than retail, editable in admin.
Guest browse, login for checkout. UAE delivery AED 30, free above AED 1,000.
One Shopify product is AED 0 there, so it is hidden until admin sets a price.

## Run on Mac
Need Node.js LTS, MongoDB local or free MongoDB Atlas, Expo Go on phone.

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env   # set long random JWT_SECRET, MONGO_URI, ADMIN_EMAIL/WHATSAPP
npm run seed           # admin + categories + real Shopify products
npm run dev            # http://localhost:5000/api/health
```
Seed admin: `admin@dyra.local / admin123` — change before going live.
Refresh products from Shopify any time: `npm run import:shopify`

### 2. Admin panel
```bash
cd admin
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:5000/api
npm run dev            # http://localhost:5173
```

### 3. Mobile app
```bash
cd mobile
npm install
cp .env.example .env   # set EXPO_PUBLIC_API_URL to your Mac IP, e.g. http://192.168.1.10:5000/api
npx expo start         # scan QR with Expo Go, same Wi-Fi
```
On a real phone `localhost` is the phone, not the Mac — use the Mac IP.

## Test checklist
1. Guest: browse home/shop, search, category filter, product page, wishlist.
   No wholesale price anywhere.
2. Register customer, add to bag, checkout COD. Delivery AED 30 under
   AED 1,000, free at/above. Order appears in My Orders + admin Orders.
3. Admin: create wholesaler. Login in app as wholesaler: wholesale prices
   + MOQ show, ordering below MOQ is blocked by the server.
4. Admin: add/edit/hide product — change shows in app after reload.
   Change order status; cancelling returns stock.
5. Online payment option: order saves with "gateway pending" message.

## Tests in code
```bash
cd backend && npm test          # pricing, delivery, wholesale-leak, validation
cd admin && npm run build       # admin production build check
```
Optional full DB integration test: `npm i -D mongodb-memory-server`
then `node test/integration.optional.mjs` in backend.

## Publishing (later, not done yet)
1. Host backend (VPS/Render/Railway) + MongoDB Atlas + admin panel domain,
   HTTPS API URL in mobile `.env`.
2. Connect payment gateway (Stripe UAE / Telr / Network International)
   after client trade licence + bank approval.
3. Privacy policy page, final icon/screenshots, store listings.
4. EAS build: `npm i -g eas-cli && eas login && eas build:configure`,
   then `eas build --platform android` / `--platform ios`.
   Google Play developer account $25 one-time, Apple $99/year.
5. TestFlight / Play internal testing, then submit for review.

See HANDOVER.md and PENDING-QUESTIONS.md.

UI v4: app/admin brand-matched to dyrajewellery.myshopify.com (ivory/champagne, black serif, antique gold). Check on Expo Go and adjust spacing from screenshots.
