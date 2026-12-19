# AquaPure — Admin Panel & Mobile App Monorepo

This repository hosts both the **AquaPure Admin Operations Panel** (at the repository root, deployed to Vercel) and the **AquaPure Customer & Dealer Mobile App** (inside [`/mobile-app`](./mobile-app), built with React, Vite, and Capacitor v6 for Android).

Both apps connect to the same Firebase project (`aquapure-app-fb6dc`) and Cloud Firestore collections (`users`, `products`, `orders`, `services`).

---

## Repository Structure

```text
.
├── package.json                 # Admin Panel dependencies & Vercel build scripts (ROOT)
├── vercel.json                  # Vercel SPA + /api serverless rewrites
├── vite.config.js               # Admin Panel Vite config
├── index.html                   # Admin Panel entry HTML
├── api/
│   └── send-order-push.js       # Vercel Serverless FCM push sender (firebase-admin)
├── public/
│   └── firebase-messaging-sw.js # Admin Panel web FCM service worker
├── src/                         # Admin Panel React source (Orders, Products, Dealers, Services)
│
└── mobile-app/                  # Customer & Dealer Mobile App (React + Vite + Capacitor v6)
    ├── package.json
    ├── capacitor.config.json
    ├── vite.config.js
    ├── index.html
    ├── .env.example
    ├── public/
    │   └── firebase-messaging-sw.js
    ├── src/                     # Customer & Dealer UI, MapAddressPicker, Razorpay Test, Push/SMS/EmailJS
    └── android/                 # Native Android Capacitor project (com.aquapure.app)
```

---

## 1. Admin Panel (Repository Root — Vercel)

Vercel builds and deploys the root project automatically using `package.json`, `vercel.json`, and `api/send-order-push.js` without reading `/mobile-app`.

### Local Development & Build
```bash
npm install
npm run dev
npm run build
```

### Vercel Environment Variables
Add these in **Vercel → Project Settings → Environment Variables** (see `.env.example`):
- `FIREBASE_SERVICE_ACCOUNT_KEY` *(required by `/api/send-order-push`)*
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_VAPID_KEY`
- `VITE_CLOUDINARY_CLOUD_NAME`
- `VITE_CLOUDINARY_UPLOAD_PRESET`

---

## 2. Mobile App (`/mobile-app` — Capacitor Android)

Includes Customer & Dealer Auth, 55-product Retail & Wholesale MOQ catalogs, Product Detail pinch-zoom Lightbox, OpenStreetMap + native GPS (`LocationAccuracy` + `@capacitor/geolocation`), Simulated Razorpay Test Mode, EmailJS & TextBee SMS confirmations, Tiered Referral System + Service Credit redemption, Profile, and FCM + Local Notifications (`aquapure_alerts` high-importance channel).

### Web / Vite Development
```bash
cd mobile-app
npm install
cp .env.example .env   # Fill in your Vite env values
npm run dev
npm run build
```

### Capacitor Android Sync & APK Build
```bash
cd mobile-app
npm run build
npx cap sync android
npx cap open android   # Opens Android Studio to build debug/release APK
```
