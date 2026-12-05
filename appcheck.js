// Firebase App Check (reCAPTCHA v3).
//
// Every request the site sends to Firestore carries a short-lived App Check token that
// proves it came from this site in a real browser. That is what stops a script holding
// the public web key from writing to the database.
//
// Kept in its own small module so the public pages load only firebase/app and
// firebase/app-check, never the Firestore SDK.
import { firebaseConfig, recaptchaSiteKey } from './firebase-config';

let appP = null;
let acP = null;

export function fbApp() {
  if (!appP) appP = import('firebase/app').then(({ initializeApp }) => initializeApp(firebaseConfig));
  return appP;
}

// Returns a token, or '' when App Check is not configured or could not be reached.
export async function appCheckToken() {
  if (!recaptchaSiteKey) return '';
  try {
    if (!acP) {
      acP = (async () => {
        const [{ initializeAppCheck, ReCaptchaV3Provider, getToken }, app] = await Promise.all([import('firebase/app-check'), fbApp()]);
        const ac = initializeAppCheck(app, { provider: new ReCaptchaV3Provider(recaptchaSiteKey), isTokenAutoRefreshEnabled: true });
        return { getToken, ac };
      })();
    }
    const { getToken, ac } = await acP;
    const r = await getToken(ac);
    return r && r.token ? r.token : '';
  } catch {
    acP = null;
    return '';
  }
}
