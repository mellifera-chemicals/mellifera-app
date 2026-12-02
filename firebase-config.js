// Firebase web config (public identifiers, safe to publish; access is enforced by firestore.rules).
export const firebaseConfig = {
  "apiKey": "AIzaSyCKa5inFK_KjRjl87oE52qP1WksjxNcHKI",
  "authDomain": "mellifera-chemicals.firebaseapp.com",
  "projectId": "mellifera-chemicals",
  "storageBucket": "mellifera-chemicals.firebasestorage.app",
  "messagingSenderId": "818780635177",
  "appId": "1:818780635177:web:fa03cdd76ebac13df51c38"
};
// The only account allowed into the admin area (also enforced in firestore.rules).
export const ownerEmail = 'melliferachemicals@gmail.com';
// Turn on after the Facebook app keys are saved in Firebase Authentication.
export const facebookLogin = false;
