    function ImportLegacyExcelModal({ allVisits, onUpdateVisit, onClose, onOpenManualEntry, currentUser, onlineCollaborators }) {
      const activeVisits = (allVisits || []).filter(v => !v.isDeleted);
      const [fileName, setFileName] = useState('');
      const [parsedCases, setParsedCases] = useState([]);
      const [targetVisitChoice, setTargetVisitChoice] = useState('new_custom');
      const [customVisitLocation, setCustomVisitLocation] = useState('');
      const [customVisitDate, setCustomVisitDate] = useState(() => new Date().toISOString().split('T')[0]);
      const [isParsing, setIsParsing] = useState(false);

      // Live Co-pilot Collaboration State
      const [liveSession, setLiveSession] = useState(null);
      const isLiveActive = liveSession && liveSession.status === 'active';
      const isController = !isLiveActive || (currentUser && liveSession.controllerEmail === currentUser.email);

      // Draft State (مزامنة المسودة سحابياً ومحلياً لإكمال المراجعة من الكمبيوتر أو الموبايل)
      const [draftInfo, setDraftInfo] = useState(() => {
        try {
          const raw = localStorage.getItem('legacy_import_draft');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.parsedCases) && parsed.parsedCases.length > 0) {
              return parsed;
            }
          }
        } catch(e) {}
        return null;
      });

      // مفتاح المستند السحابي في الفايرستور الخاص بحساب المستخدم
      const userDraftDocId = currentUser && currentUser.email ? `draft_${currentUser.email.replace(/[^a-zA-Z0-9]/g, '_')}` : 'draft_default_legacy_import';

      // جلب المسودة السحابية من الفايرستور عند فتح النافذة
      useEffect(() => {
        if (!db) return;
        const fetchCloudDraft = async () => {
          try {
            const docSnap = await db.collection('app_drafts').doc(userDraftDocId).get();
            if (docSnap.exists) {
              const data = docSnap.data();
              if (data && Array.isArray(data.parsedCases) && data.parsedCases.length > 0) {
                setDraftInfo(prev => {
                  if (!prev || (data.savedAt && data.savedAt > (prev.savedAt || 0))) {
                    try {
                      localStorage.setItem('legacy_import_draft', JSON.stringify(data));
                    } catch(err) {}
                    return data;
                  }
                  return prev;
                });
              }
            }
          } catch(err) {
            console.warn('Error fetching cloud draft:', err);
          }
        };
        fetchCloudDraft();
      }, [currentUser, userDraftDocId]);

      // Restore saved draft
      const handleRestoreDraft = () => {
        if (!draftInfo) return;
        setParsedCases(draftInfo.parsedCases || []);
        if (draftInfo.fileName) setFileName(draftInfo.fileName);
        if (draftInfo.customVisitLocation) setCustomVisitLocation(draftInfo.customVisitLocation);
        if (draftInfo.customVisitDate) setCustomVisitDate(draftInfo.customVisitDate);
        if (draftInfo.targetVisitChoice) setTargetVisitChoice(draftInfo.targetVisitChoice);
        if (draftInfo.firstInstallmentDate) setFirstInstallmentDate(draftInfo.firstInstallmentDate);
        if (draftInfo.settlementOption) setSettlementOption(draftInfo.settlementOption);
        if (typeof window.notifySuccess === 'function') {
          window.notifySuccess(`تم استرجاع المسودة بنجاح (${draftInfo.parsedCases.length} حالة)!`);
        }
        setDraftInfo(null);
      };

      // Clear saved draft (محلياً وسحابياً)
      const handleDiscardDraft = () => {
        try {
          localStorage.removeItem('legacy_import_draft');
        } catch(e) {}
        if (db) {
          db.collection('app_drafts').doc(userDraftDocId).delete().catch(() => {});
        }
        setDraftInfo(null);
        if (typeof window.notifyInfo === 'function') {
          window.notifyInfo('تم مسح المسودة السابقة.');
        }
      };

      // Save draft explicitly (حفظ فوري محلي وسحابي)
      const handleSaveDraftManually = () => {
        if (parsedCases.length === 0) {
          if (typeof window.notifyWarning === 'function') window.notifyWarning('لا توجد حالات لحفظها كمسودة حالياً.');
          return;
        }
        try {
          const draftObj = {
            fileName,
            parsedCases,
            customVisitLocation,
            customVisitDate,
            targetVisitChoice,
            firstInstallmentDate,
            settlementOption,
            userEmail: currentUser ? currentUser.email : '',
            savedAt: Date.now()
          };
          localStorage.setItem('legacy_import_draft', JSON.stringify(draftObj));
          if (db) {
            db.collection('app_drafts').doc(userDraftDocId).set(draftObj).catch(err => console.warn('Cloud draft set error:', err));
          }
          if (typeof window.notifySuccess === 'function') {
            window.notifySuccess(`تم حفظ المسودة بنجاح سحابياً ومحلياً (${parsedCases.length} حالة)! يمكنك فتحها من الموبايل أو أي جهاز.`);
          }
        } catch(e) {
          console.warn('Draft save err:', e);
        }
      };

      // Auto-save draft on parsedCases changes (with debouncing - محلي وسحابي)
      useEffect(() => {
        if (parsedCases.length > 0) {
          const timer = setTimeout(() => {
            try {
              const draftObj = {
                fileName,
                parsedCases,
                customVisitLocation,
                customVisitDate,
                targetVisitChoice,
                firstInstallmentDate,
                settlementOption,
                userEmail: currentUser ? currentUser.email : '',
                savedAt: Date.now()
              };
              localStorage.setItem('legacy_import_draft', JSON.stringify(draftObj));
              if (db) {
                db.collection('app_drafts').doc(userDraftDocId).set(draftObj).catch(() => {});
              }
            } catch(e) {}
          }, 1500);
          return () => clearTimeout(timer);
        }
      }, [parsedCases, fileName, customVisitLocation, customVisitDate, targetVisitChoice, firstInstallmentDate, settlementOption, userDraftDocId]);

      // Listen to real-time live session if active
      useEffect(() => {
        if (typeof CollaborationService === 'undefined' || typeof CollaborationService.listenToLiveExcelSession !== 'function') return;
        const unsub = CollaborationService.listenToLiveExcelSession((sessionData) => {
          setLiveSession(sessionData);
          if (sessionData && sessionData.status === 'active' && sessionData.parsedCases) {
            // If current user is not controller, mirror session data
            if (currentUser && sessionData.controllerEmail !== currentUser.email) {
              setParsedCases(sessionData.parsedCases);
              if (sessionData.fileName) setFileName(sessionData.fileName);
              if (sessionData.customVisitLocation) setCustomVisitLocation(sessionData.customVisitLocation);
              if (sessionData.customVisitDate) setCustomVisitDate(sessionData.customVisitDate);
            }
          }
        });
        return () => {
          if (typeof unsub === 'function') unsub();
        };
      }, [currentUser]);

      // تنظيف تلقائي لأي جلسة بث معلقة سابقة إذا كان المستخدم بمفرده في التطبيق
      useEffect(() => {
        if (typeof CollaborationService !== 'undefined' && typeof CollaborationService.endLiveSession === 'function') {
          if (!onlineCollaborators || onlineCollaborators.length === 0) {
            CollaborationService.endLiveSession().catch(() => {});
          }
        }
      }, []);

      // Broadcast changes if current user is the active live controller
      const broadcastLiveUpdate = (updatedCases, extra = {}) => {
        if (isLiveActive && isController && typeof CollaborationService !== 'undefined' && typeof CollaborationService.updateLiveSessionData === 'function') {
          CollaborationService.updateLiveSessionData({
            parsedCases: updatedCases || parsedCases,
            fileName,
            customVisitLocation,
            customVisitDate,
            ...extra
          });
        }
      };

      // 1. Installment Start Date & Auto-Settlement Settings
      const [firstInstallmentDate, setFirstInstallmentDate] = useState('');
      const [settlementOption, setSettlementOption] = useState('excel_only'); // 'excel_only' | 'settle_up_to_today' | 'settle_full_100'

      // 2. Fuzzy Suggestions Map (e.g., suggestions for churches / regions)
      const [fuzzySuggestions, setFuzzySuggestions] = useState([]); // Array of { type: 'church'|'region', original: string, suggested: string, count: number }
      const [appliedMappings, setAppliedMappings] = useState({}); // { [original]: approvedReplacement }

      // Existing unique regions & churches in the system for fuzzy comparison
      const existingRegions = useMemo(() => {
        return Array.from(new Set(activeVisits.flatMap(v => (v.churches || []).map(ch => ch.regionName)).filter(Boolean)));
      }, [activeVisits]);

      const existingChurches = useMemo(() => {
        return Array.from(new Set(activeVisits.flatMap(v => (v.churches || []).map(ch => ch.churchName)).filter(Boolean)));
      }, [activeVisits]);

      const existingChurchesWithContext = useMemo(() => {
        const list = [];
        const seen = new Set();
        (activeVisits || []).forEach(v => {
          (v.churches || []).forEach(ch => {
            const cName = (ch.churchName || '').trim();
            const vName = (ch.villageName || ch.village || '').trim();
            const rName = (ch.regionName || '').trim();
            if (cName) {
              const key = `${rName}___${vName}___${cName}`;
              if (!seen.has(key)) {
                seen.add(key);
                list.push({ churchName: cName, villageName: vName, regionName: rName });
              }
            }
          });
        });
        return list;
      }, [activeVisits]);

      const existingVillages = useMemo(() => {
        return Array.from(new Set(activeVisits.flatMap(v => (v.churches || []).map(ch => ch.villageName || ch.village)).filter(Boolean)));
      }, [activeVisits]);

      const existingProjects = useMemo(() => {
        const rawTypes = activeVisits.flatMap(v => (v.churches || []).flatMap(ch => (ch.servantsGroups || []).flatMap(sg => (sg.cases || []).map(c => c.executedProjectType || c.projectType))));
        const dictTypes = typeof buildEffectiveProjectDictionary === 'function' ? buildEffectiveProjectDictionary(allVisits).map(c => c.name) : [];
        return Array.from(new Set([...rawTypes, ...dictTypes].filter(Boolean)));
      }, [activeVisits, allVisits]);

      // Helper to compute string similarity (Levenshtein based)
      const getSimilarity = (str1, str2) => {
        const s1 = (typeof normalizeArabicText === 'function' ? normalizeArabicText(str1) : String(str1).trim()).replace(/[-_]/g, ' ');
        const s2 = (typeof normalizeArabicText === 'function' ? normalizeArabicText(str2) : String(str2).trim()).replace(/[-_]/g, ' ');
        if (!s1 || !s2) return 0;
        if (s1 === s2) return 1.0;
        if (s1.includes(s2) || s2.includes(s1)) {
          return Math.min(s1.length, s2.length) / Math.max(s1.length, s2.length);
        }
        const m = s1.length;
        const n = s2.length;
        const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
        for (let i = 0; i <= m; i++) dp[i][0] = i;
        for (let j = 0; j <= n; j++) dp[0][j] = j;
        for (let i = 1; i <= m; i++) {
          for (let j = 1; j <= n; j++) {
            if (s1[i - 1] === s2[j - 1]) dp[i][j] = dp[i - 1][j - 1];
            else dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
          }
        }
        return Math.max(0, 1 - (dp[m][n] / Math.max(m, n)));
      };

      const handleFileUpload = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const currentFileName = file.name;
        // Reset input value immediately so selecting the same file again triggers onChange
        e.target.value = null;

        setFileName(currentFileName);
        setIsParsing(true);
        setAppliedMappings({});
        setFuzzySuggestions([]);
        if (typeof window.notifyInfo === 'function') {
          window.notifyInfo(`جاري قراءة وتحليل ملف الإكسيل (${currentFileName})...`);
        }

        const reader = new FileReader();
        reader.onload = (evt) => {
          try {
            const data = evt.target.result;
            const workbook = XLSX.read(data, { type: 'binary' });

            if (!workbook || !workbook.SheetNames || workbook.SheetNames.length === 0) {
              window.notifyError('الملف لا يحتوي على أي شيتات صالحة للقراءة.');
              setIsParsing(false);
              return;
            }

            // Prioritize sheet containing 'مشاريع' or 'مشروع' or 'بيانات' or first sheet
            let targetSheetName = workbook.SheetNames.find(s => {
              const norm = normalizeArabicText(s);
              return norm.includes('مشاريع') || norm.includes('مشروع') || norm.includes('تنفيذ') || norm.includes('حالات');
            }) || workbook.SheetNames[0];

            const worksheet = workbook.Sheets[targetSheetName];
            const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: '', header: 1 });

            if (!rawRows || rawRows.length === 0) {
              window.notifyError(`الشيت "${targetSheetName}" فارغ أو لا يحتوي على صفوف بيانات.`);
              setIsParsing(false);
              return;
            }

            // Find header row (containing 'اسم الحالة' or 'اسم المستفيد' or 'المستفيد' or 'الحالة' or 'الاسم')
            let headerRowIdx = -1;
            for (let r = 0; r < Math.min(15, rawRows.length); r++) {
              const rowStr = (rawRows[r] || []).map(c => normalizeArabicText(String(c))).join(' ');
              if (rowStr.includes('اسم الحاله') || rowStr.includes('اسم المستفيد') || rowStr.includes('الحاله') || rowStr.includes('المستفيد')) {
                headerRowIdx = r;
                break;
              }
            }

            let headers = [];
            let dataRows = [];
            if (headerRowIdx !== -1) {
              headers = (rawRows[headerRowIdx] || []).map(c => String(c).trim());
              dataRows = rawRows.slice(headerRowIdx + 1);
            } else {
              // Fallback to standard object parsing or first non-empty row
              const jsonObjects = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
              if (jsonObjects.length > 0) {
                headers = Object.keys(jsonObjects[0] || {});
                dataRows = jsonObjects.map(obj => headers.map(k => obj[k]));
              } else {
                headers = (rawRows[0] || []).map(c => String(c).trim());
                dataRows = rawRows.slice(1);
              }
            }

            // Helper to get index of header matching keywords
            const findColIdx = (keywords) => {
              for (let kw of keywords) {
                const normKw = normalizeArabicText(kw);
                const idx = headers.findIndex(h => normalizeArabicText(h).includes(normKw));
                if (idx !== -1) return idx;
              }
              return -1;
            };

            const nameIdx = findColIdx(['اسم الحاله', 'اسم المستفيد', 'المستفيد', 'الاسم', 'الحاله']);
            const villageIdx = findColIdx(['القريه', 'الكنيسه', 'المنطقه', 'مركز', 'العزبه', 'عزبه']);
            const projectIdx = findColIdx(['المشروع 1', 'المشروع', 'نوع المشروع']);
            const costIdx = findColIdx(['المبلغ', 'قيمه المشروع', 'المبلغ المنفذ', 'التكلفه', 'اصل المبلغ']);
            const instIdx = findColIdx(['القسط', 'القسط الشهري']);
            const monthsIdx = findColIdx(['عدد الشهور', 'الشهور', 'مده']);
            const paidIdx = findColIdx(['المسدد', 'المدفوع', 'اجمالي المسدد', 'تم سداده']);
            const dateIdx = findColIdx(['تاريخ التنفيذ', 'التاريخ', 'تاريخ']);
            const notesIdx = findColIdx(['ملاحظات', 'ملاحظه', 'تقرير']);

            const cleanRows = [];
            dataRows.forEach((row, rIndex) => {
              const rawName = nameIdx !== -1 ? String(row[nameIdx] || '').trim() : '';
              if (!rawName) return; // skip empty

              // Ignore summary / total rows (e.g. '45 مشروع' or 'الاجمالي' or 'Grand Total')
              const normName = normalizeArabicText(rawName);
              if (normName.includes('مشروع') && normName.match(/\d+/)) return;
              if (normName.includes('اجمالي') || normName.includes('مجموع') || normName.includes('total')) return;

              // Parse village/church column: e.g. "ابو قرقاص - المحراص" or "قطوشه مطاي - رئيس الملائكه ميخائيل"
              const rawVillageField = villageIdx !== -1 ? String(row[villageIdx] || '').trim() : '';
              let regionName = 'عام';
              let churchName = 'كنيسة عامة';
              let villageName = '';

              const parsedLoc = typeof parseVillageAndChurch === 'function'
                ? parseVillageAndChurch(rawVillageField)
                : { regionName: 'عام', villageName: '', churchName: 'كنيسة عامة' };

              regionName = parsedLoc.regionName;
              churchName = parsedLoc.churchName;
              villageName = parsedLoc.villageName;

              const projectType = projectIdx !== -1 ? String(row[projectIdx] || '').trim() || 'مشروع منفذ' : 'مشروع منفذ';
              const pVal = costIdx !== -1 ? (parseFloat(parseArabicNumeric(row[costIdx])) || 0) : 0;
              const instAmt = instIdx !== -1 ? (parseFloat(parseArabicNumeric(row[instIdx])) || 0) : 0;
              const monthsCount = monthsIdx !== -1 ? (parseInt(parseArabicNumeric(row[monthsIdx])) || 0) : 0;
              const paidAmt = paidIdx !== -1 ? (parseFloat(parseArabicNumeric(row[paidIdx])) || 0) : 0;
              const execDate = dateIdx !== -1 && row[dateIdx] ? String(row[dateIdx]).trim() : '';
              const notes = notesIdx !== -1 ? String(row[notesIdx] || '').trim() : '';

              const finalProjectVal = pVal > 0 ? pVal : 10000;
              const finalInstAmt = instAmt > 0 ? instAmt : (monthsCount > 0 ? Math.round(finalProjectVal / monthsCount) : 500);

              cleanRows.push({
                id: uuidv4(),
                caseName: rawName,
                originalRegionName: regionName,
                regionName: regionName,
                originalChurchName: churchName,
                churchName: churchName,
                villageName: villageName,
                projectType,
                projectValue: finalProjectVal,
                installmentAmount: finalInstAmt,
                monthsCount: monthsCount > 0 ? monthsCount : Math.ceil(finalProjectVal / finalInstAmt),
                executionDate: execDate || new Date().toISOString().split('T')[0],
                alreadyPaid: paidAmt,
                notes
              });
            });

            if (cleanRows.length === 0) {
              const msg = 'لم نتمكن من قراءة أسماء الحالات من شيت المشاريع. يرجى التأكد من احتواء الملف على عمود "اسم الحالة" أو "المستفيد".';
              if (typeof window.notifyError === 'function') window.notifyError(msg);
              else alert(msg);
              setIsParsing(false);
              return;
            }

            setParsedCases(cleanRows);
            if (typeof window.notifySuccess === 'function') {
              window.notifySuccess(`تم قراءة وتحليل (${formatNumber(cleanRows.length)}) مشروع بنجاح! جاهزة للمعاينة الآن.`);
            }

            // Auto-detect common visit location from regions
            const autoRegions = Array.from(new Set(cleanRows.map(r => r.regionName).filter(r => r && r !== 'عام'))).join(' + ');
            if (autoRegions) {
              setCustomVisitLocation(autoRegions);
            }

            // Auto-detect visit date (use execution date if available, or default to current date / 2026-05)
            const validDates = cleanRows.map(r => r.executionDate).filter(Boolean).sort();
            const chosenDate = validDates.length > 0 ? validDates[validDates.length - 1] : new Date().toISOString().split('T')[0];
            setCustomVisitDate(chosenDate);

            // Default first installment date: next month after visit date
            try {
              const d = new Date(chosenDate);
              d.setMonth(d.getMonth() + 1);
              setFirstInstallmentDate(d.toISOString().split('T')[0]);
            } catch(e) {
              setFirstInstallmentDate(new Date().toISOString().split('T')[0]);
            }

            // --- SMART FUZZY SUGGESTIONS DISCOVERY ---
            const suggestions = [];
            const processedChurches = new Set();
            const processedRegions = new Set();
            const processedProjects = new Set();

            cleanRows.forEach(c => {
              // Check Church similarity scoped by Village & Region
              const churchVillageKey = `${c.regionName || ''}___${c.villageName || ''}___${c.churchName || ''}`;
              if (c.churchName && !processedChurches.has(churchVillageKey)) {
                processedChurches.add(churchVillageKey);

                // Priority 1: Check against existing database churches in the EXACT SAME village & region
                let matchedCandidate = null;
                let highestSim = 0;

                const sameVillageCandidates = existingChurchesWithContext.filter(ec => 
                  (!c.villageName || !ec.villageName || ec.villageName === c.villageName) &&
                  (!c.regionName || !ec.regionName || ec.regionName === c.regionName)
                );

                for (let ec of sameVillageCandidates) {
                  const sim = getSimilarity(c.churchName, ec.churchName);
                  if (sim >= 0.60 && sim < 1.0 && sim > highestSim && c.churchName.trim() !== ec.churchName.trim()) {
                    highestSim = sim;
                    matchedCandidate = ec;
                  }
                }

                // Priority 2: If none in same village, check other rows in the SAME EXCEL sheet with the SAME village
                if (!matchedCandidate) {
                  const otherRowsSameVillage = cleanRows.filter(r => 
                    r.villageName === c.villageName && 
                    r.churchName && 
                    r.churchName !== c.churchName
                  );
                  for (let r of otherRowsSameVillage) {
                    const sim = getSimilarity(c.churchName, r.churchName);
                    if (sim >= 0.60 && sim < 1.0 && sim > highestSim && c.churchName.trim() !== r.churchName.trim()) {
                      highestSim = sim;
                      matchedCandidate = {
                        churchName: r.churchName,
                        villageName: c.villageName,
                        regionName: c.regionName
                      };
                    }
                  }
                }

                if (matchedCandidate && highestSim >= 0.60) {
                  const matchCount = cleanRows.filter(x => 
                    x.churchName === c.churchName && 
                    (!c.villageName || x.villageName === c.villageName)
                  ).length;

                  suggestions.push({
                    id: `sug_${Date.now()}_${Math.random().toString(36).substr(2, 7)}`,
                    type: 'church',
                    original: c.churchName,
                    suggested: matchedCandidate.churchName,
                    villageName: c.villageName || matchedCandidate.villageName,
                    regionName: c.regionName || matchedCandidate.regionName,
                    similarity: Math.round(highestSim * 100),
                    count: matchCount
                  });
                }
              }

              // Check Region similarity
              if (!processedRegions.has(c.regionName)) {
                processedRegions.add(c.regionName);
                for (let existReg of existingRegions) {
                  const sim = getSimilarity(c.regionName, existReg);
                  if (sim >= 0.60 && sim < 1.0 && c.regionName.trim() !== existReg.trim()) {
                    const matchCount = cleanRows.filter(x => x.regionName === c.regionName).length;
                    suggestions.push({
                      id: `sug_${Date.now()}_${Math.random().toString(36).substr(2, 7)}`,
                      type: 'region',
                      original: c.regionName,
                      suggested: existReg,
                      similarity: Math.round(sim * 100),
                      count: matchCount
                    });
                    break;
                  }
                }
              }

              // Check Project Type similarity against existing projects
              if (c.projectType && !processedProjects.has(c.projectType)) {
                processedProjects.add(c.projectType);
                for (let existProj of existingProjects) {
                  const sim = getSimilarity(c.projectType, existProj);
                  if (sim >= 0.60 && sim < 1.0 && c.projectType.trim() !== existProj.trim()) {
                    const matchCount = cleanRows.filter(x => x.projectType === c.projectType).length;
                    suggestions.push({
                      id: `sug_${Date.now()}_${Math.random().toString(36).substr(2, 7)}`,
                      type: 'project',
                      original: c.projectType,
                      suggested: existProj,
                      similarity: Math.round(sim * 100),
                      count: matchCount
                    });
                    break;
                  }
                }
              }
            });

            setFuzzySuggestions(suggestions);

          } catch (err) {
            console.error("Excel import error:", err);
            const errMsg = `حدث خطأ أثناء قراءة ملف الإكسيل: ${err && err.message ? err.message : 'تأكد من سلامة صيغة الملف'}`;
            if (typeof window.notifyError === 'function') window.notifyError(errMsg);
            else alert(errMsg);
          } finally {
            setIsParsing(false);
          }
        };
        reader.readAsBinaryString(file);
      };

      // Apply a fuzzy unification suggestion (e.g. replace Excel's original with existing suggested)
      const handleApplyFuzzySuggestion = (sugId, original, suggested, type, targetVillage = null, targetRegion = null) => {
        const normOrig = (typeof normalizeArabicText === 'function' ? normalizeArabicText(original) : String(original).trim()).replace(/\s+/g, '');
        setAppliedMappings(prev => ({ ...prev, [original]: suggested }));
        let updatedCount = 0;
        setParsedCases(prev => {
          const next = prev.map(c => {
            if (type === 'church') {
              const curNorm = (typeof normalizeArabicText === 'function' ? normalizeArabicText(c.churchName) : String(c.churchName).trim()).replace(/\s+/g, '');
              // If targetVillage provided, only update rows belonging to that village!
              const matchesVillage = !targetVillage || (c.villageName || '') === targetVillage;
              if ((c.churchName === original || curNorm === normOrig) && matchesVillage) {
                updatedCount++;
                return { ...c, churchName: suggested };
              }
            }
            if (type === 'region') {
              const curNorm = (typeof normalizeArabicText === 'function' ? normalizeArabicText(c.regionName) : String(c.regionName).trim()).replace(/\s+/g, '');
              if (c.regionName === original || curNorm === normOrig) {
                updatedCount++;
                return { ...c, regionName: suggested };
              }
            }
            if (type === 'project') {
              const curNorm = (typeof normalizeArabicText === 'function' ? normalizeArabicText(c.projectType) : String(c.projectType).trim()).replace(/\s+/g, '');
              if (c.projectType === original || curNorm === normOrig) {
                updatedCount++;
                return { ...c, projectType: suggested };
              }
            }
            return c;
          });
          broadcastLiveUpdate(next);
          return next;
        });

        // Remove suggestion after applied
        setFuzzySuggestions(prev => prev.filter(s => (sugId ? s.id !== sugId : s.original !== original)));

        if (typeof window.notifySuccess === 'function') {
          const scopeLabel = targetVillage ? ` (في قرية ${targetVillage})` : '';
          window.notifySuccess(`تم بنجاح تحويل "${original}" إلى "${suggested}"${scopeLabel} في حالات الملف (${updatedCount} حالة)!`);
        }
      };

      // Adopt Excel's name (e.g. "فراخ") and globally rename old/typo name ("فريخ") across all past visits
      const handleGlobalAdoptAndRename = async (sugId, excelName, oldName, type, targetVillage = null, targetRegion = null) => {
        const normOld = (typeof normalizeArabicText === 'function' ? normalizeArabicText(oldName) : String(oldName).trim()).replace(/\s+/g, '');
        const normExcel = (typeof normalizeArabicText === 'function' ? normalizeArabicText(excelName) : String(excelName).trim()).replace(/\s+/g, '');

        // 1. Keep excelName in parsedCases and normalize across all rows
        setParsedCases(prev => {
          const next = prev.map(c => {
            if (type === 'project') {
              const curNorm = (typeof normalizeArabicText === 'function' ? normalizeArabicText(c.projectType) : String(c.projectType).trim()).replace(/\s+/g, '');
              if (c.projectType === oldName || c.projectType === excelName || curNorm === normOld || curNorm === normExcel) {
                return { ...c, projectType: excelName };
              }
            }
            if (type === 'church') {
              const curNorm = (typeof normalizeArabicText === 'function' ? normalizeArabicText(c.churchName) : String(c.churchName).trim()).replace(/\s+/g, '');
              const matchesVillage = !targetVillage || (c.villageName || '') === targetVillage;
              if ((c.churchName === oldName || c.churchName === excelName || curNorm === normOld || curNorm === normExcel) && matchesVillage) {
                return { ...c, churchName: excelName };
              }
            }
            if (type === 'region') {
              const curNorm = (typeof normalizeArabicText === 'function' ? normalizeArabicText(c.regionName) : String(c.regionName).trim()).replace(/\s+/g, '');
              if (c.regionName === oldName || c.regionName === excelName || curNorm === normOld || curNorm === normExcel) {
                return { ...c, regionName: excelName };
              }
            }
            return c;
          });
          broadcastLiveUpdate(next);
          return next;
        });

        // 2. Globally update all existing visits in the system if onUpdateVisit provided
        if (typeof onUpdateVisit === 'function' && Array.isArray(allVisits)) {
          let updatedCount = 0;
          let allVisitsOk = true;
          let anyOffline = false;
          for (const v of allVisits) {
            let visitChanged = false;
            const updatedChurches = (v.churches || []).map(ch => {
              let churchObj = { ...ch };
              if (type === 'region') {
                const curNorm = (typeof normalizeArabicText === 'function' ? normalizeArabicText(churchObj.regionName) : String(churchObj.regionName).trim()).replace(/\s+/g, '');
                if (churchObj.regionName === oldName || curNorm === normOld) {
                  churchObj.regionName = excelName;
                  visitChanged = true;
                }
              }
              if (type === 'church') {
                const curNorm = (typeof normalizeArabicText === 'function' ? normalizeArabicText(churchObj.churchName) : String(churchObj.churchName).trim()).replace(/\s+/g, '');
                const curVillage = (churchObj.villageName || churchObj.village || '').trim();
                const curReg = (churchObj.regionName || '').trim();
                const matchesVillage = !targetVillage || curVillage === targetVillage;
                const matchesReg = !targetRegion || curReg === targetRegion;

                if ((churchObj.churchName === oldName || curNorm === normOld) && matchesVillage && matchesReg) {
                  churchObj.churchName = excelName;
                  visitChanged = true;
                }
              }
              if (type === 'project') {
                let churchHadProjectChange = false;
                const updatedGroups = (churchObj.servantsGroups || []).map(sg => {
                  let groupChanged = false;
                  const updatedCases = (sg.cases || []).map(c => {
                    const curPType = c.executedProjectType || c.projectType;
                    const curNorm = (typeof normalizeArabicText === 'function' ? normalizeArabicText(curPType) : String(curPType).trim()).replace(/\s+/g, '');
                    if (curPType === oldName || curNorm === normOld) {
                      groupChanged = true;
                      churchHadProjectChange = true;
                      visitChanged = true;
                      return {
                        ...c,
                        projectType: excelName,
                        executedProjectType: excelName
                      };
                    }
                    return c;
                  });
                  return groupChanged ? { ...sg, cases: updatedCases } : sg;
                });
                if (churchHadProjectChange || visitChanged) {
                  churchObj.servantsGroups = updatedGroups;
                }
              }
              return churchObj;
            });

            if (visitChanged) {
              updatedCount++;
              const res = await onUpdateVisit({ ...v, churches: updatedChurches }, {
                action: 'توحيد مسمى أثناء الاستيراد',
                details: `تعديل "${oldName}" إلى "${excelName}" في زيارة (${v.location || v.date || v.id}).`
              });
              if (!res || !res.ok) {
                allVisitsOk = false;
                break;
              }
              if (res.offline) anyOffline = true;
            }
          }

          if (!allVisitsOk) return;

          if (!anyOffline && typeof window.notifySuccess === 'function') {
            window.notifySuccess(`تم اعتماد "${excelName}" رسمياً وتصحيح مسمى "${oldName}" في جميع الزيارات السابقة بنجاح!`);
          }
        } else {
          if (typeof window.notifySuccess === 'function') {
            window.notifySuccess(`تم اعتماد "${excelName}" في ملف الاستيراد بنجاح!`);
          }
        }

        // Dismiss the suggestion
        setFuzzySuggestions(prev => prev.filter(s => (sugId ? s.id !== sugId : s.original !== excelName)));
      };

      // Dismiss a suggestion (keep original text)
      const handleDismissFuzzySuggestion = (sugId, original) => {
        setFuzzySuggestions(prev => prev.filter(s => (sugId ? s.id !== sugId : s.original !== original)));
      };

      // Cascade a church name to all cases belonging to the same village in this preview
      const handleAskCascadeChurchToVillage = (churchName, villageName) => {
        if (!churchName || !villageName) return;
        const otherCasesCount = parsedCases.filter(c => (c.villageName || '') === villageName && (c.churchName || '') !== churchName).length;
        if (otherCasesCount === 0) {
          if (typeof window.notifyInfo === 'function') {
            window.notifyInfo(`جميع حالات قرية "${villageName}" في هذا الملف مسجل لها نفس الكنيسة بالفعل.`);
          }
          return;
        }

        const msg = `هل تريد تعميم كنيسة "${churchName}" على باقي حالات قرية "${villageName}" في هذا الملف؟\n(سيتم تحديث ${otherCasesCount} حالة تلقائياً)`;
        const doCascade = () => {
          setParsedCases(prev => {
            const next = prev.map(c => {
              if ((c.villageName || '') === villageName) {
                return { ...c, churchName: churchName };
              }
              return c;
            });
            broadcastLiveUpdate(next);
            return next;
          });
          if (typeof window.notifySuccess === 'function') {
            window.notifySuccess(`تم تعميم كنيسة "${churchName}" على جميع حالات قرية "${villageName}" (${otherCasesCount} حالة)!`);
          }
        };

        if (typeof window.showConfirm === 'function') {
          window.showConfirm({
            title: `تعميم الكنيسة على مستوى القرية`,
            message: msg,
            confirmText: `نعم، عمّم على باقي القرية`,
            cancelText: `لا، هذه الحالة فقط`,
            onConfirm: doCascade
          });
        } else {
          if (window.confirm(msg)) {
            doCascade();
          }
        }
      };

      // Inline case deletion from preview table
      const handleDeletePreviewCase = (caseId) => {
        if (!isController && isLiveActive) {
          if (typeof window.notifyWarning === 'function') window.notifyWarning('عذراً، أنت في وضع المشاهدة حالياً. اطلب التحكم للتعديل.');
          return;
        }
        setParsedCases(prev => {
          const next = prev.filter(c => c.id !== caseId);
          broadcastLiveUpdate(next);
          return next;
        });
      };

      // Inline case update from preview table (with auto recalculation of months when value or installment changes)
      const handleUpdatePreviewCase = (caseId, field, value) => {
        if (!isController && isLiveActive) {
          if (typeof window.notifyWarning === 'function') window.notifyWarning('عذراً، أنت في وضع المشاهدة حالياً. اطلب التحكم للتعديل.');
          return;
        }
        setParsedCases(prev => {
          const next = prev.map(c => {
            if (c.id === caseId) {
              const updated = { ...c, [field]: value };
              if (field === 'projectValue' || field === 'installmentAmount') {
                const pVal = parseFloat(field === 'projectValue' ? value : c.projectValue) || 0;
                const pInst = parseFloat(field === 'installmentAmount' ? value : c.installmentAmount) || 0;
                updated.monthsCount = pInst > 0 ? Math.ceil(pVal / pInst) : c.monthsCount;
              }
              return updated;
            }
            return c;
          });
          broadcastLiveUpdate(next);
          return next;
        });
      };

      // CONFIRM & IMPORT FUNCTION (Only executed when clicking Confirm)
      const handleConfirmImport = async () => {
        if (parsedCases.length === 0) {
          alert('لا توجد حالات للاستيراد.');
          return;
        }

        // Calculate auto-settlement payments if selected
        const today = new Date();
        const startDue = firstInstallmentDate ? new Date(firstInstallmentDate) : new Date(customVisitDate);

        // Group cases into churches and servant groups
        const churchMap = {};
        parsedCases.forEach(item => {
          const effectiveChurch = item.churchName || 'كنيسة عامة';
          const effectiveRegion = item.regionName || 'عام';
          const key = `${effectiveRegion}___${effectiveChurch}`;

          if (!churchMap[key]) {
            churchMap[key] = {
              id: uuidv4(),
              regionName: effectiveRegion,
              churchName: effectiveChurch,
              villageName: item.villageName || effectiveChurch,
              servantsGroups: [
                {
                  id: uuidv4(),
                  servantsNames: 'خدام المتابعة',
                  cases: []
                }
              ]
            };
          }

          // Generate payments based on settlementOption
          let payments = [];
          if (settlementOption === 'settle_full_100') {
            // Full 100% project value paid
            payments.push({
              id: uuidv4(),
              amount: item.projectValue,
              paidDate: item.executionDate || customVisitDate,
              notes: 'تم سداد كامل المشروع بالكامل سابقاً'
            });
          } else if (settlementOption === 'settle_up_to_today') {
            // Calculate elapsed months from firstInstallmentDate up to today
            let monthsPassed = 0;
            if (startDue <= today && item.installmentAmount > 0) {
              const diffYears = today.getFullYear() - startDue.getFullYear();
              const diffMonths = today.getMonth() - startDue.getMonth();
              monthsPassed = Math.max(0, diffYears * 12 + diffMonths + 1);
            }

            const totalEligibleMonths = Math.min(monthsPassed, item.monthsCount || Math.ceil(item.projectValue / item.installmentAmount));
            let runningPaid = 0;

            for (let m = 0; m < totalEligibleMonths; m++) {
              const payDueDate = new Date(startDue);
              payDueDate.setMonth(payDueDate.getMonth() + m);
              if (payDueDate > today) break;

              const remaining = item.projectValue - runningPaid;
              if (remaining <= 0) break;

              const thisAmt = Math.min(item.installmentAmount, remaining);
              runningPaid += thisAmt;

              payments.push({
                id: uuidv4(),
                amount: thisAmt,
                paidDate: payDueDate.toISOString().split('T')[0],
                notes: `قسط رقم (${m + 1}) مسدد بانتظام`
              });
            }
          } else {
            // excel_only: keep alreadyPaid from Excel if any
            if (item.alreadyPaid > 0) {
              payments.push({
                id: uuidv4(),
                amount: item.alreadyPaid,
                paidDate: item.executionDate || customVisitDate,
                notes: 'مسدد سابقاً قبل استخدام التطبيق'
              });
            }
          }

          const caseObj = {
            id: item.id || uuidv4(),
            name: item.caseName,
            caseName: item.caseName,
            nationalId: item.nationalId || '',
            projectType: item.projectType,
            executedProjectType: item.projectType,
            projectValue: item.projectValue,
            executedProjectValue: item.projectValue,
            installmentAmount: item.installmentAmount,
            executedInstallmentAmount: item.installmentAmount,
            executionDate: item.executionDate || customVisitDate,
            firstInstallmentDate: firstInstallmentDate || customVisitDate,
            status: 'executed',
            notes: item.notes || '',
            payments: payments
          };

          churchMap[key].servantsGroups[0].cases.push(caseObj);
        });

        // Save into target visit
        let saveRes = { ok: false };
        if (targetVisitChoice === 'new_custom') {
          const finalLoc = customVisitLocation.trim();
          if (!finalLoc) {
            alert('يرجى تحديد المناطق أو اسم النزلة الجديدة.');
            return;
          }
          const finalDate = customVisitDate || new Date().toISOString().split('T')[0];
          const newVisitObj = {
            id: uuidv4(),
            location: finalLoc,
            date: finalDate,
            churches: Object.values(churchMap),
            createdAt: Date.now() - 50000
          };
          saveRes = await onUpdateVisit(newVisitObj, {
            action: 'استيراد إكسيل لمشاريع سابقة',
            details: `إنشاء زيارة (${finalLoc}) واستيراد (${parsedCases.length}) مشروع.`
          });
        } else {
          const existing = activeVisits.find(v => v.id === targetVisitChoice);
          if (existing) {
            const mergedChurches = [...(existing.churches || [])];
            Object.values(churchMap).forEach(newCh => {
              const exIdx = mergedChurches.findIndex(c => normalizeArabicText(c.churchName) === normalizeArabicText(newCh.churchName) && normalizeArabicText(c.regionName) === normalizeArabicText(newCh.regionName));
              if (exIdx === -1) {
                mergedChurches.push(newCh);
              } else {
                const exCh = { ...mergedChurches[exIdx] };
                const sGroups = [...(exCh.servantsGroups || [])];
                if (sGroups.length === 0) {
                  sGroups.push(newCh.servantsGroups[0]);
                } else {
                  sGroups[0] = {
                    ...sGroups[0],
                    cases: [...(sGroups[0].cases || []), ...(newCh.servantsGroups[0]?.cases || [])]
                  };
                }
                exCh.servantsGroups = sGroups;
                mergedChurches[exIdx] = exCh;
              }
            });
            saveRes = await onUpdateVisit({
              ...existing,
              churches: mergedChurches
            }, {
              action: 'استيراد إكسيل داخل زيارة قائمة',
              details: `دمج واستيراد (${parsedCases.length}) مشروع في زيارة (${existing.location || existing.date || existing.id}).`
            });
          }
        }

        if (!saveRes || !saveRes.ok) {
          return;
        }

        try {
          localStorage.removeItem('legacy_import_draft');
        } catch(e) {}

        if (db) {
          db.collection('app_drafts').doc(userDraftDocId).delete().catch(() => {});
        }

        if (!saveRes.offline && typeof window.notifySuccess === 'function') {
          window.notifySuccess(`تم بنجاح اعتماد واستيراد (${formatNumber(parsedCases.length)}) مشروع وترحيلها لصفحة الأقساط!`);
        }
        onClose();
      };

      const totalImportedValue = parsedCases.reduce((sum, c) => sum + (c.projectValue || 0), 0);
      const totalImportedInst = parsedCases.reduce((sum, c) => sum + (c.installmentAmount || 0), 0);

      return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-fade-in" onClick={onClose}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden border border-gray-100 flex flex-col max-h-[92vh]" onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div className="bg-[#002f6c] p-4 sm:p-5 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-2xl">📥</span>
                <div>
                  <h3 className="font-bold text-base sm:text-lg">معاينة واستيراد نزلات ومشاريع سابقة (Excel)</h3>
                  <p className="text-xs text-blue-200 mt-0.5">قراءة شيت المشاريع آلياً مع التحقق الذكي من الأسماء وجدولة الأقساط قبل الحفظ</p>
                </div>
              </div>
              <button onClick={onClose} className="text-white/80 hover:text-white p-1 rounded-lg transition-colors"><X size={22}/></button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
              {/* DRAFT RECOVERY BANNER */}
              {draftInfo && parsedCases.length === 0 && (
                <div className="bg-gradient-to-r from-amber-500/10 via-amber-50 to-orange-50 border-2 border-amber-400 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs animate-fade-in">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">📝</span>
                    <div>
                      <div className="text-xs font-bold text-amber-900 flex items-center gap-2">
                        <span>يوجد لديك مسودة مراجعة سابقة محفوظة تلقائياً!</span>
                        <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full font-bold">
                          {draftInfo.parsedCases.length} حالة جاهزة
                        </span>
                      </div>
                      <div className="text-[11px] text-gray-600 mt-0.5">
                        الملف: <strong className="text-gray-800">{draftInfo.fileName || 'مسودة إكسيل'}</strong> • 
                        حفظت بتاريخ: <span className="font-sans text-gray-700">{new Date(draftInfo.savedAt || Date.now()).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRestoreDraft}
                      className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs px-3.5 py-1.5 rounded-lg shadow-sm transition-all flex items-center gap-1.5"
                    >
                      <span>🔄 استكمال المسودة الآن</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDiscardDraft}
                      className="bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 font-medium text-xs px-3 py-1.5 rounded-lg transition-all"
                    >
                      <span>مسح والبدء من جديد</span>
                    </button>
                  </div>
                </div>
              )}

              {/* File Selector */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-gray-50 border border-gray-200 rounded-xl p-4">
                <div>
                  <div className="font-bold text-xs sm:text-sm text-gray-800">اختر ملف الإكسيل (مثل: شيت المنيا مايو 2026)</div>
                  <div className="text-[11px] text-gray-500 mt-0.5">يقرأ شيت "مشاريع" ويفصل القرى والكنائس تلقائياً دون أي تعديل يدوي</div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
                  {/* SAVE DRAFT BUTTON (حفظ كمسودة والرجوع لاحقاً) */}
                  {parsedCases.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSaveDraftManually}
                      className="bg-white hover:bg-amber-50 text-amber-800 border border-amber-300 px-3 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs"
                      title="حفظ ما وصلت إليه ومتابعته في أي وقت لاحق حتى لو أغلقت المتصفح"
                    >
                      <span>💾</span>
                      <span>حفظ كمسودة للرجوع لاحقاً</span>
                    </button>
                  )}

                  <label className={`cursor-pointer px-4 py-2.5 rounded-xl text-xs font-bold text-white shadow transition-colors flex items-center gap-1.5 shrink-0 ${isParsing ? 'bg-gray-400 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-700'}`}>
                    {isParsing ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>جاري التحليل...</span>
                      </>
                    ) : (
                      <>
                        <Upload size={15} />
                        <span>{fileName ? 'اختيار ملف آخر' : 'رفع ملف الإكسيل'}</span>
                      </>
                    )}
                    <input 
                      type="file" 
                      accept=".xlsx, .xls, .csv" 
                      onClick={(e) => { e.target.value = null; }} 
                      onChange={handleFileUpload} 
                      disabled={isParsing || (!isController && isLiveActive)}
                      className="hidden" 
                    />
                  </label>
                </div>
              </div>

              {onOpenManualEntry && !fileName && (
                <div className="text-center py-0.5">
                  <button
                    type="button"
                    onClick={onOpenManualEntry}
                    className="text-xs text-[#002f6c] hover:text-blue-800 hover:underline inline-flex items-center gap-1.5 font-bold transition-colors"
                  >
                    <Edit2 size={13} />
                    <span>ليس لديك ملف إكسيل للنزلة؟ اضغط هنا لتسجيل بياناتها يدوياً بدون إكسيل</span>
                  </button>
                </div>
              )}

              {isParsing && (
                <div className="text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-center gap-2 animate-pulse">
                  <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                  <span>جاري قراءة أعمدة الشيت واكتشاف أسماء الحالات والمناطق تلقائياً، يرجى الانتظار ثوانٍ معدودة...</span>
                </div>
              )}

              {fileName && (
                <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span>📄</span>
                    <span>تم تحليل الملف: <strong>{fileName}</strong></span>
                  </span>
                  <span className="font-bold font-sans">{formatNumber(parsedCases.length)} حالة جاهزة للمعاينة</span>
                </div>
              )}

              {/* FUZZY MATCHING NOTIFICATIONS ("هل تقصد كذا؟") */}
              {fuzzySuggestions.length > 0 && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 space-y-2.5 animate-fade-in shadow-xs">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                    <span className="text-base">🔔</span>
                    <span>تنبيه توحيد المسميات الذكي (اكتشفنا أسماء متقاربة في الملف لتفادي التكرار):</span>
                  </div>
                  <div className="space-y-2">
                    {fuzzySuggestions.map((sug, sIdx) => (
                      <div key={sug.id || sIdx} className="bg-white rounded-lg p-2.5 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            sug.type === 'project'
                              ? 'bg-purple-100 text-purple-900 border border-purple-200'
                              : sug.type === 'church'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-blue-100 text-blue-900'
                          }`}>
                            {sug.type === 'project' ? '💼 مشروع / نشاط' : sug.type === 'church' ? '⛪ كنيسة' : '📍 منطقة'}
                          </span>
                          <span className="text-gray-600">في الملف: <strong className="text-rose-700 font-sans">{sug.original}</strong></span>
                          <span>⬅️</span>
                          <span className="text-gray-800">هل تقصد: <strong className="text-emerald-700 font-sans">{sug.suggested}</strong>؟</span>
                          {sug.villageName && (
                            <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.2 rounded text-[10px] font-bold">
                              🏘️ قرية: {sug.villageName}
                            </span>
                          )}
                          {sug.regionName && (
                            <span className="bg-gray-100 text-gray-700 px-1.5 py-0.2 rounded text-[10px]">
                              📍 {sug.regionName}
                            </span>
                          )}
                          <span className="text-[10px] text-gray-400 font-sans">({sug.count} حالة • تطابق {sug.similarity}%)</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleApplyFuzzySuggestion(sug.id, sug.original, sug.suggested, sug.type, sug.villageName, sug.regionName)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1 rounded text-xs transition-colors flex items-center gap-1"
                            title={`تغيير حالات الملف من "${sug.original}" إلى "${sug.suggested}"`}
                          >
                            <span>✓ نعم، حوّل إلى "{sug.suggested}"</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleGlobalAdoptAndRename(sug.id, sug.original, sug.suggested, sug.type, sug.villageName, sug.regionName)}
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-3 py-1 rounded text-xs transition-colors flex items-center gap-1 shadow-xs"
                            title={sug.type === 'church' ? `اعتماد اسم "${sug.original}" لهذه الكنيسة وتعديل القديم المسجل بـ "${sug.suggested}" لنفس القرية (${sug.villageName || ''}) في جميع الزيارات السابقة` : `اعتماد اسم "${sug.original}" في هذا الملف وتعديل كل المسجل بـ "${sug.suggested}" إلى "${sug.original}"`}
                          >
                            <span>🔄 اعتمد "{sug.original}" وعدّل القديم كله</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDismissFuzzySuggestion(sug.id, sug.original)}
                            className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium px-2.5 py-1 rounded text-xs transition-colors"
                          >
                            تجاهل
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Target Visit Destination Card */}
              {parsedCases.length > 0 && (
                <div className="space-y-3">
                  <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-blue-900 mb-1.5">حفظ المشاريع المستوردة ضمن زيارة / نزلة:</label>
                      <select
                        value={targetVisitChoice}
                        onChange={e => setTargetVisitChoice(e.target.value)}
                        className="w-full bg-white rounded-lg border border-blue-300 p-2 text-xs font-bold text-[#002f6c] outline-none"
                      >
                        <option value="new_custom">➕ إنشاء نزلة جديدة مخصصة (تحديد المناطق والتاريخ)</option>
                        {activeVisits.map(v => (
                          <option key={v.id} value={v.id}>زيارة سابقة: {v.location || 'بدون اسم'} ({v.date || 'بدون تاريخ'})</option>
                        ))}
                      </select>
                    </div>

                    {targetVisitChoice === 'new_custom' && (
                      <div className="bg-white p-3 rounded-lg border border-blue-200 space-y-2.5 animate-fade-in shadow-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-bold text-gray-700 mb-1">
                              المناطق / مراكز النزلة *
                            </label>
                            <input
                              type="text"
                              required
                              value={customVisitLocation}
                              onChange={e => setCustomVisitLocation(e.target.value)}
                              placeholder="مثال: ابو قرقاص + مطاي"
                              className="w-full rounded-lg border border-gray-300 p-2 text-xs focus:border-[#002f6c] outline-none font-bold text-[#002f6c]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-gray-700 mb-1">
                              تاريخ النزلة الفعلي *
                            </label>
                            <input
                              type="date"
                              required
                              value={customVisitDate}
                              onChange={e => setCustomVisitDate(e.target.value)}
                              className="w-full rounded-lg border border-gray-300 p-2 text-xs focus:border-[#002f6c] outline-none font-sans"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* SMART INSTALLMENT & SETTLEMENT CONTROLS */}
                  <div className="bg-emerald-50/70 border border-emerald-300 rounded-xl p-4 space-y-3">
                    <div className="font-bold text-xs sm:text-sm text-emerald-950 flex items-center gap-2">
                      <span>⚙️</span>
                      <span>إعدادات تحصيل الأقساط والسداد التلقائي (خاص بالنزلات القديمة المنفذة):</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-gray-800 mb-1">
                          🗓️ تاريخ أول سداد / استحقاق القسط الأول (مقترح ويمكنك تعديله):
                        </label>
                        <input
                          type="date"
                          value={firstInstallmentDate}
                          onChange={e => setFirstInstallmentDate(e.target.value)}
                          className="w-full bg-white rounded-lg border-2 border-emerald-400 p-2.5 text-xs font-sans font-bold text-emerald-950 focus:border-[#002f6c] outline-none shadow-xs"
                        />
                        <p className="text-[11px] text-gray-600 font-medium mt-1">💡 يمكنك تغيير التاريخ لأي شهر أو يوم (مثل 1/6 أو 1/7 أو 1/8) لضبط المتأخرات بدقة.</p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">
                          💳 هل تم الدفع والسداد بانتظام حتى اليوم؟
                        </label>
                        <select
                          value={settlementOption}
                          onChange={e => setSettlementOption(e.target.value)}
                          className="w-full bg-white rounded-lg border border-emerald-300 p-2 text-xs font-bold text-emerald-900 outline-none"
                        >
                          <option value="settle_up_to_today">⚡ نعم، مسدد بانتظام حتى اليوم (توليد الدفعات آلياً لجميع الحالات)</option>
                          <option value="excel_only">📄 لا، السداد حسب المسجل في الإكسيل فقط</option>
                          <option value="settle_full_100">🎉 تم سداد كامل قيمة المشاريع 100% وانتهت بالكامل</option>
                        </select>
                        <p className="text-[10px] text-emerald-700 mt-1">
                          {settlementOption === 'settle_up_to_today' 
                            ? 'سيقوم النظام آلياً بإنشاء دفعات سداد للشهور المنقضية دون الحاجة لفتح حالة حالة.'
                            : settlementOption === 'settle_full_100'
                            ? 'سيتم اعتبار كامل المشاريع مسددة بالكامل بنسبة 100%.'
                            : 'ستنزل الحالات بدون أي دفعات سداد تلقائية.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Summary Metric Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5 text-center">
                      <div className="text-[11px] text-blue-700 font-medium">عدد الحالات في المعاينة</div>
                      <div className="text-base font-bold font-sans text-[#002f6c]">{formatNumber(parsedCases.length)} حالة</div>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-center">
                      <div className="text-[11px] text-emerald-700 font-medium">إجمالي المبالغ المنفذة</div>
                      <div className="text-base font-bold font-sans text-emerald-800">{formatNumber(totalImportedValue)} ج.م</div>
                    </div>
                    <div className="col-span-2 sm:col-span-1 bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-center">
                      <div className="text-[11px] text-amber-700 font-medium">إجمالي الأقساط الشهرية</div>
                      <div className="text-base font-bold font-sans text-amber-800">{formatNumber(totalImportedInst)} ج.م/شهر</div>
                    </div>
                  </div>

                  {/* PREVIEW TABLE WITH INLINE EDIT & DELETE */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-gray-700">جدول مراجعة ومعاينة الحالات قبل التأكيد (يمكنك التعديل أو الحذف المباشر):</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSaveDraftManually}
                          className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 shadow-xs"
                          title="حفظ ما وصلت إليه ومتابعته في أي وقت لاحق"
                        >
                          <span>💾</span>
                          <span>حفظ مسودة</span>
                        </button>
                        <span className="text-[11px] text-rose-600 font-medium">💡 لن يتم حفظ أي شيء في صفحة السداد إلا بعد الضغط على زر "تأكيد الاستيراد" بالأسفل</span>
                      </div>
                    </div>

                    {/* Datalists for Autocomplete */}
                    <datalist id="legacy-regions-list">
                      {existingRegions.map((r, rIdx) => <option key={rIdx} value={r} />)}
                    </datalist>
                    <datalist id="legacy-villages-list">
                      {existingVillages.map((v, vIdx) => <option key={vIdx} value={v} />)}
                    </datalist>
                    <datalist id="legacy-churches-list">
                      {existingChurches.map((ch, chIdx) => <option key={chIdx} value={ch} />)}
                    </datalist>
                    <datalist id="legacy-projects-list">
                      {existingProjects.map((p, pIdx) => <option key={pIdx} value={p} />)}
                    </datalist>

                    <div className="border border-gray-200 rounded-xl overflow-auto max-h-72 shadow-xs">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-[#002f6c] text-white sticky top-0 z-10 shadow-xs">
                          <tr>
                            <th className="p-2 text-center w-8">#</th>
                            <th className="p-2 min-w-[130px]">اسم الحالة</th>
                            <th className="p-2 min-w-[100px]">المنطقة</th>
                            <th className="p-2 min-w-[100px]">القرية / البلد</th>
                            <th className="p-2 min-w-[120px]">الكنيسة</th>
                            <th className="p-2 min-w-[100px]">المشروع</th>
                            <th className="p-2 min-w-[80px]">القيمة</th>
                            <th className="p-2 min-w-[70px]">القسط</th>
                            <th className="p-2 text-center min-w-[60px]">الشهور</th>
                            <th className="p-2 text-center w-10">إجراء</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                          {parsedCases.map((c, i) => (
                            <tr key={c.id || i} className="hover:bg-blue-50/50 transition-colors">
                              <td className="p-2 text-center font-sans text-gray-400 font-bold">{i + 1}</td>
                              <td className="p-2">
                                <input
                                  type="text"
                                  value={c.caseName}
                                  disabled={!isController && isLiveActive}
                                  onChange={e => handleUpdatePreviewCase(c.id, 'caseName', e.target.value)}
                                  className={`w-full bg-transparent border-b border-transparent hover:border-gray-300 focus:border-[#002f6c] font-bold text-gray-800 outline-none px-1 py-0.5 rounded ${!isController && isLiveActive ? 'cursor-not-allowed opacity-90' : ''}`}
                                />
                              </td>
                              <td className="p-2">
                                <div className="relative flex items-center group">
                                  <input
                                    type="text"
                                    list="legacy-regions-list"
                                    value={c.regionName || ''}
                                    disabled={!isController && isLiveActive}
                                    placeholder="اختر أو اكتب المنطقة"
                                    onFocus={e => e.target.select()}
                                    onClick={e => e.target.select()}
                                    onDoubleClick={() => handleUpdatePreviewCase(c.id, 'regionName', '')}
                                    onChange={e => handleUpdatePreviewCase(c.id, 'regionName', e.target.value)}
                                    className={`w-full bg-transparent border-b border-transparent hover:border-gray-300 focus:border-[#002f6c] text-gray-700 outline-none px-1 py-0.5 rounded font-medium ${!isController && isLiveActive ? 'cursor-not-allowed opacity-90' : ''}`}
                                  />
                                  {c.regionName && (
                                    <button
                                      type="button"
                                      tabIndex={-1}
                                      onClick={(e) => {
                                        handleUpdatePreviewCase(c.id, 'regionName', '');
                                        e.currentTarget.previousSibling?.focus();
                                      }}
                                      className="text-gray-400 hover:text-rose-600 px-1 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                                      title="مسح لإظهار جميع المناطق"
                                    >
                                      ✕
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="p-2">
                                <div className="relative flex items-center group">
                                  <input
                                    type="text"
                                    list="legacy-villages-list"
                                    value={c.villageName || ''}
                                    disabled={!isController && isLiveActive}
                                    placeholder="القرية / البلد"
                                    onFocus={e => e.target.select()}
                                    onClick={e => e.target.select()}
                                    onDoubleClick={() => handleUpdatePreviewCase(c.id, 'villageName', '')}
                                    onChange={e => handleUpdatePreviewCase(c.id, 'villageName', e.target.value)}
                                    className={`w-full bg-transparent border-b border-transparent hover:border-gray-300 focus:border-[#002f6c] text-gray-700 outline-none px-1 py-0.5 rounded font-medium ${!isController && isLiveActive ? 'cursor-not-allowed opacity-90' : ''}`}
                                  />
                                  {c.villageName && (
                                    <button
                                      type="button"
                                      tabIndex={-1}
                                      onClick={(e) => {
                                        handleUpdatePreviewCase(c.id, 'villageName', '');
                                        e.currentTarget.previousSibling?.focus();
                                      }}
                                      className="text-gray-400 hover:text-rose-600 px-1 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                                      title="مسح لإظهار جميع القرى"
                                    >
                                      ✕
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="p-2">
                                <div className="relative flex items-center group">
                                  <input
                                    type="text"
                                    list="legacy-churches-list"
                                    value={c.churchName || ''}
                                    disabled={!isController && isLiveActive}
                                    placeholder="اختر أو اكتب الكنيسة"
                                    onFocus={e => e.target.select()}
                                    onClick={e => e.target.select()}
                                    onDoubleClick={() => handleUpdatePreviewCase(c.id, 'churchName', '')}
                                    onChange={e => handleUpdatePreviewCase(c.id, 'churchName', e.target.value)}
                                    className={`w-full bg-transparent border-b border-transparent hover:border-gray-300 focus:border-[#002f6c] text-gray-700 outline-none px-1 py-0.5 rounded font-medium ${!isController && isLiveActive ? 'cursor-not-allowed opacity-90' : ''}`}
                                  />
                                  {c.churchName && c.villageName && (
                                    <button
                                      type="button"
                                      tabIndex={-1}
                                      onClick={() => handleAskCascadeChurchToVillage(c.churchName, c.villageName)}
                                      className="text-amber-600 hover:text-amber-800 hover:bg-amber-100 p-0.5 rounded text-[11px] font-bold opacity-75 group-hover:opacity-100 transition-all ml-0.5"
                                      title={`تعميم كنيسة "${c.churchName}" على جميع حالات قرية "${c.villageName}" في هذا الملف`}
                                    >
                                      ⚡
                                    </button>
                                  )}
                                  {c.churchName && (
                                    <button
                                      type="button"
                                      tabIndex={-1}
                                      onClick={(e) => {
                                        handleUpdatePreviewCase(c.id, 'churchName', '');
                                        e.currentTarget.previousSibling?.focus();
                                      }}
                                      className="text-gray-400 hover:text-rose-600 px-1 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                                      title="مسح لإظهار جميع الكنائس"
                                    >
                                      ✕
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="p-2">
                                <div className="relative flex items-center group">
                                  <input
                                    type="text"
                                    list="legacy-projects-list"
                                    value={c.projectType || ''}
                                    disabled={!isController && isLiveActive}
                                    placeholder="نوع المشروع"
                                    onFocus={e => e.target.select()}
                                    onClick={e => e.target.select()}
                                    onDoubleClick={() => handleUpdatePreviewCase(c.id, 'projectType', '')}
                                    onChange={e => handleUpdatePreviewCase(c.id, 'projectType', e.target.value)}
                                    className={`w-full bg-transparent border-b border-transparent hover:border-gray-300 focus:border-[#002f6c] text-purple-900 font-bold outline-none px-1 py-0.5 rounded ${!isController && isLiveActive ? 'cursor-not-allowed opacity-90' : ''}`}
                                  />
                                  {c.projectType && (
                                    <button
                                      type="button"
                                      tabIndex={-1}
                                      onClick={(e) => {
                                        handleUpdatePreviewCase(c.id, 'projectType', '');
                                        e.currentTarget.previousSibling?.focus();
                                      }}
                                      className="text-gray-400 hover:text-rose-600 px-1 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                                      title="مسح لإظهار جميع المشاريع"
                                    >
                                      ✕
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="p-2">
                                <input
                                  type="number"
                                  value={c.projectValue}
                                  disabled={!isController && isLiveActive}
                                  onChange={e => handleUpdatePreviewCase(c.id, 'projectValue', e.target.value)}
                                  className={`w-full bg-transparent border-b border-transparent hover:border-gray-300 focus:border-[#002f6c] font-sans font-bold text-[#002f6c] outline-none px-1 py-0.5 rounded text-left ${!isController && isLiveActive ? 'cursor-not-allowed opacity-90' : ''}`}
                                />
                              </td>
                              <td className="p-2">
                                <input
                                  type="number"
                                  value={c.installmentAmount}
                                  disabled={!isController && isLiveActive}
                                  onChange={e => handleUpdatePreviewCase(c.id, 'installmentAmount', e.target.value)}
                                  className={`w-full bg-transparent border-b border-transparent hover:border-gray-300 focus:border-[#002f6c] font-sans font-bold text-amber-800 outline-none px-1 py-0.5 rounded text-left ${!isController && isLiveActive ? 'cursor-not-allowed opacity-90' : ''}`}
                                />
                              </td>
                              <td className="p-2 text-center font-sans text-gray-600 font-medium">
                                {c.monthsCount} شهر
                              </td>
                              <td className="p-2 text-center">
                                <button
                                  type="button"
                                  disabled={!isController && isLiveActive}
                                  onClick={() => handleDeletePreviewCase(c.id)}
                                  className={`p-1.5 rounded-lg transition-colors ${!isController && isLiveActive ? 'text-gray-300 cursor-not-allowed' : 'text-rose-500 hover:text-rose-700 hover:bg-rose-50'}`}
                                  title="حذف هذه الحالة من كشف الاستيراد"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Action Footer */}
            <div className="p-4 bg-gray-50/90 backdrop-blur-md border-t border-gray-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-gray-500 font-medium">
                {parsedCases.length > 0 && (
                  <span>جاهز للاستيراد: <strong className="text-[#002f6c] font-sans">{formatNumber(parsedCases.length)}</strong> حالة</span>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-gray-600 hover:bg-gray-200/80 transition-colors"
                >
                  إلغاء وتراجع
                </button>
                {parsedCases.length > 0 && (
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    className="px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md hover:shadow-lg transition-all flex items-center gap-2 active:scale-95"
                  >
                    <CheckCircle size={17} />
                    <span>تأكيد استيراد وترحيل المشاريع للسداد</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      );
    }
