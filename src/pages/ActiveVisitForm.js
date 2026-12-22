    function ActiveVisitForm({ data, updateData, currentUser, onEndVisit, onStartNewVisit, onExport, onOpenImportLegacy }) {
      const [editingCaseInfo, setEditingCaseInfo] = useState(null);
      const [editingChurchInfo, setEditingChurchInfo] = useState(null);
      const [addingChurchModal, setAddingChurchModal] = useState(null);
      const [addingRegionModal, setAddingRegionModal] = useState(false);
      const [executingCaseInfo, setExecutingCaseInfo] = useState(null);
      const [showImportModal, setShowImportModal] = useState(false);
      const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'initial' | 'executed' | 'cancelled'
      const [localLocation, setLocalLocation] = useState((data && data.location) || '');
      const [renamingRegion, setRenamingRegion] = useState(null);
      const [transferModalIds, setTransferModalIds] = useState(null);
      const [isSelectionMode, setIsSelectionMode] = useState(false);
      const [selectedCaseIds, setSelectedCaseIds] = useState(() => new Set());

      useEffect(() => {
        setLocalLocation((data && data.location) || '');
      }, [data && (data.id || data.visitId)]);

      useEffect(() => {
        if (!data || localLocation === data.location) return;
        const timer = setTimeout(() => {
          updateData(p => ({ ...p, location: localLocation }));
        }, 500);
        return () => clearTimeout(timer);
      }, [localLocation]);

      // New Visit Draft Recovery State
      const [visitDraftInfo, setVisitDraftInfo] = useState(() => {
        try {
          const raw = localStorage.getItem('active_visit_draft');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.churches) && parsed.churches.length > 0) {
              return parsed;
            }
          }
        } catch(e) {}
        return null;
      });

      // Auto-save active visit as draft when churches data changes
      useEffect(() => {
        if (data && Array.isArray(data.churches) && data.churches.length > 0) {
          const timer = setTimeout(() => {
            try {
              const servant = (currentUser && (currentUser.name || currentUser.email)) || 'خادم غير محدد';
              localStorage.setItem('active_visit_draft', JSON.stringify({
                ...data,
                servantName: servant,
                savedAt: Date.now(),
                savedTimeStr: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) + ' - ' + new Date().toLocaleDateString('ar-EG')
              }));
            } catch(e) {}
          }, 1500);
          return () => clearTimeout(timer);
        }
      }, [data, currentUser]);

      const handleRestoreVisitDraft = () => {
        if (!visitDraftInfo) return;
        updateData(visitDraftInfo);
        try {
          localStorage.removeItem('active_visit_draft');
        } catch(e) {}
        setVisitDraftInfo(null);
        if (typeof window.notifySuccess === 'function') {
          window.notifySuccess('تم استرجاع مسودة الزيارة المحفوظة بنجاح وتفريغها للبدء!');
        }
      };

      const handleSkipDraftAndStartFresh = () => {
        try {
          localStorage.removeItem('active_visit_draft');
        } catch(e) {}
        setVisitDraftInfo(null);
        if (typeof onStartNewVisit === 'function') {
          onStartNewVisit(true);
        } else if (typeof window.notifyInfo === 'function') {
          window.notifyInfo('تم تخطي المسودة والبدء بزيارة جديدة فارغة.');
        }
      };

      const handleDiscardVisitDraft = () => {
        try {
          localStorage.removeItem('active_visit_draft');
        } catch(e) {}
        setVisitDraftInfo(null);
        if (typeof window.notifyInfo === 'function') {
          window.notifyInfo('تم مسح مسودة الزيارة نهائياً.');
        }
      };

      const handleSaveVisitDraftManually = () => {
        if (!data || !data.churches || data.churches.length === 0) {
          if (typeof window.notifyWarning === 'function') window.notifyWarning('لا توجد بيانات لحفظها كمسودة حالياً.');
          return;
        }
        try {
          const servant = (currentUser && (currentUser.name || currentUser.email)) || 'خادم غير محدد';
          localStorage.setItem('active_visit_draft', JSON.stringify({
            ...data,
            servantName: servant,
            savedAt: Date.now(),
            savedTimeStr: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) + ' - ' + new Date().toLocaleDateString('ar-EG')
          }));
          if (typeof window.notifySuccess === 'function') {
            window.notifySuccess('تم حفظ مسودة الزيارة بنجاح باسم (' + servant + ')! يمكنك الخروج والعودة لها في أي وقت.');
          }
        } catch(e) {
          console.warn('Draft save err:', e);
        }
      };

      const [filterRegion, setFilterRegion] = useState('');
      const [filterChurch, setFilterChurch] = useState('');
      const [filterServant, setFilterServant] = useState('');
      const [filterProject, setFilterProject] = useState('');
      const [filterCase, setFilterCase] = useState('');
      const [searchQuery, setSearchQuery] = useState('');
      const [expandedRegions, setExpandedRegions] = useState({});
      const [expandedChurches, setExpandedChurches] = useState({});
      const toggleRegion = (regionName) => {
          setExpandedRegions(prev => ({ ...prev, [regionName]: !(prev[regionName] !== undefined ? prev[regionName] : Boolean(searchQuery)) }));
      };

      const uniqueRegions = Array.from(new Set((data.churches||[]).map(ch => typeof normalizeRegionName === 'function' ? normalizeRegionName(ch.regionName) : ch.regionName).filter(Boolean))).sort();
      const uniqueVillages = Array.from(new Set((data.churches||[]).map(ch => ch.villageName).filter(Boolean))).sort();
      const uniqueChurches = Array.from(new Set((data.churches||[]).filter(ch => !filterRegion || (typeof normalizeRegionName === 'function' ? normalizeRegionName(ch.regionName) : ch.regionName) === filterRegion).map(ch => ch.churchName).filter(Boolean))).sort();
      const uniqueServants = Array.from(new Set((data.churches||[]).flatMap(ch => (ch.servantsGroups || []).map(sg => sg.servantsNames)).filter(Boolean))).sort();
      const uniqueProjects = Array.from(new Set((data.churches||[]).flatMap(ch => (ch.servantsGroups || []).flatMap(sg => (sg.cases || []).map(c => c.projectType))).filter(Boolean))).sort();
      const uniqueCases = Array.from(new Set((data.churches||[]).flatMap(ch => (ch.servantsGroups || []).flatMap(sg => (sg.cases || []).map(c => c.name))).filter(Boolean))).sort();

      const normalizedSearchQuery = searchQuery.trim() ? (typeof normalizeArabicText === 'function' ? normalizeArabicText(searchQuery.trim()) : searchQuery.trim().toLowerCase()) : '';

      let filteredChurches = (data.churches || []).map(ch => {
          const chReg = typeof normalizeRegionName === 'function' ? normalizeRegionName(ch.regionName) : ch.regionName;
          if (filterRegion && chReg !== filterRegion) return null;
          if (filterChurch && ch.churchName !== filterChurch) return null;
          
          const filteredGroups = (ch.servantsGroups || []).map(sg => {
              if (filterServant && sg.servantsNames !== filterServant) return null;
              
              const filteredCases = (sg.cases || []).filter(c => {
                  if (filterStatus !== 'all' && (c.status || 'initial') !== filterStatus) return false;
                  if (filterProject && c.projectType !== filterProject) return false;
                  if (filterCase && c.name !== filterCase) return false;
                  if (normalizedSearchQuery) {
                      const searchableParts = [
                          c.name, c.caseName, c.nationalId, c.phone, c.villageName,
                          c.projectType, c.executedProjectType, c.notes, c.executionNotes,
                          c.address, c.status,
                          ch.churchName, ch.regionName, ch.villageName,
                          sg.servantsNames
                      ].filter(Boolean).map(val => typeof normalizeArabicText === 'function' ? normalizeArabicText(String(val)) : String(val).toLowerCase()).join(' ');
                      const qWords = normalizedSearchQuery.split(/\s+/).filter(Boolean); if (!qWords.every(w => searchableParts.includes(w))) return false;
                  }
                  return true;
              });
              
              if (filteredCases.length === 0 && (filterStatus !== 'all' || filterProject || filterCase || normalizedSearchQuery)) return null;
              return { ...sg, cases: filteredCases };
          }).filter(Boolean);
          
          if (filteredGroups.length === 0 && (filterStatus !== 'all' || filterServant || filterProject || filterCase || normalizedSearchQuery)) return null;
          return { ...ch, servantsGroups: filteredGroups };
      }).filter(Boolean);

      // Compute Church Serials
      const serialMap = {};
      (data.churches || []).forEach(churchLoc => {
        let churchS = 1;
        (churchLoc.servantsGroups || []).forEach(sg => {
          (sg.cases || []).forEach(c => {
            serialMap[c.id] = churchS++;
          });
        });
      });

      const toggleChurch = (id) => setExpandedChurches(prev => ({...prev, [id]: !prev[id]}));
      const handleSaveNewRegion = ({ regionName, visitNumber }) => {
        const canonicalReg = typeof normalizeRegionName === 'function' ? normalizeRegionName(regionName) : regionName;
        updateData(prev => ({
          ...prev,
          regionVisitNumbers: {
            ...(prev.regionVisitNumbers || {}),
            [canonicalReg]: visitNumber || ''
          }
        }));
        setExpandedRegions(prev => ({ ...prev, [canonicalReg]: true }));
        setAddingRegionModal(false);
        if (typeof window.notifySuccess === 'function') {
          window.notifySuccess(`تم إضافة مركز (${canonicalReg}) بنجاح!`);
        }
      };

      const handleSaveNewChurch = ({ regionName, villageName, churchName }) => {
        const newChurch = {
          id: uuidv4(),
          regionName: regionName || 'منطقة غير محددة',
          villageName: villageName || '',
          churchName: churchName || 'كنيسة عامة',
          servantsGroups: [{ id: uuidv4(), servantsNames: '', cases: [] }]
        };
        updateData(prev => ({ ...prev, churches: [newChurch, ...(prev.churches || [])] }));
        setExpandedChurches(prev => ({ ...prev, [newChurch.id]: true }));
        setExpandedRegions(prev => ({ ...prev, [newChurch.regionName]: true }));
        setAddingChurchModal(null);
        if (typeof window.notifySuccess === 'function') {
          window.notifySuccess(`تم إضافة كنيسة (${newChurch.churchName}) بنجاح!`);
        }
      };

      const handleAddChurch = () => {
        setAddingChurchModal({ defaultRegion: '' });
      };
      const _legacyAddChurch = () => {
        const newChurch = {
          id: uuidv4(), regionName: '', villageName: '', churchName: '',
          servantsGroups: [{ id: uuidv4(), servantsNames: '', cases: [] }]
        };
        updateData(prev => ({ ...prev, churches: [newChurch, ...(prev.churches || [])] }));
        setExpandedChurches(prev => ({ ...prev, [newChurch.id]: true }));
      };

      const handleUpdateChurch = (updatedChurch) => {
        updateData(prev => ({
          ...prev, churches: prev.churches.map(ch => ch.id === updatedChurch.id ? updatedChurch : ch)
        }));
      };

            const handleEditChurch = (ch, e) => {
        if (e) e.stopPropagation();
        setEditingChurchInfo({
          churchId: ch.id,
          churchName: ch.churchName || '',
          regionName: ch.regionName || '',
          villageName: ch.villageName || ''
        });
      };

      const handleSaveEditChurch = (churchId, newChurchName, newRegionName, newVillageName) => {
        const canonicalReg = typeof normalizeRegionName === 'function' ? normalizeRegionName(newRegionName) : (newRegionName.trim() || '');
        updateData(prev => ({
          ...prev,
          churches: (prev.churches || []).map(ch => ch.id === churchId ? {
            ...ch,
            churchName: newChurchName.trim() || ch.churchName,
            regionName: canonicalReg || ch.regionName,
            villageName: newVillageName.trim() || ch.villageName
          } : ch)
        }));
        setEditingChurchInfo(null);
      };

      const handleRenameRegion = (oldName, newName, visitNumber) => {
        const trimmed = (newName || '').trim();
        if (!trimmed) {
          setRenamingRegion(null);
          return;
        }
        const canonicalNew = typeof normalizeRegionName === 'function' ? normalizeRegionName(trimmed) : trimmed;
        const vNumStr = visitNumber !== undefined && visitNumber !== null ? String(visitNumber).trim() : '';
        updateData(prev => {
          const updatedChurches = (prev.churches || []).map(ch => {
            const curCanonical = typeof normalizeRegionName === 'function' ? normalizeRegionName(ch.regionName) : ch.regionName;
            const oldNorm = typeof normalizeArabicText === 'function' ? normalizeArabicText(oldName) : oldName;
            const curNorm = typeof normalizeArabicText === 'function' ? normalizeArabicText(ch.regionName || '') : ch.regionName;

            if (curCanonical === oldName || (ch.regionName || 'منطقة غير محددة') === oldName || curNorm === oldNorm) {
              return { 
                ...ch, 
                regionName: canonicalNew,
                regionVisitNumber: vNumStr
              };
            }
            return ch;
          });
          const updatedRegionVisitNumbers = {
            ...(prev.regionVisitNumbers || {}),
            [canonicalNew]: vNumStr
          };
          if (oldName !== canonicalNew && prev.regionVisitNumbers) {
            delete updatedRegionVisitNumbers[oldName];
          }
          return {
            ...prev,
            regionVisitNumbers: updatedRegionVisitNumbers,
            churches: updatedChurches
          };
        });
        setRenamingRegion(null);
        if (typeof window.notifySuccess === 'function') {
          window.notifySuccess(`تم حفظ ودمج بيانات المركز بنجاح!`);
        }
      };

      const handleDeleteChurch = (id) => {
        if(confirm('هل أنت متأكد من حذف بيانات هذه الكنيسة بالكامل؟')) {
          updateData(prev => ({ ...prev, churches: prev.churches.filter(ch => ch.id !== id) }));
        }
      };

      const handleAddGroup = (churchId) => {
        updateData(prev => ({
          ...prev, churches: prev.churches.map(ch => ch.id === churchId ? {
            ...ch, servantsGroups: [...ch.servantsGroups, { id: uuidv4(), servantsNames: '', cases: [] }]
          } : ch)
        }));
      };

      const handleUpdateGroup = (churchId, updatedGroup) => {
        updateData(prev => ({
          ...prev, churches: prev.churches.map(ch => ch.id === churchId ? {
            ...ch, servantsGroups: ch.servantsGroups.map(sg => sg.id === updatedGroup.id ? updatedGroup : sg)
          } : ch)
        }));
      };

      const handleDeleteGroup = (churchId, groupId) => {
        updateData(prev => ({
          ...prev, churches: prev.churches.map(ch => ch.id === churchId ? {
            ...ch, servantsGroups: ch.servantsGroups.filter(sg => sg.id !== groupId)
          } : ch)
        }));
      };

      const handleEditCase = (caseObj, churchId, groupId) => {
        setEditingCaseInfo({ caseObj, churchId, groupId });
      };

      const handleSaveEditCase = (updatedCase) => {
        const { churchId, groupId } = editingCaseInfo;
        updateData(prev => ({
          ...prev, churches: prev.churches.map(ch => ch.id === churchId ? {
            ...ch, servantsGroups: ch.servantsGroups.map(sg => sg.id === groupId ? {
              ...sg, cases: sg.cases.map(c => c.id === updatedCase.id ? updatedCase : c)
            } : sg)
          } : ch)
        }));
        setEditingCaseInfo(null);
      };

      const handleSaveExecutionCase = (updatedCase) => {
        const { churchId, groupId } = executingCaseInfo;
        updateData(prev => ({
          ...prev, churches: prev.churches.map(ch => ch.id === churchId ? {
            ...ch, servantsGroups: ch.servantsGroups.map(sg => sg.id === groupId ? {
              ...sg, cases: sg.cases.map(c => c.id === updatedCase.id ? updatedCase : c)
            } : sg)
          } : ch)
        }));
        setExecutingCaseInfo(null);
      };

      const toggleSelectCase = (caseId) => {
        setSelectedCaseIds(prev => {
          const next = new Set(prev);
          if (next.has(caseId)) next.delete(caseId);
          else next.add(caseId);
          return next;
        });
      };

      const toggleSelectGroup = (ids, shouldSelect) => {
        setSelectedCaseIds(prev => {
          const next = new Set(prev);
          (ids || []).forEach(id => {
            if (shouldSelect) next.add(id);
            else next.delete(id);
          });
          return next;
        });
      };

      const handleConfirmTransfer = (caseIds, targetConfig) => {
        const res = transferCasesWithinVisit(data, caseIds, targetConfig);
        if (!res.changed) return false;
        updateData(() => res.updatedVisit);
        setSelectedCaseIds(new Set());
        setIsSelectionMode(false);
        window.notifySuccess(`تم نقل (${formatNumber(res.movedCount)}) حالة إلى (${res.targetChurchName}) بنجاح!`);
        return true;
      };

      const handleApplyExcelUpdates = (selectedMatches, execDate) => {
        updateData(prev => {
          const updatedChurches = (prev.churches || []).map(ch => ({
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
          return { ...prev, churches: updatedChurches };
        });
        alert(`تم بنجاح تحديث وتأكيد تنفيذ ${selectedMatches.length} حالة!`);
      };

      const handleDeleteCase = (caseId, churchId, groupId) => {
        if (!confirm('هل أنت متأكد من حذف هذه الحالة؟')) return;
        updateData(prev => ({
          ...prev, churches: prev.churches.map(ch => ch.id === churchId ? {
            ...ch, servantsGroups: ch.servantsGroups.map(sg => sg.id === groupId ? {
              ...sg, cases: sg.cases.filter(c => c.id !== caseId)
            } : sg)
          } : ch)
        }));
      };

      return (
        <div className="animate-fade-in">
          {visitDraftInfo && (!data.churches || data.churches.length === 0) && (
            <div className="bg-gradient-to-r from-emerald-500/10 via-emerald-50 to-teal-50 border-2 border-emerald-400 rounded-xl p-3.5 mb-6 flex flex-wrap items-center justify-between gap-3 shadow-xs animate-fade-in">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-600 text-white rounded-lg shadow-xs">
                  <Save size={20} />
                </div>
                <div>
                  <div className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                    <span>يوجد مسودة زيارة محفوظة وغير مكتملة</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900 font-bold">مسودة معلقة</span>
                  </div>
                  <div className="text-xs text-emerald-800 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    {visitDraftInfo.servantName && (
                      <span>الخادم: <span className="font-bold text-emerald-950 bg-emerald-100 px-1.5 py-0.5 rounded">{visitDraftInfo.servantName}</span></span>
                    )}
                    <span>المكان: <span className="font-semibold">{visitDraftInfo.location || 'غير محدد'}</span></span>
                    <span>التاريخ: <span className="font-semibold">{visitDraftInfo.date || 'غير محدد'}</span></span>
                    <span>عدد الكنائس: <span className="font-semibold">{Array.isArray(visitDraftInfo.churches) ? visitDraftInfo.churches.length : (visitDraftInfo.churchesCount || 0)}</span></span>
                    {(visitDraftInfo.savedTimeStr || visitDraftInfo.time) && (
                      <span>وقت الحفظ: <span className="font-semibold">{visitDraftInfo.savedTimeStr || visitDraftInfo.time}</span></span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
                <button
                  type="button"
                  onClick={handleRestoreVisitDraft}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="استرجاع بيانات هذه المسودة وتعديلها"
                >
                  <RotateCcw size={14} /> استعادة المسودة
                </button>
                <button
                  type="button"
                  onClick={handleSkipDraftAndStartFresh}
                  className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="البدء بزيارة جديدة فارغة تماماً دون مسح مسودة الزميل"
                >
                  <PlusCircle size={14} /> بدء زيارة جديدة فارغة
                </button>
                <button
                  type="button"
                  onClick={handleDiscardVisitDraft}
                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                  title="مسح هذه المسودة نهائياً"
                >
                  <Trash2 size={14} /> مسح المسودة
                </button>
              </div>
            </div>
          )}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
             <h2 className="text-2xl font-bold text-[#002f6c] flex items-center gap-2">
               <Edit2 size={24} className="text-[#d4af37]" /> تسجيل الزيارة والمشاريع
             </h2>
             <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                {!isReadOnly && (
                  <button 
                    type="button" 
                    onClick={() => onStartNewVisit && onStartNewVisit(false)}
                    className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-blue-50 border border-blue-300 text-blue-900 hover:bg-blue-100 px-3.5 py-2 rounded-md font-bold shadow-xs transition-colors text-sm"
                    title="تصفير النموذج وبدء زيارة جديدة فارغة"
                  >
                    <PlusCircle size={18} className="text-blue-700" />
                    <span>زيارة جديدة فارغة +</span>
                  </button>
                )}
                {!isReadOnly && (
                  <button 
                    type="button" 
                    onClick={handleSaveVisitDraftManually} 
                    className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100 px-3.5 py-2 rounded-md font-bold shadow-xs transition-colors text-sm"
                    title="حفظ المسودة الحالية في المتصفح للرجوع إليها في أي وقت"
                  >
                    <Save size={16} className="text-emerald-600" />
                    <span>حفظ كمسودة</span>
                  </button>
                )}
                {!isReadOnly && typeof onOpenImportLegacy === 'function' && (
                   <button 
                     type="button" 
                     onClick={onOpenImportLegacy} 
                     className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-blue-700 text-white hover:bg-blue-800 px-4 py-2 rounded-md font-bold shadow-sm transition-colors text-sm"
                     title="استيراد زيارة قديمة كاملة أو شيت مشاريع سابقة من Excel"
                   >
                     <FileSpreadsheet size={18} className="text-amber-300" />
                     <span>استيراد زيارة قديمة (Excel)</span>
                   </button>
                 )}
                 {!isReadOnly && (
                  <button onClick={() => setShowImportModal(true)} className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700 px-4 py-2 rounded-md font-medium shadow-sm transition-colors text-sm">
                    <Upload size={18} /> استيراد كشف التنفيذ
                  </button>
                )}
                <button onClick={() => onExport && onExport(data)} className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-white border border-[#d4af37] text-[#8a7222] hover:bg-[#fff9e6] px-4 py-2 rounded-md font-medium transition-colors text-sm">
                  <Download size={18} /> تصدير الزيارة
                </button>
                {!isReadOnly && (
                  <button onClick={() => { try { localStorage.removeItem('active_visit_draft'); } catch(e) {} onEndVisit && onEndVisit(); }} className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-[#002f6c] text-white hover:bg-[#001f4c] px-4 py-2 rounded-md font-medium shadow-md transition-colors text-sm">
                    <CheckCircle size={18} /> حفظ وإنهاء
                  </button>
                )}
             </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">مكان الزيارة / النزلة</label>
                <MicInput value={localLocation} onValueChange={(v) => setLocalLocation(v)} placeholder="أدخل مكان الزيارة (مثال: أبو قرقاص + مطاي)" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">تاريخ الزيارة</label>
                <input type="date" value={data.date || ''} onChange={(e) => updateData(p => ({...p, date: e.target.value}))} className="w-full rounded-md border border-gray-300 p-2.5 text-sm focus:border-[#002f6c] focus:ring-1 focus:ring-[#002f6c] focus:outline-none transition-shadow text-gray-900 font-sans" />
              </div>
              <div>
                <label className="block text-sm font-bold text-emerald-800 mb-1 flex items-center gap-1">
                  <span>🗓️ تاريخ بداية السداد للأقساط</span>
                  <span className="text-[11px] font-normal text-gray-500">(أول قسط)</span>
                </label>
                <input
                  type="date"
                  value={data.firstInstallmentDate || ''}
                  onChange={(e) => {
                    const newFirstDate = e.target.value;
                    updateData(p => {
                      const updatedCh = (p.churches || []).map(ch => ({
                        ...ch,
                        servantsGroups: (ch.servantsGroups || []).map(sg => ({
                          ...sg,
                          cases: (sg.cases || []).map(c => shiftCasePaymentsByMonthChange(c, newFirstDate, p.date))
                        }))
                      }));
                      return {
                        ...p,
                        firstInstallmentDate: newFirstDate,
                        churches: updatedCh
                      };
                    });
                  }}
                  className="w-full rounded-md border-2 border-emerald-400 p-2.5 text-sm focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 focus:outline-none transition-shadow text-emerald-950 font-bold font-sans"
                />
              </div>
            </div>
          </div>

          {/* OVERALL VISIT SUMMARY BAR */}
          {(() => {
              const {
                totalCases: totalProjects,
                cancelledCases: cancelledProjectsCount,
                totalApprovedValue,
                totalExecutedValue,
                executedCasesCount: executedProjectsCount,
                totalInst: totalInstallments,
                totalGroups
              } = summarizeChurchesFinancials(filteredChurches);
              const totalChurches = filteredChurches.length;

              return (
                 <div className="bg-[#002f6c]/5 rounded-xl border border-[#002f6c]/20 p-4 mb-6 flex flex-wrap gap-4 items-center justify-between">
                     <div className="flex flex-wrap gap-3 items-center">
                        <div className="bg-white px-3.5 py-2 rounded-lg shadow-sm border border-gray-100 flex items-center gap-2">
                           <span className="text-lg">👥</span>
                           <div className="flex flex-col">
                              <span className="text-[11px] text-gray-500 font-medium">مجموعات الخدام</span>
                              <span className="font-bold text-blue-600 text-sm"><span className="font-sans">{formatNumber(totalGroups)}</span> مجموعة</span>
                           </div>
                        </div>
                        <div className="bg-white px-3.5 py-2 rounded-lg shadow-sm border border-gray-100 flex items-center gap-2">
                           <span className="text-lg">📊</span>
                           <div className="flex flex-col">
                              <span className="text-[11px] text-gray-500 font-medium">إجمالي الحالات</span>
                              <span className="font-bold text-[#002f6c] text-sm">
                                <span className="font-sans">{formatNumber(totalProjects)}</span> مشروع
                                {cancelledProjectsCount > 0 && (
                                  <span className="text-[11px] font-bold text-rose-600 font-sans mr-1">(+ {formatNumber(cancelledProjectsCount)} ملغي)</span>
                                )}
                              </span>
                           </div>
                        </div>
                        <div className="bg-white px-3.5 py-2 rounded-lg shadow-sm border border-amber-200 bg-amber-50/40 flex items-center gap-2">
                           <span className="text-lg">⏳</span>
                           <div className="flex flex-col">
                              <span className="text-[11px] text-amber-800 font-medium">موافقة مبدئية</span>
                              <span className="font-bold text-amber-700 text-sm"><span className="font-sans">{formatNumber(totalApprovedValue)}</span> ج.م</span>
                           </div>
                        </div>
                        <div className="bg-white px-3.5 py-2 rounded-lg shadow-sm border border-emerald-200 bg-emerald-50/40 flex items-center gap-2">
                           <span className="text-lg">✅</span>
                           <div className="flex flex-col">
                              <span className="text-[11px] text-emerald-800 font-medium">المنفذ فعلياً ({formatNumber(executedProjectsCount)})</span>
                              <span className="font-bold text-emerald-700 text-sm"><span className="font-sans">{formatNumber(totalExecutedValue)}</span> ج.م</span>
                           </div>
                        </div>
                        <div className="bg-white px-3.5 py-2 rounded-lg shadow-sm border border-gray-100 flex items-center gap-2">
                           <span className="text-lg">💸</span>
                           <div className="flex flex-col">
                              <span className="text-[11px] text-gray-500 font-medium">إجمالي الأقساط</span>
                              <span className="font-bold text-[#8a7222] text-sm"><span className="font-sans">{formatNumber(totalInstallments)}</span> ج.م</span>
                           </div>
                        </div>
                     </div>
                     <div className="bg-[#002f6c] text-white px-4 py-2 rounded-lg shadow-sm flex items-center gap-2">
                        <span className="text-xl">⛪</span>
                        <div className="flex flex-col">
                           <span className="text-xs text-blue-200 font-medium">عدد الكنائس</span>
                           <span className="font-bold"><span className="font-sans">{formatNumber(totalChurches)}</span> كنيسة</span>
                        </div>
                     </div>
                 </div>
              );
          })()}

          {/* STATUS NAVIGATION TABS */}
          {(() => {
              let all = 0, initial = 0, executed = 0, cancelled = 0;
              (data.churches || []).forEach(ch => {
                (ch.servantsGroups || []).forEach(sg => {
                  (sg.cases || []).forEach(c => {
                    all++;
                    const st = c.status || 'initial';
                    if (st === 'executed') executed++;
                    else if (st === 'cancelled') cancelled++;
                    else initial++;
                  });
                });
              });

              return (
                <div className="flex flex-wrap items-center gap-2 mb-6 bg-white p-2 rounded-xl shadow-sm border border-gray-200">
                  <button
                    type="button"
                    onClick={() => setFilterStatus('all')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
                      filterStatus === 'all'
                        ? 'bg-[#002f6c] text-white shadow-md'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <span>🌐 كل المشاريع</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-sans ${filterStatus === 'all' ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'}`}>
                      {formatNumber(all)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilterStatus('initial')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
                      filterStatus === 'initial'
                        ? 'bg-amber-600 text-white shadow-md'
                        : 'text-amber-800 hover:bg-amber-50'
                    }`}
                  >
                    <span>⏳ موافقة مبدئية</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-sans ${filterStatus === 'initial' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-900'}`}>
                      {formatNumber(initial)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilterStatus('executed')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
                      filterStatus === 'executed'
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'text-emerald-800 hover:bg-emerald-50'
                    }`}
                  >
                    <span>✅ مشاريع منفذة</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-sans ${filterStatus === 'executed' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-900'}`}>
                      {formatNumber(executed)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilterStatus('cancelled')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
                      filterStatus === 'cancelled'
                        ? 'bg-red-600 text-white shadow-md'
                        : 'text-red-700 hover:bg-red-50'
                    }`}
                  >
                    <span>❌ لم تُنفّذ / ملغاة</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-sans ${filterStatus === 'cancelled' ? 'bg-white/20 text-white' : 'bg-red-100 text-red-800'}`}>
                      {formatNumber(cancelled)}
                    </span>
                  </button>
                </div>
              );
          })()}

          {/* ADVANCED FILTERS */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 mb-6">
             <div className="flex justify-between items-center mb-4 border-b border-gray-50 pb-2">
                <h4 className="text-sm font-bold text-gray-700 flex items-center gap-2"><Search size={16} className="text-[#002f6c]"/> تصفية متقدمة</h4>
                {(searchQuery || filterRegion || filterChurch || filterServant || filterProject || filterCase) && (
                   <button onClick={() => { setSearchQuery(''); setFilterRegion(''); setFilterChurch(''); setFilterServant(''); setFilterProject(''); setFilterCase(''); }} className="text-xs flex items-center gap-1 text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-md transition-colors font-medium">
                       <RotateCcw size={14}/> إعادة ضبط الفلاتر
                   </button>
                )}
             </div>

             {/* Search input bar */}
             <div className="mb-4">
                <div className="relative">
                   <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-gray-400">
                      <Search size={16} />
                   </div>
                   <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="بحث سريع بأي كلمة (اسم الحالة، الرقم القومي، رقم الهاتف، نوع المشروع، الكنيسة، القرية، الخادم...)"
                      className="w-full text-sm border border-gray-200 rounded-lg pr-10 pl-10 py-2.5 outline-none focus:border-[#002f6c] focus:ring-2 focus:ring-[#002f6c]/20 bg-gray-50/50 hover:bg-white focus:bg-white transition-all text-gray-800 placeholder-gray-400"
                   />
                   {searchQuery && (
                      <button
                         onClick={() => setSearchQuery('')}
                         className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-gray-400 hover:text-red-500 transition-colors"
                         title="مسح البحث"
                      >
                         <X size={16} />
                      </button>
                   )}
                </div>
             </div>

             <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                   <SearchableSelect
                      label={'\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0645\u0646\u0627\u0637\u0642'}
                      value={filterRegion}
                      onChange={val => { setFilterRegion(val); setFilterChurch(''); }}
                      options={uniqueRegions}
                      placeholder={'\u0643\u0644 \u0627\u0644\u0645\u0646\u0627\u0637\u0642'}
                   />
                   <SearchableSelect
                      label={'\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0643\u0646\u0627\u0626\u0633'}
                      value={filterChurch}
                      onChange={val => setFilterChurch(val)}
                      options={uniqueChurches}
                      placeholder={'\u0643\u0644 \u0627\u0644\u0643\u0646\u0627\u0626\u0633'}
                   />
                   <SearchableSelect
                      label={'\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u062e\u062f\u0627\u0645'}
                      value={filterServant}
                      onChange={val => setFilterServant(val)}
                      options={uniqueServants}
                      placeholder={'\u0643\u0644 \u0627\u0644\u062e\u062f\u0627\u0645'}
                   />
                   <SearchableSelect
                      label={'\u0642\u0627\u0626\u0645\u0629 \u0623\u0646\u0648\u0627\u0639 \u0627\u0644\u0645\u0634\u0627\u0631\u064a\u0639'}
                      value={filterProject}
                      onChange={val => setFilterProject(val)}
                      options={uniqueProjects}
                      placeholder={'\u0643\u0644 \u0627\u0644\u0645\u0634\u0627\u0631\u064a\u0639'}
                   />
                   <SearchableSelect
                      label={'\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u062d\u0627\u0644\u0627\u062a'}
                      value={filterCase}
                      onChange={val => setFilterCase(val)}
                      options={uniqueCases}
                      placeholder={'\u0643\u0644 \u0627\u0644\u062d\u0627\u0644\u0627\u062a'}
                   />
                </div>
          </div>
          
          <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
            <h3 className="text-lg font-bold text-gray-800">الكنائس والمناطق ({formatNumber((data.churches||[]).length)})</h3>
            {!isReadOnly && (
              <div className="flex flex-wrap items-center gap-2">
                {(data.churches || []).length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsSelectionMode(prev => {
                        if (prev) setSelectedCaseIds(new Set());
                        return !prev;
                      });
                    }}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-sm transition-colors border ${
                      isSelectionMode
                        ? 'bg-indigo-700 text-white border-indigo-700 hover:bg-indigo-800'
                        : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                    }`}
                    title="تحديد عدة حالات ونقلها معاً إلى كنيسة أخرى"
                  >
                    <ArrowRightLeft size={15} />
                    <span>{isSelectionMode ? 'إنهاء وضع التحديد' : 'تحديد ونقل'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAddingRegionModal(true)}
                  className="flex items-center gap-1.5 bg-[#002f6c] text-white hover:bg-[#001f4c] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-sm transition-colors"
                  title="إضافة مركز أو منطقة جديدة بالكامل"
                >
                  <Plus size={15} /> <span>🏛️ إضافة مركز جديد</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddingChurchModal({ defaultRegion: '' })}
                  className="flex items-center gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-sm transition-colors"
                  title="إضافة كنيسة جديدة تحت مركز معين"
                >
                  <Plus size={15} /> <span>⛪ إضافة كنيسة جديدة</span>
                </button>
              </div>
            )}
          </div>

          {!isReadOnly && isSelectionMode && (
            <div className="mb-4 bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 shadow-xs animate-fade-in">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-indigo-950">
                <ArrowRightLeft size={16} className="text-indigo-700" />
                <span>وضع التحديد للنقل — تم تحديد ({formatNumber(selectedCaseIds.size)}) حالة</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={selectedCaseIds.size === 0}
                  onClick={() => setTransferModalIds(Array.from(selectedCaseIds))}
                  className="px-4 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:opacity-45 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <ArrowRightLeft size={14} />
                  <span>نقل المحدد ({formatNumber(selectedCaseIds.size)})</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setSelectedCaseIds(new Set()); setIsSelectionMode(false); }}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 text-xs font-bold transition-colors"
                >
                  إلغاء
                </button>
              </div>
            </div>
          )}

          {(data.churches || []).length === 0 ? (
            <div className="text-center py-16 bg-white rounded-xl border border-dashed border-gray-300">
              <MapPin size={48} className="mx-auto text-gray-300 mb-3" />
              <p className="text-gray-500 font-medium text-lg">لم يتم إضافة أي كنائس بعد</p>
              <p className="text-gray-400 text-sm mt-1">اضغط على زر إضافة كنيسة للبدء في التسجيل</p>
            </div>
          ) : (
            <div className="space-y-8">
              {(() => {
                if (filteredChurches.length === 0 && (filterStatus !== 'all' || filterRegion || filterChurch || filterServant || filterProject || filterCase || searchQuery)) {
                    return (
                        <div className="text-center py-12 bg-white rounded-xl border border-gray-100">
                           <Search size={48} className="mx-auto text-gray-200 mb-3" />
                           <p className="text-gray-500 font-medium text-lg">لا توجد نتائج مطابقة للبحث</p>
                        </div>
                    );
                }

                const groupedByRegion = filteredChurches.reduce((acc, ch) => {
                    const r = (typeof normalizeRegionName === 'function' ? normalizeRegionName(ch.regionName) : ch.regionName) || 'منطقة غير محددة';
                    if(!acc[r]) acc[r] = [];
                    acc[r].push(ch);
                    return acc;
                }, {});

                if (data && data.regionVisitNumbers) {
                  Object.keys(data.regionVisitNumbers).forEach(reg => {
                    const canonical = typeof normalizeRegionName === 'function' ? normalizeRegionName(reg) : reg;
                    if (canonical && !groupedByRegion[canonical]) {
                      groupedByRegion[canonical] = [];
                    }
                  });
                }
                
                return Object.entries(groupedByRegion).map(([regionName, churchesInRegion]) => {
                    const regionStats = churchesInRegion.reduce((acc, ch) => {
                        const s = getChurchStats(ch);
                        acc.totalChurches += 1;
                        acc.totalGroups += s.totalGroups;
                        acc.totalCases += s.totalCases;
                        acc.cancelledCases += s.cancelledCases;
                        acc.totalValue += s.totalValue;
                        acc.totalInst += s.totalInst;
                        return acc;
                    }, {totalChurches: 0, totalGroups: 0, totalCases: 0, cancelledCases: 0, totalValue: 0, totalInst: 0});
                    
                    const regionVisitNum = (data.regionVisitNumbers && data.regionVisitNumbers[regionName]) || churchesInRegion.find(c => c.regionVisitNumber)?.regionVisitNumber || '';
                    return (
                        <div key={regionName} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6">
                            <div className="p-4 sm:p-5 border-b border-gray-200 bg-[#002f6c]/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 cursor-pointer hover:bg-[#002f6c]/20 transition-colors" onClick={() => toggleRegion(regionName)}>
                                <div className="flex-1 flex flex-wrap items-center gap-2 text-sm sm:text-base font-bold text-[#002f6c]">
                                    <span className="text-lg">🏛️ {regionName}</span>
                                    {!isReadOnly && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setRenamingRegion({ oldName: regionName, newName: regionName, visitNumber: regionVisitNum || '', count: regionStats.totalChurches });
                                        }}
                                        className={`px-2.5 py-1 rounded-lg transition-all inline-flex items-center gap-1.5 text-xs font-bold border shadow-xs ${
                                          regionVisitNum
                                            ? 'bg-purple-50 text-purple-900 border-purple-300 hover:bg-purple-100'
                                            : 'bg-white/80 text-[#002f6c] border-[#002f6c]/30 hover:bg-white hover:border-[#002f6c]'
                                        }`}
                                        title="\u062a\u0639\u062f\u064a\u0644 \u0627\u0633\u0645 \u0627\u0644\u0645\u0631\u0643\u0632 \u0648\u0631\u0642\u0645 \u0627\u0644\u0627\u0632\u064a\u0627\u0631\u0629"
                                      >
                                        <Edit2 size={13} className="text-[#002f6c]" />
                                        <span>{regionVisitNum ? `\u0627\u0644\u0632\u064a\u0627\u0631\u0629 \u0631\u0642\u0645 ${regionVisitNum}` : '\u0631\u0642\u0645 \u0627\u0644\u0632\u064a\u0627\u0631\u0629'}</span>
                                      </button>
                                    )}
                                    {isReadOnly && regionVisitNum && (
                                      <span className="bg-purple-100 text-purple-900 border border-purple-300 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans">
                                        {`\u0627\u0644\u0632\u064a\u0627\u0631\u0629 \u0631\u0642\u0645 ${regionVisitNum}`}
                                      </span>
                                    )}
                                    <div className="mr-auto flex flex-wrap gap-2 items-center">
                                    {!isReadOnly && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setAddingChurchModal({ defaultRegion: regionName });
                                        }}
                                        className="px-3 py-1.5 rounded-lg bg-[#002f6c] hover:bg-[#001f4c] text-white text-xs font-bold shadow-xs transition-colors inline-flex items-center gap-1.5 shrink-0"
                                        title={`إضافة كنيسة جديدة تابعة لمركز ${regionName}`}
                                      >
                                        <Plus size={14} />
                                        <span>إضافة كنيسة بمركز {regionName}</span>
                                      </button>
                                    )}
                                       <span className="bg-white text-[#002f6c] border border-[#002f6c]/30 px-3 py-1 rounded-full text-xs font-bold shadow-sm whitespace-nowrap">
                                          ⛪ <span className="font-sans">{formatNumber(regionStats.totalChurches)}</span> كنائس
                                       </span>
                                       <span className="bg-white text-blue-600 border border-blue-200 px-3 py-1 rounded-full text-xs font-bold shadow-sm whitespace-nowrap">
                                          👥 <span className="font-sans">{formatNumber(regionStats.totalGroups)}</span> مجموعات
                                       </span>
                                       <span className="bg-white text-[#d4af37] border border-[#d4af37]/30 px-3 py-1 rounded-full text-xs font-bold shadow-sm whitespace-nowrap">
                                          📊 <span className="font-sans">{formatNumber(regionStats.totalCases)}</span> مشاريع
                                          {regionStats.cancelledCases > 0 && (
                                            <span className="text-rose-600 font-sans mr-1">(+ {formatNumber(regionStats.cancelledCases)} ملغي)</span>
                                          )}
                                       </span>
                                       <span className="bg-white text-green-700 border border-green-200 px-3 py-1 rounded-full text-xs font-bold shadow-sm whitespace-nowrap">
                                          💰 <span className="font-sans">{formatNumber(regionStats.totalValue)}</span> ج.م
                                       </span>
                                    </div>
                                </div>
                                <div className="text-gray-500">
                                   {(expandedRegions[regionName] !== undefined ? expandedRegions[regionName] : Boolean(searchQuery)) ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
                                </div>
                            </div>
                            
                            {(expandedRegions[regionName] !== undefined ? expandedRegions[regionName] : Boolean(searchQuery)) && (
                                <div className="p-4 sm:p-5 space-y-6 bg-gray-50/50">
                                    {churchesInRegion.length === 0 ? (
                                      <div className="p-6 text-center text-gray-500 bg-white rounded-xl border border-dashed border-gray-300 my-2">
                                        <p className="font-bold text-gray-700 mb-2">لا توجد كنائس مضافة في مركز {regionName} بعد.</p>
                                        {!isReadOnly && (
                                          <button
                                            type="button"
                                            onClick={() => setAddingChurchModal({ defaultRegion: regionName })}
                                            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition-all shadow-sm inline-flex items-center gap-1.5"
                                          >
                                            <Plus size={15} />
                                            <span>إضافة أول كنيسة بمركز {regionName}</span>
                                          </button>
                                        )}
                                      </div>
                                    ) : churchesInRegion.map((churchLoc) => (
                                        <div key={churchLoc.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  {/* Accordion Header */}
                  <div 
                    className="p-4 sm:p-5 border-b border-gray-200 bg-[#002f6c]/5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 cursor-pointer hover:bg-[#002f6c]/10 transition-colors"
                    onClick={() => toggleChurch(churchLoc.id)}
                  >
                    <div className="flex-1 flex flex-wrap items-center gap-2 text-sm sm:text-base font-bold text-[#002f6c]">
                      <span>{churchLoc.regionName || 'منطقة غير محددة'}</span>
                      <span className="text-gray-400">-</span>
                      <span>{churchLoc.villageName || 'قرية غير محددة'}</span>
                      <span className="text-gray-400">-</span>
                      <span>{churchLoc.churchName || 'كنيسة غير محددة'}</span>
                      {(() => {
                         const stats = getChurchStats(churchLoc);
                         return (
                           <div className="mr-auto flex flex-wrap gap-2 items-center">
                              <span className="bg-white text-blue-600 border border-blue-200 px-3 py-1 rounded-full text-xs font-bold shadow-sm whitespace-nowrap">
                                 👥 <span className="font-sans">{formatNumber(stats.totalGroups)}</span> مجموعة
                              </span>
                              <span className="bg-white text-[#d4af37] border border-[#d4af37]/30 px-3 py-1 rounded-full text-xs font-bold shadow-sm whitespace-nowrap">
                                 📊 <span className="font-sans">{formatNumber(stats.totalCases)}</span> مشاريع
                                 {stats.cancelledCases > 0 && (
                                   <span className="text-rose-600 font-sans mr-1">(+ {formatNumber(stats.cancelledCases)} ملغي)</span>
                                 )}
                              </span>
                              <span className="bg-white text-green-700 border border-green-200 px-3 py-1 rounded-full text-xs font-bold shadow-sm whitespace-nowrap">
                                 💰 <span className="font-sans">{formatNumber(stats.totalValue)}</span> ج.م
                              </span>
                              <span className="bg-white text-[#8a7222] border border-[#f0e0a8] px-3 py-1 rounded-full text-xs font-bold shadow-sm whitespace-nowrap hidden sm:inline-block">
                                 💸 <span className="font-sans">{formatNumber(stats.totalInst)}</span> ج.م
                              </span>
                           </div>
                         );
                      })()}
                    </div>
                    <div className="flex items-center gap-2">
                       {!isReadOnly && (
                         <>
                           <button
                             type="button"
                             onClick={(e) => handleEditChurch(churchLoc, e)}
                             className="text-blue-600 hover:text-blue-800 hover:bg-blue-50 p-2 rounded-md transition-colors"
                             title={'\u062a\u0639\u062f\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0643\u0646\u064a\u0633\u0629 \u0648\u0627\u0644\u0645\u0631\u0643\u0632 \u0648\u0627\u0644\u0642\u0631\u064a\u0629'}
                           >
                             <Edit2 size={20} />
                           </button>
                           <button 
                             type="button"
                             onClick={(e) => { e.stopPropagation(); handleDeleteChurch(churchLoc.id); }} 
                             className="text-red-500 hover:text-red-700 hover:bg-red-50 p-2 rounded-md transition-colors" 
                             title={'\u062d\u063f\u0641 \u0627\u0644\u0643\u0646\u064a\u0633\u0629'}
                           >
                             <Trash2 size={20} />
                           </button>
                         </>
                       )}
                       <div className="text-gray-500">
                          {expandedChurches[churchLoc.id] ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
                       </div>
                    </div>
                  </div>
                  
                  {/* Accordion Body */}
                  {(expandedChurches[churchLoc.id] !== undefined ? expandedChurches[churchLoc.id] : Boolean(searchQuery)) && (
                    <div className="animate-fade-in border-t-2 border-[#002f6c]">
                      {/* Edit Fields */}
                      <div className="p-4 sm:p-5 bg-gray-50 border-b border-gray-200 flex-1 w-full grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div><label className="block text-xs font-medium text-[#002f6c] mb-1">المنطقة</label><MicInput value={churchLoc.regionName||''} onValueChange={(v) => handleUpdateChurch({...churchLoc, regionName: v})} placeholder="اسم المنطقة" disabled={isReadOnly} /></div>
                        <div><label className="block text-xs font-medium text-[#002f6c] mb-1">القرية</label><MicInput value={churchLoc.villageName||''} onValueChange={(v) => handleUpdateChurch({...churchLoc, villageName: v})} placeholder="اسم القرية" disabled={isReadOnly} /></div>
                        <div><label className="block text-xs font-medium text-[#002f6c] mb-1">الكنيسة</label><MicInput value={churchLoc.churchName||''} onValueChange={(v) => handleUpdateChurch({...churchLoc, churchName: v})} placeholder="اسم الكنيسة" disabled={isReadOnly} /></div>
                      </div>
                      
                      <div className="p-4 sm:p-5 space-y-6">
                        {(churchLoc.servantsGroups || []).map(group => (
                          <ServantsGroupView 
                            key={group.id} 
                            group={group} 
                            churchId={churchLoc.id} 
                            onUpdateGroup={handleUpdateGroup} 
                            onDeleteGroup={handleDeleteGroup} 
                            serialMap={serialMap} 
                            onEditCase={handleEditCase} 
                            onDeleteCase={handleDeleteCase}
                            onExecuteCase={(caseObj, chId, grpId) => setExecutingCaseInfo({ caseObj, churchId: chId, groupId: grpId, churchName: churchLoc.churchName })}
                            onTransferCase={(caseObj) => setTransferModalIds([caseObj.id])}
                            isSelectionMode={isSelectionMode}
                            selectedCaseIds={selectedCaseIds}
                            onToggleSelectCase={toggleSelectCase}
                            onToggleSelectGroup={toggleSelectGroup}
                          />
                        ))}
                        <div className="flex justify-center">
                          {!isReadOnly && <button onClick={() => handleAddGroup(churchLoc.id)} className="flex items-center gap-2 bg-gray-50 hover:bg-gray-100 text-[#002f6c] text-sm font-medium py-2 px-5 rounded-md transition-colors border border-gray-300 border-dashed">
                            <Plus size={16} /> إضافة خدام آخرين لنفس الكنيسة
                          </button>}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
                                    {!isReadOnly && (
                                      <div className="flex justify-center pt-2">
                                        <button
                                          type="button"
                                          onClick={() => setAddingChurchModal({ defaultRegion: regionName })}
                                          className="flex items-center gap-2 bg-white hover:bg-blue-50 text-[#002f6c] text-xs sm:text-sm font-bold py-2.5 px-6 rounded-xl transition-all border border-[#002f6c]/30 hover:border-[#002f6c] shadow-xs"
                                        >
                                          <Plus size={16} />
                                          <span>إضافة كنيسة جديدة بمركز {regionName}</span>
                                        </button>
                                      </div>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                });
            })()}
            </div>
          )}

          {editingCaseInfo && (
            <CaseModal
              caseData={editingCaseInfo.caseObj}
              onSave={handleSaveEditCase}
              onClose={() => setEditingCaseInfo(null)}
              onRequestTransfer={!isReadOnly ? (c) => { setEditingCaseInfo(null); setTransferModalIds([c.id]); } : null}
            />
          )}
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
              visit={data}
              initialCaseIds={transferModalIds}
              onConfirmTransfer={handleConfirmTransfer}
              onClose={() => setTransferModalIds(null)}
            />
          )}
          {editingChurchInfo && (
            <EditChurchModal 
              churchInfo={editingChurchInfo} 
              onSave={handleSaveEditChurch} 
              onClose={() => setEditingChurchInfo(null)} 
              existingRegions={uniqueRegions}
              existingVillages={uniqueVillages}
            />
          )}

          {addingChurchModal && (
            <AddChurchModal
              defaultRegion={addingChurchModal.defaultRegion}
              existingRegions={uniqueRegions}
              existingVillages={uniqueVillages}
              onSave={handleSaveNewChurch}
              onClose={() => setAddingChurchModal(null)}
            />
          )}

          {addingRegionModal && (
            <AddRegionModal
              existingRegions={uniqueRegions}
              onSave={handleSaveNewRegion}
              onClose={() => setAddingRegionModal(false)}
            />
          )}
          {showImportModal && (
            <ExcelImportModal 
              visitData={data} 
              onApplyUpdates={handleApplyExcelUpdates} 
              onClose={() => setShowImportModal(false)} 
            />
          )}

          {renamingRegion && (
            <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-fade-in" onClick={() => setRenamingRegion(null)}>
              <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-gray-100 overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="bg-[#002f6c] text-white p-4 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🏛️</span>
                    <h3 className="font-bold text-sm sm:text-base">تعديل ودمج اسم المركز / المنطقة</h3>
                  </div>
                  <button type="button" onClick={() => setRenamingRegion(null)} className="text-white/70 hover:text-white text-lg">✕</button>
                </div>
                <form onSubmit={(e) => { e.preventDefault(); handleRenameRegion(renamingRegion.oldName, renamingRegion.newName, renamingRegion.visitNumber); }} className="p-5 space-y-4">
                  <p className="text-xs text-gray-600 leading-relaxed">
                    سيتم تحديث اسم المركز ورقم الزيارة لجميع الكنائس التابعة له (<strong className="text-[#002f6c] font-bold font-sans">{formatNumber(renamingRegion.count)}</strong> كنيسة) تلقائياً، وإذا كان الاسم الجديد يطابق مركزاً آخر سيتم دمج الكنائس معاً في قائمة واحدة.
                  </p>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">اسم المركز:</label>
                    <input
                      type="text"
                      required
                      value={renamingRegion.newName}
                      onChange={(e) => setRenamingRegion(prev => ({ ...prev, newName: e.target.value }))}
                      placeholder="أدخل اسم المركز (مثال: أبو قرقاص)"
                      className="w-full rounded-xl border border-gray-300 p-2.5 text-sm font-bold text-[#002f6c] outline-none focus:border-[#002f6c]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-purple-900 mb-1 flex items-center justify-between">
                      <span>🔢 رقم الزيارة لهذا المركز:</span>
                      <span className="text-[11px] font-normal text-gray-500">(اختياري - اتركه فارغاً إذا لم تحدد)</span>
                    </label>
                    <input
                      type="text"
                      value={renamingRegion.visitNumber || ''}
                      onChange={(e) => setRenamingRegion(prev => ({ ...prev, visitNumber: e.target.value }))}
                      placeholder="مثال: 1 أو 2 أو 10"
                      className="w-full rounded-xl border-2 border-purple-300 p-2.5 text-sm font-bold text-purple-950 outline-none focus:border-purple-600"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setRenamingRegion(null)}
                      className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 hover:bg-gray-100 text-xs font-bold"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-[#002f6c] hover:bg-[#001f4c] text-white text-xs font-bold shadow-md"
                    >
                      حفظ وتطبيق على الكنائس
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      );
    }

    // --- PAGE 2: ARCHIVE & ANALYTICS ---
