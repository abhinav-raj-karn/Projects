# Slap — GST billing for small businesses

Slap is a working, self-contained billing app for Indian small businesses: GST invoices, estimates, POS billing, inventory, customers, purchases, payments, expenses and reports. It runs entirely in the browser and installs as a Progressive Web App (PWA).

Slap is an **independent, original front-end recreation** of the core Swipe (getswipe.in) billing workflow, built from public product information and observation of the public login page. It does not use Swipe's code, assets or customer data, and it is **not affiliated with Swipe, Nextspeed Technologies, Flipkart, or Flipkart's SLAP shopping app**.

> ### ⚠️ Name conflict — read before publishing
>
> The brand name **Slap** was chosen by the project owner. It is **already in use in India**: Flipkart launched a shopping app called **SLAP** in January 2026, and `slap.in` is a registered domain. This creates trademark and brand-confusion risk that cannot be solved by code. A public launch under this name should not proceed without legal advice and a formal trademark search. The rest of this README documents the app itself; the publishing risk is the publisher's decision.

## Run it

No build step, no dependencies. From this folder:

```bash
python3 -m http.server 8080
```

Then open <http://localhost:8080>.

You can also open `index.html` directly, though serving it over HTTP is required for the PWA (offline support and installation).

## Install as an app

The app ships a web manifest and a service worker, so it can be installed and used offline after the first load.

**Important:** installation requires a **secure context** — `https://` or `http://localhost`. Opening the app at `http://<laptop-ip>:8080` on a phone will work, but it cannot be installed because that origin is not secure.

- **Android / Chrome:** open the app, then use **Settings → Install app** (or Chrome's ⋮ menu → *Install app*).
- **Desktop / Chrome or Edge:** use the install icon in the address bar, or **Settings → Install app**.
- **iPhone / iPad (Safari):** tap **Share → Add to Home Screen**. iOS does not expose an install prompt, so the app shows these steps instead.

Once installed, Slap opens full-screen, keeps its data locally, and reloads from cache when offline. Offline mode uses the last version of the app cached on that device.

## Log in

- **Mobile number:** any 10-digit number (for example `98765 43210`)
- **OTP:** `123456`

The demo does not send SMS. "Continue with Google" also signs you straight in.

## What works

| Area | Highlights |
| --- | --- |
| Dashboard | Sales, receivables, cash in hand, expenses, 30-day trend chart, receivables ageing, top customers, recent activity |
| Invoices | Create/edit with line items, per-item GST and discount, auto CGST/SGST vs IGST by state, round-off, drafts, duplicate, delete, filters and search |
| Invoice preview | Printable A4 paper view, amount in words, UPI/bank details, WhatsApp share, copy link, print/PDF, payment history |
| Estimates | Quotes with expiry, convert to invoice in one click, converted state tracking |
| POS billing | Tap-to-add product grid, category filters, cart with quantities, payment mode, change calculation, instant GST invoice |
| Products | Add/edit products and services, SKU/HSN, price, cost, GST rate, opening stock, low-stock alerts, CSV export |
| Inventory | Stock value, low/out-of-stock views, stock in/out adjustments, movement ledger |
| Customers | Directory with balances, add/edit/delete, per-customer ledger and invoices |
| Purchases | Supplier bills, GST, amount paid, vendor balances, vendor payments |
| Payments | All collections with mode breakdown, quick payment against any unpaid invoice |
| Expenses | Category tracking, add/delete, monthly and all-time totals |
| Reports | Sales, tax, receivables and top-product/customer insights, period switcher, CSV export |
| Settings | Business profile, GSTIN, address, bank/UPI, invoice prefix and default terms, light/dark appearance toggle, app install, demo data reset |

Extra touches:

- Responsive layout with a slide-over sidebar on mobile.
- `Ctrl/Cmd + K` or `/` opens the search palette; `N` starts a new invoice; `Esc` closes overlays.
- Toast notifications, confirm dialogs and keyboard-friendly forms.
- Print stylesheet that outputs only the invoice paper.
- Light and dark themes, switched from Settings → Appearance; the choice is saved on the device and applied to the login screen too.
- All data persists in `localStorage`; the login session persists for the tab.

## Design fidelity

The interface deliberately follows the visual language of the public Swipe login page — measured, not copied: brand `#2754ff`, warm app background `#f8f8f6`, ink `#1d1d1f`, border `#e8e8ed`, 12/9/6px radii and a 480px login card with 42px controls. All code, markup, icons and copy remain original. The tokens are applied across every module — dashboard, invoices, estimates, POS, products, inventory, customers, purchases, payments, expenses, reports and settings — including tables, tabs, badges, modals, forms, POS cards, report bars and the printable invoice. Dark mode is a second token set over the same layout: dark surfaces, light ink, the same brand blue and adjusted borders/shadows, while the printable invoice paper stays white for readable print/PDF output. Signed-in Swipe screens could not be observed without an account, so the app shell and signed-in views are an interpretation built on the same tokens, not a pixel clone.

## Verify it

`tools/verify.mjs` drives the app in headless Chromium over the DevTools protocol and asserts 80 behaviours: login and OTP, navigation, GST totals, invoice create/edit/draft/save, POS checkout, product and expense creation, search, PWA manifest/installability, the precached app shell, an offline reload, and mobile layout. It also fails on any uncaught exception or console error, and writes screenshots to `previews/`.

```bash
python3 -m http.server 8123
node tools/verify.mjs            # or: node tools/verify.mjs http://127.0.0.1:8123/
```

It needs Node 22+ and Chromium at `/usr/bin/chromium`; no npm install.

## Data and reset

The app seeds realistic sample data for **Sharma Traders**, a Bengaluru retailer, including products, customers, invoices, purchases, payments and expenses. Everything you change is saved in your browser.

To restore the sample data: **Settings → Reset demo data**. Clearing site data for the page also works.

Data is stored per browser and per device. It does not sync between devices, and uninstalling/clearing site data removes it. The storage key (`swipe_demo_db_v1`) is intentionally unchanged from earlier builds so existing demo data survives the rename.

## Project structure

```
index.html            entry page, PWA meta tags and manifest link
manifest.webmanifest  installable app metadata (name, icons, theme)
sw.js                 service worker: app-shell precache, offline fallback
favicon.svg           scalable app icon ("S" monogram)
icons/                PNG app icons (192, 512, maskable, Apple touch, 32px)
css/app.css           design system, layout, components, responsive + print styles
js/store.js           data model, seed data, localStorage, GST math, statuses, reports
js/app.js             views, router, modals, event handlers, window.App API
tools/verify.mjs      headless-Chromium end-to-end and PWA verification harness
previews/             screenshots written by the verification harness
```

No frameworks, no bundler, no network calls for app data.

## Scope

This is a complete front-end demo of the core billing workflow. It does not include a backend, real authentication/SMS, payment gateway, e-invoicing/GSTR filing, multi-user sync or server-side storage. Documents are sample artefacts, not legal tax invoices. The UI is an original interpretation of the product rather than a pixel-identical clone.

## Before publishing under this name

The name **Slap** is the project owner's choice. It is **not cleared**, and it has a known, direct conflict: Flipkart's SLAP app in India and the registered `slap.in` domain. Code changes cannot fix that.

Before a public launch, the publisher must independently:

1. Get legal advice on the **SLAP** name and search the [IP India](https://ipindia.gov.in/) trademark register in classes **9** (software) and **42** (SaaS/IT services), including Flipkart's marks.
2. Check the company/LLP name on the MCA portal.
3. Secure a domain and matching social handles, or reconsider the name.
4. Keep the non-affiliation disclaimer visible: **not affiliated with Swipe, Nextspeed Technologies, Flipkart, or Flipkart's SLAP app**.

Nothing in this repository is legal advice. Trademark and company-name clearance remain the publisher's responsibility.
