    // --- COLLABORATION & GLOBAL SCREEN SHARING SERVICE ---
    // Manages online user presence, login notifications, and full-screen state mirroring
    const CollaborationService = {
      presenceInterval: null,
      visibilityHandler: null,
      unloadHandler: null,
      scrollThrottleTimer: null,
      knownCollaborators: new Set(),
      hasInitializedPresence: false,

      cleanupPresenceListeners() {
        if (this.presenceInterval) {
          clearInterval(this.presenceInterval);
          this.presenceInterval = null;
        }
        if (this.visibilityHandler) {
          document.removeEventListener('visibilitychange', this.visibilityHandler);
          this.visibilityHandler = null;
        }
        if (this.unloadHandler) {
          window.removeEventListener('beforeunload', this.unloadHandler);
          this.unloadHandler = null;
        }
      },

      // Register current user as active with their current page tab and ping every 75 seconds while visible
      startPresence(user, currentTab = 'execution') {
        if (!db || !user || !user.email) return;
        this.cleanupPresenceListeners();

        const safeId = user.email.replace(/[.@]/g, '_');
        const userRef = db.collection('app_collaborators').doc(safeId);
        let lastPingAt = 0;

        const ping = (tab, force = false) => {
          if (!force && document.visibilityState === 'hidden') return;
          const now = Date.now();
          if (!force && now - lastPingAt < 15000) return;
          lastPingAt = now;
          userRef.set({
            email: user.email,
            name: user.name || user.email.split('@')[0],
            role: user.role || 'servant',
            currentTab: tab || currentTab,
            lastActive: now
          }, { merge: true }).catch(err => console.warn('Presence ping err:', err));
        };

        ping(currentTab, true);
        this.presenceInterval = setInterval(() => {
          if (document.visibilityState === 'visible') {
            ping(window.__currentActiveTab || currentTab);
          }
        }, 75000);

        this.visibilityHandler = () => {
          if (document.visibilityState === 'visible') {
            ping(window.__currentActiveTab || currentTab);
          }
        };
        document.addEventListener('visibilitychange', this.visibilityHandler);

        // Remove presence on window unload
        this.unloadHandler = () => {
          try {
            userRef.delete();
          } catch(e) {}
        };
        window.addEventListener('beforeunload', this.unloadHandler);
      },

      updateCurrentTab(user, tab) {
        if (!db || !user || !user.email) return;
        const safeId = user.email.replace(/[.@]/g, '_');
        db.collection('app_collaborators').doc(safeId).set({
          currentTab: tab,
          lastActive: Date.now()
        }, { merge: true }).catch(() => {});
      },

      stopPresence(user) {
        this.cleanupPresenceListeners();
        if (db && user && user.email) {
          const safeId = user.email.replace(/[.@]/g, '_');
          db.collection('app_collaborators').doc(safeId).delete().catch(() => {});
        }
      },

      // Listen for other online collaborators active within last 3 minutes and notify when someone joins
      listenToOnlineCollaborators(currentUser, onUpdate, onUserJoined) {
        if (!db) return () => {};
        const safeCurrentId = currentUser?.email ? currentUser.email.replace(/[.@]/g, '_') : '';

        return db.collection('app_collaborators').onSnapshot(snap => {
          const now = Date.now();
          const activeList = [];
          snap.forEach(doc => {
            const data = doc.data();
            // Active if pinged in last 180 seconds (3 minutes) and not current user
            if (doc.id !== safeCurrentId && data.lastActive && (now - data.lastActive < 180000)) {
              activeList.push({ id: doc.id, ...data });

              // Detect newly entered user
              if (this.hasInitializedPresence && !this.knownCollaborators.has(doc.id)) {
                if (typeof onUserJoined === 'function') {
                  onUserJoined({ id: doc.id, ...data });
                }
              }
              this.knownCollaborators.add(doc.id);
            }
          });

          // Clean up users who went offline from known set
          const currentActiveIds = new Set(activeList.map(a => a.id));
          this.knownCollaborators.forEach(id => {
            if (!currentActiveIds.has(id)) this.knownCollaborators.delete(id);
          });

          this.hasInitializedPresence = true;
          onUpdate(activeList);
        }, err => console.warn('Collaborators listen err:', err));
      },

      // --- SCREEN SHARING & CO-BROWSING SESSION ---

      // Listen to the active global screen share session
      listenToScreenShareSession(onSessionUpdate) {
        if (!db) return () => {};
        return db.collection('app_live_sessions').doc('screen_share').onSnapshot(snap => {
          if (snap.exists) {
            onSessionUpdate(snap.data());
          } else {
            onSessionUpdate(null);
          }
        }, err => console.warn('Screen share session listen err:', err));
      },

      // Start broadcasting screen share to all or targeted user
      async startScreenShare(hostUser, initialTab, targetUser = null) {
        if (!db || !hostUser) return;
        const ref = db.collection('app_live_sessions').doc('screen_share');
        await ref.set({
          hostEmail: hostUser.email,
          hostName: hostUser.name || hostUser.email.split('@')[0],
          controllerEmail: hostUser.email,
          controllerName: hostUser.name || hostUser.email.split('@')[0],
          targetEmail: targetUser ? targetUser.email : null,
          targetName: targetUser ? (targetUser.name || targetUser.email.split('@')[0]) : 'الجميع',
          currentTab: initialTab || 'execution',
          activeModal: null, // modal name or null
          activeCaseId: null, // if reviewing a specific case
          scrollY: window.scrollY || 0,
          status: 'active',
          updatedAt: Date.now()
        });
      },

      // Update screen state (tab change, modal open/close, case selection)
      async updateScreenState(state) {
        if (!db) return;
        const ref = db.collection('app_live_sessions').doc('screen_share');
        await ref.set({
          ...state,
          updatedAt: Date.now()
        }, { merge: true });
      },

      // Send scroll position with throttling (100ms)
      broadcastScroll(scrollY) {
        if (!db) return;
        if (this.scrollThrottleTimer) return;
        this.scrollThrottleTimer = setTimeout(() => {
          this.scrollThrottleTimer = null;
          const ref = db.collection('app_live_sessions').doc('screen_share');
          ref.set({
            scrollY: Math.round(scrollY),
            updatedAt: Date.now()
          }, { merge: true }).catch(() => {});
        }, 120);
      },

      // Pass control to another user
      async passControl(targetUser) {
        if (!db || !targetUser) return;
        const ref = db.collection('app_live_sessions').doc('screen_share');
        await ref.update({
          controllerEmail: targetUser.email,
          controllerName: targetUser.name || targetUser.email.split('@')[0],
          updatedAt: Date.now()
        });
      },

      // End screen sharing session
      async endScreenShare() {
        if (!db) return;
        try {
          await db.collection('app_live_sessions').doc('screen_share').delete();
        } catch(e) {
          console.warn('End screen share err:', e);
        }
      },

      // --- BACKWARD-COMPATIBLE LIVE EXCEL IMPORT CO-PILOT METHODS ---
      listenToLiveExcelSession(callback) {
        if (!db) return () => {};
        return db.collection('app_live_sessions').doc('excel_legacy_live').onSnapshot(snap => {
          if (snap.exists) {
            callback(snap.data());
          } else {
            callback(null);
          }
        }, err => console.warn('Excel session listen err:', err));
      },

      async updateLiveSessionData(data) {
        if (!db) return;
        const ref = db.collection('app_live_sessions').doc('excel_legacy_live');
        await ref.set({
          ...data,
          updatedAt: Date.now()
        }, { merge: true });
      },

      async endLiveSession() {
        if (!db) return;
        try {
          await db.collection('app_live_sessions').doc('excel_legacy_live').delete();
        } catch(e) {
          console.warn('End live session err:', e);
        }
      }
    };
