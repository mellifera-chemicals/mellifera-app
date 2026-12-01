# Mellifera app (public website + admin system)

One React app. Public site at `#/`, private admin at `#/admin`.

- Demo mode: while `src/firebase-config.js` has `firebaseConfig = null`, data stays in the browser (demo password: `demo`).
- Real mode: create a Firebase project (free Spark plan), enable Authentication (email/password) and Firestore, create the owner user, paste the web config into `src/firebase-config.js`, then publish `firestore.rules`.
- Run: `npm install`, `npm run dev`. Build: `npm run build` (output in `dist/`).
- Deploy: GitHub Pages (`.github/workflows/pages.yml`) or Firebase Hosting (`firebase.json`).
