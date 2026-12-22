function InstallmentsPage({ allVisits, onUpdateVisit, onExport }) {
      const activeVisits = (allVisits || []).filter(v => !v.isDeleted);

      // Selected visit for hierarchical breakdown view ('null' means viewing the list of visits or flat table)
      const [selectedVisitIdForDetails, setSelectedVisitIdForDetails] = useState(null);

      // View mode at top level: 'visits' (سجل الزيارات المنفذة) | 'allCases' (عرض كل الحالات مباشرة)
      const [viewMode, setViewMode] = useState('visits');

      // Top-level / Visit-level Filters
      const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'completed' | 'active' | 'unpaid'
      const [filterRegion, setFilterRegion] = useState('');
      const [filterChurch, setFilterChurch] = useState('');
      const [filterSearch, setFilterSearch] = useState('');

      // Accordion states for hierarchical visit view
      const [expandedRegions, setExpandedRegions] = useState({});
      const [expandedChurches, setExpandedChurches] = useState({});
      const toggleRegion = (reg) => setExpandedRegions(prev => ({ ...prev, [reg]: prev[reg] === false ? true : false }));
      const toggleChurch = (chId) => setExpandedChurches(prev => ({ ...prev, [chId]: prev[chId] === false ? true : false }));

      // Accordion states for Geographic (Region -> Church -> Visits) view
      const [expandedGeoRegions, setExpandedGeoRegions] = useState({});
      const [expandedGeoChurches, setExpandedGeoChurches] = useState({});
      const toggleGeoRegion = (reg) => setExpandedGeoRegions(prev => ({ ...prev, [reg]: prev[reg] === false ? true : false }));
      const toggleGeoChurch = (key) => setExpandedGeoChurches(prev => ({ ...prev, [key]: prev[key] === false ? true : false }));

      // Modals
      const [activeModalCaseInfo, setActiveModalCaseInfo] = useState(null);
      const [showAddLegacyModal, setShowAddLegacyModal] = useState(false);
      const [showImportLegacyModal, setShowImportLegacyModal] = useState(false);
      const [showProjectDictModal, setShowProjectDictModal] = useState(false);
      const [batchPaymentConfig, setBatchPaymentConfig] = useState(null);
      const [dailySummaryText, setDailySummaryText] = useState(null);

      // Project Dictionary (Loaded from visits + user-defined rules)
      const [projectDictionary, setProjectDictionary] = useState(() => buildEffectiveProjectDictionary(allVisits));
      useEffect(() => {
        setProjectDictionary(buildEffectiveProjectDictionary(allVisits));
      }, [allVisits]);

      // Helper to compute case stats (delegates to shared computeExecutedCaseFinancials)
      const extractCaseData = (c, v, ch, sg) => {
        const fin = computeExecutedCaseFinancials(c, v?.date || '');
        return {
          visitId: v.id,
          visitDate: v.date,
          visitLocation: v.location,
          regionName: ch.regionName || '',
          churchId: ch.id,
          churchName: ch.churchName || '',
          villageName: ch.villageName || '',
          groupId: sg.id,
          servantsNames: sg.servantsNames || '',
          caseObj: c,
          ...fin
        };
      };

      // Extract all executed cases across all visits
      const allExecutedCases = [];
      activeVisits.forEach(v => {
        (v.churches || []).forEach(ch => {
          (ch.servantsGroups || []).forEach(sg => {
            (sg.cases || []).forEach(c => {
              if (c.status === 'executed') {
                allExecutedCases.push(extractCaseData(c, v, ch, sg));
              }
            });
          });
        });
      });

      // Global Aggregate Financial Metrics
      let sumTotalExecuted = 0;
      let sumTotalPaid = 0;
      let sumMonthlyActiveInstallments = 0;
      let completedCount = 0;
      let activeCount = 0;
      let unpaidCount = 0;
      let overdueCasesCount = 0;
      let sumOverdueAmount = 0;
      let sumOverdueInstallments = 0;
      let exemptedCasesCount = 0;
      let sumExemptedAmount = 0;

      allExecutedCases.forEach(item => {
        sumTotalExecuted += item.totalAmt;
        sumTotalPaid += item.totalPaid;
        if (item.isExempted) {
          exemptedCasesCount++;
          sumExemptedAmount += item.exemptedAmount;
        } else if (item.isCompleted) {
          completedCount++;
        } else {
          if (item.isOverdue) {
            overdueCasesCount++;
            sumOverdueAmount += item.overdueAmount;
            sumOverdueInstallments += item.overdueCount;
          }
          if (item.totalPaid > 0) activeCount++;
          else unpaidCount++;
          sumMonthlyActiveInstallments += item.monthlyAmt;
        }
      });

      const sumTotalRemaining = Math.max(0, sumTotalExecuted - sumTotalPaid - sumExemptedAmount);
      const overallPaidPercentage = sumTotalExecuted > 0 ? Math.round((sumTotalPaid / sumTotalExecuted) * 100) : 0;
      const overdueCasesPercentage = allExecutedCases.length > 0 ? Math.round((overdueCasesCount / allExecutedCases.length) * 100) : 0;

      // Group executed visits with summaries
      const visitsWithExecuted = activeVisits.map(v => {
        const vCases = [];
        (v.churches || []).forEach(ch => {
          (ch.servantsGroups || []).forEach(sg => {
            (sg.cases || []).forEach(c => {
              if (c.status === 'executed') {
                vCases.push(extractCaseData(c, v, ch, sg));
              }
            });
          });
        });

        if (vCases.length === 0) return null;

        const totalVal = vCases.reduce((s, c) => s + c.totalAmt, 0);
        const paidVal = vCases.reduce((s, c) => s + c.totalPaid, 0);
        const exemptedVal = vCases.reduce((s, c) => s + (c.isExempted ? c.exemptedAmount : 0), 0);
        const remVal = Math.max(0, totalVal - paidVal - exemptedVal);
        const activeInst = vCases.filter(c => !c.isCompleted && !c.isExempted).reduce((s, c) => s + c.monthlyAmt, 0);
        const compCount = vCases.filter(c => c.isCompleted).length;
        const exempCount = vCases.filter(c => c.isExempted).length;
        const actCount = vCases.filter(c => !c.isCompleted && !c.isExempted && c.totalPaid > 0).length;
        const unpCount = vCases.filter(c => !c.isCompleted && !c.isExempted && c.totalPaid === 0).length;
        const overdueCases = vCases.filter(c => c.isOverdue);
        const overdueCasesCount = overdueCases.length;
        const overdueAmount = overdueCases.reduce((s, c) => s + c.overdueAmount, 0);
        const overdueInstallments = overdueCases.reduce((s, c) => s + c.overdueCount, 0);
        const overduePct = vCases.length > 0 ? Math.round((overdueCasesCount / vCases.length) * 100) : 0;
        const progressPct = totalVal > 0 ? Math.round((paidVal / totalVal) * 100) : 0;

        return {
          visit: v,
          cases: vCases,
          count: vCases.length,
          totalVal,
          paidVal,
          exemptedVal,
          remVal,
          activeInst,
          compCount,
          exempCount,
          actCount,
          unpCount,
          overdueCasesCount,
          overdueAmount,
          overdueInstallments,
          overduePct,
          progressPct
        };
      }).filter(Boolean);

      // Selected Visit Data if in detail mode
      const selectedVisitData = selectedVisitIdForDetails
        ? visitsWithExecuted.find(item => item.visit.id === selectedVisitIdForDetails)
        : null;

      // Filtered Cases for Global Flat Table view
      const filteredCases = allExecutedCases.filter(item => {
        if (filterStatus === 'completed' && !item.isCompleted) return false;
        if (filterStatus === 'active' && (item.isCompleted || item.isExempted || item.totalPaid === 0)) return false;
        if (filterStatus === 'unpaid' && (item.isCompleted || item.isExempted || item.totalPaid > 0)) return false;
        if (filterStatus === 'overdue' && (!item.isOverdue || item.isExempted)) return false;
        if (filterStatus === 'exempted' && !item.isExempted) return false;

        if (filterRegion && item.regionName !== filterRegion) return false;
        if (filterChurch && item.churchName !== filterChurch) return false;

        if (filterSearch.trim()) {
          const normSearch = normalizeArabicText(filterSearch);
          const nameMatch = normalizeArabicText(item.caseObj.caseName || '').includes(normSearch);
          const typeMatch = normalizeArabicText(item.caseObj.executedProjectType || item.caseObj.projectType || '').includes(normSearch);
          const churchMatch = normalizeArabicText(item.churchName || '').includes(normSearch);
          const idMatch = normalizeArabicText(item.caseObj.nationalId || '').includes(normSearch);
          if (!nameMatch && !typeMatch && !churchMatch && !idMatch) return false;
        }

        return true;
      });

      // Filtered Visits for Visits Record Grid
      const filteredVisits = visitsWithExecuted.filter(item => {
        if (filterRegion) {
          const hasRegion = item.cases.some(c => c.regionName === filterRegion);
          if (!hasRegion) return false;
        }
        if (filterSearch.trim()) {
          const norm = normalizeArabicText(filterSearch);
          const locMatch = normalizeArabicText(item.visit.location || '').includes(norm);
          const dateMatch = (item.visit.date || '').includes(filterSearch.trim());
          const caseMatch = item.cases.some(c => 
            normalizeArabicText(c.caseObj.caseName || '').includes(norm) ||
            normalizeArabicText(c.caseObj.executedProjectType || c.caseObj.projectType || '').includes(norm)
          );
          if (!locMatch && !dateMatch && !caseMatch) return false;
        }
        return true;
      });

      // Unique Regions & Churches for Filter
      const uniqueRegions = Array.from(new Set(allExecutedCases.map(i => typeof normalizeRegionName === 'function' ? normalizeRegionName(i.regionName) : i.regionName).filter(Boolean))).sort();
      const uniqueChurches = Array.from(new Set(allExecutedCases.filter(i => !filterRegion || (typeof normalizeRegionName === 'function' ? normalizeRegionName(i.regionName) : i.regionName) === filterRegion).map(i => i.churchName).filter(Boolean))).sort();

      // Group all executed cases by Region -> Church -> Visit for the Geographic View
      const geoRegionsData = useMemo(() => {
        const regionsMap = {};

        allExecutedCases.forEach(item => {
          const rName = (typeof normalizeRegionName === 'function' ? normalizeRegionName(item.regionName) : item.regionName) || 'منطقة غير محددة';
          const chKey = `${rName}__${item.churchName || 'كنيسة غير محددة'}`;
          const chName = item.churchName || 'كنيسة غير محددة';
          const vId = item.visitId;

          if (!regionsMap[rName]) {
            regionsMap[rName] = {
              regionName: rName,
              totalVal: 0,
              paidVal: 0,
              remVal: 0,
              exemptedAmount: 0,
              exemptedCasesCount: 0,
              monthlyInst: 0,
              casesCount: 0,
              compCount: 0,
              overdueAmount: 0,
              overdueInstallments: 0,
              overdueCasesCount: 0,
              cases: [],
              churchesMap: {}
            };
          }

          const reg = regionsMap[rName];
          reg.totalVal += item.totalAmt;
          reg.paidVal += item.totalPaid;
          reg.remVal += item.remainingAmt;
          if (item.isExempted) {
            reg.exemptedCasesCount++;
            reg.exemptedAmount += item.exemptedAmount;
          } else if (!item.isCompleted) {
            reg.monthlyInst += item.monthlyAmt;
          } else {
            reg.compCount++;
          }
          if (item.isOverdue) {
            reg.overdueCasesCount++;
            reg.overdueAmount += item.overdueAmount;
            reg.overdueInstallments += item.overdueCount;
          }
          reg.casesCount++;
          reg.cases.push(item);

          if (!reg.churchesMap[chKey]) {
            reg.churchesMap[chKey] = {
              key: chKey,
              churchName: chName,
              regionName: rName,
              villageName: item.villageName || '',
              totalVal: 0,
              paidVal: 0,
              remVal: 0,
              exemptedAmount: 0,
              exemptedCasesCount: 0,
              monthlyInst: 0,
              casesCount: 0,
              compCount: 0,
              overdueAmount: 0,
              overdueInstallments: 0,
              overdueCasesCount: 0,
              cases: [],
              visitsMap: {}
            };
          }

          const ch = reg.churchesMap[chKey];
          ch.totalVal += item.totalAmt;
          ch.paidVal += item.totalPaid;
          ch.remVal += item.remainingAmt;
          if (item.isExempted) {
            ch.exemptedCasesCount++;
            ch.exemptedAmount += item.exemptedAmount;
          } else if (!item.isCompleted) {
            ch.monthlyInst += item.monthlyAmt;
          } else {
            ch.compCount++;
          }
          if (item.isOverdue) {
            ch.overdueCasesCount++;
            ch.overdueAmount += item.overdueAmount;
            ch.overdueInstallments += item.overdueCount;
          }
          ch.casesCount++;
          ch.cases.push(item);

          if (!ch.visitsMap[vId]) {
            ch.visitsMap[vId] = {
              visitId: vId,
              visitDate: item.visitDate,
              visitLocation: item.visitLocation,
              cases: [],
              overdueAmount: 0,
              overdueInstallments: 0,
              overdueCasesCount: 0,
              exemptedAmount: 0,
              exemptedCasesCount: 0
            };
          }

          ch.visitsMap[vId].cases.push(item);
          if (item.isExempted) {
            ch.visitsMap[vId].exemptedCasesCount++;
            ch.visitsMap[vId].exemptedAmount += item.exemptedAmount;
          }
          if (item.isOverdue) {
            ch.visitsMap[vId].overdueCasesCount++;
            ch.visitsMap[vId].overdueAmount += item.overdueAmount;
            ch.visitsMap[vId].overdueInstallments += item.overdueCount;
          }
        });

        return Object.values(regionsMap).map(reg => ({
          ...reg,
          overduePct: reg.casesCount > 0 ? Math.round((reg.overdueCasesCount / reg.casesCount) * 100) : 0,
          churches: Object.values(reg.churchesMap).map(ch => ({
            ...ch,
            overduePct: ch.casesCount > 0 ? Math.round((ch.overdueCasesCount / ch.casesCount) * 100) : 0,
            visits: Object.values(ch.visitsMap).sort((a, b) => (b.visitDate || '').localeCompare(a.visitDate || ''))
          })).sort((a, b) => a.churchName.localeCompare(b.churchName, 'ar'))
        })).sort((a, b) => a.regionName.localeCompare(b.regionName, 'ar'));
      }, [allExecutedCases]);

      // Filter geoRegionsData based on filterRegion and filterSearch
      const filteredGeoRegions = useMemo(() => {
        let list = geoRegionsData;
        if (filterRegion) {
          list = list.filter(r => r.regionName === filterRegion);
        }
        if (filterSearch.trim()) {
          const norm = normalizeArabicText(filterSearch);
          list = list.map(reg => {
            const regMatches = normalizeArabicText(reg.regionName).includes(norm);
            const matchingChurches = reg.churches.map(ch => {
              const chMatches = normalizeArabicText(ch.churchName).includes(norm) ||
                                normalizeArabicText(ch.villageName).includes(norm);
              const matchingVisits = ch.visits.map(vItem => {
                const vMatches = normalizeArabicText(vItem.visitLocation || '').includes(norm) ||
                                 (vItem.visitDate || '').includes(filterSearch.trim());
                const matchingCases = vItem.cases.filter(c => 
                  normalizeArabicText(c.caseObj.caseName || '').includes(norm) ||
                  normalizeArabicText(c.caseObj.executedProjectType || c.caseObj.projectType || '').includes(norm) ||
                  normalizeArabicText(c.caseObj.nationalId || '').includes(norm)
                );
                if (regMatches || chMatches || vMatches) {
                  return vItem;
                }
                if (matchingCases.length > 0) {
                  return { ...vItem, cases: matchingCases };
                }
                return null;
              }).filter(Boolean);

              if (regMatches || chMatches) {
                return ch;
              }
              if (matchingVisits.length > 0) {
                return { ...ch, visits: matchingVisits };
              }
              return null;
            }).filter(Boolean);

            if (regMatches) {
              return reg;
            }
            if (matchingChurches.length > 0) {
              return { ...reg, churches: matchingChurches };
            }
            return null;
          }).filter(Boolean);
        }
        return list;
      }, [geoRegionsData, filterRegion, filterSearch]);

      // Compute Analytics Data by Project Category using the Dynamic Project Dictionary
      const projectAnalyticsData = useMemo(() => {
        const statsMap = {};
        let grandTotalCases = 0;
        let grandTotalValue = 0;
        let grandTotalPaid = 0;
        let grandTotalRemaining = 0;
        let grandTotalExempted = 0;
        let grandTotalOverdue = 0;

        allExecutedCases.forEach(item => {
          const rawType = item.caseObj.executedProjectType || item.caseObj.projectType || 'مشروع غير محدد';
          const canonicalName = resolveCanonicalProject(rawType, projectDictionary);

          if (!statsMap[canonicalName]) {
            statsMap[canonicalName] = {
              name: canonicalName,
              rawTypes: new Set(),
              count: 0,
              totalValue: 0,
              totalPaid: 0,
              totalRemaining: 0,
              totalExempted: 0,
              overdueCount: 0,
              overdueAmount: 0,
              completedCount: 0,
              cases: []
            };
          }

          const s = statsMap[canonicalName];
          s.rawTypes.add(rawType);
          s.count++;
          s.totalValue += item.totalAmt;
          s.totalPaid += item.totalPaid;
          s.totalRemaining += item.remainingAmt;
          s.totalExempted += item.exemptedAmount;
          if (item.isCompleted) s.completedCount++;
          if (item.isOverdue) {
            s.overdueCount++;
            s.overdueAmount += item.overdueAmount;
          }
          s.cases.push(item);

          grandTotalCases++;
          grandTotalValue += item.totalAmt;
          grandTotalPaid += item.totalPaid;
          grandTotalRemaining += item.remainingAmt;
          grandTotalExempted += item.exemptedAmount;
          if (item.isOverdue) grandTotalOverdue += item.overdueAmount;
        });

        const list = Object.values(statsMap).map(s => {
          const pctOfTotal = grandTotalCases > 0 ? Math.round((s.count / grandTotalCases) * 100) : 0;
          const paidPct = s.totalValue > 0 ? Math.round((s.totalPaid / s.totalValue) * 100) : 0;
          return {
            ...s,
            rawTypesList: Array.from(s.rawTypes),
            pctOfTotal,
            paidPct
          };
        }).sort((a, b) => b.count - a.count);

        return {
          list,
          grandTotalCases,
          grandTotalValue,
          grandTotalPaid,
          grandTotalRemaining,
          grandTotalExempted,
          grandTotalOverdue
        };
      }, [allExecutedCases, projectDictionary]);

      // Selected project category in Analytics view to drill-down cases
      const [selectedAnalyticsCategory, setSelectedAnalyticsCategory] = useState(null);

      // State for editing a case
      const [editingCaseInfo, setEditingCaseInfo] = useState(null);

      // State for transferring one or multiple cases within a visit
      const [transferModalInfo, setTransferModalInfo] = useState(null);
      const [isVisitSelectionMode, setIsVisitSelectionMode] = useState(false);
      const [selectedVisitCaseIds, setSelectedVisitCaseIds] = useState(() => new Set());

      // State for editing visit details (name, date, first installment date, etc.)
      const [editingVisitInfo, setEditingVisitInfo] = useState(null);

      // Canonical region helper for consistent region matching across schedules
      const getCanonicalRegion = (raw) => {
        const str = raw ? String(raw).trim() : '';
        if (!str) return '';
        return typeof normalizeRegionName === 'function' ? normalizeRegionName(str) : str;
      };

      // Handle updating payments from InstallmentModal
      const handleSavePayments = async (updatedPayments, caseMeta = {}) => {
        if (!activeModalCaseInfo) return { ok: false, errorMsg: 'بيانات الحالة غير متاحة.' };
        const { visitId, churchId, groupId, caseObj } = activeModalCaseInfo;
        const targetVisit = activeVisits.find(v => v.id === visitId);
        if (!targetVisit) return { ok: false, errorMsg: 'لم يتم العثور على سجل الزيارة المطلوب.' };

        let didModify = false;
        let updatedChurches = (targetVisit.churches || []).map(ch => ch.id === churchId ? {
          ...ch,
          servantsGroups: (ch.servantsGroups || []).map(sg => sg.id === groupId ? {
            ...sg,
            cases: (sg.cases || []).map(c => {
              if (c.id === caseObj.id) {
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

        // Fallback match by case ID across the visit in case church/group changed (e.g. after transfer)
        if (!didModify && caseObj?.id) {
          updatedChurches = (targetVisit.churches || []).map(ch => ({
            ...ch,
            servantsGroups: (ch.servantsGroups || []).map(sg => ({
              ...sg,
              cases: (sg.cases || []).map(c => {
                if (c.id === caseObj.id) {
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

        const updatedVisit = { ...targetVisit, churches: updatedChurches };
        const caseLabel = caseObj.caseName || caseObj.beneficiaryName || caseObj.name || 'حالة';
        const visitLabel = targetVisit.location || targetVisit.date || visitId;
        const oldPayments = caseObj.payments || [];
        const oldPaidSum = oldPayments.reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);
        const newPaidSum = (updatedPayments !== undefined ? updatedPayments : oldPayments).reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);
        const activityInfo = updatedPayments !== undefined
          ? {
              action: 'تحديث أقساط حالة',
              details: `سجل دفعات الحالة (${caseLabel}) في زيارة (${visitLabel}): إجمالي المسدد من (${oldPaidSum}) إلى (${newPaidSum}) ج.م، وعدد الدفعات من (${oldPayments.length}) إلى (${updatedPayments.length}).`
            }
          : {
              action: 'تحديث بيانات قسط/إعفاء حالة',
              details: caseMeta && caseMeta.installmentTiers !== undefined
                ? `تحديث القسط الشهري (${caseMeta.installmentAmount || ''} ج.م) ومراحل التعلية للحالة (${caseLabel}) في زيارة (${visitLabel}).`
                : `تحديث موعد أول قسط أو الإعفاء للحالة (${caseLabel}) في زيارة (${visitLabel}).`
            };

        const res = await onUpdateVisit(updatedVisit, activityInfo);
        if (!res || !res.ok) return res || { ok: false };

        // Update local modal object only after save succeeds or queues offline
        setActiveModalCaseInfo(prev => prev ? ({
          ...prev,
          caseObj: {
            ...prev.caseObj,
            payments: updatedPayments !== undefined ? updatedPayments : prev.caseObj.payments,
            ...caseMeta
          }
        }) : null);

        return res;
      };

      // Handle permanently deleting a case from installments / visit
      const handleDeleteCase = (caseItem) => {
        if (!caseItem) return;
        const { visitId, churchId, groupId, caseObj } = caseItem;
        const targetVisit = activeVisits.find(v => v.id === visitId);
        if (!targetVisit) return;

        const displayName = caseObj.caseName || caseObj.beneficiaryName || caseObj.name || 'هذه الحالة';

        window.showConfirm({
          title: 'حذف الحالة نهائياً',
          message: `هل أنت متأكد من حذف حالة "${displayName}" نهائياً من سجل الأقساط والمشاريع؟ لا يمكن التراجع عن هذا الإجراء.`,
          confirmText: 'نعم، احذف الحالة',
          cancelText: 'إلغاء وتراجع',
          isDangerous: true,
          onConfirm: async () => {
            const updatedChurches = (targetVisit.churches || []).map(ch => ch.id === churchId ? {
              ...ch,
              servantsGroups: (ch.servantsGroups || []).map(sg => sg.id === groupId ? {
                ...sg,
                cases: (sg.cases || []).filter(c => c.id !== caseObj.id)
              } : sg)
            } : ch);

            const updatedVisit = { ...targetVisit, churches: updatedChurches };
            const res = await onUpdateVisit(updatedVisit, {
              action: 'حذف حالة من الأقساط',
              details: `حذف الحالة (${displayName}) من زيارة (${targetVisit.location || targetVisit.date || visitId}).`
            });
            if (res && res.ok) {
              if (activeModalCaseInfo && activeModalCaseInfo.caseObj.id === caseObj.id) {
                setActiveModalCaseInfo(null);
              }
              if (!res.offline) {
                window.notifySuccess(`تم حذف حالة "${displayName}" بنجاح.`);
              }
            }
          }
        });
      };

      // Handle saving edited case details
      const handleSaveEditedCase = async (e) => {
        e.preventDefault();
        if (!editingCaseInfo) return;
        const { visitId, churchId, groupId, caseObj, formValues } = editingCaseInfo;
        const targetVisit = activeVisits.find(v => v.id === visitId);
        if (!targetVisit) return;

        const val = parseFloat(formValues.projectValue) || 0;
        const inst = parseFloat(formValues.installmentAmount) || 0;

        if (!formValues.caseName.trim()) {
          window.notifyWarning('يرجى إدخال اسم المستفيد / الحالة.');
          return;
        }

        const updatedChurches = (targetVisit.churches || []).map(ch => ch.id === churchId ? {
          ...ch,
          servantsGroups: (ch.servantsGroups || []).map(sg => sg.id === groupId ? {
            ...sg,
            cases: (sg.cases || []).map(c => {
              if (c.id !== caseObj.id) return c;
              const targetFirstDate = formValues.firstInstallmentDate || c.firstInstallmentDate;
              const shifted = targetFirstDate
                ? shiftCasePaymentsByMonthChange(c, targetFirstDate, targetVisit.date)
                : c;
              const baseForTiers = {
                ...shifted,
                installmentTiers: Array.isArray(formValues.installmentTiers) ? formValues.installmentTiers : (shifted.installmentTiers || [])
              };
              let tierMeta;
              if (formValues.enableStepUpFromMonth && formValues.tierEffectiveMonth) {
                tierMeta = applyInstallmentTierChange(baseForTiers, {
                  previousAmount: formValues.previousInstallmentAmount,
                  newAmount: inst,
                  effectiveFromMonth: formValues.tierEffectiveMonth,
                  visitDate: targetVisit.date,
                  applyToAllMonths: false
                });
              } else if (inst !== parseFloat(formValues.initialInstallmentAmount || 0)) {
                tierMeta = {
                  installmentAmount: inst,
                  executedInstallmentAmount: inst,
                  installmentTiers: []
                };
              } else {
                const keptTiers = normalizeInstallmentTiers(baseForTiers.installmentTiers);
                tierMeta = {
                  installmentAmount: inst,
                  executedInstallmentAmount: inst,
                  installmentTiers: keptTiers
                };
              }
              return {
                ...shifted,
                name: formValues.caseName.trim(),
                caseName: formValues.caseName.trim(),
                beneficiaryName: formValues.caseName.trim(),
                nationalId: (formValues.nationalId || '').trim(),
                projectType: formValues.projectType.trim(),
                executedProjectType: formValues.projectType.trim(),
                projectValue: val,
                executedProjectValue: val,
                installmentAmount: tierMeta.installmentAmount,
                executedInstallmentAmount: tierMeta.executedInstallmentAmount,
                installmentTiers: tierMeta.installmentTiers,
                executionDate: formValues.executionDate || c.executionDate,
                firstInstallmentDate: targetFirstDate,
                notes: (formValues.notes || '').trim()
              };
            })
          } : sg)
        } : ch);

        const oldProjectVal = parseFloat(caseObj.executedProjectValue || caseObj.projectValue) || 0;
        const oldInstVal = parseFloat(caseObj.executedInstallmentAmount || caseObj.installmentAmount) || 0;
        const updatedVisit = { ...targetVisit, churches: updatedChurches };
        const res = await onUpdateVisit(updatedVisit, {
          action: 'تعديل بيانات وقيم حالة',
          details: `تعديل الحالة (${formValues.caseName.trim()}) في زيارة (${targetVisit.location || targetVisit.date || visitId}): قيمة المشروع من (${oldProjectVal}) إلى (${val})، والقسط من (${oldInstVal}) إلى (${inst}).`
        });
        if (res && res.ok) {
          setEditingCaseInfo(null);
          if (!res.offline) {
            window.notifySuccess('تم تحديث بيانات الحالة بنجاح.');
          }
        }
      };

      const handleOpenTransfer = (visitId, caseIds, onDone = null) => {
        if (!visitId || !Array.isArray(caseIds) || caseIds.length === 0) return;
        setTransferModalInfo({ visitId, caseIds, onDone });
      };

      const toggleSelectVisitCase = (caseId) => {
        setSelectedVisitCaseIds(prev => {
          const next = new Set(prev);
          if (next.has(caseId)) next.delete(caseId);
          else next.add(caseId);
          return next;
        });
      };

      const toggleSelectVisitChurch = (casesList, shouldSelect) => {
        setSelectedVisitCaseIds(prev => {
          const next = new Set(prev);
          (casesList || []).forEach(it => {
            if (shouldSelect) next.add(it.caseObj.id);
            else next.delete(it.caseObj.id);
          });
          return next;
        });
      };

      const handleConfirmTransfer = async (caseIds, targetConfig) => {
        if (!transferModalInfo) return false;
        const targetVisit = activeVisits.find(v => v.id === transferModalInfo.visitId);
        if (!targetVisit) return false;
        const res = transferCasesWithinVisit(targetVisit, caseIds, targetConfig);
        if (!res.changed) return false;
        const previewNames = res.movedNames.slice(0, 3).join('، ') + (res.movedNames.length > 3 ? ` و${res.movedNames.length - 3} آخرين` : '');
        const saveRes = await onUpdateVisit(res.updatedVisit, {
          action: 'نقل حالات بين الكنائس',
          details: `نقل (${res.movedCount}) حالة (${previewNames}) من (${res.sourceChurches.join('، ')}) إلى (${res.targetChurchName}) في زيارة (${targetVisit.location || targetVisit.date || targetVisit.id}).`
        });
        if (saveRes && saveRes.ok) {
          if (typeof transferModalInfo.onDone === 'function') {
            transferModalInfo.onDone();
          }
          setSelectedVisitCaseIds(new Set());
          setIsVisitSelectionMode(false);
          if (!saveRes.offline) {
            window.notifySuccess(`تم نقل (${formatNumber(res.movedCount)}) حالة إلى (${res.targetChurchName}) بنجاح!`);
          }
          return true;
        }
        return false;
      };

      // Open edit visit modal (supports scope: 'all', 'region', 'church', 'custom_churches', 'custom_regions')
      const handleOpenEditVisit = (targetVisit, scope = 'all', regionName = '', churchId = '', churchName = '') => {
        if (!targetVisit) return;
        const canonicalReqRegion = getCanonicalRegion(regionName);
        let defaultFirstDate = '';

        // Try to find existing date within the requested scope
        for (const ch of (targetVisit.churches || [])) {
          if (scope === 'region' && getCanonicalRegion(ch.regionName) !== canonicalReqRegion) continue;
          if (scope === 'church' && ch.id !== churchId) continue;
          for (const sg of (ch.servantsGroups || [])) {
            for (const c of (sg.cases || [])) {
              if (c.firstInstallmentDate) {
                defaultFirstDate = c.firstInstallmentDate;
                break;
              }
            }
            if (defaultFirstDate) break;
          }
          if (defaultFirstDate) break;
        }

        if (!defaultFirstDate) {
          defaultFirstDate = targetVisit.firstInstallmentDate || targetVisit.date || new Date().toISOString().split('T')[0];
        }

        // Initialize maps for churches and canonical regions with their currently configured dates
        const churchDatesMap = {};
        const regionDatesMap = {};

        (targetVisit.churches || []).forEach(ch => {
          let chDate = '';
          for (const sg of (ch.servantsGroups || [])) {
            for (const c of (sg.cases || [])) {
              if (c.firstInstallmentDate) {
                chDate = c.firstInstallmentDate;
                break;
              }
            }
            if (chDate) break;
          }
          churchDatesMap[ch.id] = chDate || defaultFirstDate;

          const canonReg = getCanonicalRegion(ch.regionName);
          if (canonReg && !regionDatesMap[canonReg]) {
            regionDatesMap[canonReg] = chDate || defaultFirstDate;
          }
        });

        setEditingVisitInfo({
          visitId: targetVisit.id,
          location: targetVisit.location || '',
          date: targetVisit.date || '',
          firstInstallmentDate: defaultFirstDate,
          applyFirstInstallmentToAll: true,
          notes: targetVisit.notes || '',
          scopeType: scope, // 'all' | 'region' | 'church' | 'custom_churches' | 'custom_regions'
          selectedRegion: canonicalReqRegion,
          selectedChurchId: churchId,
          selectedChurchName: churchName,
          churchDatesMap,
          regionDatesMap
        });
      };

      // Save visit edits
      const handleSaveVisitEdits = async (e) => {
        if (e) e.preventDefault();
        if (!editingVisitInfo) return;

        const targetVisit = allVisits.find(v => v.id === editingVisitInfo.visitId);
        if (!targetVisit) return;

        if (!editingVisitInfo.location.trim()) {
          window.notifyWarning('يرجى إدخال اسم أو منطقة النزلة.');
          return;
        }

        const scope = editingVisitInfo.scopeType || 'all';
        let updatedChurches = targetVisit.churches || [];

        if (scope === 'custom_churches') {
          // Each church has its own date from churchDatesMap
          updatedChurches = updatedChurches.map(ch => {
            const chDate = (editingVisitInfo.churchDatesMap && editingVisitInfo.churchDatesMap[ch.id]) || editingVisitInfo.firstInstallmentDate;
            if (!chDate) return ch;
            return {
              ...ch,
              servantsGroups: (ch.servantsGroups || []).map(sg => ({
                ...sg,
                cases: (sg.cases || []).map(c => shiftCasePaymentsByMonthChange(c, chDate, targetVisit.date))
              }))
            };
          });
        } else if (scope === 'custom_regions') {
          // Each canonical region has its own date from regionDatesMap
          updatedChurches = updatedChurches.map(ch => {
            const canonReg = getCanonicalRegion(ch.regionName);
            const regDate = (editingVisitInfo.regionDatesMap && editingVisitInfo.regionDatesMap[canonReg]) || editingVisitInfo.firstInstallmentDate;
            if (!regDate) return ch;
            return {
              ...ch,
              regionName: canonReg || ch.regionName,
              servantsGroups: (ch.servantsGroups || []).map(sg => ({
                ...sg,
                cases: (sg.cases || []).map(c => shiftCasePaymentsByMonthChange(c, regDate, targetVisit.date))
              }))
            };
          });
        } else if (editingVisitInfo.applyFirstInstallmentToAll && editingVisitInfo.firstInstallmentDate) {
          const targetCanonicalReg = getCanonicalRegion(editingVisitInfo.selectedRegion);
          updatedChurches = updatedChurches.map(ch => {
            const chCanonReg = getCanonicalRegion(ch.regionName);
            const matchesRegion = scope !== 'region' || chCanonReg === targetCanonicalReg;
            const matchesChurch = scope !== 'church' || ch.id === editingVisitInfo.selectedChurchId;

            if (!matchesRegion || !matchesChurch) {
              return ch;
            }

            return {
              ...ch,
              regionName: (scope === 'region' && chCanonReg) ? chCanonReg : ch.regionName,
              servantsGroups: (ch.servantsGroups || []).map(sg => ({
                ...sg,
                cases: (sg.cases || []).map(c => shiftCasePaymentsByMonthChange(c, editingVisitInfo.firstInstallmentDate, targetVisit.date))
              }))
            };
          });
        }

        const updatedVisit = {
          ...targetVisit,
          location: editingVisitInfo.location.trim(),
          date: editingVisitInfo.date,
          firstInstallmentDate: scope === 'all' ? editingVisitInfo.firstInstallmentDate : (targetVisit.firstInstallmentDate || editingVisitInfo.firstInstallmentDate),
          notes: (editingVisitInfo.notes || '').trim(),
          churches: updatedChurches
        };

        const scopeMsg = scope === 'custom_churches'
          ? 'لكل كنيسة بشكل مستقل'
          : scope === 'custom_regions'
            ? 'لكل منطقة بشكل مستقل'
            : scope === 'region' 
              ? `لمنطقة (${editingVisitInfo.selectedRegion})` 
              : scope === 'church' 
                ? `لكنيسة (${editingVisitInfo.selectedChurchName})` 
                : 'للنزلة بالكامل';

        const res = await onUpdateVisit(updatedVisit, {
          action: 'تعديل مواعيد أقساط نزلة',
          details: `تعديل بيانات وتواريخ أقساط زيارة (${editingVisitInfo.location.trim()}) ${scopeMsg}.`
        });
        if (res && res.ok) {
          setEditingVisitInfo(null);
          if (!res.offline) {
            window.notifySuccess(`تم تحديث تاريخ الأقساط والبيانات بنجاح ${scopeMsg}.`);
          }
        }
      };

      // Open edit case modal
      const handleOpenEditCase = (item) => {
        if (!item || !item.caseObj) return;
        const currentInst = item.caseObj.executedInstallmentAmount || item.caseObj.installmentAmount || 0;
        const existingTiers = normalizeInstallmentTiers(item.caseObj.installmentTiers || []);
        const casePays = Array.isArray(item.caseObj.payments) ? item.caseObj.payments : [];
        let suggestedPrevInst = existingTiers.length > 0 ? existingTiers[existingTiers.length - 1].amount : currentInst;
        let suggestedEffMonth = getCurrentYearMonth();
        if (existingTiers.length === 0 && casePays.length > 0 && currentInst > 0) {
          const sortedPays = [...casePays]
            .filter(p => (parseArabicNumeric(p?.amount) || 0) > 0 && p?.paidDate)
            .sort((a, b) => String(a.paidDate).localeCompare(String(b.paidDate)));
          const earlierDiff = sortedPays.find(p => {
            const amt = parseArabicNumeric(p.amount) || 0;
            return amt > 0 && amt < currentInst;
          });
          if (earlierDiff) {
            suggestedPrevInst = parseArabicNumeric(earlierDiff.amount) || currentInst;
            const firstLaterMatch = sortedPays.find(p => (parseArabicNumeric(p.amount) || 0) === currentInst);
            if (firstLaterMatch && firstLaterMatch.paidDate) {
              const ep = extractYearMonthParts(firstLaterMatch.paidDate);
              suggestedEffMonth = `${ep.year}-${ep.month}`;
            } else {
              const ep = extractYearMonthParts(earlierDiff.paidDate);
              const nextM = shiftDateStrByMonths(`${ep.year}-${ep.month}`, 1);
              if (nextM) suggestedEffMonth = nextM.slice(0, 7);
            }
          }
        }
        setEditingCaseInfo({
          visitId: item.visitId,
          churchId: item.churchId,
          groupId: item.groupId,
          visitDate: item.visitDate || '',
          caseObj: item.caseObj,
          formValues: {
            caseName: item.caseObj.caseName || item.caseObj.name || '',
            nationalId: item.caseObj.nationalId || '',
            projectType: item.caseObj.executedProjectType || item.caseObj.projectType || '',
            projectValue: item.caseObj.executedProjectValue || item.caseObj.projectValue || 0,
            installmentAmount: currentInst,
            initialInstallmentAmount: currentInst,
            previousInstallmentAmount: suggestedPrevInst,
            tierEffectiveMonth: suggestedEffMonth,
            enableStepUpFromMonth: false,
            installmentTiers: existingTiers,
            executionDate: item.caseObj.executionDate || '',
            firstInstallmentDate: item.caseObj.firstInstallmentDate || '',
            notes: item.caseObj.notes || ''
          }
        });
      };

      // Trigger batch payment modal with prepared scope
      const triggerBatchPayment = (scopeTitle, casesArray, targetVisitId) => {
        const eligibleCases = (casesArray || []).filter(item => {
          const c = item.caseObj || item;
          if (c.status !== 'executed') return false;
          const fin = computeExecutedCaseFinancials(c, item.visitDate || '');
          return !fin.isExempted && !fin.isCompleted && fin.remainingAmt > 0;
        });

        if (eligibleCases.length === 0) {
          window.notifyWarning('لا توجد حالات جارية بها مبالغ متبقية للسداد في هذا النطاق.');
          return;
        }

        setBatchPaymentConfig({
          title: scopeTitle,
          targetCases: eligibleCases,
          visitId: targetVisitId
        });
      };

      // Execute batch payment across target visit(s)
      const handleExecuteBatchPayment = async (paidDate, notes, selectedCaseIds) => {
        if (!batchPaymentConfig) return;
        const { targetCases } = batchPaymentConfig;
        const selectedSet = new Set(selectedCaseIds);

        // Group selected cases by visitId
        const casesByVisit = {};
        targetCases.forEach(item => {
          const c = item.caseObj || item;
          if (selectedSet.has(c.id)) {
            const vId = item.visitId || c.visitId || batchPaymentConfig.visitId;
            if (vId) {
              if (!casesByVisit[vId]) casesByVisit[vId] = [];
              casesByVisit[vId].push(c.id);
            }
          }
        });

        let totalPaidCasesCount = 0;
        let totalPaidAmount = 0;
        let allOk = true;
        let anyOffline = false;
        const todayIso = new Date().toISOString().split('T')[0];
        const preparedUpdates = [];

        for (const [vId, caseIdsList] of Object.entries(casesByVisit)) {
          const targetVisit = activeVisits.find(v => v.id === vId);
          if (!targetVisit) continue;
          const vCaseSet = new Set(caseIdsList);

          const updatedChurches = (targetVisit.churches || []).map(ch => ({
            ...ch,
            servantsGroups: (ch.servantsGroups || []).map(sg => ({
              ...sg,
              cases: (sg.cases || []).map(c => {
                if (vCaseSet.has(c.id)) {
                  const fin = computeExecutedCaseFinancials(c, targetVisit.date || '');
                  if (!fin.isExempted && !fin.isCompleted && fin.remainingAmt > 0) {
                    const payAmt = fin.monthlyAmt > 0 ? Math.min(fin.monthlyAmt, fin.remainingAmt) : fin.remainingAmt;
                    if (payAmt > 0) {
                      totalPaidCasesCount++;
                      totalPaidAmount += payAmt;
                      const newPayment = {
                        id: uuidv4(),
                        amount: payAmt,
                        paidDate: paidDate || getCurrentYearMonth(),
                        recordedDate: todayIso,
                        notes: notes || 'سداد قسط شهري مجمع',
                        createdAt: Date.now()
                      };
                      return {
                        ...c,
                        payments: [...(c.payments || []), newPayment]
                      };
                    }
                  }
                }
                return c;
              })
            }))
          }));

          preparedUpdates.push({
            updatedVisit: { ...targetVisit, churches: updatedChurches },
            meta: {
              action: 'سداد مجمع للأقساط',
              details: `سداد مجمع لعدد (${caseIdsList.length}) حالة في زيارة (${targetVisit.location || targetVisit.date || vId}).`
            }
          });
        }

        if (totalPaidCasesCount === 0 || preparedUpdates.length === 0) {
          return { ok: false, errorMsg: 'لم يتم العثور على أي حالات مؤهلة للتسديد الفعلي داخل هذا النطاق.' };
        }

        for (const item of preparedUpdates) {
          const res = await onUpdateVisit(item.updatedVisit, item.meta);
          if (!res || !res.ok) {
            allOk = false;
            return { ok: false, errorMsg: (res && res.errorMsg) || 'تعذر حفظ السداد المجمع على الخادم.' };
          }
          if (res.offline) anyOffline = true;
        }

        if (allOk) {
          setBatchPaymentConfig(null);
          if (!anyOffline) {
            window.notifySuccess(`تم تسجيل سداد القسط بنجاح لعدد (${totalPaidCasesCount}) حالة بإجمالي ${formatNumber(totalPaidAmount)} ج.م.`);
          }
          return { ok: true };
        }
        return { ok: false, errorMsg: 'تعذر حفظ السداد المجمع.' };
      };

      // Build Today's Payments Summary for WhatsApp / Quick Reference
      const handleOpenDailySummary = () => {
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const todayEntries = [];
        let totalTodayAmount = 0;

        allExecutedCases.forEach(item => {
          (item.payments || []).forEach(p => {
            if (p.recordedDate === todayStr || p.paidDate === todayStr) {
              const amt = parseFloat(p.amount) || 0;
              totalTodayAmount += amt;
              todayEntries.push({
                caseName: item.caseObj.caseName || item.caseObj.beneficiaryName || item.caseObj.name || 'حالة',
                churchName: item.churchName || '',
                regionName: item.regionName || '',
                visitLocation: item.visitLocation || '',
                amount: amt
              });
            }
          });
        });

        if (todayEntries.length === 0) {
          window.notifyWarning('لا توجد دفعات سداد مسجلة بتاريخ اليوم حتى الآن.');
          return;
        }

        const lines = [
          `📋 *ملخص تحصيل الأقساط - تاريخ ${todayStr}*`,
          `عدد الدفعات: ${todayEntries.length} | الإجمالي: ${formatNumber(totalTodayAmount)} ج.م`,
          '--------------------------------'
        ];
        todayEntries.forEach((entry, idx) => {
          const place = [entry.churchName, entry.regionName].filter(Boolean).join(' - ');
          const visitLabel = entry.visitLocation ? ` [${entry.visitLocation}]` : '';
          lines.push(`${idx + 1}. ${entry.caseName}${place ? ` (${place})` : ''} : ${formatNumber(entry.amount)} ج.م${visitLabel}`);
        });

        setDailySummaryText(lines.join('\n'));
      };

      // Export Installments Report to Excel
      const handleExportInstallmentsExcel = () => {
        if (typeof XLSX === 'undefined') {
          window.notifyError('مكتبة الإكسيل غير متوفرة حالياً.');
          return;
        }

        const aoa = [];
        const headers = [
          'مسلسل', 'الزيارة', 'تاريخ الزيارة', 'المنطقة', 'الكنيسة', 'القرية', 'اسم الحالة',
          'نوع المشروع المنفذ', 'تاريخ التنفيذ', 'أصل المبلغ المنفذ', 'القسط الشهري', 
          'عدد الأشهر', 'إجمالي المسدد', 'المبلغ المتبقي', 'نسبة السداد', 'حالة السداد', 'آخر تاريخ سداد'
        ];
        aoa.push(headers);

        const casesToExport = selectedVisitData ? selectedVisitData.cases : filteredCases;

        casesToExport.forEach((item, idx) => {
          const lastPaymentDate = item.payments.length > 0 
            ? item.payments[item.payments.length - 1].paidDate 
            : '—';
          const pPct = item.totalAmt > 0 ? Math.round((item.totalPaid / item.totalAmt) * 100) : 0;
          const statusText = item.isCompleted ? 'مكتمل السداد بالكامل' : (item.totalPaid > 0 ? 'جاري السداد' : 'لم يبدأ السداد');

          aoa.push([
            idx + 1,
            item.visitLocation || '—',
            item.visitDate || '—',
            item.regionName || '—',
            item.churchName || '—',
            item.villageName || '—',
            item.caseObj.caseName || '—',
            item.caseObj.executedProjectType || item.caseObj.projectType || '—',
            item.caseObj.executionDate || '—',
            item.totalAmt,
            item.monthlyAmt,
            item.totalMonths,
            item.totalPaid,
            item.remainingAmt,
            `${pPct}%`,
            statusText,
            lastPaymentDate
          ]);
        });

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        ws['!dir'] = 'rtl';
        XLSX.utils.book_append_sheet(wb, ws, 'متابعة_الأقساط');
        const filename = `تقرير_الأقساط_والسداد_${new Date().toISOString().split('T')[0]}.xlsx`;
        XLSX.writeFile(wb, filename);
        window.notifySuccess('تم تصدير كشف الأقساط إلى Excel بنجاح!');
      };

      return (
        <div className="space-y-6 animate-fade-in pb-12">
          {/* Top Control Bar */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-2xl">💵</span>
                  <h2 className="text-lg sm:text-xl font-bold text-[#002f6c]">متابعة الأقساط والتحصيل الدوري</h2>
                </div>
                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                  إدارة ومتابعة سداد المستفيدين للمشاريع المنفذة مقسمة بسجل الزيارات والمناطق والكنائس
                </p>
              </div>

              {/* Actions: Daily Summary + Export */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full lg:w-auto">
                <button
                  type="button"
                  onClick={handleOpenDailySummary}
                  className="bg-blue-700 hover:bg-blue-800 text-white py-2 px-3 rounded-xl shadow-sm flex items-center justify-center gap-2 transition-all text-right"
                  title="تجهيز ملخص سداد اليوم لإرساله على واتساب كمرجع"
                >
                  <span className="text-lg shrink-0">📋</span>
                  <div className="flex flex-col text-right">
                    <span className="text-xs font-bold">ملخص سداد اليوم</span>
                    <span className="text-[10px] text-blue-100 font-medium">نسخ أو إرسال واتساب</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleExportInstallmentsExcel}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-3 rounded-xl shadow-sm flex items-center justify-center gap-2 transition-all text-right"
                  title="تصدير كشف التحصيل لإكسيل"
                >
                  <FileSpreadsheet size={18} className="shrink-0 text-emerald-100" />
                  <div className="flex flex-col text-right">
                    <span className="text-xs font-bold">تصدير التحصيل (Excel)</span>
                    <span className="text-[10px] text-emerald-100 font-medium">تحميل الأقساط والمتأخرات</span>
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Global Aggregate Financial Metrics Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-1 lg:grid-cols-6 gap-3 sm:gap-4">
            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-gray-500 text-xs font-medium">
                <span>إجمالي المصروف للمشاريع</span>
                <span className="text-blue-600 text-base">💰</span>
              </div>
              <div className="text-lg sm:text-xl font-bold font-sans text-[#002f6c] mt-2">
                {formatNumber(sumTotalExecuted)} <span className="text-xs font-normal">ج.م</span>
              </div>
              <div className="text-[11px] text-gray-500 font-sans mt-1">
                {formatNumber(allExecutedCases.length)} مشروع منفذ
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-gray-500 text-xs font-medium">
                <span>إجمالي السداد المحصل فعلياً</span>
                <span className="text-emerald-600 text-base">✅</span>
              </div>
              <div className="text-lg sm:text-xl font-bold font-sans text-emerald-700 mt-2">
                {formatNumber(sumTotalPaid)} <span className="text-xs font-normal">ج.م</span>
              </div>
              <div className="text-[11px] text-emerald-600 font-sans mt-1 font-bold">
                نسبة التحصيل: {overallPaidPercentage}%
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-gray-500 text-xs font-medium">
                <span>المتبقي النشط للتحصيل</span>
                <span className="text-rose-600 text-base">⏳</span>
              </div>
              <div className="text-lg sm:text-xl font-bold font-sans text-rose-700 mt-2">
                {formatNumber(sumTotalRemaining)} <span className="text-xs font-normal">ج.م</span>
              </div>
              <div className="text-[11px] text-rose-500 font-sans mt-1">
                المتبقي الفعلي المطلوب
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-purple-200/80 shadow-sm flex flex-col justify-between bg-gradient-to-b from-purple-50/40 to-white">
              <div className="flex items-center justify-between text-purple-900 text-xs font-bold">
                <span>حالات الإعفاء (وفاة / مرض)</span>
                <span className="text-purple-600 text-base">💜</span>
              </div>
              <div className="text-lg sm:text-xl font-bold font-sans text-purple-900 mt-2">
                {formatNumber(sumExemptedAmount)} <span className="text-xs font-normal">ج.م</span>
              </div>
              <div className="text-[11px] text-purple-700 font-sans mt-1 font-bold">
                {formatNumber(exemptedCasesCount)} حالة معفاة ومسقطة
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-gray-500 text-xs font-medium">
                <span>القسط الشهري المجمع</span>
                <span className="text-amber-500 text-base">📅</span>
              </div>
              <div className="text-lg sm:text-xl font-bold font-sans text-amber-800 mt-2">
                {formatNumber(sumMonthlyActiveInstallments)} <span className="text-xs font-normal">ج.م/شهر</span>
              </div>
              <div className="text-[11px] text-amber-700 font-sans mt-1">
                متوقع من {formatNumber(activeCount + unpaidCount)} حالة جارية
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex flex-col justify-between col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between text-gray-500 text-xs font-medium">
                <span>حالة السداد والمتأخرات</span>
                <span className="text-purple-600 text-base">📊</span>
              </div>
              <div className="text-lg sm:text-xl font-bold font-sans text-[#002f6c] mt-2">
                {formatNumber(completedCount)} <span className="text-xs font-normal text-emerald-600 font-bold">مكتمل ✅</span>
              </div>
              <div className="text-[11px] font-sans mt-1">
                {overdueCasesCount > 0 ? (
                  <span className="text-rose-600 font-bold">
                    ⚠️ {formatNumber(overdueCasesCount)} متأخر ({overdueCasesPercentage}%) • {formatNumber(sumOverdueAmount)} ج.م
                  </span>
                ) : (
                  <span className="text-gray-500">
                    {formatNumber(activeCount)} جاري • {formatNumber(unpaidCount)} لم يبدأ
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Global Overdue Banner if any arrears exist */}
          {overdueCasesCount > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-rose-900 shadow-xs">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl shrink-0">⚠️</span>
                <div>
                  <div className="font-bold text-xs sm:text-sm">
                    إجمالي المتأخرات عبر كل الحالات: <strong className="font-sans font-extrabold text-rose-700">{formatNumber(sumOverdueAmount)} ج.م</strong>
                  </div>
                  <div className="text-[11px] text-rose-600 mt-0.5 font-sans">
                    يوجد {formatNumber(overdueCasesCount)} حالة متأخرة ({overdueCasesPercentage}% من إجمالي المشاريع) بإجمالي {formatNumber(sumOverdueInstallments)} قسط مستحق لم يُسدد في موعده.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => { setViewMode('allCases'); setFilterStatus('overdue'); }}
                  className="bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold px-3.5 py-1.5 rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
                >
                  <span>عرض كل المتأخرين</span>
                  <span className="bg-white/20 px-2 py-0.5 rounded-full text-[10px] font-sans">{formatNumber(overdueCasesCount)}</span>
                </button>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* VIEW MODE 1: DETAILED VISIT VIEW (PARTITIONED LIKE ARCHIVE) */}
          {/* ========================================================= */}
          {selectedVisitData ? (() => {
            const v = selectedVisitData.visit;
            
            // Build hierarchical structure for the selected visit
            const churchesInVisit = (v.churches || []).map(ch => {
              const groupsInChurch = (ch.servantsGroups || []).map(sg => {
                const executedCases = (sg.cases || []).filter(c => {
                  if (c.status !== 'executed') return false;

                  const data = extractCaseData(c, v, ch, sg);

                  if (filterStatus === 'completed' && !data.isCompleted) return false;
                  if (filterStatus === 'active' && (data.isCompleted || data.totalPaid === 0)) return false;
                  if (filterStatus === 'unpaid' && (data.isCompleted || data.totalPaid > 0)) return false;
                  if (filterStatus === 'overdue' && !data.isOverdue) return false;

                  if (filterSearch.trim()) {
                    const normSearch = normalizeArabicText(filterSearch);
                    const nMatch = normalizeArabicText(c.caseName || '').includes(normSearch);
                    const tMatch = normalizeArabicText(c.executedProjectType || c.projectType || '').includes(normSearch);
                    const idMatch = normalizeArabicText(c.nationalId || '').includes(normSearch);
                    if (!nMatch && !tMatch && !idMatch) return false;
                  }

                  return true;
                });

                if (executedCases.length === 0) return null;
                return { ...sg, cases: executedCases };
              }).filter(Boolean);

              if (groupsInChurch.length === 0) return null;
              return { ...ch, servantsGroups: groupsInChurch };
            }).filter(Boolean);

            // Group churches by regionName
            const groupedByRegion = churchesInVisit.reduce((acc, ch) => {
              const r = ch.regionName || 'منطقة غير محددة';
              if (!acc[r]) acc[r] = [];
              acc[r].push(ch);
              return acc;
            }, {});

            return (
              <div className="space-y-5">
                {/* Back button & Selected Visit Banner */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <button
                      type="button"
                      onClick={() => { setSelectedVisitIdForDetails(null); setFilterSearch(''); setFilterStatus('all'); setIsVisitSelectionMode(false); setSelectedVisitCaseIds(new Set()); }}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#002f6c] bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl transition-colors border border-blue-200 shadow-sm"
                    >
                      <ChevronRight size={16} />
                      <span>العودة لسجل الزيارات المنفذة</span>
                    </button>

                    <div className="text-xs text-gray-500 font-sans flex flex-wrap items-center gap-2">
                      <span className="bg-emerald-50 text-emerald-700 font-bold px-3 py-1 rounded-full border border-emerald-200">
                        {formatNumber(selectedVisitData.count)} مشروع منفذ بالزيارة
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsVisitSelectionMode(prev => {
                            if (prev) setSelectedVisitCaseIds(new Set());
                            return !prev;
                          });
                        }}
                        className={`text-xs font-bold px-3.5 py-1.5 rounded-xl shadow-sm flex items-center gap-1.5 transition-all border ${
                          isVisitSelectionMode
                            ? 'bg-indigo-700 text-white border-indigo-700 hover:bg-indigo-800'
                            : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                        }`}
                        title="تحديد عدة حالات من هذه الزيارة ونقلها معاً"
                      >
                        <ArrowRightLeft size={14} />
                        <span>{isVisitSelectionMode ? 'إنهاء وضع التحديد' : 'تحديد ونقل'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerBatchPayment(`سداد قسط للنزلة كلها (${v.location || 'زيارة'} - ${v.date})`, selectedVisitData.cases, v.id)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-1.5 rounded-xl shadow-sm flex items-center gap-1.5 transition-all"
                        title="تسجيل سداد قسط مجمع لجميع حالات النزلة الجارية"
                      >
                        <CreditCard size={15} />
                        <span>سداد النزلة كلها</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pt-2 border-t border-gray-100">
                    <div>
                      <div className="flex items-center flex-wrap gap-2 text-lg sm:text-xl font-bold text-[#002f6c]">
                        <span>🏛️</span>
                        <span>{v.location || 'زيارة بدون اسم'}</span>
                        <span className="text-gray-500 font-normal text-sm font-sans flex items-center gap-1 mr-2">
                          <Calendar size={14} /> {v.date}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenEditVisit(v)}
                          className="mr-2 inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-3 py-1.5 rounded-xl transition-all shadow-xs"
                          title="تعديل اسم وتاريخ النزلة وتاريخ أول قسط"
                        >
                          <Edit2 size={13} className="text-amber-700" />
                          <span>تعديل بيانات النزلة</span>
                        </button>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        تفاصيل سداد وأقساط مشاريع هذه الزيارة مقسمة حسب المناطق والكنائس ومجموعات الخدام
                      </p>
                    </div>

                    {/* Visit Quick Metrics Chips */}
                    <div className="flex flex-wrap gap-2 items-center">
                      <span className="bg-blue-50 text-blue-900 border border-blue-200 px-3 py-1 rounded-xl text-xs font-bold font-sans">
                        المصروف: {formatNumber(selectedVisitData.totalVal)} ج.م
                      </span>
                      <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1 rounded-xl text-xs font-bold font-sans">
                        المحصل: {formatNumber(selectedVisitData.paidVal)} ج.م ({selectedVisitData.progressPct}%)
                      </span>
                      <span className="bg-rose-50 text-rose-800 border border-rose-200 px-3 py-1 rounded-xl text-xs font-bold font-sans">
                        المتبقي النشط: {formatNumber(selectedVisitData.remVal)} ج.م
                      </span>
                      {(selectedVisitData.exempCount > 0 || (selectedVisitData.exemptedVal || 0) > 0) && (
                        <span className="bg-purple-50 text-purple-800 border border-purple-200 px-3 py-1 rounded-xl text-xs font-bold font-sans">
                          💜 الإعفاءات: {formatNumber(selectedVisitData.exemptedVal || 0)} ج.م ({formatNumber(selectedVisitData.exempCount || 0)} حالة)
                        </span>
                      )}
                      <span className="bg-amber-50 text-amber-900 border border-amber-200 px-3 py-1 rounded-xl text-xs font-bold font-sans">
                        القسط الشهري: {formatNumber(selectedVisitData.activeInst)} ج.م/شهر
                      </span>
                      {selectedVisitData.overdueCasesCount > 0 ? (
                        <span className="bg-rose-100 text-rose-800 border border-rose-300 px-3 py-1 rounded-xl text-xs font-bold font-sans">
                          ⚠️ المتأخرات: {formatNumber(selectedVisitData.overdueAmount)} ج.م ({selectedVisitData.overdueCasesCount} حالة • {selectedVisitData.overdueInstallments} قسط • {selectedVisitData.overduePct}%)
                        </span>
                      ) : (
                        <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1 rounded-xl text-xs font-bold font-sans">
                          ✅ السداد منتظم
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Visit-level Filters & Search */}
                  <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    {/* Status Tabs */}
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFilterStatus('all')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          filterStatus === 'all' 
                            ? 'bg-[#002f6c] text-white shadow-sm' 
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        الكل ({formatNumber(selectedVisitData.count)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterStatus('active')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          filterStatus === 'active' 
                            ? 'bg-amber-600 text-white shadow-sm' 
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        🔄 جاري ({formatNumber(selectedVisitData.actCount)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterStatus('completed')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          filterStatus === 'completed' 
                            ? 'bg-emerald-600 text-white shadow-sm' 
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        ✅ مكتمل ({formatNumber(selectedVisitData.compCount)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterStatus('unpaid')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          filterStatus === 'unpaid' 
                            ? 'bg-rose-600 text-white shadow-sm' 
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        ⏳ لم يبدأ ({formatNumber(selectedVisitData.unpCount)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterStatus('overdue')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          filterStatus === 'overdue' 
                            ? 'bg-rose-700 text-white shadow-sm' 
                            : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                        }`}
                      >
                        ⚠️ متأخر ({formatNumber(selectedVisitData.overdueCasesCount)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterStatus('exempted')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          filterStatus === 'exempted' 
                            ? 'bg-purple-700 text-white shadow-sm' 
                            : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200'
                        }`}
                      >
                        💜 معفى ({formatNumber(selectedVisitData.exempCount || 0)})
                      </button>
                    </div>

                    {/* Search inside visit */}
                    <div className="relative w-full sm:w-64">
                      <input
                        type="text"
                        value={filterSearch}
                        onChange={(e) => setFilterSearch(e.target.value)}
                        placeholder="بحث باسم المستفيد أو نوع المشروع..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-200 focus:border-[#002f6c] outline-none"
                      />
                      <Search size={14} className="absolute left-2.5 top-2 text-gray-400" />
                    </div>
                  </div>
                </div>

                {isVisitSelectionMode && (
                  <div className="sticky top-20 z-20 bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 shadow-md animate-fade-in">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-indigo-950">
                      <ArrowRightLeft size={16} className="text-indigo-700" />
                      <span>وضع التحديد للنقل — تم تحديد ({formatNumber(selectedVisitCaseIds.size)}) حالة</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={selectedVisitCaseIds.size === 0}
                        onClick={() => handleOpenTransfer(v.id, Array.from(selectedVisitCaseIds))}
                        className="px-4 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:opacity-45 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors flex items-center gap-1.5"
                      >
                        <ArrowRightLeft size={14} />
                        <span>نقل المحدد ({formatNumber(selectedVisitCaseIds.size)})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setSelectedVisitCaseIds(new Set()); setIsVisitSelectionMode(false); }}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 text-xs font-bold transition-colors"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}

                {/* Hierarchical Breakdown: Regions -> Churches -> Cases (Partitioned like Archive) */}
                {Object.keys(groupedByRegion).length === 0 ? (
                  <div className="bg-white rounded-2xl p-12 text-center text-gray-400 text-sm border border-gray-100 shadow-sm">
                    لا توجد مشاريع منفذة تطابق معايير البحث داخل هذه الزيارة.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {Object.entries(groupedByRegion).map(([regionName, churchesInReg]) => {
                      // Calculate Region Level Stats
                      let regCasesCount = 0;
                      let regTotalVal = 0;
                      let regPaidVal = 0;
                      let regOverdueAmount = 0;
                      let regOverdueInstallments = 0;
                      let regOverdueCasesCount = 0;

                      churchesInReg.forEach(ch => {
                        (ch.servantsGroups || []).forEach(sg => {
                          (sg.cases || []).forEach(c => {
                            const data = extractCaseData(c, v, ch, sg);
                            regCasesCount++;
                            regTotalVal += data.totalAmt;
                            regPaidVal += data.totalPaid;
                            if (data.isOverdue) {
                              regOverdueCasesCount++;
                              regOverdueAmount += data.overdueAmount;
                              regOverdueInstallments += data.overdueCount;
                            }
                          });
                        });
                      });

                      const regOverduePct = regCasesCount > 0 ? Math.round((regOverdueCasesCount / regCasesCount) * 100) : 0;

                      const isRegionExpanded = expandedRegions[regionName] !== false;

                      return (
                        <div key={regionName} className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                          {/* Region Accordion Header */}
                          <div
                            onClick={() => toggleRegion(regionName)}
                            className="p-4 sm:p-5 bg-gradient-to-r from-[#002f6c]/10 to-blue-50/40 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 cursor-pointer hover:bg-[#002f6c]/15 transition-colors select-none"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xl">🏛️</span>
                              <h3 className="font-bold text-base sm:text-lg text-[#002f6c]">{regionName}</h3>
                              <div className="flex flex-wrap gap-2 items-center mr-2">
                                <span className="bg-white text-[#002f6c] border border-blue-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                  ⛪ {formatNumber(churchesInReg.length)} كنائس
                                </span>
                                <span className="bg-white text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                  📊 {formatNumber(regCasesCount)} مشاريع منفذة
                                </span>
                                <span className="bg-white text-blue-900 border border-blue-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                  💰 {formatNumber(regTotalVal)} ج.م مصروف
                                </span>
                                <span className="bg-white text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                  ✅ {formatNumber(regPaidVal)} ج.م مسدد
                                </span>
                                {regOverdueCasesCount > 0 ? (
                                  <span className="bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                    ⚠️ المتأخرات: {formatNumber(regOverdueAmount)} ج.م ({regOverdueCasesCount} حالة • {regOverdueInstallments} قسط • {regOverduePct}%)
                                  </span>
                                ) : (
                                  <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                    ✅ السداد منتظم
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 mr-auto sm:mr-0 flex-wrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenEditVisit(v, 'region', regionName);
                                }}
                                className="bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-xs font-bold px-2.5 py-1.5 rounded-xl shadow-xs flex items-center gap-1 transition-all"
                                title={`تعديل موعد استحقاق أول قسط لجميع حالات منطقة ${regionName}`}
                              >
                                <span>🗓️</span>
                                <span>تاريخ أقساط المنطقة</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const regCases = [];
                                  churchesInReg.forEach(chItem => {
                                    (chItem.servantsGroups || []).forEach(sg => {
                                      (sg.cases || []).forEach(c => {
                                        if (c.status === 'executed') {
                                          regCases.push({ caseObj: c, churchName: chItem.churchName, regionName: chItem.regionName });
                                        }
                                      });
                                    });
                                  });
                                  triggerBatchPayment(`سداد قسط لمنطقة: ${regionName}`, regCases, v.id);
                                }}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-sm flex items-center gap-1.5 transition-all"
                                title={`تسجيل سداد قسط لجميع حالات منطقة ${regionName}`}
                              >
                                <CreditCard size={14} />
                                <span>سداد المنطقة كلها</span>
                              </button>
                              <div className="text-gray-500">
                                {isRegionExpanded ? <ChevronUp size={22} /> : <ChevronDown size={22} />}
                              </div>
                            </div>
                          </div>

                          {/* Churches within Region */}
                          {isRegionExpanded && (
                            <div className="divide-y divide-gray-100 bg-gray-50/40">
                              {churchesInReg.map(ch => {
                                let chCasesCount = 0;
                                let chTotalVal = 0;
                                let chPaidVal = 0;
                                let chOverdueAmount = 0;
                                let chOverdueInstallments = 0;
                                let chOverdueCasesCount = 0;

                                (ch.servantsGroups || []).forEach(sg => {
                                  (sg.cases || []).forEach(c => {
                                    const data = extractCaseData(c, v, ch, sg);
                                    chCasesCount++;
                                    chTotalVal += data.totalAmt;
                                    chPaidVal += data.totalPaid;
                                    if (data.isOverdue) {
                                      chOverdueCasesCount++;
                                      chOverdueAmount += data.overdueAmount;
                                      chOverdueInstallments += data.overdueCount;
                                    }
                                  });
                                });

                                const chOverduePct = chCasesCount > 0 ? Math.round((chOverdueCasesCount / chCasesCount) * 100) : 0;

                                const isChurchExpanded = expandedChurches[ch.id] !== false;

                                return (
                                  <div key={ch.id} className="bg-white">
                                    {/* Church Accordion Header */}
                                    <div
                                      onClick={() => toggleChurch(ch.id)}
                                      className="p-3.5 sm:p-4 bg-gray-50 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 cursor-pointer hover:bg-gray-100/80 transition-colors select-none"
                                    >
                                      <div className="flex items-center gap-2">
                                        <div className="text-gray-400">
                                          {isChurchExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                                        </div>
                                        <span className="text-base">⛪</span>
                                        <h4 className="font-bold text-sm sm:text-base text-gray-900">
                                          {ch.churchName}
                                          <span className="text-xs font-normal text-gray-500 mr-2">
                                            ({ch.regionName} {ch.villageName ? `• ${ch.villageName}` : ''})
                                          </span>
                                        </h4>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-2 mr-6 sm:mr-0">
                                        <span className="bg-white text-gray-700 border border-gray-200 px-2 py-0.5 rounded-md text-[11px] font-bold font-sans">
                                          👥 {formatNumber((ch.servantsGroups || []).length)} مجموعات
                                        </span>
                                        <span className="bg-white text-[#002f6c] border border-blue-200 px-2 py-0.5 rounded-md text-[11px] font-bold font-sans">
                                          📊 {formatNumber(chCasesCount)} مشاريع
                                        </span>
                                        <span className="bg-white text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md text-[11px] font-bold font-sans">
                                          💰 {formatNumber(chTotalVal)} ج.م
                                        </span>
                                        {chOverdueCasesCount > 0 ? (
                                          <span className="bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-md text-[11px] font-bold font-sans">
                                            ⚠️ المتأخرات: {formatNumber(chOverdueAmount)} ج.م ({chOverdueCasesCount} حالة • {chOverdueInstallments} قسط • {chOverduePct}%)
                                          </span>
                                        ) : (
                                          <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md text-[11px] font-bold font-sans">
                                            ✅ السداد منتظم
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleOpenEditVisit(v, 'church', ch.regionName, ch.id, ch.churchName);
                                          }}
                                          className="bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-[11px] font-bold px-2 py-1 rounded-lg shadow-xs flex items-center gap-1 transition-all mr-1"
                                          title={`تعديل موعد استحقاق أول قسط لكنيسة ${ch.churchName}`}
                                        >
                                          <span>🗓️</span>
                                          <span>تاريخ أقساط الكنيسة</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            const chCases = [];
                                            (ch.servantsGroups || []).forEach(sg => {
                                              (sg.cases || []).forEach(c => {
                                                if (c.status === 'executed') {
                                                  chCases.push({ caseObj: c, churchName: ch.churchName, regionName: ch.regionName });
                                                }
                                              });
                                            });
                                            triggerBatchPayment(`سداد قسط لكنيسة: ${ch.churchName}`, chCases, v.id);
                                          }}
                                          className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shadow-sm flex items-center gap-1 transition-all mr-1"
                                          title={`تسجيل سداد قسط لجميع حالات كنيسة ${ch.churchName}`}
                                        >
                                          <CreditCard size={13} />
                                          <span>سداد الكنيسة كلها</span>
                                        </button>
                                      </div>
                                    </div>

                                    {/* Church Cases Container (Desktop Table + Mobile Cards) */}
                                    {isChurchExpanded && (() => {
                                      let serial = 1;
                                      const casesList = [];
                                      (ch.servantsGroups || []).forEach(sg => {
                                        (sg.cases || []).forEach(c => {
                                          const data = extractCaseData(c, v, ch, sg);
                                          const pPct = data.totalAmt > 0 ? Math.min(100, Math.round((data.totalPaid / data.totalAmt) * 100)) : 0;
                                          casesList.push({
                                            serial: serial++,
                                            ...data,
                                            pPct
                                          });
                                        });
                                      });

                                      return (
                                        <div>
                                          {/* Desktop Table View (Hidden on mobile < 768px) */}
                                          <div className="hidden md:block overflow-x-auto">
                                            <table className="w-full text-right text-xs">
                                              <thead className="bg-[#002f6c] text-white">
                                                <tr>
                                                  {isVisitSelectionMode && (() => {
                                                    const allChSelected = casesList.length > 0 && casesList.every(it => selectedVisitCaseIds.has(it.caseObj.id));
                                                    return (
                                                      <th className="p-3 w-10 text-center">
                                                        <input
                                                          type="checkbox"
                                                          checked={allChSelected}
                                                          onChange={() => toggleSelectVisitChurch(casesList, !allChSelected)}
                                                          className="rounded border-white/60 text-indigo-600 focus:ring-0 cursor-pointer"
                                                          title="تحديد كل حالات هذه الكنيسة"
                                                        />
                                                      </th>
                                                    );
                                                  })()}
                                                  <th className="p-3">#</th>
                                                  <th className="p-3">الخدام</th>
                                                  <th className="p-3">اسم المستفيد</th>
                                                  <th className="p-3">نوع المشروع المنفذ</th>
                                                  <th className="p-3 font-sans">أصل المبلغ</th>
                                                  <th className="p-3 font-sans">القسط والمدة</th>
                                                  <th className="p-3 font-sans">المسدد / المتبقي</th>
                                                  <th className="p-3">نسبة السداد</th>
                                                  <th className="p-3 text-center">حالة السداد</th>
                                                  <th className="p-3 text-center">إجراء السداد</th>
                                                </tr>
                                              </thead>
                                              <tbody className="divide-y divide-gray-100 bg-white">
                                                {casesList.map(item => {
                                                  const isChecked = isVisitSelectionMode && selectedVisitCaseIds.has(item.caseObj.id);
                                                  return (
                                                  <tr key={item.caseObj.id || item.serial} className={isChecked ? "bg-indigo-50/70 transition-colors" : "hover:bg-blue-50/50 transition-colors"}>
                                                    {isVisitSelectionMode && (
                                                      <td className="p-3 text-center">
                                                        <input
                                                          type="checkbox"
                                                          checked={isChecked}
                                                          onChange={() => toggleSelectVisitCase(item.caseObj.id)}
                                                          className="rounded border-gray-300 text-indigo-700 focus:ring-indigo-500 cursor-pointer w-4 h-4"
                                                        />
                                                      </td>
                                                    )}
                                                    <td className="p-3 font-sans font-bold text-gray-400">{item.serial}</td>
                                                    <td className="p-3 text-gray-600 max-w-[130px] truncate" title={item.servantsNames}>
                                                      {item.servantsNames || '—'}
                                                    </td>
                                                    <td className="p-3 font-bold text-gray-900">
                                                      <div>{item.caseObj.caseName}</div>
                                                      {item.caseObj.nationalId && (
                                                        <div className="text-[10px] text-gray-500 font-sans">{item.caseObj.nationalId}</div>
                                                      )}
                                                    </td>
                                                    <td className="p-3">
                                                      <span className="bg-blue-50 text-blue-900 border border-blue-200 px-2.5 py-0.5 rounded-full text-[11px] font-medium">
                                                        {item.caseObj.executedProjectType || item.caseObj.projectType || 'مشروع'}
                                                      </span>
                                                      {item.caseObj.executionDate && (
                                                        <div className="text-[10px] text-gray-500 font-sans mt-0.5">نفذ: {item.caseObj.executionDate}</div>
                                                      )}
                                                    </td>
                                                    <td className="p-3 font-sans font-bold text-gray-900 text-sm">
                                                      {formatNumber(item.totalAmt)} ج.م
                                                    </td>
                                                    <td className="p-3">
                                                      <div className="font-sans font-bold text-amber-800">{formatNumber(item.monthlyAmt)} ج.م / شهر</div>
                                                      <div className="text-[10px] text-gray-500 font-sans">{item.totalMonths} شهر استحقاق</div>
                                                    </td>
                                                    <td className="p-3">
                                                      <div className="font-sans font-bold text-emerald-700">{formatNumber(item.totalPaid)} ج.م مسدد</div>
                                                      {item.isExempted ? (
                                                        <div className="font-sans text-[11px] text-purple-700 font-bold">معفى: {formatNumber(item.exemptedAmount)} ج.م</div>
                                                      ) : (
                                                        <div className="font-sans text-[11px] text-rose-600 font-bold">متبقي: {formatNumber(item.remainingAmt)} ج.م</div>
                                                      )}
                                                    </td>
                                                    <td className="p-3 w-32">
                                                      <div className="flex justify-between text-[10px] font-bold font-sans text-gray-600 mb-1">
                                                        <span>{item.pPct}%</span>
                                                      </div>
                                                      <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                                                        <div 
                                                          className={`h-full ${item.isExempted ? 'bg-purple-500' : (item.isCompleted ? 'bg-emerald-500' : 'bg-blue-600')}`} 
                                                          style={{ width: `${item.pPct}%` }}
                                                        ></div>
                                                      </div>
                                                    </td>
                                                    <td className="p-3 text-center">
                                                      {item.isExempted ? (
                                                        <span className="bg-purple-100 text-purple-800 border border-purple-300 px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 shadow-xs">
                                                          <span>💜</span> معفى ({item.exemptionReason || 'وفاة'})
                                                        </span>
                                                      ) : item.isCompleted ? (
                                                        <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                                                          <span>✅</span> مكتمل
                                                        </span>
                                                      ) : item.isOverdue ? (
                                                        <span className="bg-rose-100 text-rose-800 border border-rose-300 px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 font-sans" title={`المستحق حتى اليوم: ${formatNumber(item.expectedDueAmount)} ج.م`}>
                                                          <span>⚠️</span> متأخر ({item.overdueCount} قسط • {formatNumber(item.overdueAmount)} ج.م)
                                                        </span>
                                                      ) : item.totalPaid > 0 ? (
                                                        <span className="bg-amber-100 text-amber-800 border border-amber-300 px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                                                          <span>🔄</span> جاري
                                                        </span>
                                                      ) : (
                                                        <span className="bg-gray-100 text-gray-700 border border-gray-300 px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                                                          <span>⏳</span> لم يبدأ
                                                        </span>
                                                      )}
                                                    </td>
                                                    <td className="p-3 text-center">
                                                      <div className="flex items-center justify-center gap-1">
                                                        <button
                                                          type="button"
                                                          onClick={() => setActiveModalCaseInfo(item)}
                                                          className="bg-[#002f6c] hover:bg-[#001f4c] text-white text-xs font-bold px-2.5 py-1.5 rounded-lg shadow-sm flex items-center justify-center gap-1 transition-colors"
                                                        >
                                                          <span>💵</span>
                                                          <span>سداد ومتابعة</span>
                                                        </button>
                                                        <button
                                                          type="button"
                                                          onClick={() => handleOpenEditCase(item)}
                                                          className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold p-1.5 rounded-lg shadow-2xs flex items-center justify-center transition-colors"
                                                          title="تعديل بيانات الحالة ومبلغها وقسطها"
                                                        >
                                                          <Edit2 size={13} className="text-amber-700" />
                                                        </button>
                                                        <button
                                                          type="button"
                                                          onClick={() => handleOpenTransfer(item.visitId, [item.caseObj.id])}
                                                          className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold p-1.5 rounded-lg shadow-2xs flex items-center justify-center transition-colors"
                                                          title="نقل الحالة لكنيسة أخرى"
                                                        >
                                                          <ArrowRightLeft size={13} />
                                                        </button>
                                                      </div>
                                                    </td>
                                                  </tr>
                                                  );
                                                })}
                                              </tbody>
                                            </table>
                                          </div>

                                          {/* Mobile Touch Cards View (Shown only on mobile < 768px) */}
                                          <div className="md:hidden divide-y divide-gray-100 p-3 space-y-3 bg-gray-50/60">
                                            {casesList.map(item => {
                                              const isChecked = isVisitSelectionMode && selectedVisitCaseIds.has(item.caseObj.id);
                                              return (
                                              <div key={item.caseObj.id || item.serial} className={isChecked ? "bg-indigo-50/70 rounded-2xl p-4 border-2 border-indigo-400 shadow-sm space-y-3" : "bg-white rounded-2xl p-4 border border-gray-200 shadow-sm space-y-3"}>
                                                <div className="flex justify-between items-start gap-2">
                                                  <div className="flex items-start gap-2">
                                                    {isVisitSelectionMode && (
                                                      <input
                                                        type="checkbox"
                                                        checked={isChecked}
                                                        onChange={() => toggleSelectVisitCase(item.caseObj.id)}
                                                        className="rounded border-gray-300 text-indigo-700 focus:ring-indigo-500 cursor-pointer w-4 h-4 mt-0.5"
                                                      />
                                                    )}
                                                    <div>
                                                      <div className="font-bold text-sm text-gray-900">{item.caseObj.caseName}</div>
                                                      {item.caseObj.nationalId && (
                                                        <div className="text-[11px] text-gray-500 font-sans mt-0.5">رقم قومي: {item.caseObj.nationalId}</div>
                                                      )}
                                                      <div className="text-[11px] text-gray-500 mt-1">الخدام: {item.servantsNames || '—'}</div>
                                                    </div>
                                                  </div>
                                                  {item.isExempted ? (
                                                    <span className="bg-purple-100 text-purple-800 border border-purple-300 px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 shadow-xs">
                                                      💜 معفى ({item.exemptionReason || 'وفاة'})
                                                    </span>
                                                  ) : item.isCompleted ? (
                                                    <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0">
                                                      ✅ مكتمل
                                                    </span>
                                                  ) : item.isOverdue ? (
                                                    <span className="bg-rose-100 text-rose-800 border border-rose-300 px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 font-sans">
                                                      ⚠️ متأخر ({item.overdueCount} قسط • {formatNumber(item.overdueAmount)} ج.م)
                                                    </span>
                                                  ) : item.totalPaid > 0 ? (
                                                    <span className="bg-amber-100 text-amber-800 border border-amber-300 px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0">
                                                      🔄 جاري
                                                    </span>
                                                  ) : (
                                                    <span className="bg-gray-100 text-gray-700 border border-gray-300 px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0">
                                                      ⏳ لم يبدأ
                                                    </span>
                                                  )}
                                                </div>

                                                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                                  <span className="bg-blue-50 text-blue-900 border border-blue-200 px-2.5 py-0.5 rounded-md text-[11px] font-medium">
                                                    🏷️ {item.caseObj.executedProjectType || item.caseObj.projectType || 'مشروع'}
                                                  </span>
                                                  {item.caseObj.executionDate && (
                                                    <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-md text-[10px] font-sans">
                                                      تاريخ التنفيذ: {item.caseObj.executionDate}
                                                    </span>
                                                  )}
                                                </div>

                                                {/* 3-col Numbers Grid */}
                                                <div className="grid grid-cols-3 gap-2 text-center bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                                                  <div>
                                                    <div className="text-[10px] text-gray-500">أصل المبلغ</div>
                                                    <div className="font-bold text-xs font-sans text-gray-900 mt-0.5">{formatNumber(item.totalAmt)} ج.م</div>
                                                  </div>
                                                  <div>
                                                    <div className="text-[10px] text-gray-500">المسدد</div>
                                                    <div className="font-bold text-xs font-sans text-emerald-700 mt-0.5">{formatNumber(item.totalPaid)} ج.م</div>
                                                  </div>
                                                  <div>
                                                    <div className="text-[10px] text-gray-500">{item.isExempted ? 'المعفى المسقط' : 'المتبقي'}</div>
                                                    <div className={`font-bold text-xs font-sans mt-0.5 ${item.isExempted ? 'text-purple-700' : 'text-rose-600'}`}>
                                                      {formatNumber(item.isExempted ? item.exemptedAmount : item.remainingAmt)} ج.م
                                                    </div>
                                                  </div>
                                                </div>

                                                {/* Installment & Progress Bar */}
                                                <div className="space-y-1">
                                                  <div className="flex justify-between text-[11px] text-gray-600 font-sans">
                                                    <span>القسط: <strong className="text-amber-800">{formatNumber(item.monthlyAmt)}</strong> ج.م / شهر ({item.totalMonths} شهر)</span>
                                                    <span className="font-bold text-[#002f6c]">{item.pPct}%</span>
                                                  </div>
                                                  <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                                                    <div 
                                                      className={`h-full ${item.isCompleted ? 'bg-emerald-500' : 'bg-blue-600'}`} 
                                                      style={{ width: `${item.pPct}%` }}
                                                    />
                                                  </div>
                                                </div>

                                                {/* Action Button */}
                                                <div className="flex items-center gap-1.5">
                                                  <button
                                                    type="button"
                                                    onClick={() => setActiveModalCaseInfo(item)}
                                                    className="flex-1 bg-[#002f6c] hover:bg-[#001f4c] text-white text-xs font-bold py-2.5 px-3 rounded-xl shadow-sm flex items-center justify-center gap-1.5 transition-colors"
                                                  >
                                                    <span>💵</span>
                                                    <span>سداد ومتابعة الأقساط</span>
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => handleOpenEditCase(item)}
                                                    className="p-2.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 transition-colors"
                                                    title="تعديل بيانات الحالة"
                                                  >
                                                    <Edit2 size={15} className="text-amber-700" />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => handleOpenTransfer(item.visitId, [item.caseObj.id])}
                                                    className="p-2.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors"
                                                    title="نقل الحالة لكنيسة أخرى"
                                                  >
                                                    <ArrowRightLeft size={15} />
                                                  </button>
                                                </div>
                                              </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      );
                                    })()}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })() : (
            /* ========================================================= */
            /* VIEW MODE 2 & 3: VISITS RECORD (CARDS) OR ALL CASES (TABLE) */
            /* ========================================================= */
            <div className="space-y-4">
              {/* View Switcher Tabs: سجل الزيارات المنفذة OR عرض كل الحالات مباشرة */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-2 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setViewMode('visits')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                      viewMode === 'visits'
                        ? 'bg-[#002f6c] text-white shadow-sm'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <span>🗂️ سجل الزيارات المنفذة</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-sans ${viewMode === 'visits' ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-800'}`}>
                      {formatNumber(visitsWithExecuted.length)} زيارة
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('regions')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                      viewMode === 'regions'
                        ? 'bg-[#002f6c] text-white shadow-sm'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <span>🏛️ دليل المناطق والكنائس</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-sans ${viewMode === 'regions' ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-800'}`}>
                      {formatNumber(geoRegionsData.length)} منطقة
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('allCases')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                      viewMode === 'allCases'
                        ? 'bg-[#002f6c] text-white shadow-sm'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <span>📋 عرض كل الحالات مباشرة</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-sans ${viewMode === 'allCases' ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-800'}`}>
                      {formatNumber(allExecutedCases.length)} حالة
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setViewMode('analytics'); setSelectedAnalyticsCategory(null); }}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                      viewMode === 'analytics'
                        ? 'bg-purple-700 text-white shadow-sm ring-2 ring-purple-400/30'
                        : 'bg-purple-50 text-purple-800 hover:bg-purple-100 border border-purple-200'
                    }`}
                  >
                    <span>📊 تحليل وتوزيع المشاريع</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-sans ${viewMode === 'analytics' ? 'bg-white/20 text-white' : 'bg-purple-200 text-purple-900'}`}>
                      {formatNumber(projectAnalyticsData.list.length)} أنشطة
                    </span>
                  </button>
                </div>

                {/* Region Filter & Search Inputs */}
                <div className="flex flex-col sm:flex-row items-center gap-2">
                  <div className="relative w-full sm:w-56">
                    <input
                      type="text"
                      value={filterSearch}
                      onChange={(e) => setFilterSearch(e.target.value)}
                      placeholder={viewMode === 'visits' ? "بحث باسم المنطقة أو التاريخ..." : viewMode === 'regions' ? "بحث بالمنطقة أو الكنيسة أو المستفيد..." : "بحث باسم المستفيد أو المشروع..."}
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-200 focus:border-[#002f6c] outline-none"
                    />
                    <Search size={14} className="absolute left-2.5 top-2 text-gray-400" />
                  </div>

                  <select
                    value={filterRegion}
                    onChange={(e) => { setFilterRegion(e.target.value); setFilterChurch(''); }}
                    className="w-full sm:w-44 py-1.5 px-2 text-xs rounded-xl border border-gray-200 focus:border-[#002f6c] outline-none bg-white font-medium"
                  >
                    <option value="">🗺️ كل المناطق ({formatNumber(uniqueRegions.length)})</option>
                    {uniqueRegions.map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* ---------------------------------------------------- */}
              {/* SUBVIEW A: VISITS RECORD (GRID OF EXECUTED VISITS)   */}
              {/* ---------------------------------------------------- */}
              {viewMode === 'visits' && (
                <div>
                  {filteredVisits.length === 0 ? (
                    <div className="bg-white rounded-2xl p-12 text-center text-gray-400 text-sm border border-gray-100 shadow-sm space-y-3">
                      <div className="text-3xl">🗂️</div>
                      <div className="font-bold text-gray-700">لا توجد زيارات بمشاريع منفذة مطابقة لمعايير البحث.</div>
                      <p className="text-xs text-gray-500">
                        يمكنك إضافة مشروع سابق يدوياً أو استيراد مشاريع من ملف Excel، أو اعتماد تنفيذ المشاريع من سجل الزيارات.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                      {filteredVisits.map(item => {
                        const v = item.visit;
                        const isFullyCollected = item.compCount === item.count;

                        return (
                          <div
                            key={v.id}
                            onClick={() => { setSelectedVisitIdForDetails(v.id); setFilterSearch(''); setFilterStatus('all'); }}
                            className="bg-white rounded-2xl shadow-sm border border-gray-200 hover:border-[#002f6c]/40 hover:shadow-md transition-all p-5 cursor-pointer flex flex-col justify-between group relative overflow-hidden"
                          >
                            {/* Top decorative accent */}
                            <div className={`absolute top-0 right-0 left-0 h-1.5 ${isFullyCollected ? 'bg-emerald-500' : 'bg-[#002f6c]'}`} />

                            <div className="space-y-3">
                              {/* Card Header: Location & Date */}
                              <div className="flex justify-between items-start gap-2 pt-1">
                                <div>
                                  <h3 className="font-bold text-base sm:text-lg text-gray-900 group-hover:text-[#002f6c] transition-colors flex items-center gap-1.5">
                                    <span>🏛️</span>
                                    <span>{v.location || 'زيارة بدون اسم'}</span>
                                  </h3>
                                  <div className="flex items-center justify-between gap-2 mt-1">
                                    <div className="text-xs text-gray-500 font-sans flex items-center gap-1">
                                      <Calendar size={13} className="text-gray-400" />
                                      <span>تاريخ الزيارة: {v.date}</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); handleOpenEditVisit(v); }}
                                      className="text-[11px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-lg flex items-center gap-1 transition-colors shadow-xs"
                                      title="تعديل اسم وتاريخ النزلة وتاريخ أول قسط"
                                    >
                                      <Edit2 size={11} className="text-amber-700" />
                                      <span>تعديل</span>
                                    </button>
                                  </div>
                                </div>

                                <span className="bg-blue-50 text-[#002f6c] border border-blue-200 px-2.5 py-1 rounded-full text-xs font-bold font-sans whitespace-nowrap shadow-sm">
                                  📊 {formatNumber(item.count)} مشروع
                                </span>
                              </div>

                              {/* Repayment Progress Bar */}
                              <div className="bg-gray-50 p-3 rounded-xl border border-gray-100 space-y-1.5">
                                <div className="flex justify-between items-center text-xs font-bold font-sans">
                                  <span className="text-gray-600">نسبة السداد المحصل:</span>
                                  <span className={item.progressPct >= 100 ? 'text-emerald-700 font-extrabold' : 'text-[#002f6c]'}>
                                    {item.progressPct}%
                                  </span>
                                </div>
                                <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full transition-all duration-500 ${isFullyCollected ? 'bg-emerald-500' : 'bg-blue-600'}`}
                                    style={{ width: `${item.progressPct}%` }}
                                  />
                                </div>
                                <div className="flex justify-between items-center text-[10px] text-gray-500 font-sans pt-0.5">
                                  <span>{formatNumber(item.compCount)} مكتمل</span>
                                  <span>{formatNumber(item.actCount)} جاري</span>
                                  <span>{formatNumber(item.unpCount)} لم يبدأ</span>
                                </div>
                              </div>

                              {/* Financial Numbers Grid */}
                              <div className="grid grid-cols-2 gap-2 text-xs">
                                <div className="bg-blue-50/50 p-2 rounded-lg border border-blue-100">
                                  <div className="text-[10px] text-gray-500">المصروف المنفذ</div>
                                  <div className="font-bold font-sans text-blue-900 text-sm mt-0.5">
                                    {formatNumber(item.totalVal)} <span className="text-[10px] font-normal">ج.م</span>
                                  </div>
                                </div>

                                <div className="bg-emerald-50/50 p-2 rounded-lg border border-emerald-100">
                                  <div className="text-[10px] text-gray-500">المسدد المحصل</div>
                                  <div className="font-bold font-sans text-emerald-800 text-sm mt-0.5">
                                    {formatNumber(item.paidVal)} <span className="text-[10px] font-normal">ج.م</span>
                                  </div>
                                </div>

                                <div className="bg-rose-50/50 p-2 rounded-lg border border-rose-100">
                                  <div className="text-[10px] text-gray-500">المتبقي للتحصيل</div>
                                  <div className="font-bold font-sans text-rose-800 text-sm mt-0.5">
                                    {formatNumber(item.remVal)} <span className="text-[10px] font-normal">ج.م</span>
                                  </div>
                                </div>

                                <div className="bg-amber-50/50 p-2 rounded-lg border border-amber-100">
                                  <div className="text-[10px] text-gray-500">القسط الشهري</div>
                                  <div className="font-bold font-sans text-amber-900 text-sm mt-0.5">
                                    {formatNumber(item.activeInst)} <span className="text-[10px] font-normal">ج.م</span>
                                  </div>
                                </div>
                              </div>

                              {/* Overdue Summary Pill */}
                              {item.overdueAmount > 0 ? (
                                <div className="bg-rose-50 border border-rose-200 rounded-xl p-2.5 text-xs flex justify-between items-center text-rose-800 font-sans">
                                  <div className="flex items-center gap-1 font-bold">
                                    <span>⚠️ المتأخرات:</span>
                                    <span>{formatNumber(item.overdueAmount)} ج.م</span>
                                  </div>
                                  <div className="text-[11px] text-rose-600 font-medium">
                                    {item.overdueCasesCount} حالة • {item.overdueInstallments} قسط ({item.overduePct}%)
                                  </div>
                                </div>
                              ) : (
                                <div className="bg-emerald-50/70 border border-emerald-200/60 rounded-xl p-2 text-xs flex justify-between items-center text-emerald-800 font-sans">
                                  <span className="font-bold flex items-center gap-1">
                                    <span>✅</span> السداد منتظم
                                  </span>
                                  <span className="text-[11px] text-emerald-600 font-medium">لا توجد أقساط متأخرة</span>
                                </div>
                              )}
                            </div>

                            {/* Card Footer Button */}
                            <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                              <span className="text-xs font-bold text-[#002f6c] group-hover:underline flex items-center gap-1">
                                <span>فتح تفاصيل ومتابعة الأقساط</span>
                                <ChevronRight size={14} className="rotate-180 text-[#002f6c]" />
                              </span>

                              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                {!isFullyCollected && (
                                  <button
                                    type="button"
                                    onClick={() => triggerBatchPayment(`سداد قسط للنزلة كلها (${v.location || 'زيارة'} - ${v.date})`, item.cases, v.id)}
                                    className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1"
                                    title="سداد قسط للنزلة كلها"
                                  >
                                    <CreditCard size={13} />
                                    <span>سداد النزلة</span>
                                  </button>
                                )}
                                {isFullyCollected ? (
                                  <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-300">
                                    ✅ مكتمل بالكامل
                                  </span>
                                ) : (
                                  <span className="bg-gray-100 text-gray-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                    {formatNumber(item.count - item.compCount)} متبقي
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ---------------------------------------------------- */}
              {/* ---------------------------------------------------- */}
              {/* SUBVIEW: REGIONS & CHURCHES HIERARCHICAL VIEW        */}
              {/* ---------------------------------------------------- */}
              {viewMode === 'regions' && (
                <InstallmentsGeoView
                  geoRegionsData={geoRegionsData}
                  filteredGeoRegions={filteredGeoRegions}
                  expandedGeoRegions={expandedGeoRegions}
                  toggleGeoRegion={toggleGeoRegion}
                  expandedGeoChurches={expandedGeoChurches}
                  toggleGeoChurch={toggleGeoChurch}
                  triggerBatchPayment={triggerBatchPayment}
                  setActiveModalCaseInfo={setActiveModalCaseInfo}
                  setEditingCaseInfo={setEditingCaseInfo}
                  handleDeleteCase={handleDeleteCase}
                  onOpenTransfer={handleOpenTransfer}
                />
              )}

              {/* ---------------------------------------------------- */}
              {/* SUBVIEW B: ALL CASES (TABLE + MOBILE CARDS VIEW)     */}
              {/* ---------------------------------------------------- */}
              {viewMode === 'allCases' && (
                <InstallmentsTableView
                  allExecutedCases={allExecutedCases}
                  filteredCases={filteredCases}
                  filterStatus={filterStatus}
                  setFilterStatus={setFilterStatus}
                  filterChurch={filterChurch}
                  setFilterChurch={setFilterChurch}
                  uniqueChurches={uniqueChurches}
                  activeCount={activeCount}
                  completedCount={completedCount}
                  unpaidCount={unpaidCount}
                  overdueCasesCount={overdueCasesCount}
                  exemptedCasesCount={exemptedCasesCount}
                  projectAnalyticsData={projectAnalyticsData}
                  selectedAnalyticsCategory={selectedAnalyticsCategory}
                  setSelectedAnalyticsCategory={setSelectedAnalyticsCategory}
                  setShowProjectDictModal={setShowProjectDictModal}
                  setActiveModalCaseInfo={setActiveModalCaseInfo}
                  onEditCase={handleOpenEditCase}
                  onOpenTransfer={handleOpenTransfer}
                />
              )}
            </div>
          )}

          {/* Installment Detail Modal */}
          {activeModalCaseInfo && (
            <InstallmentModal
              caseObj={activeModalCaseInfo.caseObj}
              churchName={activeModalCaseInfo.churchName}
              regionName={activeModalCaseInfo.regionName}
              visitDate={activeModalCaseInfo.visitDate || ''}
              onSavePayments={handleSavePayments}
              onClose={() => setActiveModalCaseInfo(null)}
            />
          )}

          {/* Add Legacy Project Modal (Manual) */}
          {showAddLegacyModal && (
            <AddLegacyProjectModal
              allVisits={allVisits}
              onUpdateVisit={onUpdateVisit}
              onOpenImportExcel={() => {
                setShowAddLegacyModal(false);
                setShowImportLegacyModal(true);
              }}
              onClose={() => setShowAddLegacyModal(false)}
            />
          )}

          {/* Import Legacy Projects from Excel Modal */}
          {showImportLegacyModal && (
            <ImportLegacyExcelModal
              allVisits={allVisits}
              onUpdateVisit={onUpdateVisit}
              onClose={() => setShowImportLegacyModal(false)}
            />
          )}

          {/* Batch Payment Modal (سداد مجمع للنزلة / المنطقة / الكنيسة) */}
          {batchPaymentConfig && (
            <BatchPaymentModal
              title={batchPaymentConfig.title}
              targetCases={batchPaymentConfig.targetCases}
              onConfirm={handleExecuteBatchPayment}
              onClose={() => setBatchPaymentConfig(null)}
            />
          )}

          {/* Edit Visit Modal (تعديل بيانات النزلة وتاريخ أول قسط) */}
          {editingVisitInfo && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
              <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden animate-scale-in">
                {/* Header (Fixed at top) */}
                <div className="bg-[#002f6c] text-white p-4 flex justify-between items-center shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">✏️</span>
                    <div>
                      <h3 className="font-bold text-base">تعديل بيانات النزلة وتاريخ الأقساط</h3>
                      <p className="text-blue-200 text-xs">تعديل اسم الزيارة، تاريخ التنفيذ، وموعد بدء أول قسط</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingVisitInfo(null)}
                    className="text-white/70 hover:text-white p-1 rounded-lg text-lg"
                  >
                    ✕
                  </button>
                </div>

                {/* Form Body (Scrollable with flex-1) */}
                <form onSubmit={handleSaveVisitEdits} className="flex flex-col flex-1 overflow-hidden min-h-0">
                  <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 text-xs">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        اسم النزلة / المراكز / المناطق *
                      </label>
                      <input
                        type="text"
                        required
                        value={editingVisitInfo.location}
                        onChange={(e) => setEditingVisitInfo(prev => ({ ...prev, location: e.target.value }))}
                        placeholder="مثال: ابو قرقاص + مطاي"
                        className="w-full rounded-xl border border-gray-300 p-2.5 text-xs font-bold text-[#002f6c] outline-none focus:border-[#002f6c]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          تاريخ النزلة / التنفيذ *
                        </label>
                        <input
                          type="date"
                          required
                          value={editingVisitInfo.date}
                          onChange={(e) => setEditingVisitInfo(prev => ({ ...prev, date: e.target.value }))}
                          className="w-full rounded-xl border border-gray-300 p-2 text-xs font-sans outline-none focus:border-[#002f6c]"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-emerald-900 mb-1">
                          🗓️ موعد استحقاق أول قسط *
                        </label>
                        <input
                          type="date"
                          required
                          value={editingVisitInfo.firstInstallmentDate}
                          onChange={(e) => setEditingVisitInfo(prev => ({ ...prev, firstInstallmentDate: e.target.value }))}
                          className="w-full rounded-xl border-2 border-emerald-400 p-2 text-xs font-sans font-bold text-emerald-950 outline-none focus:border-[#002f6c]"
                        />
                      </div>
                    </div>

                    {/* Scope Indicator & Selector */}
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-bold text-[#002f6c] text-xs flex items-center gap-1.5">
                          <span>🎯</span>
                          <span>نطاق وطريقة تطبيق تاريخ القسط:</span>
                        </span>
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white text-[#002f6c] border border-blue-300 shadow-xs">
                          {editingVisitInfo.scopeType === 'region' 
                            ? `منطقة موحدة: ${editingVisitInfo.selectedRegion}` 
                            : editingVisitInfo.scopeType === 'church' 
                              ? `كنيسة موحدة: ${editingVisitInfo.selectedChurchName}` 
                              : editingVisitInfo.scopeType === 'custom_churches'
                                ? 'جدول تواريخ لكل كنيسة'
                                : editingVisitInfo.scopeType === 'custom_regions'
                                  ? 'جدول تواريخ لكل منطقة'
                                  : 'تاريخ موحد للنزلة بالكامل'}
                        </span>
                      </div>
                      
                      {/* Scope Type Tabs */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => setEditingVisitInfo(prev => ({ ...prev, scopeType: 'all' }))}
                          className={`py-1.5 px-2 rounded-lg font-bold text-xs transition-all border ${
                            editingVisitInfo.scopeType === 'all'
                              ? 'bg-[#002f6c] text-white border-[#002f6c] shadow-xs'
                              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
                          }`}
                        >
                          🏛️ النزلة كلها
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingVisitInfo(prev => {
                            const targetV = allVisits.find(v => v.id === prev.visitId);
                            const firstCanonReg = getCanonicalRegion((targetV?.churches || [])[0]?.regionName);
                            const nextReg = getCanonicalRegion(prev.selectedRegion) || firstCanonReg;
                            const nextDate = (nextReg && prev.regionDatesMap && prev.regionDatesMap[nextReg]) || prev.firstInstallmentDate;
                            return {
                              ...prev,
                              scopeType: 'region',
                              selectedRegion: nextReg,
                              firstInstallmentDate: nextDate
                            };
                          })}
                          className={`py-1.5 px-2 rounded-lg font-bold text-xs transition-all border ${
                            editingVisitInfo.scopeType === 'region'
                              ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
                          }`}
                        >
                          📍 منطقة محددة
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingVisitInfo(prev => ({ ...prev, scopeType: 'custom_regions' }))}
                          className={`py-1.5 px-2 rounded-lg font-bold text-xs transition-all border ${
                            editingVisitInfo.scopeType === 'custom_regions'
                              ? 'bg-amber-700 text-white border-amber-700 shadow-xs'
                              : 'bg-white text-amber-900 border-amber-200 hover:bg-amber-50'
                          }`}
                        >
                          📑 تاريخ لكل منطقة
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingVisitInfo(prev => {
                            const firstCh = (allVisits.find(v => v.id === prev.visitId)?.churches || [])[0];
                            const nextChId = prev.selectedChurchId || (firstCh?.id || '');
                            const nextDate = (nextChId && prev.churchDatesMap && prev.churchDatesMap[nextChId]) || prev.firstInstallmentDate;
                            return {
                              ...prev,
                              scopeType: 'church',
                              selectedRegion: getCanonicalRegion(prev.selectedRegion) || getCanonicalRegion(firstCh?.regionName),
                              selectedChurchId: nextChId,
                              selectedChurchName: prev.selectedChurchName || (firstCh?.churchName || ''),
                              firstInstallmentDate: nextDate
                            };
                          })}
                          className={`py-1.5 px-2 rounded-lg font-bold text-xs transition-all border ${
                            editingVisitInfo.scopeType === 'church'
                              ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
                          }`}
                        >
                          ⛪ كنيسة محددة
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingVisitInfo(prev => ({ ...prev, scopeType: 'custom_churches' }))}
                          className={`py-1.5 px-2 rounded-lg font-bold text-xs transition-all border ${
                            editingVisitInfo.scopeType === 'custom_churches'
                              ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                              : 'bg-white text-indigo-900 border-indigo-200 hover:bg-indigo-50'
                          }`}
                        >
                          📋 تاريخ لكل كنيسة
                        </button>
                      </div>

                      {/* Region Selector if scope is region */}
                      {editingVisitInfo.scopeType === 'region' && (() => {
                        const targetV = allVisits.find(v => v.id === editingVisitInfo.visitId);
                        const regList = Array.from(new Set((targetV?.churches || []).map(ch => getCanonicalRegion(ch.regionName)).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ar'));
                        return (
                          <div className="mt-2.5">
                            <label className="block font-bold text-gray-700 text-[11px] mb-1">اختر المنطقة المستهدفة:</label>
                            <select
                              value={getCanonicalRegion(editingVisitInfo.selectedRegion)}
                              onChange={(e) => {
                                const reg = e.target.value;
                                setEditingVisitInfo(prev => ({
                                  ...prev,
                                  selectedRegion: reg,
                                  firstInstallmentDate: (prev.regionDatesMap && prev.regionDatesMap[reg]) || prev.firstInstallmentDate
                                }));
                              }}
                              className="w-full rounded-xl border border-gray-300 bg-white p-2 text-xs font-bold text-gray-800 outline-none focus:border-[#002f6c]"
                            >
                              {regList.map(r => (
                                <option key={r} value={r}>{r}</option>
                              ))}
                            </select>
                          </div>
                        );
                      })()}

                      {/* Comprehensive Multi-Region Table if scope is custom_regions */}
                      {editingVisitInfo.scopeType === 'custom_regions' && (() => {
                        const targetV = allVisits.find(v => v.id === editingVisitInfo.visitId);
                        const regList = Array.from(new Set((targetV?.churches || []).map(ch => getCanonicalRegion(ch.regionName)).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ar'));
                        return (
                          <div className="mt-3 pt-2.5 border-t border-blue-200">
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-bold text-gray-800 text-xs">
                                📍 حدد موعد استحقاق أول قسط لكل منطقة / مركز ({regList.length} منطقة):
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const fillDate = editingVisitInfo.firstInstallmentDate;
                                  if (!fillDate) return;
                                  const newMap = {};
                                  regList.forEach(r => { newMap[r] = fillDate; });
                                  setEditingVisitInfo(prev => ({ ...prev, regionDatesMap: newMap }));
                                }}
                                className="text-[11px] font-bold text-amber-800 hover:text-amber-900 bg-white px-2 py-0.5 rounded-lg border border-amber-300"
                              >
                                تعميم تاريخ النزلة على الكل
                              </button>
                            </div>
                            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                              {regList.map(regName => {
                                const churchesCountInReg = (targetV?.churches || []).filter(c => getCanonicalRegion(c.regionName) === regName).length;
                                return (
                                  <div key={regName} className="flex items-center justify-between gap-2 p-1.5 bg-white rounded-xl border border-gray-200">
                                    <div className="min-w-0 flex-1">
                                      <span className="font-bold text-gray-900 block truncate text-xs">
                                        مركز / منطقة: {regName}
                                      </span>
                                      <span className="text-[10px] text-gray-500 block truncate">
                                        يضم {churchesCountInReg} كنيسة
                                      </span>
                                    </div>
                                    <input
                                      type="date"
                                      required
                                      value={(editingVisitInfo.regionDatesMap && editingVisitInfo.regionDatesMap[regName]) || editingVisitInfo.firstInstallmentDate || ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEditingVisitInfo(prev => ({
                                          ...prev,
                                          regionDatesMap: {
                                            ...(prev.regionDatesMap || {}),
                                            [regName]: val
                                          }
                                        }));
                                      }}
                                      className="rounded-lg border border-gray-300 p-1 text-xs font-sans font-bold text-gray-800 outline-none focus:border-[#002f6c]"
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                      {/* Church Selector if scope is church */}
                      {editingVisitInfo.scopeType === 'church' && (() => {
                        const targetV = allVisits.find(v => v.id === editingVisitInfo.visitId);
                        const chList = targetV?.churches || [];
                        return (
                          <div className="mt-2.5">
                            <label className="block font-bold text-gray-700 text-[11px] mb-1">اختر الكنيسة المستهدفة:</label>
                            <select
                              value={editingVisitInfo.selectedChurchId}
                              onChange={(e) => {
                                const cId = e.target.value;
                                const selectedCh = chList.find(c => c.id === cId);
                                setEditingVisitInfo(prev => ({
                                  ...prev,
                                  selectedChurchId: cId,
                                  selectedChurchName: selectedCh ? selectedCh.churchName : prev.selectedChurchName,
                                  selectedRegion: selectedCh ? getCanonicalRegion(selectedCh.regionName) : prev.selectedRegion,
                                  firstInstallmentDate: (prev.churchDatesMap && prev.churchDatesMap[cId]) || prev.firstInstallmentDate
                                }));
                              }}
                              className="w-full rounded-xl border border-gray-300 bg-white p-2 text-xs font-bold text-gray-800 outline-none focus:border-[#002f6c]"
                            >
                              {chList.map(c => (
                                <option key={c.id} value={c.id}>
                                  {c.churchName} ({getCanonicalRegion(c.regionName)})
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })()}

                      {/* Comprehensive Multi-Church Table if scope is custom_churches */}
                      {editingVisitInfo.scopeType === 'custom_churches' && (() => {
                        const targetV = allVisits.find(v => v.id === editingVisitInfo.visitId);
                        const chList = targetV?.churches || [];
                        return (
                          <div className="mt-3 pt-2.5 border-t border-blue-200">
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-bold text-gray-800 text-xs">
                                ⛪ حدد تاريخ أول قسط الخاص بكل كنيسة ({chList.length} كنيسة):
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const fillDate = editingVisitInfo.firstInstallmentDate;
                                  if (!fillDate) return;
                                  const newMap = {};
                                  chList.forEach(ch => { newMap[ch.id] = fillDate; });
                                  setEditingVisitInfo(prev => ({ ...prev, churchDatesMap: newMap }));
                                }}
                                className="text-[11px] font-bold text-blue-700 hover:text-blue-900 bg-white px-2 py-0.5 rounded-lg border border-blue-300"
                              >
                                تعميم تاريخ النزلة على الكل
                              </button>
                            </div>
                            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                              {chList.map(ch => (
                                <div key={ch.id} className="flex items-center justify-between gap-2 p-1.5 bg-white rounded-xl border border-gray-200">
                                  <div className="min-w-0 flex-1">
                                    <span className="font-bold text-gray-900 block truncate text-xs">
                                      {ch.churchName}
                                    </span>
                                    <span className="text-[10px] text-gray-500 block truncate">
                                      {ch.regionName} {ch.villageName ? `• ${ch.villageName}` : ''}
                                    </span>
                                  </div>
                                  <input
                                    type="date"
                                    required
                                    value={(editingVisitInfo.churchDatesMap && editingVisitInfo.churchDatesMap[ch.id]) || editingVisitInfo.firstInstallmentDate || ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingVisitInfo(prev => ({
                                        ...prev,
                                        churchDatesMap: {
                                          ...(prev.churchDatesMap || {}),
                                          [ch.id]: val
                                        }
                                      }));
                                    }}
                                    className="rounded-lg border border-gray-300 p-1 text-xs font-sans font-bold text-gray-800 outline-none focus:border-[#002f6c]"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Apply to cases checkbox */}
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        id="apply-first-inst-all"
                        checked={editingVisitInfo.applyFirstInstallmentToAll}
                        onChange={(e) => setEditingVisitInfo(prev => ({ ...prev, applyFirstInstallmentToAll: e.target.checked }))}
                        className="w-4 h-4 rounded text-emerald-600 mt-0.5 cursor-pointer"
                      />
                      <label htmlFor="apply-first-inst-all" className="cursor-pointer">
                        <span className="font-bold text-emerald-950 block">
                          {editingVisitInfo.scopeType === 'region'
                            ? `تحديث وتوحيد تاريخ أول قسط لجميع حالات منطقة (${editingVisitInfo.selectedRegion || 'المحددة'})`
                            : editingVisitInfo.scopeType === 'church'
                              ? `تحديث وتوحيد تاريخ أول قسط لجميع حالات كنيسة (${editingVisitInfo.selectedChurchName || 'المحددة'})`
                              : editingVisitInfo.scopeType === 'custom_regions'
                                ? 'تحديث وتطبيق التواريخ المحددة لكل منطقة على كنائسها وحالاتها في خطوة واحدة'
                                : editingVisitInfo.scopeType === 'custom_churches'
                                  ? 'تحديث وتطبيق التواريخ المحددة لكل كنيسة على حالاتها في خطوة واحدة'
                                  : 'تحديث وتوحيد تاريخ أول قسط لجميع حالات هذه النزلة بالكامل'}
                        </span>
                        <span className="text-[11px] text-emerald-700 block mt-0.5">
                          سيتم تحديث موعد استحقاق أول قسط لكافة مشاريع هذا النطاق وإعادة حساب المتأخرات بدقة.
                        </span>
                      </label>
                    </div>

                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        ملاحظات عامة حول النزلة
                      </label>
                      <textarea
                        rows={2}
                        value={editingVisitInfo.notes || ''}
                        onChange={(e) => setEditingVisitInfo(prev => ({ ...prev, notes: e.target.value }))}
                        placeholder="أي ملاحظات تخص هذه الزيارة..."
                        className="w-full rounded-xl border border-gray-300 p-2.5 text-xs outline-none focus:border-[#002f6c]"
                      />
                    </div>
                  </div>

                  {/* Sticky Bottom Actions Bar (ALWAYS VISIBLE ON ALL SCREENS) */}
                  <div className="p-3 sm:p-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingVisitInfo(null)}
                      className="px-4 py-2.5 rounded-xl text-gray-600 bg-gray-100 hover:bg-gray-200 font-bold transition-colors text-xs"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded-xl text-white bg-[#002f6c] hover:bg-[#001f4c] font-bold shadow-md transition-all flex items-center gap-1.5 text-xs"
                    >
                      <span>💾</span>
                      <span>حفظ التعديلات</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Edit Case Modal (تعديل بيانات الحالة والمشروع والقسط) */}
          {editingCaseInfo && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
              <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden animate-scale-in">
                {/* Header (Fixed at top) */}
                <div className="bg-[#002f6c] text-white p-4 flex justify-between items-center shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">✏️</span>
                    <div>
                      <h3 className="font-bold text-base">تعديل بيانات الحالة والمشروع</h3>
                      <p className="text-blue-200 text-xs">تعديل اسم المستفيد، نوع المشروع، المبالغ، وتاريخ أول قسط</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingCaseInfo(null)}
                    className="text-white/70 hover:text-white p-1 rounded-lg text-lg"
                  >
                    ✕
                  </button>
                </div>

                {/* Form Body (Scrollable with flex-1) */}
                <form onSubmit={handleSaveEditedCase} className="flex flex-col flex-1 overflow-hidden min-h-0">
                  <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          اسم المستفيد / الحالة *
                        </label>
                        <input
                          type="text"
                          required
                          value={editingCaseInfo.formValues.caseName}
                          onChange={(e) => setEditingCaseInfo(prev => ({
                            ...prev,
                            formValues: { ...prev.formValues, caseName: e.target.value }
                          }))}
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
                          value={editingCaseInfo.formValues.nationalId}
                          onChange={(e) => setEditingCaseInfo(prev => ({
                            ...prev,
                            formValues: { ...prev.formValues, nationalId: e.target.value }
                          }))}
                          className="w-full rounded-xl border border-gray-300 p-2.5 text-xs font-sans outline-none focus:border-[#002f6c]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        نوع المشروع المنفذ *
                      </label>
                      <input
                        type="text"
                        required
                        value={editingCaseInfo.formValues.projectType}
                        onChange={(e) => setEditingCaseInfo(prev => ({
                          ...prev,
                          formValues: { ...prev.formValues, projectType: e.target.value }
                        }))}
                        className="w-full rounded-xl border border-gray-300 p-2.5 text-xs font-bold text-[#002f6c] outline-none focus:border-[#002f6c]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          قيمة المشروع المنفذ (ج.م) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required
                          value={editingCaseInfo.formValues.projectValue}
                          onChange={(e) => setEditingCaseInfo(prev => ({
                            ...prev,
                            formValues: { ...prev.formValues, projectValue: e.target.value }
                          }))}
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
                          value={editingCaseInfo.formValues.installmentAmount}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setEditingCaseInfo(prev => {
                              const hasPays = (prev.caseObj?.payments || []).length > 0;
                              const changed = parseFloat(nextVal || 0) !== parseFloat(prev.formValues.initialInstallmentAmount || 0);
                              return {
                                ...prev,
                                formValues: {
                                  ...prev.formValues,
                                  installmentAmount: nextVal,
                                  enableStepUpFromMonth: changed && hasPays ? true : prev.formValues.enableStepUpFromMonth
                                }
                              };
                            });
                          }}
                          className="w-full rounded-xl border border-gray-300 p-2 text-xs font-sans font-bold text-amber-900 outline-none focus:border-[#002f6c]"
                        />
                      </div>
                    </div>

                    {/* Step-up / Installment tier control */}
                    <div className="bg-purple-50/70 border border-purple-200 rounded-xl p-3 space-y-2.5">
                      <label className="flex items-center gap-2 text-xs font-bold text-purple-950 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={!!editingCaseInfo.formValues.enableStepUpFromMonth}
                          onChange={(e) => setEditingCaseInfo(prev => ({
                            ...prev,
                            formValues: { ...prev.formValues, enableStepUpFromMonth: e.target.checked }
                          }))}
                          className="rounded border-purple-400 text-purple-700 focus:ring-purple-500"
                        />
                        <span>📈 تطبيق القسط المعدل من شهر محدد (حفظ القسط السابق للشهور الماضية)</span>
                      </label>

                      {Array.isArray(editingCaseInfo.formValues.installmentTiers) && editingCaseInfo.formValues.installmentTiers.length > 1 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {editingCaseInfo.formValues.installmentTiers.map((tier, idx) => (
                            <span key={tier.fromMonth} className="inline-flex items-center gap-1 bg-white border border-purple-200 text-purple-900 px-2 py-0.5 rounded-full text-[11px] font-bold">
                              <span>
                                {idx === 0 && tier.fromMonth === '0000-01' ? 'من البداية' : `من ${formatPaymentMonthDisplay(tier.fromMonth)}`}:
                                {' '}<strong className="font-sans">{formatNumber(tier.amount)} ج.م</strong>
                              </span>
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setEditingCaseInfo(prev => {
                                    const filtered = (prev.formValues.installmentTiers || []).filter(t => t.fromMonth !== tier.fromMonth);
                                    return {
                                      ...prev,
                                      formValues: {
                                        ...prev.formValues,
                                        installmentTiers: filtered.length <= 1 ? [] : filtered
                                      }
                                    };
                                  })}
                                  className="text-rose-600 hover:text-rose-800 px-1 font-sans"
                                  title="حذف المرحلة"
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      )}

                      {editingCaseInfo.formValues.enableStepUpFromMonth && (() => {
                        const effParts = extractYearMonthParts(editingCaseInfo.formValues.tierEffectiveMonth || getCurrentYearMonth());
                        const curY = new Date().getFullYear();
                        const yrOpts = Array.from({ length: 11 }, (_, i) => String(curY - 4 + i));
                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-purple-200/80">
                            <div>
                              <label className="block font-bold text-purple-900 mb-1">القسط السابق للشهور الماضية (ج.م)</label>
                              <input
                                type="number"
                                min="1"
                                step="any"
                                value={editingCaseInfo.formValues.previousInstallmentAmount}
                                onChange={(e) => setEditingCaseInfo(prev => ({
                                  ...prev,
                                  formValues: { ...prev.formValues, previousInstallmentAmount: e.target.value }
                                }))}
                                className="w-full rounded-xl border border-purple-300 bg-white p-2 text-xs font-sans font-bold text-purple-950 outline-none focus:border-purple-600"
                              />
                            </div>
                            <div>
                              <label className="block font-bold text-purple-900 mb-1">يبدأ القسط الجديد من شهر</label>
                              <div className="grid grid-cols-5 gap-1.5">
                                <select
                                  value={effParts.month}
                                  onChange={(e) => setEditingCaseInfo(prev => ({
                                    ...prev,
                                    formValues: { ...prev.formValues, tierEffectiveMonth: `${effParts.year}-${e.target.value}` }
                                  }))}
                                  className="col-span-3 rounded-xl border border-purple-300 bg-white p-2 text-xs font-bold text-purple-950 outline-none focus:border-purple-600"
                                >
                                  {ARABIC_MONTHS.map(m => (
                                    <option key={m.value} value={m.value}>{m.label}</option>
                                  ))}
                                </select>
                                <select
                                  value={effParts.year}
                                  onChange={(e) => setEditingCaseInfo(prev => ({
                                    ...prev,
                                    formValues: { ...prev.formValues, tierEffectiveMonth: `${e.target.value}-${effParts.month}` }
                                  }))}
                                  className="col-span-2 rounded-xl border border-purple-300 bg-white p-2 text-xs font-sans font-bold text-purple-950 outline-none focus:border-purple-600"
                                >
                                  {yrOpts.map(y => (
                                    <option key={y} value={y}>{y}</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          تاريخ التنفيذ
                        </label>
                        <input
                          type="date"
                          value={editingCaseInfo.formValues.executionDate}
                          onChange={(e) => setEditingCaseInfo(prev => ({
                            ...prev,
                            formValues: { ...prev.formValues, executionDate: e.target.value }
                          }))}
                          className="w-full rounded-xl border border-gray-300 p-2 text-xs font-sans outline-none focus:border-[#002f6c]"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-emerald-900 mb-1">
                          🗓️ موعد استحقاق أول قسط
                        </label>
                        <input
                          type="date"
                          value={editingCaseInfo.formValues.firstInstallmentDate}
                          onChange={(e) => setEditingCaseInfo(prev => ({
                            ...prev,
                            formValues: { ...prev.formValues, firstInstallmentDate: e.target.value }
                          }))}
                          className="w-full rounded-xl border-2 border-emerald-400 p-2 text-xs font-sans font-bold text-emerald-950 outline-none focus:border-[#002f6c]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        ملاحظات خاصة بهذه الحالة
                      </label>
                      <textarea
                        rows={2}
                        value={editingCaseInfo.formValues.notes || ''}
                        onChange={(e) => setEditingCaseInfo(prev => ({
                          ...prev,
                          formValues: { ...prev.formValues, notes: e.target.value }
                        }))}
                        placeholder="أي ملاحظات تخص الحالة أو المشروع..."
                        className="w-full rounded-xl border border-gray-300 p-2 text-xs outline-none focus:border-[#002f6c]"
                      />
                    </div>
                  </div>

                  {/* Sticky Bottom Actions Bar (ALWAYS VISIBLE ON ALL SCREENS) */}
                  <div className="p-3 sm:p-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const vId = editingCaseInfo.visitId;
                        const cId = editingCaseInfo.caseObj?.id;
                        setEditingCaseInfo(null);
                        handleOpenTransfer(vId, [cId]);
                      }}
                      className="px-3.5 py-2.5 rounded-xl text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 font-bold transition-colors text-xs flex items-center gap-1.5"
                      title="نقل الحالة إلى كنيسة أخرى في نفس الزيارة"
                    >
                      <ArrowRightLeft size={14} />
                      <span>نقل لكنيسة</span>
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingCaseInfo(null)}
                        className="px-4 py-2.5 rounded-xl text-gray-600 bg-gray-100 hover:bg-gray-200 font-bold transition-colors text-xs"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2.5 rounded-xl text-white bg-[#002f6c] hover:bg-[#001f4c] font-bold shadow-md transition-all flex items-center gap-1.5 text-xs"
                      >
                        <span>💾</span>
                        <span>حفظ التعديلات</span>
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Transfer Case(s) Modal */}
          {transferModalInfo && (() => {
            const tVisit = activeVisits.find(vis => vis.id === transferModalInfo.visitId);
            if (!tVisit) return null;
            return (
              <TransferCaseModal
                visit={tVisit}
                initialCaseIds={transferModalInfo.caseIds}
                onConfirmTransfer={handleConfirmTransfer}
                onClose={() => setTransferModalInfo(null)}
              />
            );
          })()}

          {/* Project Dictionary Modal (قاموس وضبط المشاريع وإضافة مشروع جديد) */}
          {showProjectDictModal && (
            <ProjectDictionaryModal
              allVisits={allVisits}
              isOpen={showProjectDictModal}
              onClose={() => setShowProjectDictModal(false)}
              onDictionaryUpdated={(newDict) => setProjectDictionary(newDict)}
            />
          )}

          {/* Daily Payment Summary Modal (ملخص سداد اليوم للواتساب) */}
          {dailySummaryText && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4" onClick={() => setDailySummaryText(null)}>
              <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-lg w-full overflow-hidden flex flex-col max-h-[85vh] animate-scale-in" onClick={e => e.stopPropagation()}>
                <div className="bg-[#002f6c] text-white p-4 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">📋</span>
                    <h3 className="font-bold text-sm sm:text-base">ملخص سداد اليوم (مرجع سريع)</h3>
                  </div>
                  <button type="button" onClick={() => setDailySummaryText(null)} className="text-white/80 hover:text-white p-1">
                    <X size={20} />
                  </button>
                </div>
                <div className="p-4 flex-1 overflow-y-auto">
                  <textarea
                    readOnly
                    rows={10}
                    value={dailySummaryText}
                    className="w-full p-3 rounded-xl border border-gray-300 bg-gray-50 text-xs leading-relaxed text-gray-800 outline-none"
                  />
                </div>
                <div className="p-3 bg-gray-50 border-t border-gray-200 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDailySummaryText(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-300 hover:bg-gray-100"
                  >
                    إغلاق
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (navigator.clipboard) {
                        navigator.clipboard.writeText(dailySummaryText).then(() => window.notifySuccess('تم نسخ ملخص سداد اليوم بنجاح!')).catch(() => {});
                      }
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#002f6c] hover:bg-[#001f4c]"
                  >
                    نسخ النص
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(dailySummaryText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700"
                  >
                    إرسال عبر واتساب
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }


// ================================================================