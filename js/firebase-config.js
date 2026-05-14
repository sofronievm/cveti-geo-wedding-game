// ==========================================
// Firebase Configuration — REPLACE THESE VALUES
// ==========================================
// Steps:
//   1. Go to https://console.firebase.google.com/
//   2. Create a new project (or select an existing one)
//   3. Click "Add app" → Web (</>)
//   4. Copy the firebaseConfig object below
//   5. In Firestore → Rules, set:
//        allow read, write: if true;
//      (fine for a private friends site — lock down later if needed)
// ==========================================

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyB-hIHaUAU9mCG0oZF-7tI_JtBXIoMZpTc",
  authDomain: "cveti-geo-autism-game.firebaseapp.com",
  projectId: "cveti-geo-autism-game",
  storageBucket: "cveti-geo-autism-game.firebasestorage.app",
  messagingSenderId: "399030923417",
  appId: "1:399030923417:web:0ef66470a70dcaf36dc808",
  measurementId: "G-XB4E9W97BD"
};
// Only initialize if not already initialized
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const db = firebase.firestore();
