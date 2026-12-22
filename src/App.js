function App() {
      // 3-Second Fullscreen Splash Screen
      const [showSplash, setShowSplash] = useState(true);
      useEffect(() => {
        const timer = setTimeout(() => {
          setShowSplash(false);
        }, 3000);
        return () => clearTimeout(timer);
      }, []);

      const [activeTab, setActiveTab] = useState('analytics'); // Default: Analytics & Reports Dashboard
      useEffect(() => {
        if (!window.__currentActiveTab) window.__currentActiveTab = 'analytics';
      }, []);
      const [showExportModal, setShowExportModal] = useState(false);
      const [exportVisitData, setExportVisitData] = useState(null);
      
      
      // Sync scroll position when controller in active screen share session
      useEffect(() => {
        if (!activeScreenShare || !isScreenShareController) return;
        const handleScroll = () => {
          CollaborationService.broadcastScroll(window.scrollY);
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
      }, [activeScreenShare, isScreenShareController]);

      // Broadcast tab change when controller in screen share
      const switchTab = (tab) => {
        setActiveTab(tab);
        window.__currentActiveTab = tab;
        setIsSidebarOpen(false);
        if (currentUser) CollaborationService.updateCurrentTab(currentUser, tab);
        if (activeScreenShare && isScreenShareController) {
          CollaborationService.updateScreenState({ currentTab: tab });
        }
      };

      const openExportModal = (visitData) => {
         setExportVisitData(visitData);
         setShowExportModal(true);
      };
      const [isSidebarOpen, setIsSidebarOpen] = useState(true);
      const [syncStatus, setSyncStatus] = useState('synced');
      
      const [allVisits, setAllVisits] = useState(() => {
        try {
          const cached = localStorage.getItem('anba_karas_visits_cache');
          if (cached) {
            const parsed = JSON.parse(cached);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
          }
        } catch(e) {}
        return [];
      });
      const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
      const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
      const isReadOnly = urlParams.get('mode') === 'view' || urlParams.get('readonly') === 'true';
      const [showGlobalSearch, setShowGlobalSearch] = useState(false);
      const [showBackupModal, setShowBackupModal] = useState(false);
      const [showUsersModal, setShowUsersModal] = useState(false);
      const [showProfileModal, setShowProfileModal] = useState(false);
      const [showVisitChoiceModal, setShowVisitChoiceModal] = useState(false);
      const [showLegacyChoiceModal, setShowLegacyChoiceModal] = useState(false);
      const [showAddLegacyModal, setShowAddLegacyModal] = useState(false);
      const [isAddMenuOpen, setIsAddMenuOpen] = useState(true);
      const [showImportLegacyModal, setShowImportLegacyModal] = useState(false);
      const [currentUser, setCurrentUser] = useState(() => {
        return typeof AuthService !== 'undefined' ? AuthService.getSavedSession() : null;
      });
      const [authLoading, setAuthLoading] = useState(() => {
        return typeof AuthService !== 'undefined' ? !AuthService.getSavedSession() : false;
      });
      const [authSdkChecked, setAuthSdkChecked] = useState(false);
      const [pendingServantsCount, setPendingServantsCount] = useState(0);
      const [onlineCollaborators, setOnlineCollaborators] = useState([]);
      const [incomingLiveSession, setIncomingLiveSession] = useState(null);
      const [activeScreenShare, setActiveScreenShare] = useState(null);
      const [isScreenShareController, setIsScreenShareController] = useState(false);
      const [collaboratorToast, setCollaboratorToast] = useState(null);
      const [dismissedSessionId, setDismissedSessionId] = useState(null);
      const [showOnlinePopover, setShowOnlinePopover] = useState(false);
      const [showUnifyNamesModal, setShowUnifyNamesModal] = useState(false);

      const [quickActionModalCase, setQuickActionModalCase] = useState(null);
      const [currentVisitId, setCurrentVisitId] = useState(() => {
        try {
          return localStorage.getItem('anba_karas_active_visit_id') || null;
        } catch(e) {
          return null;
        }
      });
      const [viewingArchive, setViewingArchive] = useState(null);
      const [editingVisitSchedule, setEditingVisitSchedule] = useState(null);

      const [data, setData] = useState({ visitId: uuidv4(), location: '', date: new Date().toISOString().split('T')[0], churches: [], createdAt: Date.now() });
      const dataRef = useRef(data);
      useEffect(() => {
        dataRef.current = data;
      }, [data]);

      // Multi-step Undo / Redo History Engine
      const MAX_UNDO_STEPS = 30;
      const undoStackRef = useRef([]);
      const redoStackRef = useRef([]);
      const isApplyingHistoryRef = useRef(false);
      const undoActionRef = useRef(null);
      const redoActionRef = useRef(null);
      const undoDropdownRef = useRef(null);
      const [showUndoDropdown, setShowUndoDropdown] = useState(false);
      const [isApplyingHistory, setIsApplyingHistory] = useState(false);
      const [historyMeta, setHistoryMeta] = useState({
        undoCount: 0,
        redoCount: 0,
        undoTopLabel: '',
        redoTopLabel: '',
        undoItems: []
      });

      const cloneVisitSnapshot = (obj) => {
        if (!obj) return null;
        try { return JSON.parse(JSON.stringify(obj)); } catch (e) { return obj; }
      };

      const syncHistoryMeta = () => {
        const u = undoStackRef.current;
        const r = redoStackRef.current;
        setHistoryMeta({
          undoCount: u.length,
          redoCount: r.length,
          undoTopLabel: u.length > 0 ? u[u.length - 1].label : '',
          redoTopLabel: r.length > 0 ? r[r.length - 1].label : '',
          undoItems: u.slice().reverse().map(item => ({
            id: item.id,
            label: item.label,
            timestamp: item.timestamp
          }))
        });
      };

      const pushUndoEntry = (entry) => {
        if (!entry || isApplyingHistoryRef.current || isReadOnly) return;
        undoStackRef.current.push(entry);
        if (undoStackRef.current.length > MAX_UNDO_STEPS) {
          undoStackRef.current = undoStackRef.current.slice(-MAX_UNDO_STEPS);
        }
        redoStackRef.current = [];
        syncHistoryMeta();
      };

      useEffect(() => {
        if (!showUndoDropdown) return;
        const handleOutside = (e) => {
          if (undoDropdownRef.current && !undoDropdownRef.current.contains(e.target)) {
            setShowUndoDropdown(false);
          }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
      }, [showUndoDropdown]);

      // Authentication State Listener & Local Session Resilience
      useEffect(() => {
        const saved = typeof AuthService !== 'undefined' ? AuthService.getSavedSession() : null;
        if (saved && !currentUser) {
          setCurrentUser(saved);
          setAuthLoading(false);
        }

        if (!auth) {
          setAuthSdkChecked(true);
          setAuthLoading(false);
          return;
        }

        const unsubAuth = auth.onAuthStateChanged(async (authUser) => {
          if (authUser) {
            try {
              const profile = await AuthService.syncUserProfile(authUser);
              setCurrentUser(profile);
              AuthService.saveSession(profile);
            } catch (err) {
              console.warn('Error syncing user profile:', err);
              setCurrentUser(prev => {
                const updated = prev || {
                  uid: authUser.uid,
                  email: authUser.email,
                  name: authUser.displayName || authUser.email,
                  role: AuthService.isSuperAdminEmail(authUser.email) ? 'admin' : 'servant',
                  status: AuthService.isSuperAdminEmail(authUser.email) ? 'approved' : 'pending'
                };
                AuthService.saveSession(updated);
                return updated;
              });
            }
          } else {
            const currentSession = typeof AuthService !== 'undefined' ? AuthService.getSavedSession() : null;
            if (currentSession && currentSession.isMasterLogin) {
              // Preserve master offline session
            } else {
              setCurrentUser(null);
              if (typeof AuthService !== 'undefined') AuthService.clearSession();
            }
          }
          setAuthSdkChecked(true);
          setAuthLoading(false);
        });

        const timer = setTimeout(() => {
          setAuthSdkChecked(true);
          setAuthLoading(false);
        }, 1200);

        return () => {
          unsubAuth();
          clearTimeout(timer);
        };
      }, []);

      // Real-time listener for current user's approval status & role in Firestore
      useEffect(() => {
        if (!db || !currentUser || !currentUser.uid || currentUser.isMasterLogin) return;
        const unsubProfile = db.collection('users').doc(currentUser.uid).onSnapshot(doc => {
          if (!doc.exists) return;
          const live = doc.data();
          setCurrentUser(prev => {
            if (!prev || prev.uid !== currentUser.uid) return prev;
            if (prev.status === live.status && prev.role === live.role && prev.name === live.name) return prev;
            const merged = { ...prev, ...live };
            if (typeof AuthService !== 'undefined') AuthService.saveSession(merged);
            if (live.status && live.status !== 'approved' && prev.status === 'approved') {
              window.notifyWarning('تم تغيير حالة حسابك على السيرفر. يرجى مراجعة المشرف.');
            }
            return merged;
          });
        }, err => console.warn('User profile listener error:', err));
        return () => unsubProfile();
      }, [currentUser?.uid, currentUser?.isMasterLogin]);

      // Pending Servants count listener for Admins
      useEffect(() => {
        if (!db || !currentUser || currentUser.role !== 'admin') {
          setPendingServantsCount(0);
          return;
        }
        const unsubPending = db.collection('users')
          .where('status', '==', 'pending')
          .onSnapshot(snap => {
            setPendingServantsCount(snap.size);
          }, err => console.warn('Pending users listener error:', err));
        return () => unsubPending();
      }, [currentUser]);

      // Real-Time Collaboration Presence & Live Sessions
      useEffect(() => {
        if (!currentUser || typeof CollaborationService === 'undefined') return;

        CollaborationService.startPresence(currentUser);

        const unsubCollab = CollaborationService.listenToOnlineCollaborators(currentUser, (collaborators) => {
          setOnlineCollaborators(collaborators);
        });

        const unsubLive = CollaborationService.listenToLiveExcelSession((session) => {
          if (session && session.status === 'active' && session.hostEmail !== currentUser.email) {
            setIncomingLiveSession(session);
          } else {
            setIncomingLiveSession(null);
          }
        });

        return () => {
          CollaborationService.stopPresence(currentUser);
          if (typeof unsubCollab === 'function') unsubCollab();
          if (typeof unsubLive === 'function') unsubLive();
        };
      }, [currentUser]);

      // Real-Time Firestore Synchronization
      useEffect(() => {
        if (!db) return;
        const unsubscribe = db.collection('visits').onSnapshot(snapshot => {
          const list = [];
          snapshot.forEach(doc => {
            const rawDoc = doc.data() || {};
            list.push(ensureUniqueVisitEntityIds({ ...rawDoc, id: doc.id, _docId: doc.id }));
          });
          list.sort((a, b) => b.createdAt - a.createdAt);
          allVisitsRef.current = list;
          setAllVisits(list);
          try {
            localStorage.setItem('anba_karas_visits_cache', JSON.stringify(list));
          } catch(e) {
            console.warn('Could not cache visits', e);
          }

          // Update Active Entry if another device modifies it
          setCurrentVisitId(prevId => {
             const activeList = list.filter(v => !v.isDeleted);
             if (prevId) {
                 const updated = activeList.find(v => v.id === prevId);
                 if (updated) {
                     setData(prev => {
                         if (prev && (prev.id === updated.id || prev.visitId === updated.id)) {
                             // Only accept remote changes if newer than our local edits
                             if ((updated.updatedAt || 0) > (prev.updatedAt || 0)) {
                                 return updated;
                             }
                             return prev;
                         }
                         return updated;
                     });
                     return prevId;
                 }
             }
             // Do not automatically overwrite fresh entry data with the first archived visit
             return prevId; 
          });

          // Update Archive Details if open and modified remotely
          setViewingArchive(prev => {
             if (prev) {
                 const updated = list.find(v => v.id === prev.id);
                 return updated || prev;
             }
             return prev;
          });

        }, (error) => {
          console.error("Realtime sync error:", error);
        });
        return () => unsubscribe();
      }, []);

      const allVisitsRef = useRef(allVisits);
      useEffect(() => {
        allVisitsRef.current = allVisits;
      }, [allVisits]);

      // Remove undefined properties recursively before sending documents to Firestore
      const stripUndefinedDeep = (val) => {
        if (val === undefined) return null;
        if (val === null || typeof val !== 'object') return val;
        if (Array.isArray(val)) {
          return val.map(item => item === undefined ? null : stripUndefinedDeep(item));
        }
        const out = {};
        Object.keys(val).forEach(k => {
          const v = val[k];
          if (v !== undefined) {
            out[k] = stripUndefinedDeep(v);
          }
        });
        return out;
      };

      // Merge payments array when two users modified payments concurrently relative to base
      const mergePaymentsConcurrent = (freshPayments = [], updPayments = [], basePayments = []) => {
        const baseMap = new Map((basePayments || []).map(p => [p.id, p]));
        const freshMap = new Map((freshPayments || []).map(p => [p.id, p]));
        const updMap = new Map((updPayments || []).map(p => [p.id, p]));

        const updAdded = (updPayments || []).filter(p => !baseMap.has(p.id));
        const freshAdded = (freshPayments || []).filter(p => !baseMap.has(p.id));

        // If upd deleted or modified existing payments and fresh didn't add anything, prefer upd + freshAdded
        const result = [];
        const seen = new Set();

        (freshPayments || []).forEach(fp => {
          if (updMap.has(fp.id)) {
            result.push(updMap.get(fp.id));
            seen.add(fp.id);
          } else if (!baseMap.has(fp.id)) {
            // Newly added by another user
            result.push(fp);
            seen.add(fp.id);
          }
          // If it was in baseMap and missing in updMap, this user deleted it -> omit
        });

        updAdded.forEach(up => {
          if (!seen.has(up.id)) {
            result.push(up);
            seen.add(up.id);
          }
        });

        // Also ensure any freshAdded not yet included are present
        freshAdded.forEach(fp => {
          if (!seen.has(fp.id)) {
            result.push(fp);
            seen.add(fp.id);
          }
        });

        return result;
      };

      // Merge churches/groups/cases against fresh server state using base snapshot diff
      const mergeVisitChurches = (fresh, upd, base = null) => {
        if (!Array.isArray(fresh.churches) || !Array.isArray(upd.churches)) {
          return upd.churches || fresh.churches || [];
        }

        const baseChurches = Array.isArray(base?.churches) ? base.churches : [];
        const mergedChurches = upd.churches.map(updCh => {
          const freshCh = fresh.churches.find(c => c.id === updCh.id);
          if (!freshCh) return updCh;
          const baseCh = baseChurches.find(c => c.id === updCh.id);

          const baseGroups = Array.isArray(baseCh?.servantsGroups) ? baseCh.servantsGroups : [];
          const mergedGroups = (updCh.servantsGroups || []).map(updGrp => {
            const freshGrp = (freshCh.servantsGroups || []).find(g => g.id === updGrp.id);
            if (!freshGrp) return updGrp;
            const baseGrp = baseGroups.find(g => g.id === updGrp.id);

            const baseCases = Array.isArray(baseGrp?.cases) ? baseGrp.cases : [];
            const mergedCases = (updGrp.cases || []).map(updCase => {
              const freshCase = (freshGrp.cases || []).find(c => c.id === updCase.id);
              if (!freshCase) return updCase;
              const baseCase = baseCases.find(c => c.id === updCase.id);

              if (baseCase) {
                // If this user did not touch this case, preserve fresh server case completely
                if (JSON.stringify(updCase) === JSON.stringify(baseCase)) {
                  return freshCase;
                }

                // Field-level diff merge so concurrent edits on different fields/payments survive
                const mergedCase = { ...freshCase };
                const allKeys = new Set([...Object.keys(updCase), ...Object.keys(baseCase)]);
                allKeys.forEach(k => {
                  if (k === 'payments') return;
                  if (JSON.stringify(updCase[k]) !== JSON.stringify(baseCase[k])) {
                    if (updCase[k] !== undefined) {
                      mergedCase[k] = updCase[k];
                    } else {
                      delete mergedCase[k];
                    }
                  }
                });

                const updPayStr = JSON.stringify(updCase.payments || []);
                const basePayStr = JSON.stringify(baseCase.payments || []);
                const freshPayStr = JSON.stringify(freshCase.payments || []);

                if (updPayStr === basePayStr) {
                  mergedCase.payments = freshCase.payments || [];
                } else if (freshPayStr === basePayStr) {
                  mergedCase.payments = updCase.payments || [];
                } else {
                  mergedCase.payments = mergePaymentsConcurrent(freshCase.payments, updCase.payments, baseCase.payments);
                }

                return mergedCase;
              }

              return { ...freshCase, ...updCase };
            });

            // Re-add cases added concurrently on server that were not in baseGrp
            (freshGrp.cases || []).forEach(fc => {
              if (!mergedCases.some(mc => mc.id === fc.id)) {
                const existedInBase = baseCases.some(bc => bc.id === fc.id);
                if (!existedInBase) mergedCases.push(fc);
              }
            });

            return { ...updGrp, cases: mergedCases };
          });

          (freshCh.servantsGroups || []).forEach(fg => {
            if (!mergedGroups.some(mg => mg.id === fg.id)) {
              const existedInBase = baseGroups.some(bg => bg.id === fg.id);
              if (!existedInBase) mergedGroups.push(fg);
            }
          });

          return { ...updCh, servantsGroups: mergedGroups };
        });

        fresh.churches.forEach(fc => {
          if (!mergedChurches.some(mc => mc.id === fc.id)) {
            const existedInBase = baseChurches.some(bc => bc.id === fc.id);
            if (!existedInBase) mergedChurches.push(fc);
          }
        });

        return mergedChurches;
      };

      const updateData = (updater) => {
        const prev = dataRef.current;
        const next = typeof updater === 'function' ? updater(prev) : updater;
        const now = Date.now();
        next.updatedAt = now;

        if (!isApplyingHistoryRef.current && !isReadOnly) {
          const visitKey = currentVisitId || prev?.id || prev?.visitId;
          const prevSnap = cloneVisitSnapshot(prev);
          const nextSnap = cloneVisitSnapshot(next);
          const pStats = countVisitEntities(prevSnap);
          const nStats = countVisitEntities(nextSnap);
          const sameStructure = pStats.churches === nStats.churches && pStats.groups === nStats.groups && pStats.cases === nStats.cases;
          const top = undoStackRef.current[undoStackRef.current.length - 1];
          if (
            sameStructure &&
            top &&
            top.type === 'visit_update' &&
            top.isActiveVisit &&
            top.visitId === visitKey &&
            (now - (top.lastEditedAt || 0) < 1500)
          ) {
            top.afterSnapshot = nextSnap;
            top.lastEditedAt = now;
            redoStackRef.current = [];
            syncHistoryMeta();
          } else {
            pushUndoEntry({
              id: uuidv4(),
              type: 'visit_update',
              visitId: visitKey,
              isActiveVisit: true,
              label: describeVisitChange(prevSnap, nextSnap),
              beforeSnapshot: prevSnap,
              afterSnapshot: nextSnap,
              timestamp: now,
              lastEditedAt: now
            });
          }
        }

        dataRef.current = next;
        setData(next);

        // Safe cloud write ONLY triggered by explicit user actions
        if (db && currentVisitId && !isReadOnly) {
           setSyncStatus('syncing');
           const latestRemote = (allVisitsRef.current || []).find(v => v.id === currentVisitId);
           const mergedChurches = (isApplyingHistoryRef.current || !latestRemote)
             ? (next.churches || [])
             : mergeVisitChurches(latestRemote, next, prev);
           const toSave = stripUndefinedDeep({
             ...(latestRemote || {}),
             ...next,
             churches: mergedChurches,
             id: currentVisitId,
             visitId: currentVisitId,
             updatedAt: now
           });
           if (!toSave.createdAt) toSave.createdAt = now;
           db.collection('visits').doc(currentVisitId).set(toSave)
             .then(() => {
               setSyncStatus('synced');
               if (typeof BackupService !== 'undefined') {
                 BackupService.notifyDataChanged(db, () => allVisitsRef.current);
               }
             })
             .catch((err) => {
               console.error('updateData write error:', err);
               setSyncStatus('error');
               if (err && (err.code === 'permission-denied' || err.code === 'unauthenticated')) {
                 handleCloudAuthRejection();
               }
             });
        }
      };

      const handleEditVisit = (visit) => {
        setData(visit);
        setCurrentVisitId(visit.id);
        try {
          localStorage.setItem('anba_karas_active_visit_id', visit.id);
        } catch(e) {}
        setActiveTab('entry');
      };

      const handleDeleteVisit = async (visitId) => {
        window.showConfirm({
          title: 'نقل إلى سلة المهملات',
          message: 'هل أنت متأكد من نقل هذه الزيارة إلى سلة المهملات؟ يمكنك استعادتها خلال 30 يوماً.',
          confirmText: 'نقل للسلة',
          cancelText: 'إلغاء',
          isDangerous: true,
          onConfirm: async () => {
            if(isReadOnly) { window.notifyWarning('عذراً، أنت في وضع المشاهدة فقط.'); return; }
            try {
                const target = (allVisitsRef.current || []).find(v => v.id === visitId);
                const wasActive = currentVisitId === visitId;
                await db.collection('visits').doc(visitId).update({ isDeleted: true, deletedAt: Date.now() });
                pushUndoEntry({
                  id: uuidv4(),
                  type: 'visit_trash',
                  visitId,
                  wasActive,
                  label: `نقل زيارة (${target?.location || target?.date || 'زيارة'}) للسلة`,
                  beforeSnapshot: target ? cloneVisitSnapshot(target) : null,
                  timestamp: Date.now()
                });
                window.notifySuccess('تم نقل الزيارة إلى سلة المهملات بنجاح.');
                if (wasActive) {
                     const newId = uuidv4();
                     setData({ visitId: newId, location: '', date: new Date().toISOString().split('T')[0], churches: [], createdAt: Date.now() });
                     setCurrentVisitId(newId);
                }
            } catch (e) {
                console.error(e);
                window.notifyError('حدث خطأ أثناء النقل لسلة المهملات.');
            }
          }
        });
      };

      const handleRestoreVisit = async (visitId) => {
          if (isReadOnly) { window.notifyWarning('عذراً، أنت في وضع المشاهدة فقط.'); return; }
          try {
              const target = (allVisitsRef.current || []).find(v => v.id === visitId);
              await db.collection('visits').doc(visitId).update({ isDeleted: false, deletedAt: firebase.firestore.FieldValue.delete() });
              pushUndoEntry({
                id: uuidv4(),
                type: 'visit_restore',
                visitId,
                label: `استعادة زيارة (${target?.location || target?.date || 'زيارة'}) من السلة`,
                beforeSnapshot: target ? cloneVisitSnapshot(target) : null,
                timestamp: Date.now()
              });
              window.notifySuccess('تم استعادة الزيارة من سلة المهملات بنجاح!');
          } catch (e) {
              console.error(e);
              window.notifyError('حدث خطأ أثناء الاستعادة.');
          }
      };

      const handlePermanentDelete = async (visitId) => {
          window.showConfirm({
            title: 'حذف نهائي للأبد',
            message: 'هل أنت متأكد من حذف هذه الزيارة نهائياً للأبد؟ لا يمكن التراجع عن هذا الإجراء إطلاقاً.',
            confirmText: 'نعم، حذف نهائي',
            cancelText: 'إلغاء',
            isDangerous: true,
            onConfirm: async () => {
              if (isReadOnly) { window.notifyWarning('عذراً، أنت في وضع المشاهدة فقط.'); return; }
              try {
                  const target = (allVisitsRef.current || []).find(v => v.id === visitId);
                  await db.collection('visits').doc(visitId).delete();
                  if (target) {
                    pushUndoEntry({
                      id: uuidv4(),
                      type: 'visit_delete',
                      label: `حذف نهائي لزيارة (${target.location || target.date || 'زيارة'})`,
                      deletedVisits: [cloneVisitSnapshot(target)],
                      timestamp: Date.now()
                    });
                  }
                  window.notifySuccess('تم حذف الزيارة نهائياً للأبد.');
              } catch (e) {
                  console.error(e);
                  window.notifyError('حدث خطأ أثناء الحذف النهائي.');
              }
            }
          });
      };

      const handleEmptyTrash = async () => {
          const deletedVisits = allVisits.filter(v => v.isDeleted);
          if (deletedVisits.length === 0) return;
          window.showConfirm({
            title: 'تفريغ سلة المهملات',
            message: 'هل أنت متأكد من إفراغ سلة المهملات بالكامل؟ سيتم حذف جميع الزيارات المحذوفة نهائياً للأبد.',
            confirmText: 'تفريغ السلة بالكامل',
            cancelText: 'إلغاء',
            isDangerous: true,
            onConfirm: async () => {
              if (isReadOnly) { window.notifyWarning('عذراً، أنت في وضع المشاهدة فقط.'); return; }
              try {
                  const batch = db.batch();
                  deletedVisits.forEach(v => {
                      batch.delete(db.collection('visits').doc(v.id));
                  });
                  await batch.commit();
                  pushUndoEntry({
                    id: uuidv4(),
                    type: 'visit_delete',
                    label: `تفريغ سلة المهملات (${deletedVisits.length} زيارة)`,
                    deletedVisits: deletedVisits.map(cloneVisitSnapshot),
                    timestamp: Date.now()
                  });
                  window.notifySuccess('تم إفراغ سلة المهملات بالكامل.');
              } catch(e) {
                  console.error(e);
                  window.notifyError('حدث خطأ أثناء إفراغ سلة المهملات.');
              }
            }
          });
      };


      // Online/Offline, Unsaved-Sync Guard & Global Search Ctrl+K listeners
      const pendingRetriesRef = useRef({});
      const [pendingRetryCount, setPendingRetryCount] = useState(0);
      const [showPendingModal, setShowPendingModal] = useState(false);
      const syncStatusRef = useRef(syncStatus);
      const sizeWarnedVisitsRef = useRef(new Set());
      const authWarnedRef = useRef(false);

      const getPendingStorageKey = (uid) => `anba_karas_pending_retries_${uid || 'default'}`;

      const persistPendingRetries = (uidOverride = null) => {
        try {
          const uid = uidOverride || currentUser?.uid || (typeof AuthService !== 'undefined' ? AuthService.getSavedSession()?.uid : null);
          const key = getPendingStorageKey(uid);
          const entries = Object.keys(pendingRetriesRef.current || {});
          if (entries.length === 0) {
            localStorage.removeItem(key);
          } else {
            localStorage.setItem(key, JSON.stringify(pendingRetriesRef.current));
          }
        } catch (e) {
          console.warn('Could not persist pending retries:', e);
        }
      };

      useEffect(() => {
        try {
          const key = getPendingStorageKey(currentUser?.uid);
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
              pendingRetriesRef.current = { ...parsed, ...pendingRetriesRef.current };
              const count = Object.keys(pendingRetriesRef.current).length;
              setPendingRetryCount(count);
              setSyncStatus('error');
            }
          }
        } catch (e) {}
      }, [currentUser?.uid]);

      useEffect(() => {
        syncStatusRef.current = syncStatus;
      }, [syncStatus]);

      const handleCloudAuthRejection = (message = 'انتهت جلسة الأمان مع السيرفر أو تم رفض الصلاحية. يرجى تسجيل الدخول مجدداً لضمان حفظ تعديلاتك.') => {
        window.notifyError(message);
        if (currentUser && !currentUser.isMasterLogin && auth && !auth.currentUser) {
          if (typeof AuthService !== 'undefined') AuthService.clearSession();
          setCurrentUser(null);
        }
      };

      useEffect(() => {
        if (authSdkChecked && !authLoading && currentUser && auth && !auth.currentUser && !currentUser.isMasterLogin) {
          if (currentUser.role !== 'admin') {
            if (typeof AuthService !== 'undefined') AuthService.clearSession();
            setCurrentUser(null);
            if (!authWarnedRef.current) {
              authWarnedRef.current = true;
              window.notifyWarning('انتهت جلسة الأمان مع السيرفر. يرجى تسجيل الدخول مجدداً قبل البدء في التعديل.');
            }
          } else if (!authWarnedRef.current) {
            authWarnedRef.current = true;
            window.notifyWarning('تنبيه: جلسة المصادقة السحابية غير نشطة حالياً. إذا واجهت رفضاً في الحفظ يرجى تسجيل الخروج ثم الدخول مجدداً.');
          }
        }
      }, [authSdkChecked, authLoading, currentUser]);

      useEffect(() => {
        const handleOnline = () => {
          setIsOnline(true);
          window.notifySuccess('🌐 تم استعادة الاتصال بالإنترنت بنجاح!');
          const pendingList = Object.values(pendingRetriesRef.current || {});
          if (pendingList.length > 0) {
            setTimeout(() => {
              retryPendingUpdates();
            }, 600);
          }
        };
        const handleOffline = () => {
          setIsOnline(false);
          window.notifyWarning('📴 أنت تعمل في وضع عدم الاتصال - تم حفظ البيانات محلياً على جهازك.');
        };
        const handleKeyDown = (e) => {
          if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
            e.preventDefault();
            setShowGlobalSearch(prev => !prev);
            return;
          }
          const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
          const isEditingText = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
          if (isEditingText) return;
          if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
            if (undoActionRef.current) {
              e.preventDefault();
              undoActionRef.current(1);
            }
          } else if ((e.ctrlKey || e.metaKey) && ((e.key === 'y' || e.key === 'Y') || (e.shiftKey && (e.key === 'z' || e.key === 'Z')))) {
            if (redoActionRef.current) {
              e.preventDefault();
              redoActionRef.current();
            }
          }
        };
        const handleBeforeUnload = (e) => {
          const hasPending = Object.keys(pendingRetriesRef.current || {}).length > 0;
          if (syncStatusRef.current === 'syncing' || syncStatusRef.current === 'error' || hasPending) {
            e.preventDefault();
            e.returnValue = '';
          }
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('beforeunload', handleBeforeUnload);

        return () => {
          window.removeEventListener('online', handleOnline);
          window.removeEventListener('offline', handleOffline);
          window.removeEventListener('keydown', handleKeyDown);
          window.removeEventListener('beforeunload', handleBeforeUnload);
        };
      }, []);

      const handleNavigateToCase = (item) => {
        setActiveTab('installments');
      };

      const handleQuickPay = (item) => {
        setQuickActionModalCase(item);
      };

      const markVisitPendingRetry = (upd, reason, activityInfo) => {
        if (!upd || !upd.id) return;
        pendingRetriesRef.current[upd.id] = { upd, reason, activityInfo, savedAt: Date.now() };
        setPendingRetryCount(Object.keys(pendingRetriesRef.current).length);
        persistPendingRetries();
      };

      const clearVisitPendingRetry = (visitId) => {
        if (!visitId || !pendingRetriesRef.current[visitId]) return;
        delete pendingRetriesRef.current[visitId];
        setPendingRetryCount(Object.keys(pendingRetriesRef.current).length);
        persistPendingRetries();
      };

      const discardPendingRetry = (visitId) => {
        window.showConfirm({
          title: 'تجاهل التعديل المعلق',
          message: 'هل أنت متأكد من إزالة هذا التعديل المعلق من قائمة المحاولة؟ لن يتم رفعه للسيرفر.',
          confirmText: 'نعم، إزالة',
          cancelText: 'تراجع',
          isDangerous: true,
          onConfirm: () => {
            clearVisitPendingRetry(visitId);
            if (Object.keys(pendingRetriesRef.current).length === 0) {
              setSyncStatus('synced');
              setShowPendingModal(false);
            }
          }
        });
      };

      const retryPendingUpdates = async () => {
        const items = Object.values(pendingRetriesRef.current || {});
        if (items.length === 0) return;
        let allSucceeded = true;
        for (const item of items) {
          const res = await safeUpdateVisit(item.upd, item.reason, item.activityInfo);
          if (!res || !res.ok || res.offline) {
            allSucceeded = false;
          }
        }
        if (allSucceeded) {
          window.notifySuccess('تمت مزامنة جميع التعديلات المعلقة مع السيرفر بنجاح!');
        }
      };

      const safeUpdateVisit = async (upd, reason = 'general', activityInfo = null) => {
        if (isReadOnly) {
          const msg = 'عذراً، أنت في وضع المشاهدة فقط ولا يمكن حفظ التعديلات.';
          window.notifyWarning(msg);
          return { ok: false, reason: 'readonly', errorMsg: msg };
        }
        if (!db || !upd || !upd.id) {
          const msg = 'تعذر الحفظ: بيانات الزيارة غير مكتملة أو قاعدة البيانات غير متاحة.';
          window.notifyError(msg);
          return { ok: false, reason: 'invalid', errorMsg: msg };
        }

        const cleanUpd = ensureUniqueVisitEntityIds(stripUndefinedDeep(upd));
        const docId = cleanUpd._docId || cleanUpd.id;
        cleanUpd.id = docId;
        cleanUpd._docId = docId;

        try {
          const jsonStr = JSON.stringify(cleanUpd);
          const approxBytes = typeof Blob !== 'undefined' ? new Blob([jsonStr]).size : jsonStr.length * 2;
          if (approxBytes > 800000 && !sizeWarnedVisitsRef.current.has(docId)) {
            sizeWarnedVisitsRef.current.add(docId);
            window.notifyWarning('تنبيه: حجم بيانات هذه الزيارة اقترب من الحد الأقصى للسيرفر. يُنصح بعدم دمج زيارات إضافية داخلها.');
          }
        } catch(e) {}

        const rawBaseVisit = (allVisitsRef.current || []).find(v => (v._docId || v.id) === docId || v.id === docId) || null;
        const baseVisit = rawBaseVisit ? ensureUniqueVisitEntityIds(rawBaseVisit) : null;
        const forceExactChurches = reason === 'undo' || reason === 'redo';
        const visitRef = db.collection('visits').doc(docId);
        const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;

        const commitLocalSavedVisit = (savedDoc) => {
          if (!savedDoc) return;
          const normalizedSaved = ensureUniqueVisitEntityIds({ ...savedDoc, id: docId, _docId: docId });
          setAllVisits(prev => {
            const exists = prev.some(v => (v._docId || v.id) === docId || v.id === docId);
            const nextList = exists
              ? prev.map(v => ((v._docId || v.id) === docId || v.id === docId) ? normalizedSaved : v)
              : [normalizedSaved, ...prev];
            allVisitsRef.current = nextList;
            try {
              localStorage.setItem('anba_karas_visits_cache', JSON.stringify(nextList));
            } catch (e) {}
            return nextList;
          });
        };

        const verifySavedFieldsPreserved = (finalDoc) => {
          if (!finalDoc || !baseVisit || forceExactChurches) return true;
          const collectCaseMap = (v) => {
            const map = new Map();
            (v?.churches || []).forEach(ch => {
              (ch.servantsGroups || []).forEach(sg => {
                (sg.cases || []).forEach(c => {
                  if (c && c.id) map.set(c.id, c);
                });
              });
            });
            return map;
          };
          const baseMap = collectCaseMap(baseVisit);
          const updMap = collectCaseMap(cleanUpd);
          const finalMap = collectCaseMap(finalDoc);
          for (const [cid, updCase] of updMap.entries()) {
            const baseCase = baseMap.get(cid);
            const finalCase = finalMap.get(cid);
            if (!finalCase) return false;
            if (baseCase) {
              if (JSON.stringify(updCase.payments || []) !== JSON.stringify(baseCase.payments || [])) {
                const updIds = new Set((updCase.payments || []).map(p => p.id).filter(Boolean));
                const baseIds = new Set((baseCase.payments || []).map(p => p.id).filter(Boolean));
                const finalIds = new Set((finalCase.payments || []).map(p => p.id).filter(Boolean));
                for (const pid of updIds) {
                  if (!baseIds.has(pid) && !finalIds.has(pid)) return false;
                }
              }
              if (updCase.firstInstallmentDate !== baseCase.firstInstallmentDate && finalCase.firstInstallmentDate !== updCase.firstInstallmentDate) {
                return false;
              }
            }
          }
          return true;
        };

        const recordUndoIfApplicable = () => {
          if (!forceExactChurches && !isApplyingHistoryRef.current && baseVisit) {
            pushUndoEntry({
              id: uuidv4(),
              type: 'visit_update',
              visitId: cleanUpd.id,
              isActiveVisit: false,
              label: (activityInfo && activityInfo.action) ? activityInfo.action : describeVisitChange(baseVisit, cleanUpd),
              beforeSnapshot: cloneVisitSnapshot(baseVisit),
              afterSnapshot: cloneVisitSnapshot({ ...baseVisit, ...cleanUpd }),
              timestamp: Date.now()
            });
          }
        };

        const recordAudit = () => {
          if (activityInfo && currentUser && typeof AuthService !== 'undefined' && typeof AuthService.logActivity === 'function') {
            AuthService.logActivity(currentUser, activityInfo.action, activityInfo.details);
          }
        };

        const queueOfflineFallback = () => {
          const offlineDoc = stripUndefinedDeep({
            ...(baseVisit || {}),
            ...cleanUpd,
            churches: (!forceExactChurches && baseVisit) ? mergeVisitChurches(baseVisit, cleanUpd, baseVisit) : (cleanUpd.churches || []),
            updatedAt: Date.now()
          });
          recordUndoIfApplicable();
          markVisitPendingRetry(cleanUpd, reason, activityInfo);
          setSyncStatus('error');
          visitRef.set(offlineDoc)
            .then(() => {
              clearVisitPendingRetry(cleanUpd.id);
              if (Object.keys(pendingRetriesRef.current).length === 0) {
                setSyncStatus('synced');
              }
              recordAudit();
              if (typeof BackupService !== 'undefined') {
                BackupService.notifyDataChanged(db, () => allVisitsRef.current);
              }
            })
            .catch((err) => {
              console.error('Deferred visit write error:', err);
              setSyncStatus('error');
              if (err && (err.code === 'permission-denied' || err.code === 'unauthenticated')) {
                window.notifyError('فشلت المزامنة بعد عودة الاتصال: السيرفر رفض التعديل لانتهاء الجلسة أو نقص الصلاحيات.');
              }
            });
          window.notifyWarning('تم الحفظ محلياً مؤقتاً لعدم وجود إنترنت. يرجى عدم إغلاق المتصفح حتى يعود الاتصال وتظهر علامة "تم الحفظ".');
          return { ok: true, offline: true };
        };

        if (isOffline) {
          return queueOfflineFallback();
        }

        setSyncStatus('syncing');

        try {
          let writtenFinalDoc = null;
          await db.runTransaction(async (transaction) => {
            const doc = await transaction.get(visitRef);
            if (!doc.exists) {
              writtenFinalDoc = stripUndefinedDeep({
                ...cleanUpd,
                id: docId,
                _docId: docId,
                updatedAt: Date.now()
              });
              transaction.set(visitRef, writtenFinalDoc);
              return;
            }

            const fresh = ensureUniqueVisitEntityIds({ ...doc.data(), id: docId, _docId: docId });
            const mergedChurches = forceExactChurches ? (cleanUpd.churches || []) : mergeVisitChurches(fresh, cleanUpd, baseVisit);
            const finalDoc = stripUndefinedDeep({
              ...fresh,
              ...cleanUpd,
              id: docId,
              _docId: docId,
              churches: mergedChurches,
              updatedAt: Date.now()
            });

            writtenFinalDoc = finalDoc;
            transaction.set(visitRef, finalDoc);
          });

          if (!verifySavedFieldsPreserved(writtenFinalDoc)) {
            const mismatchMsg = 'تعذر تأكيد تطابق التعديل في النسخة المحفوظة على الخادم (تعارض في معرفات الحالة). يرجى تحديث الصفحة وإعادة المحاولة.';
            console.error('safeUpdateVisit verification mismatch on doc:', docId);
            return { ok: false, reason: 'verification_mismatch', errorMsg: mismatchMsg };
          }

          commitLocalSavedVisit(writtenFinalDoc);
          clearVisitPendingRetry(docId);
          setSyncStatus(Object.keys(pendingRetriesRef.current).length > 0 ? 'error' : 'synced');
          recordUndoIfApplicable();
          recordAudit();
          if (typeof BackupService !== 'undefined') {
            BackupService.notifyDataChanged(db, allVisitsRef.current);
          }
          return { ok: true, offline: false };
        } catch (err) {
          console.warn("safeUpdateVisit transaction error:", err);

          if (err && (err.code === 'permission-denied' || err.code === 'unauthenticated')) {
            const authMsg = 'تعذر الحفظ: السيرفر رفض التعديل لعدم توفر الصلاحية أو انتهاء جلسة الدخول. يرجى تسجيل الدخول مجدداً.';
            markVisitPendingRetry(cleanUpd, reason, activityInfo);
            setSyncStatus('error');
            handleCloudAuthRejection(authMsg);
            return { ok: false, reason: 'auth', error: err, errorMsg: authMsg };
          }

          if ((typeof navigator !== 'undefined' && !navigator.onLine) || (err && err.code === 'unavailable')) {
            return queueOfflineFallback();
          }

          try {
            let remoteFresh = baseVisit;
            try {
              const directSnap = await visitRef.get();
              if (directSnap && directSnap.exists) {
                remoteFresh = ensureUniqueVisitEntityIds({ ...directSnap.data(), id: docId, _docId: docId });
              }
            } catch (readErr) {}
            const fallbackDoc = stripUndefinedDeep({
              ...(remoteFresh || baseVisit || {}),
              ...cleanUpd,
              id: docId,
              _docId: docId,
              churches: (!forceExactChurches && (remoteFresh || baseVisit))
                ? mergeVisitChurches(remoteFresh || baseVisit, cleanUpd, baseVisit)
                : (cleanUpd.churches || []),
              updatedAt: Date.now()
            });
            await visitRef.set(fallbackDoc);
            if (!verifySavedFieldsPreserved(fallbackDoc)) {
              const mismatchMsg = 'تعذر تأكيد تطابق التعديل في النسخة المحفوظة على الخادم. يرجى تحديث الصفحة وإعادة المحاولة.';
              return { ok: false, reason: 'verification_mismatch', errorMsg: mismatchMsg };
            }
            commitLocalSavedVisit(fallbackDoc);
            clearVisitPendingRetry(docId);
            setSyncStatus(Object.keys(pendingRetriesRef.current).length > 0 ? 'error' : 'synced');
            recordUndoIfApplicable();
            recordAudit();
            if (typeof BackupService !== 'undefined') {
              BackupService.notifyDataChanged(db, allVisitsRef.current);
            }
            return { ok: true, offline: false };
          } catch (fallbackErr) {
            console.error("safeUpdateVisit fallback failed:", fallbackErr);
            markVisitPendingRetry(cleanUpd, reason, activityInfo);
            setSyncStatus('error');
            if (fallbackErr && (fallbackErr.code === 'permission-denied' || fallbackErr.code === 'unauthenticated')) {
              const authMsg = 'تعذر الحفظ: السيرفر رفض التعديل لعدم توفر الصلاحية أو انتهاء جلسة الدخول.';
              handleCloudAuthRejection(authMsg);
              return { ok: false, reason: 'auth', error: fallbackErr, errorMsg: authMsg };
            } else {
              const netMsg = 'فشل حفظ التعديلات على السيرفر. يرجى التأكد من الإنترنت وإعادة المحاولة.';
              window.notifyError('فشل حفظ التعديلات على السيرفر. يمكنك الضغط على شارة "إعادة المحاولة" في الأعلى بعد التأكد من الإنترنت.');
              return { ok: false, error: fallbackErr, errorMsg: netMsg };
            }
          }
        }
      };

      const applyHistoryEntry = async (entry, direction) => {
        if (!entry || isReadOnly) return false;
        const isUndo = direction === 'undo';
        const actionWord = isUndo ? 'التراجع عن' : 'إعادة';

        if (entry.type === 'visit_update') {
          const snap = cloneVisitSnapshot(isUndo ? entry.beforeSnapshot : entry.afterSnapshot);
          if (!snap) return false;
          snap.updatedAt = Date.now();
          if (entry.isActiveVisit || currentVisitId === entry.visitId) {
            dataRef.current = snap;
            setData(snap);
            if (db && entry.visitId) {
              setSyncStatus('syncing');
              await db.collection('visits').doc(entry.visitId).set(stripUndefinedDeep({ ...snap, id: entry.visitId, visitId: entry.visitId }));
              setSyncStatus('synced');
            }
          }
          if (viewingArchive && viewingArchive.id === entry.visitId) {
            setViewingArchive(snap);
          }
          setAllVisits(prev => prev.map(v => v.id === snap.id ? snap : v));
          if (!entry.isActiveVisit) {
            await safeUpdateVisit(snap, isUndo ? 'undo' : 'redo', {
              action: isUndo ? 'تراجع عن تعديل' : 'إعادة تعديل',
              details: `${actionWord}: ${entry.label}`
            });
          }
          return true;
        }

        if (entry.type === 'visit_trash') {
          if (!db || !entry.visitId) return false;
          if (isUndo) {
            await db.collection('visits').doc(entry.visitId).update({ isDeleted: false, deletedAt: firebase.firestore.FieldValue.delete() });
            if (entry.wasActive && entry.beforeSnapshot) {
              const restored = cloneVisitSnapshot({ ...entry.beforeSnapshot, isDeleted: false });
              dataRef.current = restored;
              setData(restored);
              setCurrentVisitId(entry.visitId);
            }
          } else {
            await db.collection('visits').doc(entry.visitId).update({ isDeleted: true, deletedAt: Date.now() });
          }
          return true;
        }

        if (entry.type === 'visit_restore') {
          if (!db || !entry.visitId) return false;
          if (isUndo) {
            await db.collection('visits').doc(entry.visitId).update({ isDeleted: true, deletedAt: entry.beforeSnapshot?.deletedAt || Date.now() });
          } else {
            await db.collection('visits').doc(entry.visitId).update({ isDeleted: false, deletedAt: firebase.firestore.FieldValue.delete() });
          }
          return true;
        }

        if (entry.type === 'visit_delete') {
          if (!db || !Array.isArray(entry.deletedVisits) || entry.deletedVisits.length === 0) return false;
          const batch = db.batch();
          entry.deletedVisits.forEach(v => {
            const docRef = db.collection('visits').doc(v.id);
            if (isUndo) batch.set(docRef, stripUndefinedDeep(v));
            else batch.delete(docRef);
          });
          await batch.commit();
          return true;
        }

        return false;
      };

      const handleUndoSteps = async (stepsCount = 1) => {
        if (isReadOnly || isApplyingHistoryRef.current || undoStackRef.current.length === 0) return;
        const countToRun = Math.min(stepsCount, undoStackRef.current.length);
        setShowUndoDropdown(false);
        isApplyingHistoryRef.current = true;
        setIsApplyingHistory(true);
        let lastLabel = '';
        let appliedCount = 0;
        try {
          for (let i = 0; i < countToRun; i++) {
            const entry = undoStackRef.current.pop();
            if (!entry) break;
            const ok = await applyHistoryEntry(entry, 'undo');
            if (ok) {
              redoStackRef.current.push(entry);
              lastLabel = entry.label;
              appliedCount++;
            } else {
              undoStackRef.current.push(entry);
              break;
            }
          }
          syncHistoryMeta();
          if (appliedCount === 1 && lastLabel) {
            window.notifySuccess(`تم التراجع عن: ${lastLabel}`);
          } else if (appliedCount > 1) {
            window.notifySuccess(`تم التراجع عن (${formatNumber(appliedCount)}) خطوات بنجاح.`);
          }
        } catch (err) {
          console.error('Undo error:', err);
          syncHistoryMeta();
          window.notifyError('حدث خطأ أثناء تنفيذ التراجع.');
        } finally {
          isApplyingHistoryRef.current = false;
          setIsApplyingHistory(false);
        }
      };

      const handleRedo = async () => {
        if (isReadOnly || isApplyingHistoryRef.current || redoStackRef.current.length === 0) return;
        isApplyingHistoryRef.current = true;
        setIsApplyingHistory(true);
        try {
          const entry = redoStackRef.current.pop();
          if (entry) {
            const ok = await applyHistoryEntry(entry, 'redo');
            if (ok) {
              undoStackRef.current.push(entry);
              syncHistoryMeta();
              window.notifySuccess(`تمت إعادة: ${entry.label}`);
            } else {
              redoStackRef.current.push(entry);
              syncHistoryMeta();
            }
          }
        } catch (err) {
          console.error('Redo error:', err);
          syncHistoryMeta();
          window.notifyError('حدث خطأ أثناء إعادة الخطوة.');
        } finally {
          isApplyingHistoryRef.current = false;
          setIsApplyingHistory(false);
        }
      };

      undoActionRef.current = handleUndoSteps;
      redoActionRef.current = handleRedo;

      const handleStartNewVisit = (force = false) => {
        const doReset = () => {
          const newId = uuidv4();
          const emptyData = { id: newId, visitId: newId, location: '', date: new Date().toISOString().split('T')[0], churches: [], createdAt: Date.now() };
          setCurrentVisitId(newId);
          setData(emptyData);
          try {
            localStorage.setItem('anba_karas_active_visit_id', newId);
            localStorage.removeItem('active_visit_draft');
          } catch(e) {}
          setActiveTab('entry');
          setIsSidebarOpen(false);
          if (typeof window.notifySuccess === 'function') {
            window.notifySuccess('تم فتح استمارة زيارة جديدة فارغة بنجاح.');
          }
        };

        if (force) {
          doReset();
          return;
        }

        const hasActiveWork = data && (data.location || (Array.isArray(data.churches) && data.churches.length > 0));
        if (hasActiveWork) {
          const vName = data.location || (data.churches && data.churches.length > 0 ? `${data.churches.length} كنائس مسجلة` : 'زيارة قيد التسجيل');
          window.showConfirm({
            title: 'زيارة حالية قيد العمل',
            message: `يوجد زيارة قيد التسجيل حالياً بعنوان (${vName}). هل تريد متابعة العمل عليها أم بدء استمارة جديدة فارغة للبدء من الصفر؟`,
            confirmText: 'بدء استمارة جديدة فارغة ➕',
            cancelText: 'متابعة الزيارة الحالية ⬅️',
            onConfirm: doReset,
            onCancel: () => {
              setActiveTab('entry');
              setIsSidebarOpen(false);
            }
          });
          return;
        }

        doReset();
      };

      const handleEndVisit = () => {
        if(isReadOnly) return;
        window.showConfirm({
          title: 'إنهاء وبدء زيارة جديدة',
          message: 'هل أنت متأكد من حفظ وإنهاء هذه الزيارة والبدء في تسجيل زيارة جديدة؟',
          confirmText: 'نعم، بدء زيارة جديدة',
          cancelText: 'إلغاء',
          onConfirm: () => {
            const newId = uuidv4();
            const emptyData = { visitId: newId, location: '', date: new Date().toISOString().split('T')[0], churches: [], createdAt: Date.now() };
            setCurrentVisitId(newId);
            setData(emptyData);
            if (db && !isReadOnly) db.collection('visits').doc(newId).set(emptyData);
            window.notifySuccess('تم بدء زيارة جديدة بنجاح.');
          }
        });
      };


      return (
        <div className="min-h-screen bg-[#f8fafc] text-gray-900 selection:bg-[#002f6c] selection:text-white pb-20">
          
          {/* TOP NAVBAR */}
          <nav className="bg-[#002f6c] text-white shadow-md sticky top-0 z-30">
            <div className="max-w-7xl mx-auto px-3 py-2.5 sm:px-4 h-16 flex items-center justify-between w-full">
               {/* Right side in RTL (Hamburger + Logo) */}
               <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                  <button onClick={() => setIsSidebarOpen(true)} className="p-1.5 sm:p-2 hover:bg-[#001f4c] rounded-md transition-colors">
                    <Menu size={24} />
                  </button>
                  <img src="anba_karas_splash.jpg" alt="أنبا كاراس" className="w-8 h-8 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-amber-400 shadow-md ring-1 sm:ring-2 ring-amber-400/30" />
                  <div className="flex flex-col justify-center mr-1">
                     <span className="text-sm sm:text-base font-bold text-amber-300 tracking-tight leading-tight">
                        خدمة الأنبا كاراس
                     </span>
                     <span className="text-[11px] sm:text-xs text-blue-200 font-medium">
                        متابعة المشاريع
                     </span>
                  </div>
               </div>

               {/* Left side in RTL (User Profile + Search Button + Status Badges) */}
               <div className="flex items-center gap-2 sm:gap-3">
                   {currentUser && (
                     <div
                        onClick={() => setShowProfileModal(true)}
                        className="flex items-center gap-2 bg-white/10 border border-amber-400/30 px-2.5 py-1 rounded-lg text-xs cursor-pointer hover:bg-white/20 transition-colors"
                        title="اضغط لتعديل اسمك وبيانات حسابك"
                     >
                       <div className="w-6 h-6 rounded-full bg-amber-400 text-blue-950 font-bold flex items-center justify-center text-xs shadow-inner">
                         {(currentUser.name || currentUser.email || 'خ')[0].toUpperCase()}
                       </div>
                       <div className="hidden sm:flex flex-col text-right">
                          <span className="font-bold text-amber-200 leading-tight truncate max-w-[120px]">{currentUser.name || currentUser.email}</span>
                         <span className="text-[10px] text-blue-200/80 leading-none">
                           {currentUser.role === 'admin' ? 'مشرف عام 👑' : 'خادم معتمد'}
                         </span>
                       </div>
                     </div>
                   )}
                                                       {/* شارة الخدام المتواجدون الآن ومشاركة الشاشة */}
                                    {/* شارة الخدام المتواجدون الآن ومشاركة الشاشة */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowOnlinePopover(prev => !prev)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all border shadow-sm shrink-0 ${
                        onlineCollaborators.length > 0 
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400/50 shadow-emerald-900/20' 
                          : 'bg-white/10 hover:bg-white/20 text-blue-200 border-white/20'
                      }`}
                      title="الخدام المتواجدون أونلاين الآن ومشاركة الشاشة الفورية"
                    >
                      <span className="relative flex h-2 w-2">
                        {onlineCollaborators.length > 0 && (
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75"></span>
                        )}
                        <span className={`relative inline-flex rounded-full h-2 w-2 ${onlineCollaborators.length > 0 ? 'bg-emerald-300' : 'bg-gray-400'}`}></span>
                      </span>
                      <span>🟢 {onlineCollaborators.length} متصل</span>
                    </button>

                    {showOnlinePopover && (
                      <div className="absolute left-0 mt-2 w-72 bg-white rounded-xl shadow-2xl border border-blue-100 z-50 text-right p-3 animate-fade-in text-gray-800">
                        <div className="flex items-center justify-between pb-2 border-b border-gray-100 mb-2">
                          <span className="text-xs font-bold text-[#002f6c] flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                            <span>الخدام المتواجدون الآن ({onlineCollaborators.length})</span>
                          </span>
                          <button 
                            type="button" 
                            onClick={() => setShowOnlinePopover(false)}
                            className="text-gray-400 hover:text-gray-600 text-xs px-1 font-bold"
                          >
                            ✕
                          </button>
                        </div>

                        {onlineCollaborators.length === 0 ? (
                          <div className="py-4 text-center text-xs text-gray-500">
                            لا يوجد خدام متصلون حالياً
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-56 overflow-y-auto">
                            {onlineCollaborators.map(c => (
                              <div key={c.id} className="bg-blue-50/60 p-2 rounded-lg border border-blue-100 flex items-center justify-between text-xs">
                                <div>
                                  <div className="font-bold text-gray-900 leading-tight">{c.name || c.email}</div>
                                  <div className="text-[10px] text-gray-500 mt-0.5">
                                    {c.currentTab === 'installments' ? 'متابعة الأقساط' : c.currentTab === 'entry' ? 'تسجيل زيارة' : c.currentTab === 'analytics' ? 'التحليلات' : 'متابعة التنفيذ'}
                                  </div>
                                </div>
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" title="متصل الآن"></span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {!isReadOnly && (
                    <div ref={undoDropdownRef} className="relative flex items-center bg-white/10 rounded-lg border border-white/20 shadow-sm">
                      <button
                        type="button"
                        disabled={historyMeta.undoCount === 0 || isApplyingHistory}
                        onClick={() => handleUndoSteps(1)}
                        className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/15 disabled:opacity-35 disabled:cursor-not-allowed rounded-r-lg transition-colors"
                        title={historyMeta.undoCount > 0 ? `تراجع عن: ${historyMeta.undoTopLabel}` : 'لا توجد خطوات للتراجع عنها'}
                      >
                        <Undo2 size={14} />
                        <span className="hidden md:inline">تراجع</span>
                        {historyMeta.undoCount > 0 && (
                          <span className="bg-amber-400 text-[#002f6c] text-[10px] font-black px-1.5 rounded-full font-sans leading-tight">
                            {formatNumber(historyMeta.undoCount)}
                          </span>
                        )}
                      </button>
                      <div className="w-px h-4 bg-white/20" />
                      <button
                        type="button"
                        disabled={historyMeta.redoCount === 0 || isApplyingHistory}
                        onClick={handleRedo}
                        className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/15 disabled:opacity-35 disabled:cursor-not-allowed transition-colors ${historyMeta.undoCount === 0 ? 'rounded-l-lg' : ''}`}
                        title={historyMeta.redoCount > 0 ? `إعادة: ${historyMeta.redoTopLabel}` : 'لا توجد خطوات للإعادة'}
                      >
                        <Redo2 size={14} />
                        <span className="hidden md:inline">إعادة</span>
                        {historyMeta.redoCount > 0 && (
                          <span className="bg-emerald-400 text-[#002f6c] text-[10px] font-black px-1.5 rounded-full font-sans leading-tight">
                            {formatNumber(historyMeta.redoCount)}
                          </span>
                        )}
                      </button>
                      {historyMeta.undoCount > 0 && (
                        <>
                          <div className="w-px h-4 bg-white/20" />
                          <button
                            type="button"
                            disabled={isApplyingHistory}
                            onClick={() => setShowUndoDropdown(prev => !prev)}
                            className="px-1.5 py-1.5 text-blue-100 hover:text-white hover:bg-white/15 rounded-l-lg transition-colors"
                            title="عرض سجل الخطوات للتراجع المتعدد"
                          >
                            <ChevronDown size={13} />
                          </button>
                        </>
                      )}

                      {showUndoDropdown && historyMeta.undoItems.length > 0 && (
                        <div className="absolute top-full left-0 sm:right-0 sm:left-auto mt-2 w-72 sm:w-80 bg-white text-gray-800 rounded-xl shadow-2xl border border-gray-200 z-50 overflow-hidden text-right animate-fade-in">
                          <div className="px-3 py-2.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                            <span className="text-xs font-bold text-[#002f6c]">سجل التعديلات للتراجع ({formatNumber(historyMeta.undoItems.length)})</span>
                            <button type="button" onClick={() => setShowUndoDropdown(false)} className="text-gray-400 hover:text-gray-600 text-xs font-bold">✕</button>
                          </div>
                          <div className="max-h-64 overflow-y-auto divide-y divide-gray-100">
                            {historyMeta.undoItems.map((item, idx) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => handleUndoSteps(idx + 1)}
                                className="w-full text-right px-3 py-2.5 hover:bg-blue-50 transition-colors flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-gray-900 truncate">{item.label}</div>
                                  <div className="text-[10px] text-gray-400 font-sans mt-0.5">
                                    {new Date(item.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                  </div>
                                </div>
                                <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded shrink-0">
                                  {idx === 0 ? 'آخر خطوة' : `تراجع ${formatNumber(idx + 1)}`}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

<button 
                    type="button"
                    onClick={() => setShowGlobalSearch(true)}
                    className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all bg-white/10 text-amber-200 hover:bg-white/20 border border-amber-400/30 shadow-sm"
                    title="بحث سريع شامل"
                  >
                    <Search size={15} />
                    <span className="hidden sm:inline font-bold">بحث شامل</span>
                  </button>
                  
                  <div className="flex items-center gap-2 mt-0.5">
                      {!isOnline && (
                        <div className="bg-amber-500/20 text-amber-200 border border-amber-400/50 px-2 py-0.5 rounded text-[10px] sm:text-xs font-bold flex items-center gap-1 shadow-sm animate-pulse">
                           <span>📴</span> غير متصل (محلياً)
                        </div>
                      )}
                      {isReadOnly && (
                        <div className="bg-red-500/20 text-red-100 border border-red-400/50 px-2 py-0.5 rounded text-[10px] sm:text-xs font-bold flex items-center gap-1 shadow-sm">
                           <span>👁️</span> للاطلاع فقط
                        </div>
                     )}
                     <div className="flex items-center text-[10px] sm:text-xs font-medium px-2 py-0.5 rounded bg-[#001f4c] text-blue-200">
                       {!isReadOnly && syncStatus === 'syncing' && <><CloudUpload size={12} className="ml-1 animate-pulse" /><span>جاري الحفظ...</span></>}
                       {!isReadOnly && syncStatus === 'synced' && pendingRetryCount === 0 && <><Cloud size={12} className="ml-1 text-green-400" /><span className="hidden sm:inline">تم الحفظ</span></>}
                       {!isReadOnly && (syncStatus === 'error' || pendingRetryCount > 0) && (
                         <button
                           type="button"
                           onClick={retryPendingUpdates}
                           className="flex items-center gap-1 text-red-300 hover:text-white bg-red-600/30 hover:bg-red-600/60 px-1.5 py-0.5 rounded transition-colors"
                           title="اضغط لإعادة محاولة مزامنة التعديلات المعلقة"
                         >
                           <CloudOff size={12} className="text-red-300" />
                           <span>{pendingRetryCount > 0 ? `معلق (${pendingRetryCount}) - إعادة` : 'فشل الحفظ - إعادة'}</span>
                         </button>
                       )}
                     </div>
                  </div>
               </div>
            </div>
          </nav>

          {/* PENDING UN-SYNCED UPDATES BANNER */}
          {!isReadOnly && pendingRetryCount > 0 && (
            <div className="bg-amber-50 border-b-2 border-amber-400 text-amber-950 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-sm">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                <span className="text-base">⚠️</span>
                <span>لديك ({formatNumber(pendingRetryCount)}) تعديل أو سداد معلّق لم يُرفع للسيرفر بعد.</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPendingModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 text-xs font-bold transition-colors"
                >
                  عرض التفاصيل
                </button>
                <button
                  type="button"
                  onClick={retryPendingUpdates}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition-colors"
                >
                  رفع المعلقات الآن
                </button>
              </div>
            </div>
          )}

          
          {/* 1. NOTIFICATION BANNER WHEN SOMEONE ENTERS THE APP */}
          {collaboratorToast && (!activeScreenShare || activeScreenShare.status !== 'active') && (
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-[#002f6c] text-white shadow-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-16 z-30 animate-fade-in border-b-2 border-amber-400">
              <div className="flex items-center gap-3">
                <span className="relative flex h-3.5 w-3.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500"></span>
                </span>
                <div className="text-xs sm:text-sm">
                  <span>🔔 الخادم </span>
                  <strong className="text-amber-300 font-bold">{collaboratorToast.name || collaboratorToast.email}</strong>
                  <span> دخل التطبيق الآن متواجداً في </span>
                  <span className="bg-white/20 px-2 py-0.5 rounded text-xs font-bold text-amber-200">{collaboratorToast.currentTab === 'installments' ? 'متابعة الأقساط' : collaboratorToast.currentTab === 'entry' ? 'تسجيل زيارة' : collaboratorToast.currentTab === 'analytics' ? 'التحليلات' : 'متابعة التنفيذ'}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" title="متصل الآن"></span>
                <button
                  type="button"
                  onClick={() => setCollaboratorToast(null)}
                  className="text-white/80 hover:text-white text-xs px-2 py-1 rounded hover:bg-white/10"
                >
                  ✕ إغلاق
                </button>
              </div>
            </div>
          )}

          {/* INCOMING LIVE EXCEL CO-PILOT INVITATION BANNER */}
          {incomingLiveSession && dismissedSessionId !== incomingLiveSession.updatedAt && !showImportLegacyModal && (
            <div className="bg-gradient-to-r from-rose-600 via-purple-600 to-indigo-700 text-white shadow-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 sticky top-16 z-20 animate-fade-in">
              <div className="flex items-center gap-3">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-300 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-400"></span>
                </span>
                <div className="text-xs sm:text-sm">
                  <span className="font-bold text-amber-200">{incomingLiveSession.hostName || incomingLiveSession.hostEmail}</span> يقوم حالياً برفع ومراجعة ملف إكسيل <strong>({incomingLiveSession.fileName || 'كشف مشاريع'})</strong>
                  <span className="hidden md:inline text-blue-100 text-xs mr-2">• يمكنك الانضمام للمعاينة الحية والتنسيق معه بالهاتف!</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowImportLegacyModal(true);
                  }}
                  className="bg-amber-400 hover:bg-amber-300 text-blue-950 font-bold text-xs px-3.5 py-1.5 rounded-lg shadow transition-all active:scale-95 flex items-center gap-1.5"
                >
                  <span>👀 انضمام للمشاهدة الآن</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedSessionId(incomingLiveSession.updatedAt)}
                  className="text-white/80 hover:text-white text-xs px-2.5 py-1 rounded hover:bg-white/10 transition-colors"
                >
                  تخطي / مشغول حالياً
                </button>
              </div>
            </div>
          )}

          {/* SIDEBAR DRAWER */}
          <div className={`fixed inset-0 bg-black/50 z-40 transition-opacity duration-300 ${isSidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsSidebarOpen(false)} />
          <div className={`fixed top-0 right-0 h-full w-80 bg-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0' : 'translate-x-full'}`}>
             <div className="h-16 bg-[#002f6c] px-4 flex items-center justify-between border-b border-[#001f4c]">
                <div className="flex items-center gap-3">
                   <img src="anba_karas_splash.jpg" alt="أنبا كاراس" className="w-9 h-9 rounded-full object-cover border-2 border-amber-400 shadow-md ring-2 ring-amber-400/30" />
                   <div className="flex flex-col">
                     <span className="font-bold text-[#d4af37] text-sm">خدمة الأنبا كاراس</span>
                     {currentUser && (
                       <span className="text-[10px] text-blue-200 leading-none mt-0.5">
                         {currentUser.name || currentUser.email} &bull; {currentUser.role === 'admin' ? 'مشرف عام' : 'خادم'}
                       </span>
                     )}
                   </div>
                </div>
                <button onClick={() => setIsSidebarOpen(false)} className="text-white hover:text-gray-300 p-2"><X size={20}/></button>
             </div>
                          <div className="py-3 flex flex-col h-[calc(100vh-64px)] overflow-y-auto">
                {/* 1. تسجيل زيارة جديدة */}
                <button 
                  onClick={() => handleStartNewVisit()} 
                  className={`flex items-center gap-3 px-6 py-3.5 text-right transition-colors ${activeTab === 'entry' ? 'bg-blue-50 text-[#002f6c] border-r-4 border-[#002f6c] font-bold' : 'text-gray-700 hover:bg-gray-50'}`}
                >
                  <PlusCircle size={20} className="text-[#002f6c]" /> 
                  <div className="flex flex-col text-right">
                    <span className="font-bold">تسجيل زيارة جديدة</span>
                    <span className="text-[10px] text-gray-500">تسجيل الحالات ميدانياً خطوة بخطوة</span>
                  </div>
                </button>

                {/* 2. استيراد زيارة قديمة (Excel / يدوي) */}
                <button 
                  onClick={() => { setShowLegacyChoiceModal(true); setIsSidebarOpen(false); }} 
                  className="flex items-center gap-3 px-6 py-3.5 text-right text-gray-700 hover:bg-blue-50 transition-colors"
                >
                  <FileSpreadsheet size={20} className="text-blue-700" /> 
                  <div className="flex flex-col text-right">
                    <span className="font-bold text-[#002f6c]">استيراد زيارة قديمة (Excel / يدوي)</span>
                    <span className="text-[10px] text-gray-500">رفع شيت إكسيل أو إدخال يدوي</span>
                  </div>
                </button>

                    <button onClick={() => { switchTab('execution'); }} className={`flex items-center gap-3 px-6 py-4 text-right transition-colors ${activeTab === 'execution' ? 'bg-amber-50 text-amber-900 border-r-4 border-amber-500 font-bold' : 'text-gray-700 hover:bg-gray-50'}`}>
                   <Zap size={20} className="text-amber-600" /> متابعة واعتماد تنفيذ المشاريع
                </button>
                <button onClick={() => { switchTab('installments'); }} className={`flex items-center gap-3 px-6 py-4 text-right transition-colors ${activeTab === 'installments' ? 'bg-emerald-50 text-emerald-900 border-r-4 border-emerald-500 font-bold' : 'text-gray-700 hover:bg-gray-50'}`}>
                   <DollarSign size={20} className="text-emerald-600" /> متابعة الأقساط والتحصيل الدوري
                </button>
                 <button onClick={() => { switchTab('analytics'); }} className={`flex items-center gap-3 px-6 py-4 text-right transition-colors ${activeTab === 'analytics' ? 'bg-purple-50 text-purple-900 border-r-4 border-purple-500 font-bold' : 'text-gray-700 hover:bg-gray-50'}`}>
                    <BarChart3 size={20} className="text-purple-600" /> لوحة التحليلات ونسب المشاريع
                 </button>
                <button onClick={() => { switchTab('archive'); }} className={`flex items-center gap-3 px-6 py-4 text-right transition-colors ${activeTab === 'archive' || activeTab === 'archiveDetails' ? 'bg-blue-50 text-[#002f6c] border-r-4 border-[#002f6c] font-bold' : 'text-gray-600 hover:bg-gray-50'}`}>
                   <ListIcon size={20} /> أرشيف الزيارات والتقارير
                </button>

                <button onClick={() => { setShowBackupModal(true); setIsSidebarOpen(false); }} className="flex items-center gap-3 px-6 py-3.5 text-right transition-colors text-amber-900 bg-amber-50/70 hover:bg-amber-100 border-t border-b border-amber-200/60 font-bold">
                   <ShieldCheck size={20} className="text-amber-600" /> النسخ الاحتياطي وتاريخ الإصدارات
                </button>
                 <button onClick={() => { setShowUnifyNamesModal(true); setIsSidebarOpen(false); }} className="flex items-center gap-3 px-6 py-3.5 text-right transition-colors text-teal-900 bg-teal-50/70 hover:bg-teal-100 border-b border-teal-200/60 font-bold">
                    <Link size={20} className="text-teal-600" /> توحيد المسميات في قاعدة البيانات
                 </button>

                {currentUser && currentUser.role === 'admin' && (
                  <button onClick={() => { setShowUsersModal(true); setIsSidebarOpen(false); }} className="flex items-center gap-3 px-6 py-3.5 text-right transition-colors text-purple-900 bg-purple-50/70 hover:bg-purple-100 border-b border-purple-200/60 font-bold">
                    <Users size={20} className="text-purple-600" />
                    <span>إدارة الخدام والصلاحيات</span>
                    {pendingServantsCount > 0 && (
                      <span className="mr-auto bg-rose-500 text-white text-[10px] px-2 py-0.5 rounded-full font-bold animate-pulse">
                        {pendingServantsCount}
                      </span>
                    )}
                  </button>
                )}
                {currentUser && (
                  <button onClick={() => { AuthService.logoutUser(currentUser).then(() => { setCurrentUser(null); setIsSidebarOpen(false); }); }} className="flex items-center gap-3 px-6 py-3.5 text-right transition-colors text-rose-700 bg-rose-50/50 hover:bg-rose-100 border-b border-rose-200/40 font-bold">
                    <LogOut size={20} className="text-rose-600" />
                    <span>تسجيل الخروج</span>
                  </button>
                )}
                
                {/* المتواجدون أونلاين الآن ومشاركة الشاشة الفورية */}
                <div className="mx-3 my-2 p-3 bg-gradient-to-br from-indigo-50 to-blue-50/60 rounded-xl border border-blue-200/80">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      <span>الخدام المتواجدون الآن ({onlineCollaborators.length})</span>
                    </span>
                  </div>

                  {onlineCollaborators.length === 0 ? (
                    <p className="text-[11px] text-gray-500 py-1">لا يوجد خدام آخرون متصلون حالياً</p>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {onlineCollaborators.map(c => (
                        <div key={c.id} className="bg-white p-2 rounded-lg border border-blue-100 flex items-center justify-between text-xs shadow-xs">
                          <div>
                            <div className="font-bold text-gray-900 leading-tight">{c.name || c.email}</div>
                            <div className="text-[10px] text-gray-500 mt-0.5">
                              {c.currentTab === 'installments' ? 'متابعة الأقساط' : c.currentTab === 'entry' ? 'تسجيل زيارة' : c.currentTab === 'analytics' ? 'التحليلات' : 'متابعة التنفيذ'}
                            </div>
                          </div>

                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" title="متصل الآن"></span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button onClick={() => { switchTab('trash'); }} className={`flex items-center justify-between mt-auto px-6 py-4 text-right transition-colors border-t border-gray-100 ${activeTab === 'trash' ? 'bg-red-50 text-red-600 border-r-4 border-red-600 font-bold' : 'text-gray-600 hover:bg-red-50 hover:text-red-600'}`}>
                   <div className="flex items-center gap-3"><Trash2 size={20} /> سلة المهملات</div>
                   {allVisits.filter(v => v.isDeleted).length > 0 && (
                       <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-full text-xs font-bold font-sans">
                          {formatNumber(allVisits.filter(v => v.isDeleted).length)}
                       </span>
                   )}
                </button>
             </div>
          </div>

          {/* MAIN CONTENT AREA */}
          <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
             {activeTab === 'execution' && (
                <ExecutionPage 
                   allVisits={allVisits.filter(v => !v.isDeleted)} 
                   onUpdateVisit={(upd, activityInfo = null) => safeUpdateVisit(upd, 'execution', activityInfo)} 
                   onExport={openExportModal} 
                />
             )}
             {activeTab === 'installments' && (
                <InstallmentsPage 
                   allVisits={allVisits.filter(v => !v.isDeleted)} 
                   onUpdateVisit={(upd, activityInfo = null) => safeUpdateVisit(upd, 'installments', activityInfo)} 
                   onExport={openExportModal} 
                />
             )}
             {activeTab === 'analytics' && (
                <AnalyticsPage 
                   allVisits={allVisits.filter(v => !v.isDeleted)} 
                   onNavigateToCase={handleNavigateToCase} 
                   onExport={openExportModal} 
                />
             )}
             {activeTab === 'entry' && (
                <ActiveVisitForm data={data} updateData={updateData} currentUser={currentUser} onEndVisit={handleEndVisit} onStartNewVisit={handleStartNewVisit} onExport={openExportModal} onOpenImportLegacy={() => setShowImportLegacyModal(true)} />
             )}
             {activeTab === 'archive' && (
                <ArchivePage 
                   allVisits={allVisits.filter(v => !v.isDeleted)} 
                   onViewDetails={(v) => { setViewingArchive(v); setActiveTab('archiveDetails'); }}
                   onEditVisit={handleEditVisit}
                   onEditVisitSchedule={setEditingVisitSchedule}
                   onDeleteVisit={handleDeleteVisit}
                />
             )}
             {activeTab === 'archiveDetails' && viewingArchive && (
                <ArchiveDetails 
                   visit={viewingArchive} onExport={openExportModal} onUpdateVisit={async (upd, activityInfo = null) => { const res = await safeUpdateVisit(upd, 'archive', activityInfo); if (res && res.ok) setViewingArchive(upd); return res; }} 
                   onBack={() => { setViewingArchive(null); setActiveTab('archive'); }} 
                   onEditVisit={() => handleEditVisit(viewingArchive)}
                   onEditVisitSchedule={setEditingVisitSchedule}
                />
             )}
             {activeTab === 'trash' && (
                <TrashPage 
                   deletedVisits={allVisits.filter(v => v.isDeleted)} 
                   onRestore={handleRestoreVisit} 
                   onPermanentDelete={handlePermanentDelete} 
                   onEmptyTrash={handleEmptyTrash} 
                />
             )}
                        {showGlobalSearch && (
             <GlobalSearchModal
               isOpen={showGlobalSearch}
               onClose={() => setShowGlobalSearch(false)}
               allVisits={allVisits}
               onNavigateToCase={handleNavigateToCase}
               onQuickPay={handleQuickPay}
             />
           )}
           {showUnifyNamesModal && (
              <UnifyNamesModal
                allVisits={allVisits}
                onUpdateVisit={(upd, activityInfo = null) => safeUpdateVisit(upd, 'unifyNames', activityInfo)}
                onClose={() => setShowUnifyNamesModal(false)}
              />
            )}
            {quickActionModalCase && (
             <InstallmentModal
               caseObj={quickActionModalCase.caseObj}
               churchName={quickActionModalCase.churchName}
               regionName={quickActionModalCase.regionName || ''}
               visitDate={quickActionModalCase.visitDate || ''}
               onSavePayments={async (updatedPayments, caseMeta = {}) => {
                 const targetVisit = allVisits.find(v => v.id === quickActionModalCase.visitId);
                 if (!targetVisit) return { ok: false, errorMsg: 'لم يتم العثور على الزيارة المطلوبة.' };
                 let didModify = false;
                 let updatedChurches = (targetVisit.churches || []).map(ch => ch.id === quickActionModalCase.churchId ? {
                   ...ch,
                   servantsGroups: (ch.servantsGroups || []).map(sg => sg.id === quickActionModalCase.groupId ? {
                     ...sg,
                     cases: (sg.cases || []).map(c => {
                       if (c.id === quickActionModalCase.caseObj.id) {
                         didModify = true;
                         return {
                           ...c,
                           payments: updatedPayments !== undefined ? updatedPayments : c.payments,
                           ...caseMeta
                         };
                       }
                       return c;
                     })
                   } : sg)
                 } : ch);
                 if (!didModify && quickActionModalCase.caseObj?.id) {
                   updatedChurches = (targetVisit.churches || []).map(ch => ({
                     ...ch,
                     servantsGroups: (ch.servantsGroups || []).map(sg => ({
                       ...sg,
                       cases: (sg.cases || []).map(c => {
                         if (c.id === quickActionModalCase.caseObj.id) {
                           didModify = true;
                           return {
                             ...c,
                             payments: updatedPayments !== undefined ? updatedPayments : c.payments,
                             ...caseMeta
                           };
                         }
                         return c;
                       })
                     }))
                   }));
                 }
                 if (!didModify) {
                   return { ok: false, errorMsg: 'تعذر العثور على هذه الحالة داخل الزيارة لحفظ التعديل.' };
                 }
                 const caseLabel = quickActionModalCase.caseObj.caseName || quickActionModalCase.caseObj.name || 'حالة';
                 const res = await safeUpdateVisit(
                   { ...targetVisit, churches: updatedChurches },
                   'quickActionModal',
                   {
                     action: 'تحديث أقساط حالة (بحث سريع)',
                     details: `تحديث أقساط أو بيانات الحالة (${caseLabel}) في زيارة (${targetVisit.location || targetVisit.date || targetVisit.id}).`
                   }
                 );
                 if (res && res.ok) {
                   setQuickActionModalCase(prev => prev ? ({
                     ...prev,
                     caseObj: {
                       ...prev.caseObj,
                       payments: updatedPayments !== undefined ? updatedPayments : prev.caseObj.payments,
                       ...caseMeta
                     }
                   }) : null);
                 }
                 return res;
               }}
               onClose={() => setQuickActionModalCase(null)}
             />
           )}
           <ToastContainer />
           <ConfirmDialogModal />
           {editingVisitSchedule && (
             <EditVisitScheduleModal
               visit={allVisits.find(v => v.id === editingVisitSchedule.id) || editingVisitSchedule}
               onSave={async (upd) => {
                 const res = await safeUpdateVisit(upd, 'editVisitSchedule', {
                   action: 'تعديل جدول النزلة',
                   details: `تعديل بيانات ومواعيد أقساط زيارة (${upd.location || upd.date || upd.id}).`
                 });
                 if (res && res.ok) {
                   setEditingVisitSchedule(prev => (prev && prev.id === upd.id) ? upd : prev);
                   if (viewingArchive && viewingArchive.id === upd.id) {
                     setViewingArchive(upd);
                   }
                   if (currentVisitId === upd.id) {
                     setData(upd);
                   }
                 }
                 return res;
               }}
               onClose={() => setEditingVisitSchedule(null)}
               onOpenFullEdit={(v) => {
                 setEditingVisitSchedule(null);
                 handleEditVisit(v);
               }}
             />
           )}
           {/* نافذة الاختيار للزيارة القديمة (Excel أو يدوي) */}
           {showLegacyChoiceModal && (
             <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm" onClick={() => setShowLegacyChoiceModal(false)}>
               <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-100 animate-fade-in" onClick={e => e.stopPropagation()}>
                 <div className="bg-[#002f6c] p-4 text-white flex justify-between items-center">
                   <div className="flex items-center gap-2.5">
                     <History size={22} className="text-amber-400" />
                     <div>
                       <h3 className="font-bold text-base">إضافة زيارة أو مشروع قديم</h3>
                       <p className="text-xs text-blue-200">اختر طريقة تسجيل النزلة والمشاريع السابقة</p>
                     </div>
                   </div>
                   <button onClick={() => setShowLegacyChoiceModal(false)} className="text-white/80 hover:text-white p-1 rounded-lg">
                     <X size={20} />
                   </button>
                 </div>

                 <div className="p-5 flex flex-col gap-3.5">
                   {/* خيار 1: رفع من Excel */}
                   <button 
                     type="button"
                     onClick={() => {
                       setShowLegacyChoiceModal(false);
                       setShowImportLegacyModal(true);
                     }}
                     className="flex items-center gap-3.5 p-4 rounded-xl border-2 border-emerald-200 hover:border-emerald-500 bg-emerald-50/50 hover:bg-emerald-50 text-right transition-all group shadow-sm hover:shadow"
                   >
                     <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform">
                       <FileSpreadsheet size={24} />
                     </div>
                     <div className="flex-1">
                       <div className="flex items-center justify-between">
                         <span className="font-bold text-emerald-950 text-sm sm:text-base">رفع من ملف Excel</span>
                         <span className="text-[10px] bg-emerald-200 text-emerald-800 px-2 py-0.5 rounded-full font-bold">آلي وذكي</span>
                       </div>
                       <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                         استيراد شيت مشاريع كامل مع استخراج الكنائس والقرى وتوزيع الأقساط تلقائياً
                       </p>
                     </div>
                   </button>

                   {/* خيار 2: إدخال يدوي */}
                   <button 
                     type="button"
                     onClick={() => {
                       setShowLegacyChoiceModal(false);
                       setShowAddLegacyModal(true);
                     }}
                     className="flex items-center gap-3.5 p-4 rounded-xl border-2 border-blue-200 hover:border-blue-500 bg-blue-50/50 hover:bg-blue-50 text-right transition-all group shadow-sm hover:shadow"
                   >
                     <div className="w-12 h-12 rounded-xl bg-[#002f6c] text-white flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform">
                       <Edit2 size={22} />
                     </div>
                     <div className="flex-1">
                       <div className="flex items-center justify-between">
                         <span className="font-bold text-[#002f6c] text-sm sm:text-base">إدخال يدوي (بدون Excel)</span>
                         <span className="text-[10px] bg-blue-200 text-blue-800 px-2 py-0.5 rounded-full font-bold">تسجيل مباشر</span>
                       </div>
                       <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                         تسجيل حالة أو مشروع قديم يدوياً للبيانات التي ليس لها ملف إكسيل
                       </p>
                     </div>
                   </button>
                 </div>

                 <div className="bg-gray-50 px-5 py-3 border-t border-gray-100 flex justify-end">
                   <button 
                     type="button"
                     onClick={() => setShowLegacyChoiceModal(false)}
                     className="px-4 py-1.5 text-xs text-gray-600 hover:bg-gray-200 rounded-lg transition-colors font-medium"
                   >
                     إلغاء
                   </button>
                 </div>
               </div>
             </div>
           )}

           {/* نافذة الإدخال اليدوي للمشاريع القديمة */}
           {showAddLegacyModal && (
             <AddLegacyProjectModal
               allVisits={allVisits}
               onUpdateVisit={(upd, activityInfo = null) => safeUpdateVisit(upd, 'addLegacyProject', activityInfo)}
               onOpenImportExcel={() => {
                 setShowAddLegacyModal(false);
                 setShowImportLegacyModal(true);
               }}
               onClose={() => setShowAddLegacyModal(false)}
             />
           )}

           {/* نافذة استيراد الإكسيل الذكي */}
           {showImportLegacyModal && (
             <ImportLegacyExcelModal
               allVisits={allVisits}
               currentUser={currentUser}
               onlineCollaborators={onlineCollaborators}
               onUpdateVisit={(upd, activityInfo = null) => safeUpdateVisit(upd, 'importLegacyExcel', activityInfo)}
               onOpenManualEntry={() => {
                 setShowImportLegacyModal(false);
                 setShowAddLegacyModal(true);
               }}
               onClose={() => setShowImportLegacyModal(false)}
             />
           )}
           {showExportModal && exportVisitData && (
                 <ExportModal visit={exportVisitData} onClose={() => setShowExportModal(false)} />
             )}
           {showPendingModal && (
             <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-fade-in" onClick={() => setShowPendingModal(false)}>
               <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-amber-200 overflow-hidden flex flex-col max-h-[85vh]" onClick={e => e.stopPropagation()}>
                 <div className="bg-amber-600 text-white p-4 flex justify-between items-center">
                   <div className="flex items-center gap-2">
                     <span className="text-lg">⚠️</span>
                     <h3 className="font-bold text-sm sm:text-base">تعديلات وسداد معلّقة بانتظار الرفع ({formatNumber(pendingRetryCount)})</h3>
                   </div>
                   <button type="button" onClick={() => setShowPendingModal(false)} className="text-white/80 hover:text-white p-1">
                     <X size={20} />
                   </button>
                 </div>
                 <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
                   {Object.values(pendingRetriesRef.current || {}).length === 0 ? (
                     <div className="text-center text-xs text-gray-500 py-6">لا توجد تعديلات معلقة حالياً.</div>
                   ) : (
                     Object.values(pendingRetriesRef.current || {}).map((item) => (
                       <div key={item.upd?.id} className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 flex items-start justify-between gap-3">
                         <div className="text-xs space-y-1">
                           <div className="font-bold text-gray-900">
                             🏛️ {item.upd?.location || 'زيارة'} {item.upd?.date ? `(${item.upd.date})` : ''}
                           </div>
                           {item.activityInfo?.details && (
                             <div className="text-gray-700 leading-relaxed">{item.activityInfo.details}</div>
                           )}
                           {item.savedAt && (
                             <div className="text-[11px] text-gray-500">
                               وقت التسجيل: {new Date(item.savedAt).toLocaleString('ar-EG')}
                             </div>
                           )}
                         </div>
                         <button
                           type="button"
                           onClick={() => discardPendingRetry(item.upd?.id)}
                           className="text-[11px] text-rose-600 hover:text-rose-800 font-bold shrink-0 px-2 py-1 rounded hover:bg-rose-50"
                         >
                           تجاهل
                         </button>
                       </div>
                     ))
                   )}
                 </div>
                 <div className="p-3 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
                   <button
                     type="button"
                     onClick={() => setShowPendingModal(false)}
                     className="px-4 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-300 hover:bg-gray-100"
                   >
                     إغلاق
                   </button>
                   <button
                     type="button"
                     onClick={async () => { await retryPendingUpdates(); if (Object.keys(pendingRetriesRef.current || {}).length === 0) setShowPendingModal(false); }}
                     className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm"
                   >
                     رفع المعلقات الآن
                   </button>
                 </div>
               </div>
             </div>
           )}
           {showBackupModal && (
                 <BackupVersionsModal 
                   isOpen={showBackupModal} 
                   onClose={() => setShowBackupModal(false)} 
                   allVisits={allVisits} 
                   onRestoreSuccess={(restoredVisits) => {
                     setAllVisits(restoredVisits);
                   }}
                 />
             )}
             {showUsersModal && (
                 <UserManagementModal 
                   isOpen={showUsersModal}
                   onClose={() => setShowUsersModal(false)}
                   currentUser={currentUser}
                 />
             )}
              {showProfileModal && (
                  <UserProfileModal 
                    currentUser={currentUser}
                    onClose={() => setShowProfileModal(false)}
                    onProfileUpdated={(updatedProfile) => {
                      setCurrentUser(updatedProfile);
                    }}
                  />
              )}
             {(!currentUser || currentUser.status !== 'approved') && !authLoading && (
                 <AuthModal 
                   userProfile={currentUser}
                   onAuthSuccess={(profile) => { setCurrentUser(profile); if (typeof AuthService !== 'undefined') AuthService.saveSession(profile); }}
                 />
             )}
          </main>
           {/* Fullscreen Splash Screen for Saint Anba Karas (3 Seconds) */}
           {showSplash && (
             <div 
               className="fixed inset-0 z-[99999] flex flex-col items-center justify-between bg-gradient-to-b from-[#021329] via-[#05264a] to-[#010c1c] text-white select-none transition-opacity duration-700 p-4 sm:p-6"
             >
               {/* Empty top spacing for balanced vertical centering */}
               <div className="w-full h-4"></div>

               {/* Center Image Container - Maximize image size while preserving aspect ratio */}
               <div className="relative flex-1 w-full max-w-lg flex flex-col items-center justify-center my-auto py-2">
                 <div className="relative group max-h-[78vh] w-auto flex items-center justify-center">
                   {/* Golden Halo glow effect behind the icon */}
                   <div className="absolute inset-0 bg-amber-500/25 blur-3xl rounded-full scale-105 animate-pulse pointer-events-none"></div>
                   
                   <img 
                     src={typeof ANBA_KARAS_SPLASH_IMAGE !== "undefined" ? ANBA_KARAS_SPLASH_IMAGE : ""}
                     alt="القديس الأنبا كاراس السائح" 
                     className="relative z-10 max-h-[75vh] max-w-[92vw] object-contain rounded-2xl shadow-[0_10px_35px_rgba(0,0,0,0.8)] border-2 border-amber-400/40"
                   />
                 </div>
               </div>

               {/* Bottom Section: Exact requested title & 3-Second Loading Bar */}
               <div className="w-full max-w-md flex flex-col items-center gap-3 pb-4">
                 <div className="text-center px-4">
                   <h1 className="text-xl sm:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-100 drop-shadow">
                    <h1 className="text-xl sm:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-100 drop-shadow flex flex-col items-center gap-1.5 leading-snug"><span>خدمة الأنبا كاراس لخدمة إخوة الرب</span><span className="text-lg sm:text-xl font-bold text-amber-300/95 tracking-wide">متابعة مشاريع</span></h1>
                   </h1>
                 </div>

                 {/* 3-Second Visual Progress Indicator */}
                 <div className="w-48 h-1.5 bg-white/15 rounded-full overflow-hidden backdrop-blur-sm mt-1">
                   <div 
                     className="h-full bg-gradient-to-r from-amber-400 to-yellow-300 rounded-full"
                     style={{
                       width: "100%",
                       animation: "splashProgress 3s linear forwards"
                     }}
                   ></div>
                 </div>
               </div>

               <style>{`
                 @keyframes splashProgress {
                   0% { width: 0%; }
                   100% { width: 100%; }
                 }
               `}</style>
             </div>
           )}
        </div>
      );
    }


