// src/firebaseConfig.ts
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {

  // @ts-ignore
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,

// @ts-ignore
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,

// @ts-ignore
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,

// @ts-ignore
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,

// @ts-ignore
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,

// @ts-ignore
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// The app and the live site share one Firebase project, so use the emulators to test without touching real data.
if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099');
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export { auth, db, storage };
