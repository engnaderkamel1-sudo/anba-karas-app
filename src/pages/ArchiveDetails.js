    function ArchiveDetails({ visit, onBack, onExport, onUpdateVisit, onEditVisit, onEditVisitSchedule }) {
      const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'initial' | 'executed' | 'cancelled'
      const [executingCaseInfo, setExecutingCaseInfo] = useState(null);
      const [editingCaseInfo, setEditingCaseInfo] = useState(null);
      const [editingChurchInfo, setEditingChurchInfo] = useState(null);
      const [addingChurchModal, setAddingChurchModal] = useState(null);
      const [addingRegionModal, setAddingRegionModal] = useState(false);
      const [editingGroupId, setEditingGroupId] = useState(null);
      const [editingGroupChurchId, setEditingGroupChurchId] = useState(null);
      const [servantNameInput, setServantNameInput] = useState('');
      const [addingCaseToChurch, setAddingCaseToChurch] = useState(null);
      const [renamingRegion, setRenamingRegion] = useState(null);
      const [transferModalIds, setTransferModalIds] = useState(null);
      const [isSelectionMode, setIsSelectionMode] = useState(false);
      const [selectedCaseIds, setSelectedCaseIds] = useState(() => new Set());
      const [newCaseForm, setNewCaseForm] = useState({
        name: '',
        nationalId: '',
        servantsNames: '',
        projectType: '',
        projectValue: '',
        installmentAmount: '',
        notes: ''
      });
      const [showImportModal, setShowImportModal] = useState(false);

      const [filterRegion, setFilterRegion] = useState('');
      const [filterChurch, setFilterChurch] = useState('');
      const [filterServant, setFilterServant] = useState('');
      const [filterProject, setFilterProject] = useState('');
      const [filterCase, setFilterCase] = useState('');
      const [searchQuery, setSearchQuery] = useState('');
      const [expandedRegions, setExpandedRegions] = useState({});
      const [expandedChurches, setExpandedChurches] = useState({});
      const toggleRegion = (regionName) => setExpandedRegions(prev => ({ ...prev, [regionName]: !(prev[regionName] !== undefined ? prev[regionName] : Boolean(searchQuery)) }));
      const toggleChurch = (churchId) => setExpandedChurches(prev => ({ ...prev, [churchId]: !(prev[churchId] !== undefined ? prev[churchId] : Boolean(searchQuery)) }));

      const uniqueRegions = Array.from(new Set((visit.churches||[]).map(ch => typeof normalizeRegionName === 'function' ? normalizeRegionName(ch.regionName) : ch.regionName).filter(Boolean))).sort();
      const uniqueVillages = Array.from(new Set((visit.churches||[]).map(ch => ch.villageName).filter(Boolean))).sort();
      const uniqueChurches = Array.from(new Set((visit.churches||[]).filter(ch => !filterRegion || (typeof normalizeRegionName === 'function' ? normalizeRegionName(ch.regionName) : ch.regionName) === filterRegion).map(ch => ch.churchName).filter(Boolean))).sort();
      const uniqueServants = Array.from(new Set((visit.churches||[]).flatMap(ch => (ch.servantsGroups || []).map(sg => sg.servantsNames)).filter(Boolean))).sort();
      const uniqueProjects = Array.from(new Set((visit.churches||[]).flatMap(ch => (ch.servantsGroups || []).flatMap(sg => (sg.cases || []).map(c => c.projectType))).filter(Boolean))).sort();
      const uniqueCases = Array.from(new Set((visit.churches||[]).flatMap(ch => (ch.servantsGroups || []).flatMap(sg => (sg.cases || []).map(c => c.name))).filter(Boolean))).sort();

      const normalizedSearchQuery = searchQuery.trim() ? (typeof normalizeArabicText === 'function' ? normalizeArabicText(searchQuery.trim()) : searchQuery.trim().toLowerCase()) : '';

      // Auto-normalize regions (e.g. merge 'ابوقرقاص', 'ابو قرقاص البلد', 'قطوشه مطاي' into canonical centers)
      useEffect(() => {
        if (!visit || !Array.isArray(visit.churches) || !onUpdateVisit || isReadOnly) return;
        let hasChanges = false;
        const cleanedChurches = visit.churches.map(ch => {
          const canonicalReg = typeof normalizeRegionName === 'function' ? normalizeRegionName(ch.regionName) : ch.regionName;
          let vName = ch.villageName || '';
          if (!vName) {
            const rawReg = ch.regionName || '';
            if (rawReg.includes('البلد')) vName = 'أبو قرقاص البلد';
            else if (rawReg.includes('قطوش')) vName = 'قطوشة';
          }
          if ((canonicalReg && canonicalReg !== ch.regionName) || (vName && vName !== ch.villageName)) {
            hasChanges = true;
            return { ...ch, regionName: canonicalReg, villageName: vName || ch.villageName };
          }
          return ch;
        });
        if (hasChanges) {
          onUpdateVisit({ ...visit, churches: cleanedChurches, updatedAt: Date.now() });
        }
      }, [visit && (visit.id || visit.visitId)]);

      const statusCounts = { all: 0, initial: 0, executed: 0, cancelled: 0 };
      (visit.churches || []).forEach(ch => {
        (ch.servantsGroups || []).forEach(sg => {
          (sg.cases || []).forEach(c => {
            statusCounts.all++;
            const st = c.status || 'initial';
            if (st === 'executed') statusCounts.executed++;
            else if (st === 'cancelled') statusCounts.cancelled++;
            else statusCounts.initial++;
          });
        });
      });

      let filteredChurches = (visit.churches || []).map(ch => {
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

      const {
        totalCases,
        cancelledCases,
        totalApprovedValue,
        totalExecutedValue,
        executedCasesCount,
        totalInst
      } = summarizeChurchesFinancials(filteredChurches);
      const churchesCount = filteredChurches.length;
      
      const serialMap = {};
      (visit.churches || []).forEach(ch => {
         let s = 1;
         (ch.servantsGroups || []).forEach(sg => {
             (sg.cases || []).forEach(c => {
                 serialMap[c.id] = s++;
             });
         });
      });

            const handleEditCase = (caseObj, churchId, groupId) => {
        setEditingCaseInfo({ caseObj, churchId, groupId });
      };

      const commitArchiveUpdate = async (updatedVisit, activityInfo, successMsg = null) => {
        if (!onUpdateVisit) return { ok: false };
        const res = await onUpdateVisit(updatedVisit, activityInfo);
        if (res && res.ok && !res.offline && successMsg && typeof window.notifySuccess === 'function') {
          window.notifySuccess(successMsg);
        }
        return res || { ok: false };
      };

      const handleSaveNewCase = async (e) => {
        e.preventDefault();
        if (!addingCaseToChurch || !newCaseForm.name.trim()) {
          window.notifyWarning('يرجى إدخال اسم المستفيد.');
          return;
        }
        const churchId = addingCaseToChurch.churchId;
        const val = parseFloat(newCaseForm.projectValue) || 0;
        const inst = parseFloat(newCaseForm.installmentAmount) || 0;
        const servantName = (newCaseForm.servantsNames || addingCaseToChurch.servantName || '').trim() || 'خدام القرية';

        const newCaseId = typeof uuidv4 === 'function' ? uuidv4() : Date.now().toString(36) + Math.random().toString(36).substr(2, 5);

        const newCaseObj = {
          id: newCaseId,
          name: newCaseForm.name.trim(),
          caseName: newCaseForm.name.trim(),
          beneficiaryName: newCaseForm.name.trim(),
          nationalId: (newCaseForm.nationalId || '').trim(),
          projectType: (newCaseForm.projectType || 'مشروع').trim(),
          projectValue: val,
          installmentAmount: inst,
          status: 'initial',
          notes: (newCaseForm.notes || '').trim(),
          createdAt: new Date().toISOString()
        };

        const updatedChurches = (visit.churches || []).map(ch => {
          if (ch.id !== churchId) return ch;
          let sgs = ch.servantsGroups || [];
          if (sgs.length === 0) {
            sgs = [{
              id: typeof uuidv4 === 'function' ? uuidv4() : Date.now().toString(36),
              servantsNames: servantName,
              cases: [newCaseObj]
            }];
          } else {
            let matchedSg = sgs.find(sg => (sg.servantsNames || '').trim() === servantName);
            if (matchedSg) {
              sgs = sgs.map(sg => sg.id === matchedSg.id ? { ...sg, cases: [...(sg.cases || []), newCaseObj] } : sg);
            } else {
              sgs = sgs.map((sg, idx) => idx === 0 ? { ...sg, cases: [...(sg.cases || []), newCaseObj] } : sg);
            }
          }
          return { ...ch, servantsGroups: sgs };
        });

        const res = await commitArchiveUpdate(
          { ...visit, churches: updatedChurches },
          { action: 'إضافة حالة في الأرشيف', details: `إضافة الحالة (${newCaseForm.name.trim()}) إلى زيارة (${visit.location || visit.date || visit.id}).` },
          `تم إضافة حالة "${newCaseForm.name.trim()}" بنجاح.`
        );
        if (res && res.ok) {
          setAddingCaseToChurch(null);
          setNewCaseForm({ name: '', nationalId: '', servantsNames: '', projectType: '', projectValue: '', installmentAmount: '', notes: '' });
        }
      };

      const handleSaveEditCase = async (updatedCase) => {
        if (!onUpdateVisit || !editingCaseInfo) return;
        const { churchId, groupId } = editingCaseInfo;
        const updatedChurches = (visit.churches || []).map(ch => ch.id === churchId ? {
          ...ch,
          servantsGroups: (ch.servantsGroups || []).map(sg => sg.id === groupId ? {
            ...sg,
            cases: (sg.cases || []).map(c => c.id === updatedCase.id ? updatedCase : c)
          } : sg)
        } : ch);
        const res = await commitArchiveUpdate(
          { ...visit, churches: updatedChurches },
          { action: 'تعديل حالة في الأرشيف', details: `تعديل بيانات الحالة (${updatedCase.caseName || updatedCase.name || 'حالة'}) في زيارة (${visit.location || visit.date || visit.id}).` },
          'تم حفظ تعديل بيانات الحالة بنجاح.'
        );
        if (res && res.ok) {
          setEditingCaseInfo(null);
        }
      };

      const handleDeleteCase = async (caseId, caseName, churchId, groupId) => {
        if (!confirm('\u0647\u0644 \u0623\u0646\u062a \u0645\u062a\u0623\u0643\u062f \u0645\u0646 \u062d\u063f\u0641 \u062d\u0627\u0644\u0629 "' + (caseName || '') + '"\u061f')) return;
        if (!onUpdateVisit) return;
        const updatedChurches = (visit.churches || []).map(ch => ch.id === churchId ? {
          ...ch,
          servantsGroups: (ch.servantsGroups || []).map(sg => sg.id === groupId ? {
            ...sg,
            cases: (sg.cases || []).filter(c => c.id !== caseId)
          } : sg)
        } : ch);
        await commitArchiveUpdate(
          { ...visit, churches: updatedChurches },
          { action: 'حذف حالة من الأرشيف', details: `حذف الحالة (${caseName || 'حالة'}) من زيارة (${visit.location || visit.date || visit.id}).` }
        );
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

      const handleSaveNewRegion = async ({ regionName, visitNumber }) => {
        if (!onUpdateVisit) return;
        const canonicalReg = typeof normalizeRegionName === 'function' ? normalizeRegionName(regionName) : regionName;
        const updatedVisit = {
          ...visit,
          regionVisitNumbers: {
            ...(visit.regionVisitNumbers || {}),
            [canonicalReg]: visitNumber || ''
          },
          updatedAt: Date.now()
        };
        const res = await commitArchiveUpdate(
          updatedVisit,
          { action: 'إضافة مركز في الأرشيف', details: `إضافة مركز (${canonicalReg}) في زيارة (${visit.location || visit.date || visit.id}).` },
          `تم إضافة مركز (${canonicalReg}) بنجاح!`
        );
        if (res && res.ok) {
          setExpandedRegions(prev => ({ ...prev, [canonicalReg]: true }));
          setAddingRegionModal(false);
        }
      };

      const handleAddGroupToChurch = async (churchId) => {
        if (!onUpdateVisit || isReadOnly) return;
        const newGroup = {
          id: typeof uuidv4 === 'function' ? uuidv4() : Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
          servantsNames: '',
          cases: []
        };
        const updatedChurches = (visit.churches || []).map(ch => {
          if (ch.id === churchId) {
            return {
              ...ch,
              servantsGroups: [...(ch.servantsGroups || []), newGroup]
            };
          }
          return ch;
        });
        const res = await commitArchiveUpdate(
          { ...visit, churches: updatedChurches, updatedAt: Date.now() },
          null,
          'تم إضافة مجموعة خدام جديدة! يمكنك كتابة أسماء الخدام الآن.'
        );
        if (res && res.ok) {
          setEditingGroupId(newGroup.id);
          setEditingGroupChurchId(churchId);
          setServantNameInput('');
        }
      };

      const handleSaveServantsNames = async (churchId, groupId, newNames) => {
        if (!onUpdateVisit || isReadOnly) return;
        const updatedChurches = (visit.churches || []).map(ch => {
          if (ch.id === churchId) {
            return {
              ...ch,
              servantsGroups: (ch.servantsGroups || []).map(sg => {
                if (sg.id === groupId) {
                  return { ...sg, servantsNames: (newNames || '').trim() };
                }
                return sg;
              })
            };
          }
          return ch;
        });
        const res = await commitArchiveUpdate(
          { ...visit, churches: updatedChurches, updatedAt: Date.now() },
          null,
          'تم حفظ أسماء الخدام بنجاح!'
        );
        if (res && res.ok) {
          setEditingGroupId(null);
          setEditingGroupChurchId(null);
        }
      };

      const handleDeleteServantsGroup = async (churchId, groupId) => {
        if (!onUpdateVisit || isReadOnly) return;
        const updatedChurches = (visit.churches || []).map(ch => {
          if (ch.id === churchId) {
            return {
              ...ch,
              servantsGroups: (ch.servantsGroups || []).filter(sg => sg.id !== groupId)
            };
          }
          return ch;
        });
        await commitArchiveUpdate(
          { ...visit, churches: updatedChurches, updatedAt: Date.now() },
          null,
          'تم حذف مجموعة الخدام.'
        );
      };

      const handleSaveNewChurch = async ({ regionName, villageName, churchName }) => {
        if (!onUpdateVisit) return;
        const newChurch = {
          id: uuidv4(),
          regionName: regionName || 'منطقة غير محددة',
          villageName: villageName || '',
          churchName: churchName || 'كنيسة عامة',
          servantsGroups: [{ id: uuidv4(), servantsNames: '', cases: [] }]
        };
        const updatedVisit = {
          ...visit,
          churches: [newChurch, ...(visit.churches || [])],
          updatedAt: Date.now()
        };
        const res = await commitArchiveUpdate(
          updatedVisit,
          { action: 'إضافة كنيسة في الأرشيف', details: `إضافة كنيسة (${newChurch.churchName}) في زيارة (${visit.location || visit.date || visit.id}).` },
          `تم إضافة كنيسة (${newChurch.churchName}) بنجاح!`
        );
        if (res && res.ok) {
          setExpandedChurches(prev => ({ ...prev, [newChurch.id]: true }));
          setExpandedRegions(prev => ({ ...prev, [newChurch.regionName]: true }));
          setAddingChurchModal(null);
        }
      };

      const handleSaveEditChurch = async (churchId, newChurchName, newRegionName, newVillageName) => {
        if (!onUpdateVisit) return;
        const canonicalReg = typeof normalizeRegionName === 'function' ? normalizeRegionName(newRegionName) : (newRegionName.trim() || '');
        const updatedChurches = (visit.churches || []).map(ch => ch.id === churchId ? {
          ...ch,
          churchName: newChurchName.trim() || ch.churchName,
          regionName: canonicalReg || ch.regionName,
          villageName: newVillageName.trim() || ch.villageName
        } : ch);
        const res = await commitArchiveUpdate(
          { ...visit, churches: updatedChurches },
          { action: 'تعديل بيانات كنيسة في الأرشيف', details: `تعديل كنيسة (${newChurchName.trim()}) في زيارة (${visit.location || visit.date || visit.id}).` }
        );
        if (res && res.ok) {
          setEditingChurchInfo(null);
        }
      };

      const handleRenameRegion = async (oldName, newName, visitNumber) => {
        const trimmed = (newName || '').trim();
        if (!trimmed) {
          setRenamingRegion(null);
          return;
        }
        const canonicalNew = typeof normalizeRegionName === 'function' ? normalizeRegionName(trimmed) : trimmed;
        const vNumStr = visitNumber !== undefined && visitNumber !== null ? String(visitNumber).trim() : '';
        const updatedChurches = (visit.churches || []).map(ch => {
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
          ...(visit.regionVisitNumbers || {}),
          [canonicalNew]: vNumStr
        };
        if (oldName !== canonicalNew && visit.regionVisitNumbers) {
          delete updatedRegionVisitNumbers[oldName];
        }
        const updatedVisit = {
          ...visit,
          regionVisitNumbers: updatedRegionVisitNumbers,
          churches: updatedChurches,
          updatedAt: Date.now()
        };
        const res = await commitArchiveUpdate(
          updatedVisit,
          { action: 'تعديل اسم مركز في الأرشيف', details: `تعديل اسم المركز من (${oldName}) إلى (${canonicalNew}) في زيارة (${visit.location || visit.date || visit.id}).` },
          `تم حفظ ودمج بيانات المركز بنجاح!`
        );
        if (res && res.ok) {
          setRenamingRegion(null);
        }
      };

      const handleDeleteChurch = async (churchId, churchName, e) => {
        if (e) e.stopPropagation();
        if (!confirm('\u0647\u0644 \u0623\u0646\u062a \u0645\u062a\u0623\u0643\u062f \u0645\u0646 \u062d\u063f\u0641 \u0643\u0646\u064a\u0633\u0629 "' + (churchName || '') + '" \u0648\u062c\u0645\u064a\u0639 \u062d\u0627\u0644\u0627\u062a\u0647\u0627 \u0646\u0647\u0627\u0626\u064a\u0627\u064b\u061f')) return;
        if (!onUpdateVisit) return;
        const updatedChurches = (visit.churches || []).filter(ch => ch.id !== churchId);
        await commitArchiveUpdate(
          { ...visit, churches: updatedChurches },
          { action: 'حذف كنيسة من الأرشيف', details: `حذف كنيسة (${churchName || 'كنيسة'}) من زيارة (${visit.location || visit.date || visit.id}).` }
        );
      };

      const handleSaveExecutionCase = async (updatedCase) => {
        if (!onUpdateVisit || !executingCaseInfo) return;
        const { churchId, groupId } = executingCaseInfo;
        const updatedChurches = (visit.churches || []).map(ch => ch.id === churchId ? {
          ...ch,
          servantsGroups: (ch.servantsGroups || []).map(sg => sg.id === groupId ? {
            ...sg,
            cases: (sg.cases || []).map(c => c.id === updatedCase.id ? updatedCase : c)
          } : sg)
        } : ch);
        const nextVisit = { ...visit, churches: updatedChurches };
        const res = await commitArchiveUpdate(
          nextVisit,
          { action: 'تحديث تنفيذ حالة في الأرشيف', details: `تحديث بيانات تنفيذ الحالة (${updatedCase.caseName || updatedCase.name || 'حالة'}) في زيارة (${visit.location || visit.date || visit.id}).` }
        );
        if (res && res.ok) {
          setExecutingCaseInfo(null);
        }
      };

      const toggleSelectCase = (caseId) => {
        setSelectedCaseIds(prev => {
          const next = new Set(prev);
          if (next.has(caseId)) next.delete(caseId);
          else next.add(caseId);
          return next;
        });
      };

      const toggleSelectChurchCases = (church, shouldSelect) => {
        setSelectedCaseIds(prev => {
          const next = new Set(prev);
          (church.servantsGroups || []).forEach(sg => {
            (sg.cases || []).forEach(c => {
              if (shouldSelect) next.add(c.id);
              else next.delete(c.id);
            });
          });
          return next;
        });
      };

      const handleConfirmTransfer = async (caseIds, targetConfig) => {
        if (!onUpdateVisit) return false;
        const res = transferCasesWithinVisit(visit, caseIds, targetConfig);
        if (!res.changed) return false;
        const previewNames = res.movedNames.slice(0, 3).join('، ') + (res.movedNames.length > 3 ? ` و${res.movedNames.length - 3} آخرين` : '');
        const saveRes = await commitArchiveUpdate(
          res.updatedVisit,
          {
            action: 'نقل حالات بين الكنائس',
            details: `نقل (${res.movedCount}) حالة (${previewNames}) من (${res.sourceChurches.join('، ')}) إلى (${res.targetChurchName}) في زيارة (${visit.location || visit.date || visit.id}).`
          },
          `تم نقل (${formatNumber(res.movedCount)}) حالة إلى (${res.targetChurchName}) بنجاح!`
        );
        if (saveRes && saveRes.ok) {
          setSelectedCaseIds(new Set());
          setIsSelectionMode(false);
          return true;
        }
        return false;
      };

      const handleApplyExcelUpdates = async (selectedMatches, execDate) => {
        if (!onUpdateVisit) return;
        const updatedChurches = (visit.churches || []).map(ch => ({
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
        const nextVisit = { ...visit, churches: updatedChurches };
        const res = await commitArchiveUpdate(
          nextVisit,
          { action: 'اعتماد تنفيذ من الإكسيل في الأرشيف', details: `تحديث وتأكيد تنفيذ (${selectedMatches.length}) حالة في زيارة (${visit.location || visit.date || visit.id}).` },
          `تم بنجاح تحديث وتأكيد تنفيذ ${selectedMatches.length} حالة في هذه الزيارة!`
        );
        if (res && res.ok) {
          setShowImportModal(false);
        }
      };

      return (
         <div className="animate-fade-in pb-10">
            <button onClick={onBack} className="flex items-center gap-1 text-sm font-medium text-gray-500 hover:text-[#002f6c] mb-6 transition-colors">
               <ChevronRight size={18} /> العودة للسجل
            </button>
            
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
               <div>
                  <h2 className="text-2xl font-bold text-[#002f6c]">{visit.location || 'زيارة بدون اسم'}</h2>
                  <p className="text-gray-500 text-sm mt-1 flex items-center gap-1"><Calendar size={14}/> {visit.date}</p>
               </div>
               <div className="flex flex-wrap gap-2 w-full md:w-auto">
                  {onEditVisitSchedule && !isReadOnly && (
                     <button
                        type="button"
                        onClick={() => onEditVisitSchedule(visit)}
                        className="flex-1 md:flex-none flex items-center justify-center gap-1.5 bg-amber-600 text-white hover:bg-amber-700 px-4 py-2 rounded-xl shadow-xs transition-colors font-bold text-xs"
                        title="تعديل اسم وتاريخ النزلة ومواعيد استحقاق الأقساط"
                     >
                        <Calendar size={14} /> <span>تعديل الاسم وموعد الأقساط</span>
                     </button>
                  )}
                  {onEditVisit && !isReadOnly && (
                     <button
                        type="button"
                        onClick={onEditVisit}
                        className="flex-1 md:flex-none flex items-center justify-center gap-1.5 bg-[#002f6c] text-white hover:bg-[#001f4c] px-4 py-2 rounded-xl shadow-xs transition-colors font-bold text-xs"
                        title="فتح الزيارة في استمارة التسجيل الكاملة لإضافة كنائس ومجموعات ومطابقة كشف التنفيذ"
                     >
                        <Edit2 size={14} /> <span>فتح الزيارة للتعديل الكامل</span>
                     </button>
                  )}
                  {!isReadOnly && (
                     <button onClick={() => setShowImportModal(true)} className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-emerald-600 text-white hover:bg-emerald-700 px-5 py-2 rounded-md shadow transition-colors font-medium text-sm">
                        <Upload size={18} /> استيراد كشف التنفيذ
                     </button>
                  )}
                  <button onClick={() => onExport(visit)} className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-[#d4af37] text-white hover:bg-[#c49b27] px-5 py-2 rounded-md shadow transition-colors font-medium text-sm">
                     <Download size={18} /> تصدير الزيارة
                  </button>
               </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
               <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm text-center">
                  <div className="text-xs text-gray-500 mb-1">إجمالي الحالات</div>
                  <div className="text-xl font-bold text-[#002f6c] font-sans">
                    {formatNumber(totalCases)}
                    {cancelledCases > 0 && (
                      <span className="text-[11px] font-bold text-rose-600 mr-1">(+ {formatNumber(cancelledCases)} ملغي)</span>
                    )}
                  </div>
               </div>
               <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm text-center">
                  <div className="text-xs text-gray-500 mb-1">عدد الكنائس</div>
                  <div className="text-xl font-bold text-[#002f6c] font-sans">{formatNumber(churchesCount)}</div>
               </div>
               <div className="bg-amber-50 p-4 rounded-xl border border-amber-200 shadow-sm text-center">
                  <div className="text-xs text-amber-800 mb-1">الموافقة المبدئية</div>
                  <div className="text-xl font-bold text-amber-700 font-sans">{formatNumber(totalApprovedValue)} <span className="text-xs font-normal">ج.م</span></div>
               </div>
               <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-200 shadow-sm text-center">
                  <div className="text-xs text-emerald-800 mb-1">المنفذ فعلياً ({formatNumber(executedCasesCount)})</div>
                  <div className="text-xl font-bold text-emerald-700 font-sans">{formatNumber(totalExecutedValue)} <span className="text-xs font-normal">ج.م</span></div>
               </div>
               <div className="bg-[#fff9e6] p-4 rounded-xl border border-[#f0e0a8] shadow-sm text-center col-span-2 md:col-span-1">
                  <div className="text-xs text-[#8a7222] mb-1">إجمالي الأقساط</div>
                  <div className="text-xl font-bold text-[#8a7222] font-sans">{formatNumber(totalInst)} <span className="text-xs font-normal">ج.م</span></div>
               </div>
            </div>

            {/* STATUS NAVIGATION TABS */}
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
                   {formatNumber(statusCounts.all)}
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
                   {formatNumber(statusCounts.initial)}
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
                   {formatNumber(statusCounts.executed)}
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
                   {formatNumber(statusCounts.cancelled)}
                 </span>
               </button>
            </div>
            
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
             
             <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
                <div>
                   <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                     <span>🏛️</span> <span>تفاصيل المراكز والحالات</span>
                   </h3>
                   <p className="text-xs text-gray-500 mt-0.5">قائمة المراكز والكنائس ومجموعات الخدام المسجلة</p>
                </div>
                {!isReadOnly && (
                   <div className="flex flex-wrap items-center gap-2">
                     {(visit.churches || []).length > 0 && (
                       <button
                         type="button"
                         onClick={() => {
                           setIsSelectionMode(prev => {
                             if (prev) setSelectedCaseIds(new Set());
                             return !prev;
                           });
                         }}
                         className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl shadow-sm transition-colors font-bold text-xs sm:text-sm border ${
                           isSelectionMode
                             ? 'bg-indigo-700 text-white border-indigo-700 hover:bg-indigo-800'
                             : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                         }`}
                         title="تحديد عدة حالات ونقلها معاً إلى كنيسة أخرى"
                       >
                         <ArrowRightLeft size={16} />
                         <span>{isSelectionMode ? 'إنهاء وضع التحديد' : 'تحديد ونقل'}</span>
                       </button>
                     )}
                     <button
                       type="button"
                       onClick={() => setAddingRegionModal(true)}
                       className="flex items-center gap-1.5 bg-[#002f6c] hover:bg-[#001f4c] text-white px-4 py-2.5 rounded-xl shadow-sm transition-colors font-bold text-xs sm:text-sm"
                       title="إضافة مركز أو منطقة جديدة لهذه الزيارة"
                     >
                       <Plus size={16} /> <span>🏛️ إضافة مركز جديد</span>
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
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
               {(visit.churches||[]).length === 0 && (!visit.regionVisitNumbers || Object.keys(visit.regionVisitNumbers).length === 0) ? (
                  <div className="p-8 text-center bg-white rounded-xl">
                    <p className="text-gray-500 font-medium mb-3">لا توجد مراكز أو كنائس مضافة في هذه الزيارة بعد.</p>
                    {!isReadOnly && (
                      <div className="flex justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAddingRegionModal(true)}
                          className="px-4 py-2 bg-[#002f6c] text-white hover:bg-[#001f4c] rounded-xl text-xs font-bold shadow-sm inline-flex items-center gap-1.5"
                        >
                          <Plus size={15} /> <span>🏛️ إضافة أول مركز للزيارة</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddingChurchModal({ defaultRegion: '' })}
                          className="px-4 py-2 bg-emerald-700 text-white hover:bg-emerald-800 rounded-xl text-xs font-bold shadow-sm inline-flex items-center gap-1.5"
                        >
                          <Plus size={15} /> <span>⛪ إضافة أول كنيسة</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : null}
               {(() => {
                  if (filteredChurches.length === 0 && (filterStatus !== 'all' || filterRegion || filterChurch || filterServant || filterProject || filterCase || searchQuery)) {
                      return (
                          <div className="p-8 text-center bg-white rounded-xl">
                             <Search size={32} className="mx-auto text-gray-200 mb-2" />
                             <p className="text-gray-500 font-medium">لا توجد نتائج مطابقة للبحث</p>
                          </div>
                      );
                  }
                  
                  const groupedByRegion = filteredChurches.reduce((acc, ch) => {
                    const r = (typeof normalizeRegionName === 'function' ? normalizeRegionName(ch.regionName) : ch.regionName) || 'منطقة غير محددة';
                    if(!acc[r]) acc[r] = [];
                    acc[r].push(ch);
                    return acc;
                }, {});

                if (visit && visit.regionVisitNumbers) {
                  Object.keys(visit.regionVisitNumbers).forEach(reg => {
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
                    
                    const regionVisitNum = (visit.regionVisitNumbers && visit.regionVisitNumbers[regionName]) || churchesInRegion.find(c => c.regionVisitNumber)?.regionVisitNumber || '';
                    return (
                        <div key={regionName} className="bg-white border-b-4 border-gray-200 last:border-0">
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
                                        className="px-3 py-1 rounded-lg bg-[#002f6c] hover:bg-[#001f4c] text-white text-xs font-bold shadow-xs transition-colors inline-flex items-center gap-1.5 shrink-0"
                                        title={`إضافة كنيسة جديدة تابعة لمركز ${regionName}`}
                                      >
                                        <Plus size={13} />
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
                                <div className="bg-gray-50/50">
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
                                    ) : churchesInRegion.map(ch => (
                                        <div key={ch.id} className="border-b border-gray-200 last:border-0">
                                           <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => toggleChurch(ch.id)}>
                                              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                                                 <div className="flex items-center gap-2">
                                                    <div className="text-gray-500">
                                                       {(expandedChurches[ch.id] !== undefined ? expandedChurches[ch.id] : Boolean(searchQuery)) ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                                                    </div>
                                                    <h4 className="font-bold text-[#002f6c]">{ch.churchName} <span className="text-sm font-normal text-gray-500">({ch.regionName} - {ch.villageName})</span></h4>
                                                     {!isReadOnly && (
                                                       <div className="flex items-center gap-1 mr-2" onClick={e => e.stopPropagation()}>
                                                         <button
                                                           type="button"
                                                           onClick={(e) => handleEditChurch(ch, e)}
                                                           className="p-1 text-blue-600 hover:bg-blue-100 rounded-md transition-colors"
                                                           title={'\u062a\u0639\u062f\u064a\u0644 \u0627\u0633\u0645 \u0627\u0644\u0643\u0646\u064a\u0633\u0629 \u0648\u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a'}
                                                         >
                                                           <Edit2 size={15} />
                                                         </button>
                                                         <button
                                                           type="button"
                                                           onClick={(e) => handleDeleteChurch(ch.id, ch.churchName, e)}
                                                           className="p-1 text-red-500 hover:bg-red-100 rounded-md transition-colors"
                                                           title={'\u062d\u063f\u0641 \u0627\u0644\u0643\u0646\u064a\u0633\u0629 \u0628\u0627\u0644\u0643\u0627\u0645\u0644'}
                                                         >
                                                           <Trash2 size={15} />
                                                         </button>
                                                       </div>
                                                     )}
                                                 </div>
                                                 {(() => {
                              const stats = getChurchStats(ch);
                              return (
                                <div className="flex flex-wrap gap-2 items-center">
                                   <span className="bg-white text-blue-600 border border-blue-200 px-2 py-0.5 rounded-full text-xs font-bold shadow-sm whitespace-nowrap">
                                      👥 <span className="font-sans">{formatNumber(stats.totalGroups)}</span> مجموعة
                                   </span>
                                   <span className="bg-white text-[#d4af37] border border-[#d4af37]/30 px-2 py-0.5 rounded-full text-xs font-bold shadow-sm whitespace-nowrap">
                                      📊 <span className="font-sans">{formatNumber(stats.totalCases)}</span> مشاريع
                                      {stats.cancelledCases > 0 && (
                                        <span className="text-rose-600 font-sans mr-1">(+ {formatNumber(stats.cancelledCases)} ملغي)</span>
                                      )}
                                   </span>
                                   <span className="bg-white text-green-700 border border-green-200 px-2 py-0.5 rounded-full text-xs font-bold shadow-sm whitespace-nowrap">
                                      💰 <span className="font-sans">{formatNumber(stats.totalValue)}</span> ج.م
                                   </span>
                                   <span className="bg-white text-[#8a7222] border border-[#f0e0a8] px-2 py-0.5 rounded-full text-xs font-bold shadow-sm whitespace-nowrap hidden sm:inline-block">
                                      💸 <span className="font-sans">{formatNumber(stats.totalInst)}</span> ج.م
                                   </span>
                                </div>
                              );
                            })()}
                         </div>
                      </div>
                      {(expandedChurches[ch.id] !== undefined ? expandedChurches[ch.id] : Boolean(searchQuery)) && (
                        <div>
                                            
                          {/* Servants Groups Header Bar */}
                          <div className="bg-blue-50/70 p-3 border-b border-blue-200/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-[#002f6c] flex items-center gap-1">
                                <span>👥</span> <span>مجموعات الخدام:</span>
                              </span>
                              {(ch.servantsGroups || []).map((sg, sIdx) => (
                                <div key={sg.id} className="inline-flex items-center gap-1.5 bg-white border border-blue-200 px-2.5 py-1 rounded-lg text-xs font-bold text-gray-800 shadow-2xs">
                                  {editingGroupId === sg.id ? (
                                    <div className="inline-flex items-center gap-1">
                                      <input
                                        type="text"
                                        value={servantNameInput}
                                        onChange={(e) => setServantNameInput(e.target.value)}
                                        placeholder="أسماء الخدام (مثال: نادر + عادل)"
                                        className="text-xs p-1 border border-blue-400 rounded-md outline-none focus:ring-1 focus:ring-[#002f6c] w-36"
                                        autoFocus
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleSaveServantsNames(ch.id, sg.id, servantNameInput)}
                                        className="px-2 py-0.5 bg-[#002f6c] text-white rounded text-[11px] font-bold hover:bg-[#001f4c]"
                                      >
                                        حفظ
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingGroupId(null)}
                                        className="px-1 text-gray-400 hover:text-gray-600 text-xs"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  ) : (
                                    <>
                                      <span className="text-[#002f6c]">{sg.servantsNames || `مجموعة ${sIdx + 1} (غير محددة)`}</span>
                                      <span className="text-[10px] text-gray-500 font-sans">({formatNumber((sg.cases || []).length)} حالة)</span>
                                      {!isReadOnly && (
                                        <button
                                          type="button"
                                          onClick={() => { setEditingGroupId(sg.id); setEditingGroupChurchId(ch.id); setServantNameInput(sg.servantsNames || ''); }}
                                          className="text-blue-600 hover:text-blue-900 p-0.5 hover:bg-blue-50 rounded"
                                          title="تعديل أسماء الخدام لهذه المجموعة"
                                        >
                                          <Edit2 size={12} />
                                        </button>
                                      )}
                                      {!isReadOnly && (sg.cases || []).length === 0 && (ch.servantsGroups || []).length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteServantsGroup(ch.id, sg.id)}
                                          className="text-red-500 hover:text-red-700 p-0.5 hover:bg-red-50 rounded"
                                          title="حذف هذه المجموعة الفارغة"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>
                              ))}
                            </div>
                            {!isReadOnly && (
                              <button
                                type="button"
                                onClick={() => handleAddGroupToChurch(ch.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#002f6c] hover:text-[#001f4c] bg-white hover:bg-blue-100 border border-blue-300 px-2 py-1 rounded-lg transition-colors"
                              >
                                <Plus size={12} /> <span>إضافة خدام آخرين</span>
                              </button>
                            )}
                          </div>

                          {/* Empty cases check */}
                          {((ch.servantsGroups || []).reduce((sum, g) => sum + (g.cases || []).length, 0) === 0) ? (
                            <div className="p-8 text-center bg-white border-b border-gray-100">
                              <p className="text-gray-500 font-medium text-xs mb-3">لا توجد حالات مسجلة في كنيسة ({ch.churchName}) بعد.</p>
                              {!isReadOnly && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const firstSg = (ch.servantsGroups || [])[0];
                                    setAddingCaseToChurch({
                                      churchId: ch.id,
                                      churchName: ch.churchName,
                                      servantName: firstSg ? firstSg.servantsNames : ''
                                    });
                                  }}
                                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-xs inline-flex items-center gap-1.5 transition-all"
                                >
                                  <Plus size={14} /> <span>إضافة أول حالة لهذه الكنيسة</span>
                                </button>
                              )}
                            </div>
                          ) : null}

{/* Desktop Table View */}
                      <div className="hidden md:block p-0 overflow-x-auto">
                         <table className="w-full text-sm text-right">
                            <thead className="bg-[#002f6c] text-white text-xs uppercase">
                               <tr>
                                  {isSelectionMode && (() => {
                                    const chCaseIds = (ch.servantsGroups || []).flatMap(sg => (sg.cases || []).map(c => c.id));
                                    const allChSelected = chCaseIds.length > 0 && chCaseIds.every(id => selectedCaseIds.has(id));
                                    return (
                                      <th className="px-2 py-2.5 text-center w-10">
                                        <input
                                          type="checkbox"
                                          checked={allChSelected}
                                          onChange={() => toggleSelectChurchCases(ch, !allChSelected)}
                                          className="rounded border-white/60 text-indigo-600 focus:ring-0 cursor-pointer"
                                          title="تحديد كل حالات هذه الكنيسة"
                                        />
                                      </th>
                                    );
                                  })()}
                                  <th className="px-3 py-2.5 text-center w-12">#</th>
                                  <th className="px-3 py-2.5 min-w-[120px]">الخدام</th>
                                  <th className="px-3 py-2.5 min-w-[130px]">اسم الحالة</th>
                                  <th className="px-3 py-2.5 text-center min-w-[110px]">حالة المشروع</th>
                                  <th className="px-3 py-2.5 min-w-[110px]">نوع المشروع</th>
                                  <th className="px-3 py-2.5 text-center min-w-[100px]">القيمة (ج.م)</th>
                                  <th className="px-3 py-2.5 text-center min-w-[100px]">القسط (ج.م)</th>
                                  <th className="px-3 py-2.5 min-w-[130px]">ملاحظات</th>
                                  <th className="px-3 py-2.5 text-center w-24">إجراءات</th>
                               </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 bg-white">
                               {(ch.servantsGroups||[]).map(sg => (
                                  (sg.cases||[]).map(c => {
                                     const isExec = c.status === 'executed';
                                     const isCancelled = c.status === 'cancelled';
                                     const hasValDiff = isExec && c.executedProjectValue && c.executedProjectValue !== c.projectValue;
                                     const hasInstDiff = isExec && c.executedInstallmentAmount && c.executedInstallmentAmount !== c.installmentAmount;
                                     const hasTypeDiff = isExec && c.executedProjectType && c.executedProjectType !== c.projectType;

                                     const isChecked = isSelectionMode && selectedCaseIds.has(c.id);

                                     return (
                                     <tr key={c.id} className={isChecked ? "bg-indigo-50/80 transition-colors" : (isCancelled ? "bg-rose-50/30 opacity-75 hover:bg-rose-50/50 transition-colors" : "hover:bg-blue-50/50 transition-colors")}>
                                        {isSelectionMode && (
                                          <td className="px-2 py-3 text-center">
                                            <input
                                              type="checkbox"
                                              checked={isChecked}
                                              onChange={() => toggleSelectCase(c.id)}
                                              className="rounded border-gray-300 text-indigo-700 focus:ring-indigo-500 cursor-pointer w-4 h-4"
                                            />
                                          </td>
                                        )}
                                        <td className="px-3 py-3 text-center font-sans text-gray-500 font-bold">{formatNumber(serialMap[c.id])}</td>
                                        <td className="px-3 py-3 text-gray-600 truncate max-w-[120px]" title={sg.servantsNames}>{sg.servantsNames || '-'}</td>
                                        <td className="px-3 py-3 font-medium text-gray-900">
                                          <div>{c.name}</div>
                                          {isExec && c.executionDate && (
                                            <div className="text-[10px] text-emerald-700 font-sans mt-0.5">منفذ في: {c.executionDate}</div>
                                          )}
                                        </td>
                                        <td className="px-3 py-3 text-center">
                                          <StatusBadge status={c.status || 'initial'} onClick={!isReadOnly ? () => setExecutingCaseInfo({ caseObj: c, churchId: ch.id, groupId: sg.id, churchName: ch.churchName }) : null} />
                                        </td>
                                        <td className="px-3 py-3 text-gray-600">
                                          {hasTypeDiff ? (
                                            <div>
                                              <span className="font-bold text-emerald-800">{c.executedProjectType}</span>
                                              <span className="block text-[11px] text-gray-400 line-through">{c.projectType}</span>
                                            </div>
                                          ) : (
                                            c.executedProjectType || c.projectType
                                          )}
                                        </td>
                                        <td className="px-3 py-3 text-center font-sans">
                                          {hasValDiff ? (
                                            <div>
                                              <span className="font-bold text-emerald-700">{formatNumber(c.executedProjectValue)}</span>
                                              <span className="block text-[11px] text-gray-400 line-through">{formatNumber(c.projectValue)}</span>
                                            </div>
                                          ) : (
                                            <span className={isCancelled ? "font-semibold text-gray-400 line-through" : "font-semibold text-[#002f6c]"}>{formatNumber(c.executedProjectValue || c.projectValue)}</span>
                                          )}
                                        </td>
                                        <td className="px-3 py-3 text-center font-sans">
                                          {hasInstDiff ? (
                                            <div>
                                              <span className="font-bold text-emerald-700">{formatNumber(c.executedInstallmentAmount)}</span>
                                              <span className="block text-[11px] text-gray-400 line-through">{formatNumber(c.installmentAmount)}</span>
                                            </div>
                                          ) : (
                                            <span className={isCancelled ? "font-semibold text-gray-400 line-through" : "font-semibold text-green-700"}>{formatNumber(c.executedInstallmentAmount || c.installmentAmount)}</span>
                                          )}
                                        </td>
                                        <td className="px-3 py-3 text-gray-500 text-xs">
                                          <div>{c.notes || '-'}</div>
                                          {c.executionNotes && (
                                            <div className="text-[11px] text-emerald-800 bg-emerald-50 rounded p-1 mt-1 border border-emerald-100">
                                              تنفيذ: {c.executionNotes}
                                            </div>
                                          )}
                                        </td>
                                        <td className="px-3 py-3 text-center">
                                           {!isReadOnly && (
                                             <div className="flex items-center justify-center gap-1">
                                               <button 
                                                 onClick={() => setExecutingCaseInfo({ caseObj: c, churchId: ch.id, groupId: sg.id, churchName: ch.churchName })}
                                                 className={`px-2 py-1 rounded text-xs font-bold transition-colors flex items-center gap-1 ${
                                                   isExec 
                                                     ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' 
                                                     : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                                                 }`}
                                                 title={'\u062a\u0639\u062f\u064a\u0644 \u0627\u0644\u062a\u0646\u0641\u064a\u0630 \u0648\u0627\u0644\u062d\u0627\u0644\u0629'}
                                               >
                                                 <Zap size={13} />
                                                 <span>{isExec ? '\u0627\u0644\u0645\u0646\u0641\u0630' : '\u062a\u0646\u0641\u064a\u0630'}</span>
                                               </button>
                                               <button
                                                 type="button"
                                                 onClick={() => handleEditCase(c, ch.id, sg.id)}
                                                 className="p-1 rounded text-blue-600 hover:bg-blue-50 transition-colors"
                                                 title={'\u062a\u0639\u062f\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u062d\u0627\u0644\u0629'}
                                               >
                                                 <Edit2 size={14} />
                                               </button>
                                               <button
                                                 type="button"
                                                 onClick={() => setTransferModalIds([c.id])}
                                                 className="p-1 rounded text-indigo-600 hover:bg-indigo-50 transition-colors"
                                                 title="نقل الحالة لكنيسة أخرى"
                                               >
                                                 <ArrowRightLeft size={14} />
                                               </button>
                                               <button
                                                 type="button"
                                                 onClick={() => handleDeleteCase(c.id, c.name, ch.id, sg.id)}
                                                 className="p-1 rounded text-red-500 hover:bg-red-50 transition-colors"
                                                 title={'\u062d\u063f\u0641 \u0627\u0644\u062d\u0627\u0644\u0629'}
                                               >
                                                 <Trash2 size={14} />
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
                        {(ch.servantsGroups||[]).map(sg => (
                          (sg.cases||[]).map(c => {
                            const isExec = c.status === 'executed';
                            const isCancelled = c.status === 'cancelled';
                            const hasValDiff = isExec && c.executedProjectValue && c.executedProjectValue !== c.projectValue;
                            const hasInstDiff = isExec && c.executedInstallmentAmount && c.executedInstallmentAmount !== c.installmentAmount;
                            const hasTypeDiff = isExec && c.executedProjectType && c.executedProjectType !== c.projectType;

                            const isChecked = isSelectionMode && selectedCaseIds.has(c.id);
                            return (
                              <div key={c.id} className={isChecked ? "bg-indigo-50/70 rounded-2xl p-4 border-2 border-indigo-400 shadow-sm space-y-3" : (isCancelled ? "bg-rose-50/40 opacity-80 rounded-2xl p-4 border border-rose-200 shadow-sm space-y-3" : "bg-white rounded-2xl p-4 border border-gray-200 shadow-sm space-y-3")}>
                                <div className="flex justify-between items-start gap-2">
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      {isSelectionMode && (
                                        <input
                                          type="checkbox"
                                          checked={isChecked}
                                          onChange={() => toggleSelectCase(c.id)}
                                          className="rounded border-gray-300 text-indigo-700 focus:ring-indigo-500 cursor-pointer w-4 h-4 ml-1"
                                        />
                                      )}
                                      <span className="text-[10px] font-bold font-sans bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">#{formatNumber(serialMap[c.id])}</span>
                                      <span className="font-bold text-sm text-gray-900">{c.name}</span>
                                    </div>
                                    <div className="text-[11px] text-gray-500 mt-1">الخدام: {sg.servantsNames || '-'}</div>
                                  </div>
                                  <StatusBadge status={c.status || 'initial'} onClick={!isReadOnly ? () => setExecutingCaseInfo({ caseObj: c, churchId: ch.id, groupId: sg.id, churchName: ch.churchName }) : null} />
                                </div>

                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="bg-blue-50 text-[#002f6c] border border-blue-200 px-2 py-0.5 rounded-md font-medium text-[11px]">
                                    🏷️ {hasTypeDiff ? `${c.executedProjectType} (${c.projectType})` : (c.executedProjectType || c.projectType)}
                                  </span>
                                  {isExec && c.executionDate && (
                                    <span className="text-[10px] text-emerald-700 font-sans bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                                      منفذ: {c.executionDate}
                                    </span>
                                  )}
                                </div>

                                <div className="grid grid-cols-2 gap-2 text-center bg-gray-50 p-2.5 rounded-xl border border-gray-100 text-xs">
                                  <div>
                                    <div className="text-[10px] text-gray-500">القيمة المنفذة</div>
                                    <div className={`font-bold font-sans mt-0.5 ${isCancelled ? 'text-gray-400 line-through' : 'text-emerald-700'}`}>
                                      {formatNumber(c.executedProjectValue || c.projectValue)} ج.م
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[10px] text-gray-500">القسط الشهري</div>
                                    <div className={`font-bold font-sans mt-0.5 ${isCancelled ? 'text-gray-400 line-through' : 'text-amber-800'}`}>
                                      {formatNumber(c.executedInstallmentAmount || c.installmentAmount)} ج.م
                                    </div>
                                  </div>
                                </div>

                                {c.executionNotes && (
                                  <div className="text-[11px] text-emerald-800 bg-emerald-50 rounded-lg p-2 border border-emerald-100">
                                    ملاحظات: {c.executionNotes}
                                  </div>
                                )}

                                                                 {!isReadOnly && (
                                   <div className="flex items-center gap-2 pt-1">
                                     <button
                                       type="button"
                                       onClick={() => setExecutingCaseInfo({ caseObj: c, churchId: ch.id, groupId: sg.id, churchName: ch.churchName })}
                                       className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5 ${
                                         isExec 
                                           ? 'bg-emerald-600 hover:bg-emerald-700 text-white' 
                                           : 'bg-gradient-to-r from-[#002f6c] to-[#001f4c] text-white hover:opacity-95'
                                       }`}
                                     >
                                       <Zap size={14} />
                                       <span>{isExec ? '\u062a\u0639\u062f\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u062a\u0646\u0641\u064a\u0630' : '\u062a\u0633\u062c\u064a\u0644 \u062a\u0646\u0641\u064a\u0630 \u0627\u0644\u0645\u0634\u0631\u0648\u0639'}</span>
                                     </button>
                                     <button
                                       type="button"
                                       onClick={() => handleEditCase(c, ch.id, sg.id)}
                                       className="p-2 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors"
                                       title={'\u062a\u0639\u062f\u064a\u0644 \u0627\u0644\u062d\u0627\u0644\u0629'}
                                     >
                                       <Edit2 size={16} />
                                     </button>
                                     <button
                                       type="button"
                                       onClick={() => setTransferModalIds([c.id])}
                                       className="p-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors"
                                       title="نقل الحالة لكنيسة أخرى"
                                     >
                                       <ArrowRightLeft size={16} />
                                     </button>
                                     <button
                                       type="button"
                                       onClick={() => handleDeleteCase(c.id, c.name, ch.id, sg.id)}
                                       className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 transition-colors"
                                       title={'\u062d\u063f\u0641 \u0627\u0644\u062d\u0627\u0644\u0629'}
                                     >
                                       <Trash2 size={16} />
                                     </button>
                                   </div>
                                 )}
                              </div>
                            );
                          })
                        ))}
                      </div>

                        <div className="p-3.5 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between gap-3">
                          {!isReadOnly && (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleAddGroupToChurch(ch.id)}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#002f6c] bg-white hover:bg-blue-50 border border-[#002f6c]/30 hover:border-[#002f6c] px-3.5 py-2 rounded-xl transition-all shadow-xs"
                                title="إضافة مجموعة خدام أخرى لنفس الكنيسة"
                              >
                                <Plus size={14} className="text-[#002f6c]" />
                                <span>👥 إضافة مجموعة خدام للكنيسة</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const firstSg = (ch.servantsGroups || [])[0];
                                  setAddingCaseToChurch({
                                    churchId: ch.id,
                                    churchName: ch.churchName,
                                    servantName: firstSg ? firstSg.servantsNames : ''
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 px-3.5 py-2 rounded-xl transition-all shadow-xs"
                              >
                                <Plus size={14} className="text-emerald-700" />
                                <span>➕ إضافة حالة جديدة</span>
                              </button>
                            </div>
                          )}
                          {(() => {
                            const chFooterStats = getChurchStats(ch);
                            return (
                              <span className="text-xs font-bold text-gray-600 bg-white border border-gray-200 px-3 py-1 rounded-full shadow-xs">
                                📊 <span className="font-sans text-[#002f6c]">{formatNumber(chFooterStats.totalCases)}</span> حالة مسجلة
                                {chFooterStats.cancelledCases > 0 && (
                                  <span className="text-rose-600 font-sans mr-1">(+ {formatNumber(chFooterStats.cancelledCases)} ملغي)</span>
                                )}
                              </span>
                            );
                          })()}
                        </div>
                      </div>

                      )}
                   </div>
                ))}
                                </div>
                            )}
                        </div>
                    );
                });
            })()}
            </div>

            {addingCaseToChurch && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
              <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden animate-scale-in">
                {/* Header */}
                <div className="bg-[#002f6c] text-white p-4 flex justify-between items-center shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">➕</span>
                    <div>
                      <h3 className="font-bold text-base">إضافة حالة جديدة</h3>
                      <p className="text-blue-200 text-xs">كنيسة: {addingCaseToChurch.churchName}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddingCaseToChurch(null)}
                    className="text-white/70 hover:text-white p-1 rounded-lg text-lg"
                  >
                    ✕
                  </button>
                </div>

                {/* Form Body */}
                <form onSubmit={handleSaveNewCase} className="flex flex-col flex-1 overflow-hidden min-h-0">
                  <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          اسم المستفيد / الحالة *
                        </label>
                        <input
                          type="text"
                          required
                          value={newCaseForm.name}
                          onChange={(e) => setNewCaseForm(prev => ({ ...prev, name: e.target.value }))}
                          placeholder="اسم الحالة بالكامل"
                          className="w-full rounded-xl border border-gray-300 p-2.5 text-xs font-bold text-gray-900 outline-none focus:border-[#002f6c]"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          الرقم القومي (اختياري)
                        </label>
                        <input
                          type="text"
                          maxLength={14}
                          value={newCaseForm.nationalId}
                          onChange={(e) => setNewCaseForm(prev => ({ ...prev, nationalId: e.target.value }))}
                          placeholder="14 رقم"
                          className="w-full rounded-xl border border-gray-300 p-2.5 text-xs font-sans outline-none focus:border-[#002f6c]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          اسم الخادم / المجموعة
                        </label>
                        <input
                          type="text"
                          value={newCaseForm.servantsNames || addingCaseToChurch.servantName || ''}
                          onChange={(e) => setNewCaseForm(prev => ({ ...prev, servantsNames: e.target.value }))}
                          placeholder="الخدام المسؤولين"
                          className="w-full rounded-xl border border-gray-300 p-2.5 text-xs outline-none focus:border-[#002f6c]"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          نوع المشروع المقترح *
                        </label>
                        <input
                          type="text"
                          required
                          value={newCaseForm.projectType}
                          onChange={(e) => setNewCaseForm(prev => ({ ...prev, projectType: e.target.value }))}
                          placeholder="مثال: ترزية، بقالة، مواشي..."
                          className="w-full rounded-xl border border-gray-300 p-2.5 text-xs font-bold text-[#002f6c] outline-none focus:border-[#002f6c]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          القيمة التقديرية (ج.م) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required
                          value={newCaseForm.projectValue}
                          onChange={(e) => setNewCaseForm(prev => ({ ...prev, projectValue: e.target.value }))}
                          placeholder="مثال: 15000"
                          className="w-full rounded-xl border border-gray-300 p-2 text-xs font-sans font-bold text-blue-900 outline-none focus:border-[#002f6c]"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          القسط الشهري (ج.م) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required
                          value={newCaseForm.installmentAmount}
                          onChange={(e) => setNewCaseForm(prev => ({ ...prev, installmentAmount: e.target.value }))}
                          placeholder="مثال: 500"
                          className="w-full rounded-xl border border-gray-300 p-2 text-xs font-sans font-bold text-amber-900 outline-none focus:border-[#002f6c]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        ملاحظات
                      </label>
                      <textarea
                        rows={2}
                        value={newCaseForm.notes}
                        onChange={(e) => setNewCaseForm(prev => ({ ...prev, notes: e.target.value }))}
                        placeholder="أي تفاصيل أو ملاحظات..."
                        className="w-full rounded-xl border border-gray-300 p-2 text-xs outline-none focus:border-[#002f6c]"
                      />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="p-3 sm:p-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setAddingCaseToChurch(null)}
                      className="px-4 py-2.5 rounded-xl text-gray-600 bg-gray-100 hover:bg-gray-200 font-bold transition-colors text-xs"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded-xl text-white bg-emerald-600 hover:bg-emerald-700 font-bold shadow-md transition-all flex items-center gap-1.5 text-xs"
                    >
                      <span>➕</span>
                      <span>إضافة الحالة</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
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
            {editingCaseInfo && (
              <CaseModal 
                caseData={editingCaseInfo.caseObj} 
                onSave={handleSaveEditCase} 
                onClose={() => setEditingCaseInfo(null)} 
                onRequestTransfer={!isReadOnly ? (c) => { setEditingCaseInfo(null); setTransferModalIds([c.id]); } : null}
              />
            )}
            {transferModalIds && (
              <TransferCaseModal
                visit={visit}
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
                visitData={visit} 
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

    // --- MAIN APP COMPONENT ---
    
        // --- BULK EXECUTION MODAL ---
    function BulkExecutionModal({ title, pendingCases, onConfirm, onClose }) {
      const [execDate, setExecDate] = useState(new Date().toISOString().split('T')[0]);
      const [execNotes, setExecNotes] = useState('');

      return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in" onClick={onClose}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-gray-100" onClick={e => e.stopPropagation()}>
            <div className="bg-[#002f6c] p-4 sm:p-5 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="text-2xl">⚡</span>
                <div>
                  <h3 className="font-bold text-base sm:text-lg">تأكيد الاعتماد للتنفيذ</h3>
                  <p className="text-xs text-blue-200 mt-0.5">{title}</p>
                </div>
              </div>
              <button onClick={onClose} className="text-white/80 hover:text-white p-1 rounded-lg transition-colors"><X size={20} /></button>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-lg shrink-0">
                  {formatNumber(pendingCases.length)}
                </div>
                <div>
                  <div className="font-bold text-emerald-900 text-sm">سيتم اعتماد {formatNumber(pendingCases.length)} حالة كمشاريع منفذة فعلياً</div>
                  <div className="text-xs text-emerald-700 mt-0.5">الحالات التي تم تعديل قيمتها ستحتفظ بتعديلاتها، وباقي الحالات ستعتمد بقيمتها المعتمدة.</div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">تاريخ التنفيذ الفعلي</label>
                <input 
                  type="date" 
                  value={execDate} 
                  onChange={e => setExecDate(e.target.value)} 
                  className="w-full rounded-lg border border-gray-300 p-2.5 text-sm focus:border-[#002f6c] focus:ring-1 focus:ring-[#002f6c] outline-none font-sans"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">ملاحظات الاعتماد (اختياري)</label>
                <MicInput 
                  value={execNotes} 
                  onValueChange={setExecNotes} 
                  placeholder="ملاحظات تنطبق على الحالات المعتمدة..." 
                />
              </div>
            </div>

            <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end gap-2">
              <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-200 transition-colors">
                إلغاء
              </button>
              <button 
                onClick={() => onConfirm(pendingCases, execDate, execNotes)} 
                className="px-6 py-2 rounded-lg text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md transition-colors flex items-center gap-1.5"
              >
                <CheckCircle size={16} />
                <span>تأكيد اعتماد {formatNumber(pendingCases.length)} حالة</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    // --- PAGE: PROJECTS EXECUTION & APPROVAL DASHBOARD ---
