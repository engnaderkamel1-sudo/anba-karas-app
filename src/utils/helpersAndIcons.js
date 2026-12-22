    // --- UTILS & HELPERS ---
    const uuidv4 = () => {
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
      });
    };

    
    const getChurchStats = (churchLoc) => {
        const parseNum = (v) => (typeof parseArabicNumeric === 'function' ? parseArabicNumeric(v) : parseFloat(v)) || 0;
        let totalCases = 0;
        let cancelledCases = 0;
        let totalValue = 0;
        let totalInst = 0;
        let totalGroups = (churchLoc.servantsGroups || []).length;
        (churchLoc.servantsGroups || []).forEach(sg => {
            (sg.cases || []).forEach(c => {
                if (c.status === 'cancelled') {
                  cancelledCases++;
                  return;
                }
                totalCases++;
                const isExec = c.status === 'executed';
                const val = isExec ? (parseNum(c.executedProjectValue) || parseNum(c.projectValue)) : parseNum(c.projectValue);
                const inst = isExec ? (parseNum(c.executedInstallmentAmount) || parseNum(c.installmentAmount)) : parseNum(c.installmentAmount);
                totalValue += val;
                if (!c.isExempted) {
                  totalInst += inst;
                }
            });
        });
        return { totalCases, cancelledCases, totalValue, totalInst, totalGroups };
    };

    const summarizeChurchesFinancials = (churches) => {
        const parseNum = (v) => (typeof parseArabicNumeric === 'function' ? parseArabicNumeric(v) : parseFloat(v)) || 0;
        let totalCases = 0;
        let cancelledCases = 0;
        let executedCasesCount = 0;
        let totalApprovedValue = 0;
        let totalExecutedValue = 0;
        let totalInst = 0;
        let totalGroups = 0;

        (churches || []).forEach(ch => {
            totalGroups += (ch.servantsGroups || []).length;
            (ch.servantsGroups || []).forEach(sg => {
                (sg.cases || []).forEach(c => {
                    if (c.status === 'cancelled') {
                      cancelledCases++;
                      return;
                    }
                    totalCases++;
                    const val = parseNum(c.projectValue);
                    const execVal = parseNum(c.executedProjectValue) || val;
                    const inst = parseNum(c.installmentAmount);
                    const execInst = parseNum(c.executedInstallmentAmount) || inst;

                    totalApprovedValue += val;
                    if (c.status === 'executed') {
                      executedCasesCount++;
                      totalExecutedValue += execVal;
                      if (!c.isExempted) totalInst += execInst;
                    } else if (!c.isExempted) {
                      totalInst += inst;
                    }
                });
            });
        });

        return {
            totalCases,
            cancelledCases,
            executedCasesCount,
            totalApprovedValue,
            totalExecutedValue,
            totalInst,
            totalGroups
        };
    };

    const formatNumber = (num) => {
      if (num === null || num === undefined || num === '') return '';
      const str = String(num).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
      const cleanStr = str.replace(/,/g, '');
      if (!isNaN(cleanStr) && cleanStr.trim() !== '') {
        return Number(cleanStr).toLocaleString('en-US');
      }
      return str;
    };

    const parseArabicNumeric = (str) => {
      if (!str && str !== 0) return '';
      const englishStr = String(str).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/,/g, '');
      const parsed = parseFloat(englishStr);
      return isNaN(parsed) ? '' : parsed;
    };

    const ARABIC_MONTHS = [
      { value: '01', label: 'يناير (1)' },
      { value: '02', label: 'فبراير (2)' },
      { value: '03', label: 'مارس (3)' },
      { value: '04', label: 'أبريل (4)' },
      { value: '05', label: 'مايو (5)' },
      { value: '06', label: 'يونيو (6)' },
      { value: '07', label: 'يوليو (7)' },
      { value: '08', label: 'أغسطس (8)' },
      { value: '09', label: 'سبتمبر (9)' },
      { value: '10', label: 'أكتوبر (10)' },
      { value: '11', label: 'نوفمبر (11)' },
      { value: '12', label: 'ديسمبر (12)' }
    ];

    const getCurrentYearMonth = () => {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    };

    const extractYearMonthParts = (dateStr) => {
      const fallback = getCurrentYearMonth();
      const raw = String(dateStr || '').trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
      const match = raw.match(/^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?/);
      if (match) {
        const y = match[1];
        const mNum = Math.min(12, Math.max(1, parseInt(match[2], 10) || 1));
        return { year: y, month: String(mNum).padStart(2, '0') };
      }
      const [fy, fm] = fallback.split('-');
      return { year: fy, month: fm };
    };

    const formatPaymentMonthDisplay = (dateStr) => {
      if (!dateStr) return '—';
      const raw = String(dateStr).trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
      const match = raw.match(/^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?/);
      if (!match) return dateStr;
      const year = match[1];
      const mIdx = parseInt(match[2], 10);
      const found = ARABIC_MONTHS[mIdx - 1];
      if (!found) return `${year}-${match[2]}`;
      const monthName = found.label.split(' ')[0];
      return `شهر ${mIdx} / ${year} (${monthName})`;
    };

    const shiftDateStrByMonths = (dateStr, deltaMonths) => {
      if (!dateStr || !deltaMonths) return dateStr;
      const { year, month } = extractYearMonthParts(dateStr);
      const yNum = parseInt(year, 10);
      const mNum = parseInt(month, 10);
      if (isNaN(yNum) || isNaN(mNum)) return dateStr;
      const totalM = yNum * 12 + (mNum - 1) + deltaMonths;
      const shiftedY = Math.floor(totalM / 12);
      const shiftedMIdx = ((totalM % 12) + 12) % 12;
      const shiftedM = String(shiftedMIdx + 1).padStart(2, '0');
      const raw = String(dateStr).trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
      const fullMatch = raw.match(/^\d{4}[-/]\d{1,2}[-/](\d{1,2})/);
      if (fullMatch) {
        const maxDay = new Date(shiftedY, shiftedMIdx + 1, 0).getDate();
        const clampedDay = String(Math.min(maxDay, Math.max(1, parseInt(fullMatch[1], 10) || 1))).padStart(2, '0');
        return `${shiftedY}-${shiftedM}-${clampedDay}`;
      }
      return `${shiftedY}-${shiftedM}`;
    };

    const shiftCasePaymentsByMonthChange = (caseObj, newFirstDate, visitDate = '') => {
      if (!caseObj || !newFirstDate) {
        return { ...caseObj, firstInstallmentDate: newFirstDate || caseObj?.firstInstallmentDate };
      }
      let oldEffectiveStart = caseObj.firstInstallmentDate || '';
      if (!oldEffectiveStart) {
        const fallbackBase = caseObj.executionDate || visitDate || '';
        if (fallbackBase) {
          oldEffectiveStart = shiftDateStrByMonths(fallbackBase, 1);
        }
      }
      const hasPayments = Array.isArray(caseObj.payments) && caseObj.payments.length > 0;
      const hasTiers = Array.isArray(caseObj.installmentTiers) && caseObj.installmentTiers.length > 0;
      if (!oldEffectiveStart || (!hasPayments && !hasTiers)) {
        return { ...caseObj, firstInstallmentDate: newFirstDate };
      }
      const oldParts = extractYearMonthParts(oldEffectiveStart);
      const newParts = extractYearMonthParts(newFirstDate);
      const deltaMonths = (parseInt(newParts.year, 10) - parseInt(oldParts.year, 10)) * 12
        + (parseInt(newParts.month, 10) - parseInt(oldParts.month, 10));

      if (!deltaMonths) {
        return { ...caseObj, firstInstallmentDate: newFirstDate };
      }

      const shiftedPayments = hasPayments
        ? caseObj.payments.map(p => {
            if (!p || !p.paidDate) return p;
            return {
              ...p,
              paidDate: shiftDateStrByMonths(p.paidDate, deltaMonths)
            };
          })
        : caseObj.payments;

      const shiftedTiers = hasTiers
        ? caseObj.installmentTiers.map(t => {
            if (!t || !t.fromMonth || t.fromMonth === '0000-01') return t;
            return {
              ...t,
              fromMonth: shiftDateStrByMonths(t.fromMonth, deltaMonths)
            };
          })
        : caseObj.installmentTiers;

      return {
        ...caseObj,
        firstInstallmentDate: newFirstDate,
        payments: shiftedPayments,
        ...(hasTiers ? { installmentTiers: shiftedTiers } : {})
      };
    };

    const ensureUniqueVisitEntityIds = (visit) => {
      if (!visit || !Array.isArray(visit.churches)) return visit;
      const vKey = String(visit._docId || visit.id || visit.visitId || 'v');
      const usedChIds = new Set();
      let changed = false;
      const nextChurches = visit.churches.map((ch, chIdx) => {
        let chId = ch.id;
        if (!chId || usedChIds.has(chId)) {
          chId = `${vKey}_ch_${chIdx}`;
          while (usedChIds.has(chId)) chId = `${chId}_x`;
          changed = true;
        }
        usedChIds.add(chId);

        const usedGrpIds = new Set();
        const nextGroups = (ch.servantsGroups || []).map((sg, sgIdx) => {
          let sgId = sg.id;
          if (!sgId || usedGrpIds.has(sgId)) {
            sgId = `${chId}_sg_${sgIdx}`;
            while (usedGrpIds.has(sgId)) sgId = `${sgId}_x`;
            changed = true;
          }
          usedGrpIds.add(sgId);

          const usedCaseIds = new Set();
          const nextCases = (sg.cases || []).map((c, cIdx) => {
            let cId = c.id;
            if (!cId || usedCaseIds.has(cId)) {
              cId = `${sgId}_case_${cIdx}`;
              while (usedCaseIds.has(cId)) cId = `${cId}_x`;
              changed = true;
            }
            usedCaseIds.add(cId);
            return cId !== c.id ? { ...c, id: cId } : c;
          });
          return sgId !== sg.id || nextCases !== sg.cases ? { ...sg, id: sgId, cases: nextCases } : sg;
        });
        return chId !== ch.id || nextGroups !== ch.servantsGroups ? { ...ch, id: chId, servantsGroups: nextGroups } : ch;
      });
      return changed ? { ...visit, churches: nextChurches } : visit;
    };

    // --- STATUS CONFIG & HELPERS ---
    const STATUS_CONFIG = {
      initial: { label: 'موافقة مبدئية', badgeClass: 'bg-amber-100 text-amber-800 border-amber-300', dotColor: 'bg-amber-500', icon: '⏳' },
      executed: { label: 'مشروع منفذ', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300', dotColor: 'bg-emerald-500', icon: '✅' },
      cancelled: { label: 'ملغى / لم ينفذ', badgeClass: 'bg-rose-100 text-rose-800 border-rose-300', dotColor: 'bg-rose-500', icon: '❌' }
    };

    const normalizeArabicText = (text) => {
      if (!text) return '';
      return String(text)
        .trim()
        .toLowerCase()
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/[\u064B-\u065F]/g, '')
        .replace(/\s+/g, ' ');
    };

    // Canonical Minya center/region normalizer
    const normalizeRegionName = (raw) => {
      if (!raw || !String(raw).trim()) return 'منطقة غير محددة';
      const clean = String(raw).trim();
      const norm = normalizeArabicText(clean);

      // Abu Qurqas variations
      if (norm.includes('قرقاص')) {
        return 'أبو قرقاص';
      }

      // Matai & Qatousha variations
      if (norm.includes('مطاي') || norm.includes('قطوش')) {
        return 'مطاي';
      }

      // Beni Mazar
      if (norm.includes('مزار')) {
        return 'بني مزار';
      }

      // Samalut
      if (norm.includes('سمالوط')) {
        return 'سمالوط';
      }

      // Maghagha
      if (norm.includes('مغاغ')) {
        return 'مغاغة';
      }

      // Deir Mawas
      if (norm.includes('مواس')) {
        return 'دير مواس';
      }

      // Mallawi
      if (norm.includes('ملوي')) {
        return 'ملوي';
      }

      // El Minya
      if (norm === 'المنيا' || norm === 'منيا') {
        return 'المنيا';
      }

      // El Adwa
      if (norm.includes('عدو')) {
        return 'العدوة';
      }

      return clean;
    };

    // Smart parser for Excel village/church column: separates canonical center, village, and church
    const parseVillageAndChurch = (rawField) => {
      const rawStr = String(rawField || '').trim();
      if (!rawStr) {
        return { regionName: 'عام', villageName: '', churchName: 'كنيسة عامة' };
      }

      let regionPart = '';
      let churchPart = '';
      let villagePart = '';

      if (rawStr.includes('-')) {
        const parts = rawStr.split('-');
        regionPart = parts[0].trim();
        churchPart = parts.slice(1).join('-').trim();
        villagePart = churchPart;
      } else {
        regionPart = rawStr;
        churchPart = rawStr;
        villagePart = rawStr;
      }

      const normRegionPart = normalizeArabicText(regionPart);

      // Special case: Abu Qurqas El Balad
      if (normRegionPart.includes('قرقاص') && normRegionPart.includes('بلد')) {
        return {
          regionName: 'أبو قرقاص',
          villageName: 'أبو قرقاص البلد',
          churchName: churchPart && churchPart !== regionPart ? churchPart : 'أبو قرقاص البلد'
        };
      }

      // Special case: Qatousha Matai
      if (normRegionPart.includes('قطوش')) {
        return {
          regionName: 'مطاي',
          villageName: 'قطوشة',
          churchName: churchPart && churchPart !== regionPart ? churchPart : 'رئيس الملائكة ميخائيل'
        };
      }

      const canonicalRegion = normalizeRegionName(regionPart);

      if (!churchPart || churchPart === regionPart) {
        return {
          regionName: canonicalRegion,
          villageName: canonicalRegion,
          churchName: 'كنيسة عامة'
        };
      }

      return {
        regionName: canonicalRegion,
        villageName: villagePart,
        churchName: churchPart
      };
    };

    const normalizeChurchKey = (rawChurchName) => {
      const norm = normalizeArabicText(rawChurchName || '');
      if (!norm) return '';
      return norm
        .replace(/^(?:الكنيسه|كنيسه)\s+/g, '')
        .replace(/[،,/\\\-_]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    };

    /**
     * Transfer one or more cases within the same visit to either an existing church
     * or a newly created church inside that visit. Preserves all case fields and payments.
     * Supports keeping each case's original servants group name by default, selecting
     * any servants group across the entire visit, or creating a custom servants group.
     */
    const transferCasesWithinVisit = (visit, caseIds, targetConfig) => {
      if (!visit || !Array.isArray(caseIds) || caseIds.length === 0 || !targetConfig) {
        return { changed: false, updatedVisit: visit, movedCount: 0, movedNames: [], sourceChurches: [], targetChurchName: '' };
      }

      const idSet = new Set(caseIds);
      const isNewChurch = targetConfig.mode === 'new_church';
      const targetChurchId = isNewChurch ? null : targetConfig.targetChurchId;
      const targetChurch = isNewChurch
        ? null
        : (visit.churches || []).find(ch => ch.id === targetChurchId);

      if (!isNewChurch && !targetChurch) {
        return { changed: false, updatedVisit: visit, movedCount: 0, movedNames: [], sourceChurches: [], targetChurchName: '' };
      }

      const servantMode = targetConfig.servantMode || (targetConfig.targetGroupId === '__new__' ? 'new_group' : (targetConfig.targetGroupId ? 'visit_group' : 'keep_original'));
      let chosenVisitGroup = null;
      if (servantMode === 'visit_group' && targetConfig.targetGroupId) {
        (visit.churches || []).forEach(ch => {
          const found = (ch.servantsGroups || []).find(sg => sg.id === targetConfig.targetGroupId);
          if (found) chosenVisitGroup = { group: found, churchId: ch.id };
        });
      }

      const movedEntries = [];
      const movedNames = [];
      const sourceChurchSet = new Set();

      const strippedChurches = (visit.churches || []).map(ch => {
        const updatedGroups = (ch.servantsGroups || []).map(sg => {
          const remaining = [];
          (sg.cases || []).forEach(c => {
            const isSameChurch = !isNewChurch && ch.id === targetChurchId;
            const isSameExactGroup = isSameChurch && (
              servantMode === 'keep_original' ||
              (servantMode === 'visit_group' && sg.id === targetConfig.targetGroupId)
            );
            if (idSet.has(c.id) && !isSameExactGroup) {
              movedEntries.push({ caseObj: c, sourceServants: (sg.servantsNames || '').trim() });
              movedNames.push(c.caseName || c.name || 'حالة');
              sourceChurchSet.add(ch.churchName || 'كنيسة غير محددة');
            } else {
              remaining.push(c);
            }
          });
          return remaining.length === (sg.cases || []).length ? sg : { ...sg, cases: remaining };
        });
        return { ...ch, servantsGroups: updatedGroups };
      });

      if (movedEntries.length === 0) {
        return { changed: false, updatedVisit: visit, movedCount: 0, movedNames: [], sourceChurches: [], targetChurchName: '' };
      }

      const mergeMovedIntoGroups = (existingGroups) => {
        const groups = (existingGroups || []).map(sg => ({ ...sg, cases: [...(sg.cases || [])] }));
        if (servantMode === 'visit_group' && chosenVisitGroup) {
          const directTarget = groups.find(sg => sg.id === chosenVisitGroup.group.id);
          const movedObjs = movedEntries.map(e => e.caseObj);
          if (directTarget) {
            directTarget.cases.push(...movedObjs);
            return groups;
          }
          const chosenName = (chosenVisitGroup.group.servantsNames || '').trim();
          const matchingByName = chosenName
            ? groups.find(sg => (sg.servantsNames || '').trim() === chosenName)
            : null;
          if (matchingByName) {
            matchingByName.cases.push(...movedObjs);
          } else {
            groups.push({ id: uuidv4(), servantsNames: chosenName, cases: movedObjs });
          }
          return groups;
        }

        if (servantMode === 'new_group') {
          const customName = (targetConfig.newServantsNames || targetConfig.servantsNames || '').trim();
          groups.push({ id: uuidv4(), servantsNames: customName, cases: movedEntries.map(e => e.caseObj) });
          return groups;
        }

        // Default: 'keep_original' -> match by exact servantsNames or create group with original servant name
        movedEntries.forEach(({ caseObj, sourceServants }) => {
          const match = groups.find(sg => (sg.servantsNames || '').trim() === sourceServants);
          if (match) {
            match.cases.push(caseObj);
          } else {
            groups.push({ id: uuidv4(), servantsNames: sourceServants, cases: [caseObj] });
          }
        });
        return groups;
      };

      let finalChurches = strippedChurches;
      let targetChurchName = '';

      if (isNewChurch) {
        const rawRegion = (targetConfig.regionName || '').trim();
        const canonicalRegion = rawRegion
          ? (typeof normalizeRegionName === 'function' ? normalizeRegionName(rawRegion) : rawRegion)
          : 'منطقة غير محددة';
        const cleanChurchName = (targetConfig.churchName || '').trim() || 'كنيسة جديدة';
        const newChurch = {
          id: uuidv4(),
          regionName: canonicalRegion,
          villageName: (targetConfig.villageName || '').trim(),
          churchName: cleanChurchName,
          servantsGroups: mergeMovedIntoGroups([])
        };
        finalChurches = [newChurch, ...strippedChurches];
        targetChurchName = cleanChurchName;
      } else {
        targetChurchName = targetChurch.churchName || 'كنيسة';
        finalChurches = strippedChurches.map(ch => (
          ch.id === targetChurchId
            ? { ...ch, servantsGroups: mergeMovedIntoGroups(ch.servantsGroups) }
            : ch
        ));
      }

      return {
        changed: true,
        updatedVisit: { ...visit, churches: finalChurches, updatedAt: Date.now() },
        movedCount: movedEntries.length,
        movedNames,
        sourceChurches: Array.from(sourceChurchSet),
        targetChurchName
      };
    };

    const countVisitEntities = (visit) => {
      let churches = (visit?.churches || []).length;
      let groups = 0;
      let cases = 0;
      (visit?.churches || []).forEach(ch => {
        const sgs = ch.servantsGroups || [];
        groups += sgs.length;
        sgs.forEach(sg => {
          cases += (sg.cases || []).length;
        });
      });
      return { churches, groups, cases };
    };

    const describeVisitChange = (prevVisit, nextVisit) => {
      if (!prevVisit || !nextVisit) return 'تعديل بيانات الزيارة';
      const pStats = countVisitEntities(prevVisit);
      const nStats = countVisitEntities(nextVisit);

      if (nStats.cases < pStats.cases) {
        const nextIds = new Set();
        (nextVisit.churches || []).forEach(ch => (ch.servantsGroups || []).forEach(sg => (sg.cases || []).forEach(c => nextIds.add(c.id))));
        const removedNames = [];
        (prevVisit.churches || []).forEach(ch => (ch.servantsGroups || []).forEach(sg => (sg.cases || []).forEach(c => {
          if (!nextIds.has(c.id)) removedNames.push(c.caseName || c.name || 'حالة');
        })));
        if (removedNames.length === 1) return `حذف الحالة (${removedNames[0]})`;
        return `حذف (${removedNames.length || (pStats.cases - nStats.cases)}) حالة`;
      }
      if (nStats.cases > pStats.cases) return `إضافة (${nStats.cases - pStats.cases}) حالة`;
      if (nStats.churches < pStats.churches) return 'حذف كنيسة من الزيارة';
      if (nStats.churches > pStats.churches) return 'إضافة كنيسة للزيارة';
      if (nStats.groups < pStats.groups) return 'حذف مجموعة خدام';
      if (nStats.groups > pStats.groups) return 'إضافة مجموعة خدام';
      if ((prevVisit.location || '') !== (nextVisit.location || '')) return `تعديل اسم الزيارة إلى (${nextVisit.location || ''})`;
      if ((prevVisit.date || '') !== (nextVisit.date || '')) return 'تعديل تاريخ الزيارة';
      return 'تعديل بيانات الزيارة';
    };

    const _parseCaseNumeric = (val) => {
      if (typeof parseArabicNumeric === 'function') return parseArabicNumeric(val) || 0;
      return parseFloat(val) || 0;
    };

    const normalizeInstallmentTiers = (rawTiers) => {
      if (!Array.isArray(rawTiers) || rawTiers.length === 0) return [];
      const map = new Map();
      rawTiers.forEach(item => {
        if (!item) return;
        const amt = _parseCaseNumeric(item.amount);
        if (!amt || amt <= 0) return;
        const rawMonth = String(item.fromMonth || '').trim();
        let monthKey = '0000-01';
        if (rawMonth && rawMonth !== '0000-01') {
          const p = extractYearMonthParts(rawMonth);
          monthKey = `${p.year}-${p.month}`;
        }
        map.set(monthKey, amt);
      });
      const sorted = Array.from(map.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([fromMonth, amount]) => ({ fromMonth, amount }));
      const deduped = [];
      sorted.forEach(tier => {
        if (deduped.length === 0 || deduped[deduped.length - 1].amount !== tier.amount) {
          deduped.push(tier);
        }
      });
      return deduped;
    };

    const getCaseEffectiveStartInfo = (c, visitDate = '') => {
      const hasFirstDate = !!(c?.firstInstallmentDate);
      const startRefStr = c?.firstInstallmentDate || c?.executionDate || visitDate || '';
      let startMonthKey = '';
      if (startRefStr) {
        const firstDueRaw = hasFirstDate ? startRefStr : shiftDateStrByMonths(startRefStr, 1);
        const dp = extractYearMonthParts(firstDueRaw);
        startMonthKey = `${dp.year}-${dp.month}`;
      }
      return { hasFirstDate, startRefStr, startMonthKey };
    };

    const getExpectedInstallmentForMonth = (c, monthKey, fallbackMonthly = 0) => {
      const baseDefault = fallbackMonthly > 0
        ? fallbackMonthly
        : (_parseCaseNumeric(c?.executedInstallmentAmount || c?.installmentAmount) || 0);
      const tiers = normalizeInstallmentTiers(c?.installmentTiers);
      if (tiers.length === 0) return baseDefault;
      const p = extractYearMonthParts(monthKey);
      const targetKey = `${p.year}-${p.month}`;
      let activeAmt = tiers[0].amount;
      for (let i = 0; i < tiers.length; i++) {
        if (tiers[i].fromMonth <= targetKey) {
          activeAmt = tiers[i].amount;
        } else {
          break;
        }
      }
      return activeAmt;
    };

    const applyInstallmentTierChange = (caseObj, { previousAmount, newAmount, effectiveFromMonth, visitDate = '', applyToAllMonths = false }) => {
      const newAmt = _parseCaseNumeric(newAmount);
      const prevAmt = _parseCaseNumeric(previousAmount);
      if (applyToAllMonths || !effectiveFromMonth) {
        return {
          installmentAmount: newAmt,
          executedInstallmentAmount: newAmt,
          installmentTiers: []
        };
      }

      const effParts = extractYearMonthParts(effectiveFromMonth);
      const effMonthKey = `${effParts.year}-${effParts.month}`;
      const { startMonthKey } = getCaseEffectiveStartInfo(caseObj, visitDate);
      const anchorStartKey = startMonthKey || '0000-01';

      // If chosen effective month is at or before the first installment month and no earlier tier exists
      const existingTiers = normalizeInstallmentTiers(caseObj?.installmentTiers);
      let nextTiers = [...existingTiers];

      if (nextTiers.length === 0) {
        if (prevAmt > 0 && prevAmt !== newAmt && (anchorStartKey === '0000-01' || effMonthKey > anchorStartKey)) {
          nextTiers = [
            { fromMonth: anchorStartKey, amount: prevAmt },
            { fromMonth: effMonthKey, amount: newAmt }
          ];
        } else {
          nextTiers = [];
        }
      } else {
        const hasEarlier = nextTiers.some(t => t.fromMonth < effMonthKey);
        if (!hasEarlier && prevAmt > 0 && prevAmt !== newAmt && (anchorStartKey === '0000-01' || effMonthKey > anchorStartKey)) {
          nextTiers.push({ fromMonth: anchorStartKey, amount: prevAmt });
        }
        nextTiers = nextTiers.filter(t => t.fromMonth !== effMonthKey);
        nextTiers.push({ fromMonth: effMonthKey, amount: newAmt });
        nextTiers = normalizeInstallmentTiers(nextTiers);
        if (nextTiers.length <= 1) {
          nextTiers = [];
        }
      }

      const latestMonthly = nextTiers.length > 0 ? nextTiers[nextTiers.length - 1].amount : newAmt;
      return {
        installmentAmount: latestMonthly,
        executedInstallmentAmount: latestMonthly,
        installmentTiers: nextTiers
      };
    };

    const buildCaseExpectedSchedule = (c, visitDate = '') => {
      const totalAmt = _parseCaseNumeric(c?.executedProjectValue || c?.projectValue);
      const monthlyAmt = _parseCaseNumeric(c?.executedInstallmentAmount || c?.installmentAmount);
      const tiers = normalizeInstallmentTiers(c?.installmentTiers);
      const effectiveBaseMonthly = monthlyAmt > 0 ? monthlyAmt : (tiers.length > 0 ? tiers[tiers.length - 1].amount : 0);
      const { hasFirstDate, startRefStr, startMonthKey } = getCaseEffectiveStartInfo(c, visitDate);

      if (totalAmt <= 0 || effectiveBaseMonthly <= 0) {
        return {
          rows: [],
          totalMonths: 0,
          hasScheduleAnchor: !!startRefStr,
          hasFirstDate,
          startRefStr,
          startMonthKey,
          tiers,
          currentMonthly: effectiveBaseMonthly
        };
      }

      const fallbackStart = startRefStr || new Date().toISOString().split('T')[0];
      const rows = [];
      let accumulated = 0;

      for (let i = 1; i <= 360 && accumulated < totalAmt; i++) {
        const offsetMonths = hasFirstDate ? (i - 1) : i;
        const rawDueStr = shiftDateStrByMonths(fallbackStart, offsetMonths);
        const dp = extractYearMonthParts(rawDueStr);
        const dayMatch = String(rawDueStr || '').match(/^\d{4}[-/]\d{1,2}[-/](\d{1,2})/);
        const dayPart = dayMatch ? dayMatch[1].padStart(2, '0') : '01';
        const dueDateStr = `${dp.year}-${dp.month}-${dayPart}`;
        const dueMonthKey = `${dp.year}-${dp.month}`;

        const rate = getExpectedInstallmentForMonth(c, dueMonthKey, effectiveBaseMonthly);
        if (!rate || rate <= 0) break;

        const remainingNeeded = Math.round((totalAmt - accumulated) * 100) / 100;
        const expectedAmt = Math.min(rate, remainingNeeded);

        rows.push({
          monthNum: i,
          dueDateStr,
          dueMonthKey,
          amount: expectedAmt,
          rateBeforeCap: rate,
          isCustomTier: tiers.length > 1
        });
        accumulated = Math.round((accumulated + expectedAmt) * 100) / 100;
      }

      return {
        rows,
        totalMonths: rows.length,
        hasScheduleAnchor: !!startRefStr,
        hasFirstDate,
        startRefStr,
        startMonthKey,
        tiers,
        currentMonthly: effectiveBaseMonthly
      };
    };

    /**
     * Unified financial & arrears calculation for an executed case.
     * Shared across InstallmentsPage and AnalyticsPage to ensure 100% identical totals.
     */
    const computeExecutedCaseFinancials = (c, visitDate = '') => {
      const parseNum = _parseCaseNumeric;
      const totalAmt = parseNum(c?.executedProjectValue || c?.projectValue);
      const scheduleInfo = buildCaseExpectedSchedule(c, visitDate);
      const monthlyAmt = scheduleInfo.currentMonthly;
      const totalMonths = scheduleInfo.totalMonths;
      const payments = Array.isArray(c?.payments) ? c.payments : [];
      const totalPaid = payments.reduce((sum, p) => sum + parseNum(p?.amount), 0);
      const rawRemaining = Math.max(0, totalAmt - totalPaid);

      const isExempted = !!(c?.isExempted);
      const exemptionReason = c?.exemptionReason || '';
      const exemptionNotes = c?.exemptionNotes || '';
      const exemptedAt = c?.exemptedAt || '';
      const exemptedAmount = isExempted
        ? (c?.exemptedAmount !== undefined ? parseNum(c.exemptedAmount) : rawRemaining)
        : 0;
      const remainingAmt = isExempted ? 0 : rawRemaining;
      const isCompleted = !isExempted && remainingAmt <= 0 && totalAmt > 0;

      let expectedDueAmount = 0;
      let dueInstallmentsCount = 0;
      let overdueAmount = 0;
      let overdueCount = 0;
      let isOverdue = false;

      if (!isExempted && !isCompleted && totalAmt > 0 && monthlyAmt > 0 && scheduleInfo.hasScheduleAnchor) {
        const today = new Date();
        for (let i = 0; i < scheduleInfo.rows.length; i++) {
          const row = scheduleInfo.rows[i];
          const dueDate = new Date(row.dueDateStr);
          if (!isNaN(dueDate.getTime()) && dueDate <= today) {
            dueInstallmentsCount++;
            expectedDueAmount += row.amount;
          } else if (!isNaN(dueDate.getTime())) {
            break;
          }
        }
        expectedDueAmount = Math.min(Math.round(expectedDueAmount * 100) / 100, totalAmt);

        if (totalPaid < expectedDueAmount) {
          overdueAmount = Math.min(remainingAmt, Math.round((expectedDueAmount - totalPaid) * 100) / 100);
          overdueCount = monthlyAmt > 0 ? Math.ceil(overdueAmount / monthlyAmt) : 0;
          isOverdue = overdueAmount > 0;
        }
      }

      return {
        totalAmt,
        monthlyAmt,
        totalMonths,
        payments,
        totalPaid,
        remainingAmt,
        isCompleted,
        isExempted,
        exemptionReason,
        exemptionNotes,
        exemptedAt,
        exemptedAmount,
        dueInstallmentsCount,
        expectedDueAmount,
        overdueAmount,
        overdueCount,
        isOverdue,
        installmentTiers: scheduleInfo.tiers,
        hasInstallmentTiers: scheduleInfo.tiers.length > 1,
        repaymentState: isExempted ? 'exempted' : (isCompleted ? 'completed' : (isOverdue ? 'overdue' : (totalPaid > 0 ? 'active' : 'unpaid')))
      };
    };

    const StatusBadge = ({ status = 'initial', className = '', onClick = null }) => {
      const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.initial;
      return (
        <span 
          onClick={onClick}
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border transition-all ${cfg.badgeClass} ${onClick ? 'cursor-pointer hover:shadow-sm' : ''} ${className}`}
          title={onClick ? 'انقر لتغيير الحالة' : undefined}
        >
          <span className={`w-2 h-2 rounded-full ${cfg.dotColor}`}></span>
          <span>{cfg.label}</span>
        </span>
      );
    };

    // --- ICONS ---
    const Menu = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>;
    const X = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
    const Plus = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>;
    const PlusCircle = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>;
    const Trash2 = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>;
    const Eye = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>;
    const EyeOff = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>;
    const Edit2 = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>;
    const ArrowRightLeft = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/></svg>;
    const Undo2 = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/></svg>;
    const Redo2 = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5v0A5.5 5.5 0 0 0 9.5 20H13"/></svg>;
    const Printer = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>;
    const Mic = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>;
    const MapPin = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>;
    const Download = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>;
    const Cloud = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>;
    const CloudUpload = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M12 12v9"/><path d="m8 16 4-4 4 4"/></svg>;
    const CloudOff = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m2 2 20 20"/><path d="M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193"/><path d="M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.22"/></svg>;
    const ListIcon = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>;
    const ChevronRight = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><polyline points="9 18 15 12 9 6"/></svg>;

    const ChevronDown = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><polyline points="6 9 12 15 18 9"/></svg>;
    const ChevronUp = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><polyline points="18 15 12 9 6 15"/></svg>;
    const SaintHaloIcon = ({ className='' }) => (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" className={className}>
        <circle cx="50" cy="50" r="50" fill="#001f4c"/>
        <circle cx="50" cy="45" r="28" fill="none" stroke="#d4af37" strokeWidth="3"/>
        <path d="M50 25 V55 M35 38 H65" stroke="#d4af37" strokeWidth="5" strokeLinecap="round"/>
        <path d="M30 100 C30 70, 70 70, 70 100" fill="#d4af37"/>
      </svg>
    );
    const Calendar = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>;
    const CheckCircle = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>;
    const RotateCcw = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><polyline points="3 2 3 14 15 14"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L3 14"/></svg>;
        const Search = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>;
    const AlertTriangle = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>;
    const Upload = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>;
    const CheckSquare = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>;
    const Zap = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>;
    const FileSpreadsheet = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/><line x1="10" y1="9" x2="10" y2="21"/></svg>;
    const BarChart3 = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>;
    const BookOpen = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>;
// --- ICONS FOR REPAYMENT & INSTALLMENTS ---
    const DollarSign = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><line x1="12" y1="2" x2="12" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>;
    const CreditCard = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>;
    const ShieldCheck = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>;
    const ShieldAlert = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>;
    const History = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>;
    const Save = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>;
    const Clock = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>;
    const User = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>;
    const Users = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
    const Lock = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>;
    const LogOut = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>;
    const Mail = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>;
    const Key = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>;
    const Phone = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>;
    const Shield = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>;
    const Link = ({ size=24, className='' }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>;

    // --- MIC INPUT COMPONENT ---
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const MicInput = ({ value, onValueChange, placeholder, isNumeric = false, className = '', disabled = false }) => {
      const [isListening, setIsListening] = useState(false);

      const startListening = () => {
        if (!SpeechRecognition) {
          alert('متصفحك لا يدعم الإدخال الصوتي.');
          return;
        }
        const recognition = new SpeechRecognition();
        recognition.lang = 'ar-EG';
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => setIsListening(true);
        recognition.onresult = (event) => {
          const transcript = event.results[0][0].transcript;
          if (isNumeric) {
            onValueChange(parseArabicNumeric(transcript));
          } else {
            onValueChange(transcript);
          }
        };
        recognition.onerror = () => setIsListening(false);
        recognition.onend = () => setIsListening(false);
        recognition.start();
      };

      return (
        <div className={`relative flex items-center ${className}`}>
          <input
            type={isNumeric ? "text" : "text"}
            inputMode={isNumeric ? "numeric" : "text"}
            value={isNumeric ? formatNumber(value) : value}
            onChange={(e) => isNumeric ? onValueChange(parseArabicNumeric(e.target.value)) : onValueChange(e.target.value)}
            className={`w-full rounded-md border border-gray-300 p-2.5 pl-10 text-sm focus:border-[#002f6c] focus:ring-1 focus:ring-[#002f6c] focus:outline-none transition-shadow ${isNumeric ? 'font-sans text-left' : 'text-right'} text-gray-900`}
            placeholder={placeholder}
            dir={isNumeric ? "ltr" : "rtl"}
            disabled={disabled}
          />
          {!disabled && <button
            type="button"
            onClick={startListening}
            className={`absolute left-2 p-1.5 rounded-full transition-colors ${isListening ? 'bg-red-100 text-red-600 animate-pulse' : 'text-gray-400 hover:text-[#002f6c] hover:bg-gray-100'}`}
            title="إدخال صوتي"
          >
            <Mic size={18} />
          </button>}
        </div>
      );
    };

    // --- DYNAMIC PROJECT DICTIONARY HELPERS ---
    // Loads user-defined project categories and aliases from localStorage / visits
    const PROJECT_DICT_STORAGE_KEY = 'anba_karas_project_dictionary_v1';

    const getStoredProjectDictionary = () => {
      try {
        const raw = localStorage.getItem(PROJECT_DICT_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {
        console.error('Error loading project dictionary from storage:', e);
      }
      return null;
    };

    const saveStoredProjectDictionary = (dict) => {
      try {
        localStorage.setItem(PROJECT_DICT_STORAGE_KEY, JSON.stringify(dict));
      } catch (e) {
        console.error('Error saving project dictionary:', e);
      }
    };

    // Scans all visits to extract all raw project names entered in the app
    const extractAppProjectNames = (allVisits = []) => {
      const names = new Set();
      (allVisits || []).filter(v => !v.isDeleted).forEach(v => {
        (v.churches || []).forEach(ch => {
          (ch.servantsGroups || []).forEach(sg => {
            (sg.cases || []).forEach(c => {
              const t = (c.executedProjectType || c.projectType || '').trim();
              if (t) names.add(t);
            });
          });
        });
      });
      return Array.from(names).sort();
    };

    // Builds the effective dictionary from stored rules + any newly discovered project types from visits
    const buildEffectiveProjectDictionary = (allVisits = []) => {
      const stored = getStoredProjectDictionary() || [];
      const appProjects = extractAppProjectNames(allVisits);

      // Start with stored categories
      const dict = stored.map(cat => ({
        id: cat.id || uuidv4(),
        name: cat.name.trim(),
        aliases: Array.isArray(cat.aliases) ? cat.aliases.map(a => a.trim()).filter(Boolean) : []
      }));

      // Find any projects in the app that aren't mapped yet
      const mappedNormalized = new Set();
      dict.forEach(cat => {
        mappedNormalized.add(normalizeArabicText(cat.name));
        cat.aliases.forEach(a => mappedNormalized.add(normalizeArabicText(a)));
      });

      appProjects.forEach(rawName => {
        const norm = normalizeArabicText(rawName);
        if (!mappedNormalized.has(norm)) {
          // Add as its own project category
          dict.push({
            id: uuidv4(),
            name: rawName,
            aliases: []
          });
          mappedNormalized.add(norm);
        }
      });

      return dict;
    };

    // Given any raw project name (e.g. 'غنم' or 'ماعز'), returns the canonical project category name
    const resolveCanonicalProject = (rawName, dictionary = []) => {
      if (!rawName || !String(rawName).trim()) return 'غير محدد';
      const clean = String(rawName).trim();
      const norm = normalizeArabicText(clean);

      for (const cat of dictionary) {
        if (normalizeArabicText(cat.name) === norm) {
          return cat.name;
        }
        if (Array.isArray(cat.aliases)) {
          for (const alias of cat.aliases) {
            if (normalizeArabicText(alias) === norm) {
              return cat.name;
            }
          }
        }
      }
      return clean;
    };

    // --- ARABIC STRING SIMILARITY & FUZZY MATCHING HELPERS ---
    const getArabicSimilarity = (str1, str2) => {
      const s1 = (typeof normalizeArabicText === 'function' ? normalizeArabicText(str1) : String(str1 || '').trim()).replace(/[-_]/g, ' ');
      const s2 = (typeof normalizeArabicText === 'function' ? normalizeArabicText(str2) : String(str2 || '').trim()).replace(/[-_]/g, ' ');
      if (!s1 || !s2) return 0;
      if (s1 === s2) return 1.0;
      const s1NoSpace = s1.replace(/\s+/g, '');
      const s2NoSpace = s2.replace(/\s+/g, '');
      if (s1NoSpace === s2NoSpace) return 0.98;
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

    const findBestFuzzyMatch = (inputVal, candidates = [], threshold = 0.55) => {
      if (!inputVal || !String(inputVal).trim() || !Array.isArray(candidates) || candidates.length === 0) return null;
      const cleanInput = String(inputVal).trim();
      let bestCandidate = null;
      let highestSim = 0;

      for (const cand of candidates) {
        if (!cand || typeof cand !== 'string') continue;
        const cleanCand = cand.trim();
        if (cleanCand === cleanInput) return null; // Exact match, no suggestion needed
        const sim = getArabicSimilarity(cleanInput, cleanCand);
        if (sim >= threshold && sim > highestSim) {
          highestSim = sim;
          bestCandidate = cleanCand;
        }
      }
      return bestCandidate ? { suggested: bestCandidate, score: Math.round(highestSim * 100) } : null;
    };

    // --- SMART AUTOCOMPLETE / DROPDOWN WITH FUZZY CORRECTION ---
    const SmartAutocompleteInput = ({
      value = '',
      onChange,
      options = [],
      placeholder = '',
      label = '',
      className = '',
      disabled = false,
      autoFocus = false
    }) => {
      const [isOpen, setIsOpen] = useState(false);
      const [isFocused, setIsFocused] = useState(false);
      const containerRef = useRef(null);

      const cleanOptions = useMemo(() => {
        return Array.from(new Set(options.map(o => (o || '').trim()).filter(Boolean))).sort();
      }, [options]);

      const filteredOptions = useMemo(() => {
        if (!value.trim()) return cleanOptions;
        const normVal = typeof normalizeArabicText === 'function' ? normalizeArabicText(value) : value.trim().toLowerCase();
        const words = normVal.split(/\s+/).filter(Boolean);
        return cleanOptions.filter(opt => {
          const normOpt = typeof normalizeArabicText === 'function' ? normalizeArabicText(opt) : opt.toLowerCase();
          return words.every(w => normOpt.includes(w));
        });
      }, [cleanOptions, value]);

      const fuzzySuggestion = useMemo(() => {
        if (!value || value.trim().length < 2) return null;
        return findBestFuzzyMatch(value, cleanOptions, 0.55);
      }, [cleanOptions, value]);

      useEffect(() => {
        const handleClickOutside = (e) => {
          if (containerRef.current && !containerRef.current.contains(e.target)) {
            setIsOpen(false);
          }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
      }, []);

      const handleSelect = (opt) => {
        onChange(opt);
        setIsOpen(false);
      };

      return (
        <div className="relative w-full" ref={containerRef}>
          {label && <label className="block text-xs font-bold text-gray-700 mb-1">{label}</label>}
          <div className="relative">
            <input
              type="text"
              value={value}
              onChange={e => {
                onChange(e.target.value);
                if (!isOpen) setIsOpen(true);
              }}
              onFocus={() => {
                setIsFocused(true);
                setIsOpen(true);
              }}
              onBlur={() => setIsFocused(false)}
              placeholder={placeholder}
              disabled={disabled}
              autoFocus={autoFocus}
              className={`w-full text-sm border rounded-lg p-2.5 outline-none transition-all pl-8 ${
                isFocused || isOpen ? 'border-[#002f6c] ring-1 ring-[#002f6c]' : 'border-gray-200'
              } ${className}`}
            />
            {cleanOptions.length > 0 && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setIsOpen(!isOpen)}
                className="absolute inset-y-0 left-0 pl-2.5 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                title={'\u0639\u0631\u0636 \u0627\u0644\u0642\u0627\u0626\u0645\u0629'}
              >
                <ChevronDown size={15} className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>

          {fuzzySuggestion && (
            <div className="mt-1 flex items-center gap-1.5 p-1.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 animate-fade-in shadow-xs">
              <span>{'\ud83d\udca1 \u0647\u0644 \u062a\u0642\u0635\u062f:'}</span>
              <button
                type="button"
                onClick={() => handleSelect(fuzzySuggestion.suggested)}
                className="font-bold underline decoration-amber-500 hover:text-amber-950 bg-amber-100 hover:bg-amber-200 px-2 py-0.5 rounded transition-colors"
                title={'\u0627\u0636\u063a\u0637 \u0644\u0644\u062a\u0635\u062d\u064a\u062d \u0627\u0644\u062a\u0644\u0642\u0627\u0626\u064a'}
              >
                {fuzzySuggestion.suggested}
              </button>
              <span className="text-[10px] text-amber-700 font-sans">({fuzzySuggestion.score}%)</span>
            </div>
          )}

          {isOpen && cleanOptions.length > 0 && (
            <div className="absolute z-50 mt-1 w-full bg-white rounded-xl shadow-2xl border border-gray-200 py-1 max-h-52 overflow-y-auto divide-y divide-gray-50 text-xs sm:text-sm animate-fade-in">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-2 text-center text-gray-400 text-xs">
                  \u0644\u0627 \u062a\u0648\u062c\u062f \u0646\u062a\u0627\u0626\u062c \u0633\u0627\u0628\u0642\u0629 \u0645\u0637\u0627\u0628\u0642\u0629 (\u064a\u0645\u0643\u0646\u0643 \u0627\u0644\u0627\u0633\u062a\u0645\u0631\u0627\u0631 \u0641\u064a \u0643\u062a\u0627\u0628\u0629 \u0627\u0633\u0645 \u062c\u062f\u064a\u062f)
                </div>
              ) : (
                filteredOptions.map((opt, idx) => (
                  <div
                    key={opt + '-' + idx}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(opt);
                    }}
                    className={`px-3 py-2 cursor-pointer hover:bg-blue-50 transition-colors flex items-center justify-between ${
                      value === opt ? 'bg-blue-50 text-[#002f6c] font-bold' : 'text-gray-700'
                    }`}
                  >
                    <span className="truncate">{opt}</span>
                    {value === opt && <span className="text-blue-600 font-bold">&#10003;</span>}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      );
    };

    // --- SEARCHABLE SELECT / COMBOBOX COMPONENT ---
    const SearchableSelect = ({ label, value, onChange, options = [], placeholder = '\u0627\u0644\u0643\u0644' }) => {
      const [isOpen, setIsOpen] = useState(false);
      const [searchTerm, setSearchTerm] = useState('');
      const containerRef = useRef(null);

      const filteredOptions = useMemo(() => {
        if (!searchTerm.trim()) return options;
        const norm = typeof normalizeArabicText === 'function' ? normalizeArabicText(searchTerm.trim()) : searchTerm.trim().toLowerCase();
        const words = norm.split(/\s+/).filter(Boolean);
        return options.filter(opt => {
          const normOpt = typeof normalizeArabicText === 'function' ? normalizeArabicText(String(opt)) : String(opt).toLowerCase();
          return words.every(w => normOpt.includes(w));
        });
      }, [options, searchTerm]);

      useEffect(() => {
        const handleClickOutside = (e) => {
          if (containerRef.current && !containerRef.current.contains(e.target)) {
            setIsOpen(false);
          }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
      }, []);

      const handleSelect = (val) => {
        onChange(val);
        setIsOpen(false);
        setSearchTerm('');
      };

      const handleClear = (e) => {
        e.stopPropagation();
        onChange('');
        setSearchTerm('');
      };

      return (
        <div className="relative" ref={containerRef}>
          {label && <label className="block text-xs font-medium text-gray-500 mb-1">{label}</label>}
          <div
            onClick={() => setIsOpen(!isOpen)}
            className={`w-full text-sm border rounded-md py-2 px-3 bg-gray-50 hover:bg-white flex items-center justify-between cursor-pointer transition-all shadow-sm ${
              isOpen ? 'border-[#002f6c] ring-1 ring-[#002f6c] bg-white' : 'border-gray-200'
            }`}
          >
            <span className={`truncate text-xs sm:text-sm ${value ? 'font-bold text-[#002f6c]' : 'text-gray-600'}`}>
              {value || placeholder}
            </span>
            <div className="flex items-center gap-1.5 text-gray-400 mr-1 flex-shrink-0">
              {value && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="hover:text-red-500 p-0.5 rounded transition-colors"
                  title={'\u0625\u0644\u063a\u0627\u0621 \u0627\u0644\u062a\u062d\u062f\u064a\u062f'}
                >
                  <X size={14} />
                </button>
              )}
              <ChevronDown size={14} className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
            </div>
          </div>

          {isOpen && (
            <div className="absolute z-50 mt-1 w-full min-w-[200px] bg-white rounded-xl shadow-2xl border border-gray-200 py-1 flex flex-col text-xs sm:text-sm">
              <div className="p-2 border-b border-gray-100 bg-gray-50/90 sticky top-0 z-10">
                <div className="relative">
                  <input
                    type="text"
                    autoFocus
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder={'\u0627\u0643\u062a\u0628 \u0644\u0644\u0628\u062d\u062b...'}
                    className="w-full text-xs sm:text-sm border border-gray-200 rounded-lg pr-7 pl-6 py-1.5 outline-none focus:border-[#002f6c] focus:ring-1 focus:ring-[#002f6c] bg-white text-gray-800 placeholder-gray-400"
                  />
                  <div className="absolute inset-y-0 right-0 pr-2 flex items-center pointer-events-none text-gray-400">
                    <Search size={13} />
                  </div>
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="absolute inset-y-0 left-0 pl-2 flex items-center text-gray-400 hover:text-red-500"
                      title={'\u0645\u0633\u062d'}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-y-auto max-h-56 divide-y divide-gray-50">
                <div
                  onClick={() => handleSelect('')}
                  className={`px-3 py-2 cursor-pointer hover:bg-blue-50 transition-colors font-medium flex items-center justify-between ${!value ? 'bg-blue-50 text-[#002f6c] font-bold' : 'text-gray-600'}`}
                >
                  <span>{placeholder}</span>
                  {!value && <span className="text-blue-600 font-bold">&#10003;</span>}
                </div>
                {filteredOptions.length === 0 ? (
                  <div className="px-3 py-4 text-center text-gray-400 text-xs">
                    {'\u0644\u0627 \u062a\u0648\u062c\u062f \u0646\u062a\u0627\u0626\u062c \u0645\u0637\u0627\u0628\u0642\u0629'}
                  </div>
                ) : (
                  filteredOptions.map((opt, idx) => (
                    <div
                      key={opt + '-' + idx}
                      onClick={() => handleSelect(opt)}
                      className={`px-3 py-2 cursor-pointer hover:bg-blue-50 transition-colors flex items-center justify-between ${value === opt ? 'bg-blue-50 text-[#002f6c] font-bold' : 'text-gray-700'}`}
                    >
                      <span className="truncate">{opt}</span>
                      {value === opt && <span className="text-blue-600 font-bold">&#10003;</span>}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      );
    };