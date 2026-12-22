    function ExecutionPage({ allVisits, onUpdateVisit, onExport }) {
      const activeVisits = (allVisits || []).filter(v => !v.isDeleted);
      const [selectedVisitId, setSelectedVisitId] = useState(() => activeVisits[0]?.id || null);

      // Keep selectedVisit synced if list updates
      useEffect(() => {
        if (!selectedVisitId && activeVisits.length > 0) {
          setSelectedVisitId(activeVisits[0].id);
        }
      }, [activeVisits, selectedVisitId]);

      const currentVisit = activeVisits.find(v => v.id === selectedVisitId) || activeVisits[0] || null;

      const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'initial' | 'executed' | 'cancelled'
      const [filterRegion, setFilterRegion] = useState('');
      const [filterChurch, setFilterChurch] = useState('');
      const [filterSearch, setFilterSearch] = useState('');
      const [selectedCaseIds, setSelectedCaseIds] = useState({});
      
      const [executingCaseInfo, setExecutingCaseInfo] = useState(null);
      const [bulkConfirmInfo, setBulkConfirmInfo] = useState(null); // { title, cases: [...] }
      const [showImportModal, setShowImportModal] = useState(false);
      const [transferModalIds, setTransferModalIds] = useState(null);

      const [expandedRegions, setExpandedRegions] = useState({});
      const [expandedChurches, setExpandedChurches] = useState({});
      const toggleRegion = (r) => setExpandedRegions(prev => ({ ...prev, [r]: !prev[r] }));
      const toggleChurch = (c) => setExpandedChurches(prev => ({ ...prev, [c]: !prev[c] }));

      if (!currentVisit) {
        return (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
            <ListIcon size={48} className="mx-auto text-gray-300 mb-3" />
            <h3 className="text-lg font-bold text-gray-700 mb-1">لا توجد زيارات مسجلة للمتابعة</h3>
            <p className="text-sm text-gray-500">قم بتسجيل زيارة أولاً لتتمكن من مراجعة حالاتها واعتماد تنفيذها.</p>
          </div>
        );
      }

      // Collect all cases in current visit with church/group metadata
      const allCasesMeta = [];
      const serialMap = {};
      (currentVisit.churches || []).forEach(ch => {
        let churchS = 1;
        (ch.servantsGroups || []).forEach(sg => {
          (sg.cases || []).forEach(c => {
            serialMap[c.id] = churchS++;
            allCasesMeta.push({
              caseObj: c,
              churchId: ch.id,
              groupId: sg.id,
              churchName: ch.churchName || '',
              regionName: ch.regionName || '',
              villageName: ch.villageName || '',
              servantsNames: sg.servantsNames || ''
            });
          });
        });
      });

      // Status Counts
      const statusCounts = { all: 0, activeTotal: 0, initial: 0, executed: 0, cancelled: 0 };
      allCasesMeta.forEach(m => {
        statusCounts.all++;
        const st = m.caseObj.status || 'initial';
        if (st === 'executed') {
          statusCounts.executed++;
          statusCounts.activeTotal++;
        } else if (st === 'cancelled') {
          statusCounts.cancelled++;
        } else {
          statusCounts.initial++;
          statusCounts.activeTotal++;
        }
      });

      // Filtered Churches & Cases
      const normSearch = normalizeArabicText(filterSearch.trim());
      const filteredChurches = (currentVisit.churches || []).map(ch => {
        if (filterRegion && ch.regionName !== filterRegion) return null;
        if (filterChurch && ch.churchName !== filterChurch) return null;

        const filteredGroups = (ch.servantsGroups || []).map(sg => {
          const filteredCases = (sg.cases || []).filter(c => {
            const st = c.status || 'initial';
            if (filterStatus !== 'all' && st !== filterStatus) return false;
            if (normSearch) {
              const nameMatch = normalizeArabicText(c.name || '').includes(normSearch);
              const typeMatch = normalizeArabicText(c.executedProjectType || c.projectType || '').includes(normSearch);
              const notesMatch = normalizeArabicText(c.notes || '').includes(normSearch);
              if (!nameMatch && !typeMatch && !notesMatch) return false;
            }
            return true;
          });

          if (filteredCases.length === 0) return null;
          return { ...sg, cases: filteredCases };
        }).filter(Boolean);

        if (filteredGroups.length === 0) return null;
        return { ...ch, servantsGroups: filteredGroups };
      }).filter(Boolean);

      // Financial Metrics (excluding cancelled cases)
      let totalApprovedValue = 0;
      let totalExecutedValue = 0;
      let totalInstallments = 0;
      allCasesMeta.forEach(m => {
        const c = m.caseObj;
        if (c.status === 'cancelled') return;
        const val = parseFloat(c.projectValue) || 0;
        const execVal = parseFloat(c.executedProjectValue) || val;
        const inst = parseFloat(c.installmentAmount) || 0;
        const execInst = parseFloat(c.executedInstallmentAmount) || inst;
        
        totalApprovedValue += val;
        if (c.status === 'executed') {
          totalExecutedValue += execVal;
          totalInstallments += execInst;
        } else {
          totalInstallments += inst;
        }
      });

      const executionPercentage = statusCounts.activeTotal > 0 ? Math.round((statusCounts.executed / statusCounts.activeTotal) * 100) : 0;

      // Unique Filter Options
      const uniqueRegions = Array.from(new Set((currentVisit.churches || []).map(ch => ch.regionName).filter(Boolean))).sort();
      const uniqueChurches = Array.from(new Set((currentVisit.churches || []).filter(ch => !filterRegion || ch.regionName === filterRegion).map(ch => ch.churchName).filter(Boolean))).sort();

      // Handlers
      const handleSingleQuickExecute = async (caseObj, churchId, groupId) => {
        const updatedChurches = (currentVisit.churches || []).map(ch => ch.id === churchId ? {
          ...ch,
          servantsGroups: (ch.servantsGroups || []).map(sg => sg.id === groupId ? {
            ...sg,
            cases: (sg.cases || []).map(c => c.id === caseObj.id ? {
              ...c,
              status: 'executed',
              executedProjectValue: c.executedProjectValue || c.projectValue,
              executedInstallmentAmount: c.executedInstallmentAmount || c.installmentAmount,
              executedProjectType: c.executedProjectType || c.projectType,
              executionDate: c.executionDate || new Date().toISOString().split('T')[0]
            } : c)
          } : sg)
        } : ch);
        const res = await onUpdateVisit({ ...currentVisit, churches: updatedChurches }, {
          action: 'اعتماد تنفيذ حالة',
          details: `تأكيد تنفيذ الحالة (${caseObj.caseName || caseObj.name || 'حالة'}) في زيارة (${currentVisit.location || currentVisit.date || currentVisit.id}).`
        });
        if (res && res.ok && !res.offline && typeof window.notifySuccess === 'function') {
          window.notifySuccess('تم اعتماد تنفيذ الحالة وحفظها بنجاح.');
        }
      };

      const handleRevertToInitial = async (caseId, churchId, groupId) => {
        const updatedChurches = (currentVisit.churches || []).map(ch => ch.id === churchId ? {
          ...ch,
          servantsGroups: (ch.servantsGroups || []).map(sg => sg.id === groupId ? {
            ...sg,
            cases: (sg.cases || []).map(c => c.id === caseId ? {
              ...c,
              status: 'initial'
            } : c)
          } : sg)
        } : ch);
        await onUpdateVisit({ ...currentVisit, churches: updatedChurches }, {
          action: 'إرجاع حالة لقيد المراجعة',
          details: `إرجاع حالة من حالة التنفيذ في زيارة (${currentVisit.location || currentVisit.date || currentVisit.id}).`
        });
      };

      const handleSaveExecutionCase = async (updatedCase) => {
        if (!executingCaseInfo) return;
        const { churchId, groupId } = executingCaseInfo;
        const updatedChurches = (currentVisit.churches || []).map(ch => ch.id === churchId ? {
          ...ch,
          servantsGroups: (ch.servantsGroups || []).map(sg => sg.id === groupId ? {
            ...sg,
            cases: (sg.cases || []).map(c => c.id === updatedCase.id ? updatedCase : c)
          } : sg)
        } : ch);
        const res = await onUpdateVisit({ ...currentVisit, churches: updatedChurches }, {
          action: 'تحديث بيانات تنفيذ حالة',
          details: `حفظ بيانات تنفيذ الحالة (${updatedCase.caseName || updatedCase.name || 'حالة'}) في زيارة (${currentVisit.location || currentVisit.date || currentVisit.id}).`
        });
        if (res && res.ok) {
          setExecutingCaseInfo(null);
          if (!res.offline && typeof window.notifySuccess === 'function') {
            window.notifySuccess('تم حفظ بيانات تنفيذ الحالة بنجاح.');
          }
        }
      };

      const handleExecuteBulkConfirmed = async (casesToExecute, execDate, notes) => {
        const targetIds = new Set(casesToExecute.map(m => m.caseObj.id));
        const updatedChurches = (currentVisit.churches || []).map(ch => ({
          ...ch,
          servantsGroups: (ch.servantsGroups || []).map(sg => ({
            ...sg,
            cases: (sg.cases || []).map(c => {
              if (targetIds.has(c.id)) {
                return {
                  ...c,
                  status: 'executed',
                  executedProjectValue: c.executedProjectValue || c.projectValue,
                  executedInstallmentAmount: c.executedInstallmentAmount || c.installmentAmount,
                  executedProjectType: c.executedProjectType || c.projectType,
                  executionDate: execDate || new Date().toISOString().split('T')[0],
                  executionNotes: notes ? (c.executionNotes ? `${c.executionNotes} | ${notes}` : notes) : (c.executionNotes || '')
                };
              }
              return c;
            })
          }))
        }));
        const res = await onUpdateVisit({ ...currentVisit, churches: updatedChurches }, {
          action: 'اعتماد تنفيذ مجمع',
          details: `اعتماد تنفيذ (${casesToExecute.length}) حالة في زيارة (${currentVisit.location || currentVisit.date || currentVisit.id}).`
        });
        if (res && res.ok) {
          setBulkConfirmInfo(null);
          setSelectedCaseIds({});
          if (!res.offline) {
            window.notifySuccess(`تم بنجاح اعتماد وتأكيد تنفيذ ${casesToExecute.length} حالة!`);
          }
        }
      };

      const handleConfirmTransfer = async (caseIds, targetConfig) => {
        if (!currentVisit || !onUpdateVisit) return false;
        const res = transferCasesWithinVisit(currentVisit, caseIds, targetConfig);
        if (!res.changed) return false;
        const previewNames = res.movedNames.slice(0, 3).join('، ') + (res.movedNames.length > 3 ? ` و${res.movedNames.length - 3} آخرين` : '');
        const saveRes = await onUpdateVisit(res.updatedVisit, {
          action: 'نقل حالات بين الكنائس',
          details: `نقل (${res.movedCount}) حالة (${previewNames}) من (${res.sourceChurches.join('، ')}) إلى (${res.targetChurchName}) في زيارة (${currentVisit.location || currentVisit.date || currentVisit.id}).`
        });
        if (saveRes && saveRes.ok) {
          setSelectedCaseIds({});
          if (!saveRes.offline) {
            window.notifySuccess(`تم نقل (${formatNumber(res.movedCount)}) حالة إلى (${res.targetChurchName}) بنجاح!`);
          }
          return true;
        }
        return false;
      };

      const handleApplyExcelUpdates = async (selectedMatches, execDate) => {
        const updatedChurches = (currentVisit.churches || []).map(ch => ({
          ...ch,
          servantsGroups: (ch.servantsGroups || []).map(sg => ({
            ...sg,
            cases: (sg.cases || []).map(c => {
              const match = selectedMatches.find(m => m.existing.caseObj.id === c.id);
              if (match) {
                return {
                  ...c,
                  status: 'executed',
                  executedProjectType: match.excelData.projectType || c.projectType,
                  executedProjectValue: match.excelData.projectValue || c.projectValue,
                  executedInstallmentAmount: match.excelData.installmentAmount || c.installmentAmount,
                  executionDate: execDate || new Date().toISOString().split('T')[0],
                  executionNotes: match.excelData.notes || c.notes || ''
                };
              }
              return c;
            })
          }))
        }));
        const res = await onUpdateVisit({ ...currentVisit, churches: updatedChurches }, {
          action: 'اعتماد تنفيذ من الإكسيل',
          details: `تحديث وتأكيد تنفيذ (${selectedMatches.length}) حالة من الإكسيل في زيارة (${currentVisit.location || currentVisit.date || currentVisit.id}).`
        });
        if (res && res.ok) {
          setShowImportModal(false);
          if (!res.offline) {
            window.notifySuccess(`تم بنجاح تحديث وتأكيد تنفيذ ${selectedMatches.length} حالة من ملف الإكسيل!`);
          }
        }
      };

      // Multi-Select Helpers
      const selectedCount = Object.values(selectedCaseIds).filter(Boolean).length;
      const toggleSelectCase = (id) => {
        setSelectedCaseIds(prev => ({ ...prev, [id]: !prev[id] }));
      };
      const handleSelectAllFiltered = () => {
        const newSel = { ...selectedCaseIds };
        const visibleCases = filteredChurches.flatMap(ch => (ch.servantsGroups || []).flatMap(sg => sg.cases || []));
        const allAlreadySelected = visibleCases.every(c => newSel[c.id]);
        visibleCases.forEach(c => {
          newSel[c.id] = !allAlreadySelected;
        });
        setSelectedCaseIds(newSel);
      };

      // Bulk action triggers (only initial cases, never overwrite cancelled)
      const triggerApproveEntireVisit = () => {
        const pending = allCasesMeta.filter(m => (m.caseObj.status || 'initial') === 'initial');
        if (pending.length === 0) {
          alert('جميع حالات هذه الزيارة معتمدة ومنفذة بالفعل!');
          return;
        }
        setBulkConfirmInfo({
          title: `زيارة "${currentVisit.location || 'الزيارة الحالية'}" بالكامل`,
          cases: pending
        });
      };

      const triggerApproveRegion = (regionName) => {
        const pending = allCasesMeta.filter(m => m.regionName === regionName && (m.caseObj.status || 'initial') === 'initial');
        if (pending.length === 0) {
          alert(`جميع حالات منطقة ${regionName} معتمدة ومنفذة بالفعل!`);
          return;
        }
        setBulkConfirmInfo({
          title: `منطقة "${regionName}" (${pending.length} حالة متبقية)`,
          cases: pending
        });
      };

      const triggerApproveChurch = (churchId, churchName) => {
        const pending = allCasesMeta.filter(m => m.churchId === churchId && (m.caseObj.status || 'initial') === 'initial');
        if (pending.length === 0) {
          alert(`جميع حالات كنيسة ${churchName} معتمدة ومنفذة بالفعل!`);
          return;
        }
        setBulkConfirmInfo({
          title: `كنيسة "${churchName}" (${pending.length} حالة متبقية)`,
          cases: pending
        });
      };

      const triggerApproveSelected = () => {
        const selectedMetas = allCasesMeta.filter(m => selectedCaseIds[m.caseObj.id] && (m.caseObj.status || 'initial') === 'initial');
        if (selectedMetas.length === 0) {
          alert('يرجى تحديد حالات بانتظار الاعتماد لتنفيذها.');
          return;
        }
        setBulkConfirmInfo({
          title: `${selectedMetas.length} حالة محددة`,
          cases: selectedMetas
        });
      };

      return (
        <div className="animate-fade-in pb-16 space-y-6">
          {/* HEADER & VISIT SELECTOR */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5 sm:p-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="flex-1 w-full lg:w-auto">
              <div className="flex items-center gap-2 mb-2">
                <span className="p-2 rounded-xl bg-amber-500/10 text-amber-600 font-bold text-xl">⚡</span>
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-[#002f6c]">متابعة واعتماد تنفيذ المشاريع</h2>
                  <p className="text-xs text-gray-500">مراجعة الحالات على الأرض، تعديل القيم المنفذة، واعتماد التنفيذ فردياً أو بالجملة</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 mt-3">
                <label className="text-xs font-bold text-gray-700 whitespace-nowrap">الزيارة الحالية:</label>
                <select 
                  value={selectedVisitId || ''} 
                  onChange={e => setSelectedVisitId(e.target.value)} 
                  className="bg-blue-50/70 border border-blue-200 rounded-lg px-3 py-1.5 text-sm font-bold text-[#002f6c] outline-none focus:ring-2 focus:ring-[#002f6c]/20 cursor-pointer"
                >
                  {activeVisits.map(v => (
                    <option key={v.id} value={v.id}>
                      {v.location || 'زيارة بدون اسم'} ({v.date})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full lg:w-auto">
              {/* 1. Export Button */}
              <button 
                type="button"
                onClick={() => onExport(currentVisit)} 
                className="flex items-center justify-center gap-2.5 bg-amber-50/60 border-2 border-amber-400 text-amber-900 hover:bg-amber-100 py-2.5 px-3.5 rounded-xl transition-all shadow-xs text-right"
              >
                <Download size={20} className="text-amber-700 shrink-0" />
                <div className="flex flex-col text-right">
                  <span className="text-xs sm:text-sm font-bold">تصدير الزيارة</span>
                  <span className="text-[10px] text-amber-700 font-medium">إكسيل أو PDF للطباعة والإرسال للخدام</span>
                </div>
              </button>

              {/* 2. Import Button */}
              {!isReadOnly && (
                <button 
                  type="button"
                  onClick={() => setShowImportModal(true)} 
                  className="flex items-center justify-center gap-2.5 bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 px-3.5 rounded-xl shadow-sm transition-all text-right"
                >
                  <Upload size={20} className="shrink-0 text-emerald-100" />
                  <div className="flex flex-col text-right">
                    <span className="text-xs sm:text-sm font-bold">رفع كشف التنفيذ (Excel)</span>
                    <span className="text-[10px] text-emerald-100 font-medium">تحديث واعتماد تلقائي من الملف</span>
                  </div>
                </button>
              )}

              {/* 3. Bulk Approve Button */}
              {!isReadOnly && (
                <button 
                  type="button"
                  onClick={triggerApproveEntireVisit} 
                  className="flex items-center justify-center gap-2 bg-[#002f6c] hover:bg-[#001f4c] text-white py-2.5 px-4 rounded-xl shadow-md transition-all text-right ring-2 ring-[#002f6c]/20"
                >
                  <span className="text-lg shrink-0">🚀</span>
                  <div className="flex flex-col text-right">
                    <span className="text-xs sm:text-sm font-bold">اعتماد الزيارة بالكامل</span>
                    <span className="text-[10px] text-blue-200 font-medium">تأكيد تنفيذ كل الحالات دفعة واحدة</span>
                  </div>
                </button>
              )}
            </div>
          </div>

          {/* Quick Explanatory Guidance Banner for Mobile and New Users */}
          <div className="bg-gradient-to-r from-blue-50/90 via-amber-50/50 to-emerald-50/80 border border-blue-200/80 rounded-2xl p-3.5 sm:p-4 text-xs shadow-xs">
            <div className="flex items-start gap-2.5">
              <span className="text-base sm:text-lg shrink-0">💡</span>
              <div className="space-y-1 text-gray-700 leading-relaxed">
                <span className="font-bold text-[#002f6c] block text-xs sm:text-sm">كيف تتم دورة اعتماد وتنفيذ مشاريع الزيارة؟</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 font-medium text-[11px] sm:text-xs">
                  <div className="bg-white/80 p-2 rounded-lg border border-amber-200/70 flex items-center gap-2">
                    <span className="font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">1</span>
                    <span><strong>حمّل كشف الميدان (Excel)</strong> وابعته لمسؤول القرية للتسجيل أثناء النزول.</span>
                  </div>
                  <div className="bg-white/80 p-2 rounded-lg border border-emerald-200/70 flex items-center gap-2">
                    <span className="font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded">2</span>
                    <span><strong>ارفع الملف المعدل</strong> بعد انتهاء النزول ليعتمد التطبيق الحالات تلقائياً.</span>
                  </div>
                  <div className="bg-white/80 p-2 rounded-lg border border-blue-200/70 flex items-center gap-2">
                    <span className="font-bold text-blue-800 bg-blue-100 px-1.5 py-0.5 rounded">3</span>
                    <span>أو اضغط <strong>اعتماد الزيارة بالكامل</strong> لو اتنفذت بنفس القيم بدون تعديلات.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* KPI STATS CARDS */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between">
              <span className="text-xs font-semibold text-gray-500">إجمالي الحالات</span>
              <div className="flex items-baseline justify-between mt-2">
                <div>
                  <span className="text-2xl font-black text-[#002f6c] font-sans">{formatNumber(statusCounts.activeTotal)}</span>
                  {statusCounts.cancelled > 0 && (
                    <span className="text-[11px] font-bold text-rose-600 font-sans mr-1">(+ {formatNumber(statusCounts.cancelled)} ملغي)</span>
                  )}
                </div>
                <span className="text-xs text-gray-400">مشروع</span>
              </div>
            </div>

            <div className="bg-amber-50/70 p-4 rounded-2xl border border-amber-200 shadow-sm flex flex-col justify-between">
              <span className="text-xs font-semibold text-amber-800">بانتظار التنفيذ (مبدئية)</span>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-2xl font-black text-amber-700 font-sans">{formatNumber(statusCounts.initial)}</span>
                <span className="text-xs font-bold text-amber-800 font-sans">{formatNumber(totalApprovedValue)} ج.م</span>
              </div>
            </div>

            <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200 shadow-sm flex flex-col justify-between">
              <span className="text-xs font-semibold text-emerald-800">منفذة فعلياً ومؤكدة</span>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-2xl font-black text-emerald-700 font-sans">{formatNumber(statusCounts.executed)}</span>
                <span className="text-xs font-bold text-emerald-800 font-sans">{formatNumber(totalExecutedValue)} ج.م</span>
              </div>
            </div>

            <div className="bg-rose-50/70 p-4 rounded-2xl border border-rose-200 shadow-sm flex flex-col justify-between">
              <span className="text-xs font-semibold text-rose-800">لم تُنفّذ / ملغاة</span>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-2xl font-black text-rose-700 font-sans">{formatNumber(statusCounts.cancelled)}</span>
                <span className="text-xs text-rose-600">حالة</span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between col-span-2 lg:col-span-1">
              <div className="flex justify-between items-center text-xs font-semibold text-gray-600 mb-1">
                <span>نسبة التنفيذ</span>
                <span className="font-bold text-[#002f6c] font-sans">{executionPercentage}%</span>
              </div>
              <div className="w-full bg-gray-200 h-2.5 rounded-full overflow-hidden mt-1">
                <div 
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${Math.min(100, Math.max(0, executionPercentage))}%` }}
                />
              </div>
              <span className="text-[11px] text-gray-400 mt-2 font-sans">إجمالي الأقساط: {formatNumber(totalInstallments)} ج.م</span>
            </div>
          </div>

          {/* STATUS FILTER TABS */}
          <div className="bg-white p-2 rounded-2xl shadow-sm border border-gray-200 flex flex-wrap items-center gap-2">
            <button
              onClick={() => setFilterStatus('all')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                filterStatus === 'all'
                  ? 'bg-[#002f6c] text-white shadow-md'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <span>🌐 كل الحالات</span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-sans ${filterStatus === 'all' ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'}`}>
                {formatNumber(statusCounts.all)}
              </span>
            </button>

            <button
              onClick={() => setFilterStatus('initial')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                filterStatus === 'initial'
                  ? 'bg-amber-600 text-white shadow-md'
                  : 'text-amber-800 hover:bg-amber-50'
              }`}
            >
              <span>⏳ بانتظار الاعتماد (موافقة مبدئية)</span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-sans ${filterStatus === 'initial' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-900'}`}>
                {formatNumber(statusCounts.initial)}
              </span>
            </button>

            <button
              onClick={() => setFilterStatus('executed')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                filterStatus === 'executed'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-emerald-800 hover:bg-emerald-50'
              }`}
            >
              <span>✅ منفذة ومعتمدة فعلياً</span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-sans ${filterStatus === 'executed' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-900'}`}>
                {formatNumber(statusCounts.executed)}
              </span>
            </button>

            <button
              onClick={() => setFilterStatus('cancelled')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
                filterStatus === 'cancelled'
                  ? 'bg-rose-600 text-white shadow-md'
                  : 'text-rose-700 hover:bg-rose-50'
              }`}
            >
              <span>❌ لم تُنفّذ / ملغاة</span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-sans ${filterStatus === 'cancelled' ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-800'}`}>
                {formatNumber(statusCounts.cancelled)}
              </span>
            </button>
          </div>

          {/* SEARCH & FILTERS BAR */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 sm:p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">بحث بالاسم أو نوع المشروع</label>
                <div className="relative">
                  <input 
                    type="text" 
                    value={filterSearch} 
                    onChange={e => setFilterSearch(e.target.value)} 
                    placeholder="ابحث عن اسم الحالة..." 
                    className="w-full text-sm border border-gray-200 rounded-xl py-2 pr-9 pl-3 outline-none focus:border-[#002f6c] focus:ring-1 focus:ring-[#002f6c]"
                  />
                  <Search size={16} className="absolute right-3 top-2.5 text-gray-400" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">تصفية حسب المنطقة</label>
                <select 
                  value={filterRegion} 
                  onChange={e => { setFilterRegion(e.target.value); setFilterChurch(''); }} 
                  className="w-full text-sm border border-gray-200 rounded-xl py-2 px-3 outline-none focus:border-[#002f6c] bg-gray-50"
                >
                  <option value="">كل المناطق ({formatNumber(uniqueRegions.length)})</option>
                  {uniqueRegions.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">تصفية حسب الكنيسة</label>
                <select 
                  value={filterChurch} 
                  onChange={e => setFilterChurch(e.target.value)} 
                  className="w-full text-sm border border-gray-200 rounded-xl py-2 px-3 outline-none focus:border-[#002f6c] bg-gray-50"
                >
                  <option value="">كل الكنائس ({formatNumber(uniqueChurches.length)})</option>
                  {uniqueChurches.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="flex items-end gap-2">
                {(filterSearch || filterRegion || filterChurch || filterStatus !== 'all') && (
                  <button 
                    onClick={() => { setFilterSearch(''); setFilterRegion(''); setFilterChurch(''); setFilterStatus('all'); }} 
                    className="w-full flex items-center justify-center gap-1.5 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 py-2.5 px-3 rounded-xl transition-colors border border-rose-200"
                  >
                    <RotateCcw size={14} />
                    <span>إعادة ضبط الفلاتر</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* FLOATING / FIXED MULTI-SELECT ACTION BAR */}
          {selectedCount > 0 && (
            <div className="sticky top-20 z-20 bg-[#002f6c] text-white p-3.5 rounded-2xl shadow-xl border border-blue-400/30 flex flex-wrap items-center justify-between gap-3 animate-fade-in">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-amber-400 text-[#002f6c] flex items-center justify-center font-black text-sm">
                  {formatNumber(selectedCount)}
                </span>
                <span className="text-sm font-bold">تم تحديد {formatNumber(selectedCount)} حالة</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isReadOnly && (
                  <>
                    <button 
                      onClick={triggerApproveSelected} 
                      className="bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-black px-4 py-2 rounded-xl shadow transition-all flex items-center gap-1.5"
                    >
                      <CheckCircle size={16} />
                      <span>اعتماد الحالات المحددة للتنفيذ ({formatNumber(selectedCount)})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransferModalIds(Object.keys(selectedCaseIds).filter(id => selectedCaseIds[id]))}
                      className="bg-indigo-500 hover:bg-indigo-600 text-white text-xs sm:text-sm font-black px-4 py-2 rounded-xl shadow transition-all flex items-center gap-1.5"
                    >
                      <ArrowRightLeft size={16} />
                      <span>نقل المحدد لكنيسة أخرى ({formatNumber(selectedCount)})</span>
                    </button>
                  </>
                )}
                <button 
                  onClick={() => setSelectedCaseIds({})} 
                  className="bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-3 py-2 rounded-xl transition-colors"
                >
                  إلغاء التحديد
                </button>
              </div>
            </div>
          )}

          {/* HIERARCHICAL ACCORDIONS: REGIONS -> CHURCHES -> CASES */}
          {filteredChurches.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-12 text-center text-gray-500">
              <Search size={40} className="mx-auto text-gray-300 mb-2" />
              <p className="font-bold text-base">لا توجد حالات مطابقة للبحث أو الفلتر المختار</p>
            </div>
          ) : (
            <div className="space-y-6">
              {(() => {
                const groupedByRegion = filteredChurches.reduce((acc, ch) => {
                  const r = ch.regionName || 'منطقة غير محددة';
                  if (!acc[r]) acc[r] = [];
                  acc[r].push(ch);
                  return acc;
                }, {});

                return Object.entries(groupedByRegion).map(([regionName, churchesInReg]) => {
                  // Region cases
                  const regMetas = allCasesMeta.filter(m => m.regionName === regionName);
                  const regActive = regMetas.filter(m => (m.caseObj.status || 'initial') !== 'cancelled');
                  const regCancelled = regMetas.length - regActive.length;
                  const regPending = regMetas.filter(m => (m.caseObj.status || 'initial') === 'initial');
                  const regExecuted = regMetas.filter(m => m.caseObj.status === 'executed');

                  const regStats = churchesInReg.reduce((acc, ch) => {
                    const s = getChurchStats(ch);
                    acc.totalChurches += 1;
                    acc.totalCases += s.totalCases;
                    acc.totalValue += s.totalValue;
                    return acc;
                  }, { totalChurches: 0, totalCases: 0, totalValue: 0 });

                  return (
                    <div key={regionName} className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                      {/* Region Header */}
                      <div 
                        onClick={() => toggleRegion(regionName)} 
                        className="p-4 sm:p-5 bg-gradient-to-r from-blue-50/90 to-indigo-50/50 border-b border-gray-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 cursor-pointer hover:bg-blue-100/50 transition-colors"
                      >
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-xl">🏛️</span>
                          <span className="font-black text-lg text-[#002f6c]">{regionName}</span>
                          <span className="bg-white text-[#002f6c] border border-blue-200 px-3 py-1 rounded-full text-xs font-bold shadow-sm font-sans">
                            {formatNumber(regStats.totalChurches)} كنائس
                          </span>
                          <span className="bg-white text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full text-xs font-bold shadow-sm font-sans">
                            {formatNumber(regExecuted.length)} منفذ / {formatNumber(regActive.length)} إجمالي
                            {regCancelled > 0 && (
                              <span className="text-rose-600 mr-1">(+ {formatNumber(regCancelled)} ملغي)</span>
                            )}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
                          {!isReadOnly && regPending.length > 0 && (
                            <button 
                              onClick={(e) => { e.stopPropagation(); triggerApproveRegion(regionName); }} 
                              className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg shadow-sm flex items-center gap-1.5 transition-colors"
                              title="اعتماد كافة الحالات المتبقية في هذه المنطقة للتنفيذ"
                            >
                              <span>⚡</span>
                              <span>اعتماد منطقة {regionName} ({formatNumber(regPending.length)})</span>
                            </button>
                          )}
                          <div className="text-gray-400">
                            {expandedRegions[regionName] ? <ChevronUp size={22} /> : <ChevronDown size={22} />}
                          </div>
                        </div>
                      </div>

                      {/* Region Body: Churches */}
                      {expandedRegions[regionName] && (
                        <div className="p-4 sm:p-5 space-y-5 bg-gray-50/40">
                          {churchesInReg.map(ch => {
                            const chMetas = allCasesMeta.filter(m => m.churchId === ch.id);
                            const chActive = chMetas.filter(m => (m.caseObj.status || 'initial') !== 'cancelled');
                            const chCancelled = chMetas.length - chActive.length;
                            const chPending = chMetas.filter(m => (m.caseObj.status || 'initial') === 'initial');
                            const chExecuted = chMetas.filter(m => m.caseObj.status === 'executed');

                            return (
                              <div key={ch.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                                {/* Church Header */}
                                <div 
                                  onClick={() => toggleChurch(ch.id)} 
                                  className="p-3.5 sm:p-4 bg-gray-50 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 cursor-pointer hover:bg-gray-100 transition-colors"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-lg">⛪</span>
                                    <h4 className="font-bold text-[#002f6c] text-base">{ch.churchName}</h4>
                                    {ch.villageName && <span className="text-xs text-gray-500 font-medium">({ch.villageName})</span>}
                                    <span className="bg-white text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans">
                                      {formatNumber(chExecuted.length)} منفذ من {formatNumber(chActive.length)}
                                      {chCancelled > 0 && (
                                        <span className="text-rose-600 mr-1">(+ {formatNumber(chCancelled)} ملغي)</span>
                                      )}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                                    {!isReadOnly && chPending.length > 0 && (
                                      <button 
                                        onClick={(e) => { e.stopPropagation(); triggerApproveChurch(ch.id, ch.churchName); }} 
                                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm flex items-center gap-1 transition-colors"
                                        title="اعتماد كافة الحالات المتبقية في هذه الكنيسة للتنفيذ"
                                      >
                                        <span>⚡</span>
                                        <span>اعتماد كنيسة {ch.churchName} ({formatNumber(chPending.length)})</span>
                                      </button>
                                    )}
                                    <div className="text-gray-400">
                                      {expandedChurches[ch.id] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                                    </div>
                                  </div>
                                </div>

                                {/* Church Body: Cases Table */}
                                {expandedChurches[ch.id] && (
                                  <div>
                                    {/* Desktop Table View */}
                                  <div className="hidden md:block p-0 overflow-x-auto">
                                    <table className="w-full text-sm text-right">
                                      <thead className="bg-[#002f6c] text-white text-xs">
                                        <tr>
                                          <th className="px-3 py-3 text-center w-10">
                                            <input 
                                              type="checkbox" 
                                              onChange={handleSelectAllFiltered}
                                              className="w-4 h-4 rounded text-[#002f6c] cursor-pointer"
                                              title="تحديد الكل"
                                            />
                                          </th>
                                          <th className="px-2 py-3 text-center w-12 font-bold"># كنيسة</th>
                                          <th className="px-3 py-3 min-w-[120px] font-bold">الخدام</th>
                                          <th className="px-3 py-3 min-w-[140px] font-bold">اسم الحالة</th>
                                          <th className="px-3 py-3 text-center min-w-[120px] font-bold">حالة المشروع</th>
                                          <th className="px-3 py-3 min-w-[120px] font-bold">نوع المشروع</th>
                                          <th className="px-3 py-3 text-center min-w-[110px] font-bold">القيمة المعتمدة</th>
                                          <th className="px-3 py-3 text-center min-w-[110px] font-bold">القيمة المنفذة</th>
                                          <th className="px-3 py-3 text-center min-w-[100px] font-bold">القسط المنفذ</th>
                                          <th className="px-3 py-3 min-w-[140px] font-bold">ملاحظات التنفيذ</th>
                                          <th className="px-3 py-3 text-center min-w-[140px] font-bold">إجراءات الاعتماد</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-gray-200 bg-white">
                                        {(ch.servantsGroups || []).map(sg => (
                                          (sg.cases || []).map(c => {
                                            const isExec = c.status === 'executed';
                                            const isCancelled = c.status === 'cancelled';
                                            const hasValDiff = isExec && c.executedProjectValue && c.executedProjectValue !== c.projectValue;
                                            const hasInstDiff = isExec && c.executedInstallmentAmount && c.executedInstallmentAmount !== c.installmentAmount;
                                            const hasTypeDiff = isExec && c.executedProjectType && c.executedProjectType !== c.projectType;

                                            return (
                                              <tr key={c.id} className={`hover:bg-blue-50/50 transition-colors ${selectedCaseIds[c.id] ? 'bg-blue-50/80' : ''}`}>
                                                <td className="px-3 py-3 text-center">
                                                  <input 
                                                    type="checkbox" 
                                                    checked={!!selectedCaseIds[c.id]} 
                                                    onChange={() => toggleSelectCase(c.id)} 
                                                    className="w-4 h-4 rounded text-[#002f6c] cursor-pointer"
                                                  />
                                                </td>
                                                <td className="px-2 py-3 text-center font-bold text-gray-500 font-sans">
                                                  {formatNumber(serialMap[c.id])}
                                                </td>
                                                <td className="px-3 py-3 text-gray-600 truncate max-w-[120px]" title={sg.servantsNames}>
                                                  {sg.servantsNames || '-'}
                                                </td>
                                                <td className="px-3 py-3 font-bold text-gray-900">
                                                  <div>{c.name}</div>
                                                  {isExec && c.executionDate && (
                                                    <div className="text-[10px] text-emerald-700 font-sans mt-0.5">منفذ في: {c.executionDate}</div>
                                                  )}
                                                </td>
                                                <td className="px-3 py-3 text-center">
                                                  <StatusBadge 
                                                    status={c.status || 'initial'} 
                                                    onClick={!isReadOnly ? () => setExecutingCaseInfo({ caseObj: c, churchId: ch.id, groupId: sg.id, churchName: ch.churchName }) : null} 
                                                  />
                                                </td>
                                                <td className="px-3 py-3 text-gray-700">
                                                  {hasTypeDiff ? (
                                                    <div>
                                                      <span className="font-bold text-emerald-800">{c.executedProjectType}</span>
                                                      <span className="block text-[11px] text-gray-400 line-through">{c.projectType}</span>
                                                    </div>
                                                  ) : (
                                                    c.executedProjectType || c.projectType
                                                  )}
                                                </td>
                                                <td className="px-3 py-3 text-center font-sans text-amber-800 font-bold">
                                                  {formatNumber(c.projectValue)} ج.م
                                                </td>
                                                <td className="px-3 py-3 text-center font-sans">
                                                  {hasValDiff ? (
                                                    <div>
                                                      <span className="font-bold text-emerald-700">{formatNumber(c.executedProjectValue)} ج.م</span>
                                                      <span className="block text-[11px] text-gray-400 line-through">{formatNumber(c.projectValue)}</span>
                                                    </div>
                                                  ) : (
                                                    <span className="font-bold text-emerald-700">{formatNumber(c.executedProjectValue || c.projectValue)} ج.م</span>
                                                  )}
                                                </td>
                                                <td className="px-3 py-3 text-center font-sans">
                                                  {hasInstDiff ? (
                                                    <div>
                                                      <span className="font-bold text-emerald-700">{formatNumber(c.executedInstallmentAmount)} ج.م</span>
                                                      <span className="block text-[11px] text-gray-400 line-through">{formatNumber(c.installmentAmount)}</span>
                                                    </div>
                                                  ) : (
                                                    <span className="font-semibold text-gray-700">{formatNumber(c.executedInstallmentAmount || c.installmentAmount)} ج.م</span>
                                                  )}
                                                </td>
                                                <td className="px-3 py-3 text-xs text-gray-500">
                                                  {c.executionNotes ? (
                                                    <div className="bg-emerald-50 text-emerald-900 p-1.5 rounded-lg border border-emerald-100">
                                                      {c.executionNotes}
                                                    </div>
                                                  ) : (
                                                    c.notes || '-'
                                                  )}
                                                </td>
                                                <td className="px-3 py-3 text-center">
                                                  {!isReadOnly && (
                                                    <div className="flex items-center justify-center gap-1.5">
                                                      <button 
                                                        onClick={() => setExecutingCaseInfo({ caseObj: c, churchId: ch.id, groupId: sg.id, churchName: ch.churchName })}
                                                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1 ${
                                                          isExec 
                                                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' 
                                                            : 'bg-[#002f6c] text-white hover:bg-[#001f4c]'
                                                        }`}
                                                        title="اعتماد أو تعديل تفاصيل تنفيذ الحالة"
                                                      >
                                                        <Zap size={13} />
                                                        <span>{isExec ? 'تعديل' : 'اعتماد'}</span>
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() => setTransferModalIds([c.id])}
                                                        className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors"
                                                        title="نقل الحالة لكنيسة أخرى"
                                                      >
                                                        <ArrowRightLeft size={14} />
                                                      </button>
                                                    </div>
                                                  )}
                                                </td>
                                              </tr>
                                            );
                                          })
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>

                                  {/* Mobile Touch Cards View */}
                                  <div className="md:hidden divide-y divide-gray-100 p-3 space-y-3 bg-gray-50/60">
                                    {(ch.servantsGroups || []).map(sg => (
                                      (sg.cases || []).map(c => {
                                        const isExec = c.status === 'executed';
                                        const hasValDiff = isExec && c.executedProjectValue && c.executedProjectValue !== c.projectValue;
                                        const hasInstDiff = isExec && c.executedInstallmentAmount && c.executedInstallmentAmount !== c.installmentAmount;
                                        const hasTypeDiff = isExec && c.executedProjectType && c.executedProjectType !== c.projectType;

                                        return (
                                          <div key={c.id} className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm space-y-3">
                                            <div className="flex justify-between items-start gap-2">
                                              <div className="flex items-start gap-2">
                                                <input 
                                                  type="checkbox" 
                                                  checked={!!selectedCaseIds[c.id]} 
                                                  onChange={() => toggleSelectCase(c.id)} 
                                                  className="w-4 h-4 rounded text-[#002f6c] cursor-pointer mt-1"
                                                />
                                                <div>
                                                  <div className="flex items-center gap-1.5">
                                                    <span className="text-[10px] font-bold font-sans bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">#{formatNumber(serialMap[c.id])}</span>
                                                    <span className="font-bold text-sm text-gray-900">{c.name}</span>
                                                  </div>
                                                  <div className="text-[11px] text-gray-500 mt-1">الخدام: {sg.servantsNames || '-'}</div>
                                                </div>
                                              </div>
                                              <StatusBadge 
                                                status={c.status || 'initial'} 
                                                onClick={!isReadOnly ? () => setExecutingCaseInfo({ caseObj: c, churchId: ch.id, groupId: sg.id, churchName: ch.churchName }) : null} 
                                              />
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                              <span className="bg-blue-50 text-[#002f6c] border border-blue-200 px-2 py-0.5 rounded-md font-medium text-[11px]">
                                                🏷️ {hasTypeDiff ? `${c.executedProjectType} (${c.projectType})` : (c.executedProjectType || c.projectType)}
                                              </span>
                                              {isExec && c.executionDate && (
                                                <span className="text-[10px] text-emerald-700 font-sans bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                                                  منفذ في: {c.executionDate}
                                                </span>
                                              )}
                                            </div>

                                            <div className="grid grid-cols-3 gap-2 text-center bg-gray-50 p-2.5 rounded-xl border border-gray-100 text-xs">
                                              <div>
                                                <div className="text-[10px] text-gray-500">القيمة المعتمدة</div>
                                                <div className="font-bold font-sans text-gray-700 mt-0.5">{formatNumber(c.projectValue)} ج.م</div>
                                              </div>
                                              <div>
                                                <div className="text-[10px] text-gray-500">القيمة المنفذة</div>
                                                <div className="font-bold font-sans text-emerald-700 mt-0.5">{formatNumber(c.executedProjectValue || c.projectValue)} ج.م</div>
                                              </div>
                                              <div>
                                                <div className="text-[10px] text-gray-500">القسط المنفذ</div>
                                                <div className="font-bold font-sans text-amber-800 mt-0.5">{formatNumber(c.executedInstallmentAmount || c.installmentAmount)} ج.م</div>
                                              </div>
                                            </div>

                                            {c.executionNotes && (
                                              <div className="text-[11px] text-emerald-800 bg-emerald-50 rounded-lg p-2 border border-emerald-100">
                                                ملاحظات التنفيذ: {c.executionNotes}
                                              </div>
                                            )}

                                            {!isReadOnly && (
                                              <div className="flex items-center gap-2">
                                                <button 
                                                  onClick={() => setExecutingCaseInfo({ caseObj: c, churchId: ch.id, groupId: sg.id, churchName: ch.churchName })}
                                                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5 ${
                                                    isExec 
                                                      ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' 
                                                      : 'bg-[#002f6c] text-white hover:bg-[#001f4c]'
                                                  }`}
                                                >
                                                  <Zap size={14} />
                                                  <span>{isExec ? 'تعديل تفاصيل التنفيذ' : 'اعتماد وتنفيذ الحالة'}</span>
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setTransferModalIds([c.id])}
                                                  className="py-2 px-3 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors flex items-center gap-1 text-xs font-bold"
                                                  title="نقل الحالة لكنيسة أخرى"
                                                >
                                                  <ArrowRightLeft size={14} />
                                                  <span>نقل</span>
                                                </button>
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })
                                    ))}
                                  </div>
                                   </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
            </div>
          )}

          {/* MODALS */}
          {executingCaseInfo && (
            <ExecutionModal 
              caseData={executingCaseInfo.caseObj} 
              churchName={executingCaseInfo.churchName} 
              onSave={handleSaveExecutionCase} 
              onClose={() => setExecutingCaseInfo(null)} 
              onRequestTransfer={!isReadOnly ? (c) => { setExecutingCaseInfo(null); setTransferModalIds([c.id]); } : null}
            />
          )}
          {transferModalIds && (
            <TransferCaseModal
              visit={currentVisit}
              initialCaseIds={transferModalIds}
              onConfirmTransfer={handleConfirmTransfer}
              onClose={() => setTransferModalIds(null)}
            />
          )}

          {bulkConfirmInfo && (
            <BulkExecutionModal 
              title={bulkConfirmInfo.title} 
              pendingCases={bulkConfirmInfo.cases} 
              onConfirm={handleExecuteBulkConfirmed} 
              onClose={() => setBulkConfirmInfo(null)} 
            />
          )}

          {showImportModal && (
            <ExcelImportModal 
              visitData={currentVisit} 
              onApplyUpdates={handleApplyExcelUpdates} 
              onClose={() => setShowImportModal(false)} 
            />
          )}
        </div>
      );
    }


    // =========================================================================
    // --- COMPONENT: INSTALLMENTS & REPAYMENT MANAGEMENT (PHASE 2) ---
    // =========================================================================

    // Modal to record payment or view installment schedule for a case