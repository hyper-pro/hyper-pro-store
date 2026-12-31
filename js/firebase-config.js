// Hyper Pro Store — Firebase SDK v13.5.1 (Compat — works on file://, localhost & GitHub Pages)
(function () {
  var firebaseConfig = {
    apiKey: "AIzaSyA7mRFXPig2lcAgqKj50j2tzhBm3hloamE",
    authDomain: "hyper-pro-store.firebaseapp.com",
    projectId: "hyper-pro-store",
    storageBucket: "hyper-pro-store.firebasestorage.app",
    messagingSenderId: "944964524088",
    appId: "1:944964524088:web:92bb0f0d90e6ae75bb2ecd",
    measurementId: "G-8WQLCNLHQR"
  };

  var app = firebase.apps && firebase.apps.length
    ? firebase.app()
    : firebase.initializeApp(firebaseConfig);
  var db = firebase.firestore();
  var FieldValue = firebase.firestore.FieldValue;

  var analytics = null;
  try {
    if (window.location.protocol !== "file:" && typeof firebase.analytics === "function") {
      analytics = firebase.analytics();
    }
  } catch (e) {
    // Ignore analytics init errors in ad-blocked / local environments
  }

  window.HP_FIREBASE = {
    app: app,
    db: db,
    FieldValue: FieldValue,
    analytics: analytics,
    config: firebaseConfig
  };
})();
