# Dyra Diamonds — Handover v4 (complete build, 21 Dec 2026)

## Scope (confirmed by Manu)
- Current Shopify website stays as-is. Do not rebuild/replace it.
- Mobile app only for customers + wholesalers. Admin panel is a website.
- Full MERN, no Laravel: MongoDB, Express, React (admin) + React Native
  (Expo app), Node.js.
- Payment: online + COD decided; gateway setup LAST. COD works now,
  online is a placeholder that saves the order and says gateway pending.
- Products/prices/images from dyrajewellery.myshopify.com.

## What is built (end to end, not skeleton)
Backend API: auth (register customer-only, login, profile, password,
wishlist), products (public search/category/featured, admin CRUD),
categories CRUD, orders (server-side price/MOQ/stock/delivery/total,
stock reserve + cancel restock, my orders, admin list/status),
admin (dashboard, wholesaler create/list/activate, customers),
payments placeholder endpoints, admin order notification placeholder
(WhatsApp/mailto link + server log; real SMTP/WhatsApp API at launch).
Security: bcrypt passwords, JWT, role checks, validation, wholesale
price + MOQ never returned to guests/customers.
Admin panel: login, dashboard stats + recent orders, product
add/edit/hide with retail+wholesale+MOQ+stock+images, categories,
wholesaler create/activate, orders filter + status, customers, settings.
App: home/featured, shop search + categories, product page, wishlist
(local + server sync), cart with MOQ/stock checks, checkout
(UAE emirates, COD/online placeholder, delivery rule), login/register,
account, my orders. Cart/wishlist/login persist on device.
Data: 10 real Shopify products bundled in backend/src/data/ and
importable live with `npm run import:shopify`. Wholesale = retail -25%
default. AED 0 product hidden until admin prices it.

## Verified
- Backend syntax check all files; unit tests 4/4 pass
  (delivery rule, role pricing, wholesale leak, validation).
- API smoke test live: /api/health 200, /api/payments/methods 200.
- Admin production build succeeds (Vite).
- Mobile App.js JSX syntax check passes (esbuild).
- NOT verified: full DB integration run — in-memory MongoDB binary
  download was blocked in the build environment (network reset).
  Script is included: backend/test/integration.optional.mjs.
  Run it on Mac after `npm i -D mongodb-memory-server`, and do the
  README test checklist with local MongoDB/Atlas + Expo Go.
- Not published to stores, gateway not live, backend not hosted.

## Run order
Backend seed+dev -> admin dev -> mobile Expo with Mac IP in .env.
Full steps in README.md.

## Pending (see PENDING-QUESTIONS.md)
Gateway provider + client documents, hosting/domain, store accounts
ownership, final logo/icon/screenshots/privacy policy, delivery/returns
policy confirmation, admin notification channel (email vs WhatsApp API),
stock quantities and wholesale prices confirmation from client,
AED 0 product price.


## UI matched to website (v4, 21 Dec 2026)
App + admin restyled to dyrajewellery.myshopify.com brand feel:
ivory/champagne ground, near-black serif headings, antique-gold accents,
square uppercase buttons, editorial spacing, hairline borders.
App home now mirrors site order: announcement bar, hero image with
'Rare. Classy. Exclusive.' + EXPLORE COLLECTIONS, category links
(Pendants/Rings/Earrings/Bracelets), 'Jewellery Made to Be Remembered',
Featured product cards (collection eyebrow, serif name, AED price),
Bridal Collections banner, 9 TO 5 LUXE / RIZZ STACKS coming-soon cards
using the site's own banner images. Admin: ivory workspace, black
sidebar, gold/ivory brand, square buttons, login over site hero image.
Limitation: exact Shopify theme fonts/colours could not be read from
page text, so palette/typography are a close brand match, not a pixel
copy; final logo/font files from client would make it exact. Screens
must still be checked on a real phone (Expo Go) for spacing.
