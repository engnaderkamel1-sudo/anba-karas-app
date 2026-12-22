    // --- FIREBASE INITIALIZATION ---
    const firebaseConfig = {
      apiKey: "AIzaSyDpzXjAZ-VQfwNs_2yjMyQdhuOKl1khNUQ",
      authDomain: "anba-karas-projects.firebaseapp.com",
      projectId: "anba-karas-projects",
      storageBucket: "anba-karas-projects.firebasestorage.app",
      messagingSenderId: "747402974061",
      appId: "1:747402974061:web:b0831b41baa3e533544064",
      measurementId: "G-MSTGV49GW2"
    };

    if (typeof firebase !== 'undefined' && !firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    const auth = typeof firebase !== 'undefined' && firebase.auth ? firebase.auth() : null;
    const db = typeof firebase !== 'undefined' ? firebase.firestore() : null;
    
    if (db) {
      try {
        db.settings({
          cacheSizeBytes: firebase.firestore.CACHE_SIZE_UNLIMITED,
          experimentalForceLongPolling: true
        });
        db.enablePersistence().catch((err) => {
          console.warn("Persistence Error:", err.code);
        });
      } catch (e) {
        console.warn("Firestore settings error:", e);
      }
    }

    const { useState, useEffect, useRef, useMemo } = React;
    const urlParams = new URLSearchParams(window.location.search);
    const isReadOnly = urlParams.get('mode') === 'view' || urlParams.get('readonly') === 'true';
