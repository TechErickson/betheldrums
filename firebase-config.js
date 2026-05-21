window.bethelFirebaseConfig = {
  apiKey: "AIzaSyBbWGdy5KBHz16uD_36lCSftPa_yPV2H04",
  authDomain: "bethel-2e4b1.firebaseapp.com",
  projectId: "bethel-2e4b1",
  storageBucket: "bethel-2e4b1.firebasestorage.app",
  messagingSenderId: "718024128756",
  appId: "1:718024128756:web:a47d11af6936c9abf406a1",
  measurementId: "G-ZQM5KG4ZW5"
};

(function initBethelFirebase() {
  const config = window.bethelFirebaseConfig || {};
  const missingConfig = !config.apiKey || config.apiKey.includes("YOUR_") || !config.projectId || config.projectId.includes("YOUR_");

  window.bethelFirebase = {
    ready: false,
    auth: null,
    db: null,
    error: missingConfig ? "Add your Firebase project config in firebase-config.js." : ""
  };

  if (missingConfig) {
    console.warn(window.bethelFirebase.error);
    return;
  }

  if (!window.firebase) {
    window.bethelFirebase.error = "Firebase SDK did not load.";
    console.error(window.bethelFirebase.error);
    return;
  }

  try {
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(config);
    window.bethelFirebase = {
      ready: true,
      auth: app.auth(),
      db: app.firestore(),
      error: ""
    };
  } catch (error) {
    window.bethelFirebase.error = error.message || "Firebase initialization failed.";
    console.error(error);
  }
})();
