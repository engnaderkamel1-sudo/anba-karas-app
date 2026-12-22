// ================================================================
// MODULE: pages/AnalyticsPage.js
// Comprehensive Service Analytics & Project Types Distribution
// ================================================================

// Reusable Pure SVG Pie Chart Component
function SvgPieChart({ data = [], valueKey = 'count', labelKey = 'name', title = '', subTitle = '', unit = '', colors = [], onSliceClick = null, selectedLabel = null }) {
  const { useMemo } = React;

  const total = useMemo(() => {
    return data.reduce((sum, item) => sum + (parseFloat(item[valueKey]) || 0), 0);
  }, [data, valueKey]);

  // Generate pie slices with SVG arc paths
  const slices = useMemo(() => {
    if (total <= 0) return [];
    let cumulativeAngle = 0;

    return data.map((item, idx) => {
      const val = parseFloat(item[valueKey]) || 0;
      if (val <= 0) return null;

      const percentage = (val / total) * 100;
      const angle = (val / total) * 360;
      const startAngle = cumulativeAngle;
      const endAngle = cumulativeAngle + angle;
      cumulativeAngle += angle;

      // Convert angles to radians (start from top: -90 deg)
      const startRad = ((startAngle - 90) * Math.PI) / 180;
      const endRad = ((endAngle - 90) * Math.PI) / 180;

      const cx = 110;
      const cy = 110;
      const r = 90;
      const innerR = 48; // Donut chart for modern elegance

      const x1 = cx + r * Math.cos(startRad);
      const y1 = cy + r * Math.sin(startRad);
      const x2 = cx + r * Math.cos(endRad);
      const y2 = cy + r * Math.sin(endRad);

      const ix1 = cx + innerR * Math.cos(endRad);
      const iy1 = cy + innerR * Math.sin(endRad);
      const ix2 = cx + innerR * Math.cos(startRad);
      const iy2 = cy + innerR * Math.sin(startRad);

      const largeArc = angle > 180 ? 1 : 0;

      // SVG path definition
      let pathData = '';
      if (angle >= 359.9) {
        // Full circle
        pathData = `M ${cx} ${cy - r} A ${r} ${r} 0 1 0 ${cx} ${cy + r} A ${r} ${r} 0 1 0 ${cx} ${cy - r} M ${cx} ${cy - innerR} A ${innerR} ${innerR} 0 1 1 ${cx} ${cy + innerR} A ${innerR} ${innerR} 0 1 1 ${cx} ${cy - innerR} Z`;
      } else {
        pathData = `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix2} ${iy2} Z`;
      }

      const color = colors[idx % colors.length] || '#3b82f6';
      const isSelected = selectedLabel === item[labelKey];

      return {
        item,
        val,
        percentage: percentage.toFixed(1),
        pathData,
        color,
        isSelected
      };
    }).filter(Boolean);
  }, [data, valueKey, labelKey, total, colors, selectedLabel]);

  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex flex-col justify-between">
      {/* Chart Title */}
      <div className="border-b border-gray-100 pb-3 mb-4">
        <h3 className="text-sm sm:text-base font-black text-[#002f6c] flex items-center gap-2">
          <span>🥧</span>
          <span>{title}</span>
        </h3>
        {subTitle && (
          <p className="text-xs text-gray-500 mt-0.5">{subTitle}</p>
        )}
      </div>

      {total <= 0 ? (
        <div className="h-64 flex items-center justify-center text-gray-400 text-xs">
          لا توجد بيانات كافية للرسم
        </div>
      ) : (
        <div className="flex flex-col md:flex-row items-center justify-around gap-6">
          {/* SVG Donut / Pie */}
          <div className="relative w-[220px] h-[220px] shrink-0">
            <svg viewBox="0 0 220 220" className="w-full h-full transform hover:scale-105 transition-transform duration-300 drop-shadow-sm">
              {slices.map((s, idx) => (
                <path
                  key={idx}
                  d={s.pathData}
                  fill={s.color}
                  stroke="#ffffff"
                  strokeWidth={s.isSelected ? "3" : "1.5"}
                  className="cursor-pointer transition-all duration-200 hover:opacity-85"
                  style={{
                    filter: s.isSelected ? 'drop-shadow(0 0 6px rgba(0,0,0,0.3))' : 'none'
                  }}
                  onClick={() => onSliceClick && onSliceClick(s.item[labelKey])}
                >
                  <title>{`${s.item[labelKey]}: ${formatNumber(s.val)} ${unit} (${s.percentage}%)`}</title>
                </path>
              ))}
            </svg>
            {/* Center Donut Label */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
              <span className="text-[11px] font-bold text-gray-400">الإجمالي</span>
              <span className="text-xs sm:text-sm font-black text-gray-900 font-sans">
                {formatNumber(total)}
              </span>
              {unit && <span className="text-[10px] text-gray-500 font-semibold">{unit}</span>}
            </div>
          </div>

          {/* Interactive Legend List */}
          <div className="flex-1 w-full max-h-56 overflow-y-auto pr-1 space-y-1.5 custom-scrollbar">
            {slices.map((s, idx) => {
              const isSelected = s.isSelected;
              return (
                <div
                  key={idx}
                  onClick={() => onSliceClick && onSliceClick(s.item[labelKey])}
                  className={`flex items-center justify-between p-2 rounded-xl text-xs cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-[#002f6c] text-white shadow-sm font-bold'
                      : 'hover:bg-gray-50 text-gray-700 font-medium'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0 shadow-xs"
                      style={{ backgroundColor: s.color }}
                    ></span>
                    <span className="truncate">{s.item[labelKey]}</span>
                  </div>
                  <div className="flex items-center gap-2 font-sans shrink-0">
                    <span className={isSelected ? 'text-white' : 'font-bold text-gray-900'}>
                      {formatNumber(s.val)} {unit}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {s.percentage}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function AnalyticsPage({ allVisits = [], onNavigateToCase, onExport }) {
  const { useState, useMemo } = React;

  // Active Visits (non-deleted)
  const activeVisits = useMemo(() => {
    return allVisits.filter(v => !v.isDeleted);
  }, [allVisits]);

  // Project Dictionary (for canonical project resolution)
  const projectDictionary = useMemo(() => buildEffectiveProjectDictionary(allVisits), [allVisits]);

  // Filters
  const [filterRegion, setFilterRegion] = useState('');
  const [filterChurch, setFilterChurch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(null); // Drill-down into a specific project type
  const [searchTerm, setSearchTerm] = useState('');

  // Extract all executed cases and pending initial cases across all visits
  const { allExecutedCases, pendingInitialCases } = useMemo(() => {
    const executedList = [];
    const initialList = [];
    activeVisits.forEach(v => {
      (v.churches || []).forEach(ch => {
        const rawRegion = (ch.regionName || ch.region || '').trim();
        const resolvedRegion = rawRegion
          ? (typeof normalizeRegionName === 'function' ? normalizeRegionName(rawRegion) : rawRegion)
          : '';
        const resolvedChurch = (ch.churchName || ch.name || ch.villageName || ch.village || '').trim();
        const churchKey = typeof normalizeChurchKey === 'function' ? normalizeChurchKey(resolvedChurch) : normalizeArabicText(resolvedChurch);
        const resolvedVillage = (ch.villageName || ch.village || '').trim();

        (ch.servantsGroups || []).forEach(sg => {
          const resolvedServants = (sg.servantsNames || sg.leader || '').trim();
          (sg.cases || []).forEach(c => {
            if (c.status === 'executed') {
              const fin = computeExecutedCaseFinancials(c, v.date);
              executedList.push({
                caseObj: c,
                visitId: v.id,
                visitDate: v.date,
                visitLocation: v.location,
                regionName: resolvedRegion,
                churchName: resolvedChurch,
                churchKey,
                villageName: resolvedVillage,
                groupLeader: resolvedServants,
                ...fin
              });
            } else if ((c.status || 'initial') === 'initial') {
              initialList.push({
                caseObj: c,
                regionName: resolvedRegion,
                churchName: resolvedChurch,
                churchKey
              });
            }
          });
        });
      });
    });
    return { allExecutedCases: executedList, pendingInitialCases: initialList };
  }, [activeVisits]);

  // Earliest recorded visit date and baseline app totals (before filtering)
  const documentedBaseline = useMemo(() => {
    let earliestDate = '';
    let earliestTime = Infinity;
    activeVisits.forEach(v => {
      const raw = String(v.date || '').trim().replace(/[٠-٩]/g, d => '0123456789'['٠١٢٣٤٥٦٧٨٩'.indexOf(d)]);
      if (!raw) return;
      const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
      const dmyMatch = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
      let ts = NaN;
      let normalized = raw;
      if (isoMatch) {
        normalized = `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
        ts = Date.parse(normalized);
      } else if (dmyMatch) {
        normalized = `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
        ts = Date.parse(normalized);
      } else {
        ts = Date.parse(raw);
      }
      if (!isNaN(ts) && ts < earliestTime) {
        earliestTime = ts;
        earliestDate = normalized;
      }
    });
    const totalCases = allExecutedCases.length;
    const totalValue = allExecutedCases.reduce((sum, item) => sum + (item.totalAmt || 0), 0);
    return {
      firstVisitDate: earliestDate,
      visitsCount: activeVisits.length,
      totalCases,
      totalValue
    };
  }, [activeVisits, allExecutedCases]);

  // Unique regions and normalized churches (merging spelling variations like hamzas or "كنيسة" prefix)
  const uniqueRegions = useMemo(() => {
    return Array.from(new Set(allExecutedCases.map(c => c.regionName).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [allExecutedCases]);

  const uniqueChurches = useMemo(() => {
    const churchMap = new Map();
    allExecutedCases
      .filter(c => !filterRegion || c.regionName === filterRegion)
      .forEach(c => {
        if (!c.churchKey || !c.churchName) return;
        if (!churchMap.has(c.churchKey)) {
          churchMap.set(c.churchKey, { key: c.churchKey, labelCounts: new Map(), totalCount: 0 });
        }
        const entry = churchMap.get(c.churchKey);
        entry.totalCount++;
        entry.labelCounts.set(c.churchName, (entry.labelCounts.get(c.churchName) || 0) + 1);
      });

    return Array.from(churchMap.values())
      .map(entry => {
        // Pick the most frequent spelling as display label (tie-break: longer/cleaner spelling)
        let bestLabel = '';
        let bestCount = -1;
        entry.labelCounts.forEach((cnt, lbl) => {
          if (cnt > bestCount || (cnt === bestCount && lbl.length > bestLabel.length)) {
            bestLabel = lbl;
            bestCount = cnt;
          }
        });
        return { key: entry.key, label: bestLabel, count: entry.totalCount };
      })
      .sort((a, b) => a.label.localeCompare(b.label, 'ar'));
  }, [allExecutedCases, filterRegion]);

  const matchesActiveFilters = (item) => {
    if (filterRegion && item.regionName !== filterRegion) return false;
    if (filterChurch && item.churchKey !== filterChurch) return false;
    if (searchTerm.trim()) {
      const norm = normalizeArabicText(searchTerm);
      const caseDisplayName = item.caseObj.caseName || item.caseObj.name || item.caseObj.beneficiaryName || '';
      const nameMatch = normalizeArabicText(caseDisplayName).includes(norm);
      const typeMatch = normalizeArabicText(item.caseObj.executedProjectType || item.caseObj.projectType || '').includes(norm);
      const churchMatch = normalizeArabicText(item.churchName || '').includes(norm);
      const regMatch = normalizeArabicText(item.regionName || '').includes(norm);
      if (!nameMatch && !typeMatch && !churchMatch && !regMatch) return false;
    }
    return true;
  };

  // Apply filters
  const filteredCases = useMemo(() => {
    return allExecutedCases.filter(matchesActiveFilters);
  }, [allExecutedCases, filterRegion, filterChurch, searchTerm]);

  const matchingInitialCount = useMemo(() => {
    return pendingInitialCases.filter(matchesActiveFilters).length;
  }, [pendingInitialCases, filterRegion, filterChurch, searchTerm]);

  // Compute Analytics Data by Project Category
  const analytics = useMemo(() => {
    const statsMap = {};
    let grandTotalCases = 0;
    let grandTotalValue = 0;
    let grandTotalPaid = 0;
    let grandTotalRemaining = 0;
    let grandTotalExempted = 0;
    let grandTotalOverdue = 0;
    let grandCompletedCases = 0;
    let grandExemptedCases = 0;
    let grandOverdueCases = 0;

    filteredCases.forEach(item => {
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
          exemptedCount: 0,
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
      if (item.isExempted) s.exemptedCount++;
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
      if (item.isCompleted) grandCompletedCases++;
      if (item.isExempted) grandExemptedCases++;
      if (item.isOverdue) {
        grandOverdueCases++;
        grandTotalOverdue += item.overdueAmount;
      }
    });

    const categoriesList = Object.values(statsMap).map(s => {
      // Percentage by count of cases
      const casesPercentage = grandTotalCases > 0 ? ((s.count / grandTotalCases) * 100).toFixed(1) : '0';
      // Percentage by financial capital invested
      const valuePercentage = grandTotalValue > 0 ? ((s.totalValue / grandTotalValue) * 100).toFixed(1) : '0';
      // Collection rate inside this specific project type
      const collectionRate = s.totalValue > 0 ? Math.round((s.totalPaid / s.totalValue) * 100) : 0;
      // Overdue rate inside this project type
      const overdueRate = s.count > 0 ? Math.round((s.overdueCount / s.count) * 100) : 0;

      return {
        ...s,
        rawTypesList: Array.from(s.rawTypes),
        casesPercentage: parseFloat(casesPercentage),
        valuePercentage: parseFloat(valuePercentage),
        collectionRate,
        overdueRate
      };
    }).sort((a, b) => b.count - a.count);

    const overallCollectionRate = grandTotalValue > 0 ? Math.round((grandTotalPaid / grandTotalValue) * 100) : 0;
    const overallOverdueRate = grandTotalCases > 0 ? Math.round((grandOverdueCases / grandTotalCases) * 100) : 0;
    const overallExemptedRate = grandTotalCases > 0 ? Math.round((grandExemptedCases / grandTotalCases) * 100) : 0;

    return {
      categoriesList,
      grandTotalCases,
      grandTotalValue,
      grandTotalPaid,
      grandTotalRemaining,
      grandTotalExempted,
      grandTotalOverdue,
      grandCompletedCases,
      grandExemptedCases,
      grandOverdueCases,
      overallCollectionRate,
      overallOverdueRate,
      overallExemptedRate
    };
  }, [filteredCases, projectDictionary]);

  // Export Analytics to Excel
  const handleExportAnalyticsExcel = () => {
    if (typeof XLSX === 'undefined') {
      window.notifyError('مكتبة الإكسيل غير متوفرة حالياً.');
      return;
    }

    const aoa = [
      ['تقرير تحليلات أنواع المشاريع ونسب التنفيذ والسداد - خدمة القديس الأنبا كاراس'],
      [`تاريخ التقرير: ${new Date().toISOString().split('T')[0]}`],
      [],
      [
        'مسلسل',
        'نوع المشروع (التصنيف)',
        'المسميات المندرجة تحته',
        'عدد الحالات المنفذة',
        'نسبة الحالات (%)',
        'إجمالي التمويل (ج.م)',
        'نسبة التمويل من الخدمة (%)',
        'إجمالي المسدد (ج.م)',
        'نسبة السداد والتحصيل (%)',
        'المبلغ المتبقي (ج.م)',
        'مبالغ المتأخرات (ج.م)',
        'عدد الحالات المتأخرة',
        'مبالغ الإعفاءات (ج.م)',
        'عدد الحالات المعفاة',
        'مكتمل السداد'
      ]
    ];

    analytics.categoriesList.forEach((c, idx) => {
      aoa.push([
        idx + 1,
        c.name,
        c.rawTypesList.join('، '),
        c.count,
        `${c.casesPercentage}%`,
        c.totalValue,
        `${c.valuePercentage}%`,
        c.totalPaid,
        `${c.collectionRate}%`,
        c.totalRemaining,
        c.overdueAmount,
        c.overdueCount,
        c.totalExempted,
        c.exemptedCount,
        c.completedCount
      ]);
    });

    aoa.push([]);
    aoa.push([
      'الإجمالي العام للخدمة',
      `عدد الأنشطة: ${analytics.categoriesList.length}`,
      '',
      analytics.grandTotalCases,
      '100%',
      analytics.grandTotalValue,
      '100%',
      analytics.grandTotalPaid,
      `${analytics.overallCollectionRate}%`,
      analytics.grandTotalRemaining,
      analytics.grandTotalOverdue,
      analytics.grandOverdueCases,
      analytics.grandTotalExempted,
      analytics.grandExemptedCases,
      analytics.grandCompletedCases
    ]);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!dir'] = 'rtl';
    XLSX.utils.book_append_sheet(wb, ws, 'تحليلات_المشاريع');
    const filename = `تحليلات_المشاريع_والنسب_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(wb, filename);
    window.notifySuccess('تم تصدير تقرير تحليلات المشاريع إلى Excel بنجاح!');
  };

  // Distinct rich colors for Pie Charts
  const chartColors = [
    '#3b82f6', // blue
    '#10b981', // emerald
    '#f59e0b', // amber
    '#8b5cf6', // purple
    '#f43f5e', // rose
    '#06b6d4', // cyan
    '#6366f1', // indigo
    '#14b8a6', // teal
    '#ec4899', // pink
    '#84cc16', // lime
    '#d97706', // dark amber
    '#64748b'  // slate
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-[#002f6c] text-white flex items-center justify-center shadow-md">
                <BarChart3 size={22} />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-[#002f6c]">
                  لوحة تحليلات وتقارير الخدمة
                </h1>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  رصد شامل لنسب توزيع المشاريع المنفذة بحسب النوع، كفاءة السداد، نسب التحصيل، المتأخرات، والإعفاءات
                </p>
              </div>
            </div>
          </div>

          {/* Action Button: Excel Export */}
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              onClick={handleExportAnalyticsExcel}
              className="bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white px-4 py-2.5 rounded-xl shadow-sm flex items-center gap-2 transition-all font-bold text-xs sm:text-sm"
              title="تصدير جدول التحليلات إلى ملف Excel"
            >
              <FileSpreadsheet size={16} />
              <span>تصدير تقرير التحليلات (Excel)</span>
            </button>
          </div>
        </div>

        {/* Documented App Scope Baseline Banner */}
        {documentedBaseline.firstVisitDate && (
          <div className="mt-3 inline-flex items-center gap-2 bg-blue-50 border border-blue-200/80 rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-bold text-[#002f6c]">
            <span>📅</span>
            <span>بيانات الخدمة بالتطبيق بدءاً من تاريخ:</span>
            <span className="font-sans font-black text-blue-700" dir="ltr">{documentedBaseline.firstVisitDate}</span>
          </div>
        )}

        {/* Filter Controls Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-gray-100">
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">تصفية حسب المنطقة:</label>
            <select
              value={filterRegion}
              onChange={(e) => { setFilterRegion(e.target.value); setFilterChurch(''); }}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option value="">كل المناطق ({uniqueRegions.length})</option>
              {uniqueRegions.map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">تصفية حسب الكنيسة / القرية:</label>
            <select
              value={filterChurch}
              onChange={(e) => setFilterChurch(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option value="">كل الكنائس ({uniqueChurches.length})</option>
              {uniqueChurches.map(ch => (
                <option key={ch.key} value={ch.key}>{ch.label} ({formatNumber(ch.count)})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">بحث في أسماء الحالات والأنشطة:</label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ابحث باسم الحالة أو المشروع..."
                className="w-full bg-gray-50 border border-gray-200 rounded-xl pr-9 pl-3 py-2 text-xs sm:text-sm text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
              <Search size={16} className="absolute right-3 top-2.5 text-gray-400" />
            </div>
          </div>
        </div>
      </div>

      {/* KPI Global Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Projects Capital & Cases */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-blue-100 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-700">إجمالي المشروعات المنفذة</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              💼
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg sm:text-2xl font-black text-gray-900 font-sans">
              {formatNumber(analytics.grandTotalValue)} <span className="text-xs font-bold text-gray-500">ج.م</span>
            </div>
            <div className="mt-1.5">
              <span className="inline-block text-sm sm:text-base font-black text-[#002f6c] bg-blue-50 border border-blue-200/70 px-2.5 py-0.5 rounded-lg">
                {formatNumber(analytics.grandTotalCases)} حالة منفذة
              </span>
            </div>
            <div className="text-xs text-gray-500 mt-1.5 flex flex-wrap items-center gap-1.5 font-medium">
              <span className="text-blue-600 font-bold">{analytics.categoriesList.length} أنشطة مختلفة</span>
              {matchingInitialCount > 0 && (
                <span className="text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md text-[10px] font-bold">
                  + {formatNumber(matchingInitialCount)} موافقة مبدئية
                </span>
              )}
            </div>
          </div>
          <div className="absolute bottom-0 right-0 left-0 h-1 bg-gradient-to-r from-blue-400 to-blue-600"></div>
        </div>

        {/* Total Collected & Collection Rate */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-emerald-100 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700">إجمالي المسدد ونسبة التحصيل</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              ✅
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg sm:text-2xl font-black text-emerald-600 font-sans flex items-baseline gap-2">
              <span>{formatNumber(analytics.grandTotalPaid)}</span>
              <span className="text-xs font-bold text-gray-500">ج.م</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 mr-auto font-sans">
                {analytics.overallCollectionRate}% محصل
              </span>
            </div>
            <div className="text-xs text-gray-500 mt-1 flex items-center gap-1.5 font-medium">
              <span>متبقي: {formatNumber(analytics.grandTotalRemaining)} ج.م</span>
              <span>•</span>
              <span className="text-emerald-700 font-bold">{formatNumber(analytics.grandCompletedCases)} حالة مكتملة</span>
            </div>
          </div>
          <div className="absolute bottom-0 right-0 left-0 h-1 bg-gradient-to-r from-emerald-400 to-emerald-600"></div>
        </div>

        {/* Overdue Total & Cases */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-amber-100 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-700">المتأخرات ونسبة التعثر</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
              ⏳
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg sm:text-2xl font-black text-amber-600 font-sans flex items-baseline gap-2">
              <span>{formatNumber(analytics.grandTotalOverdue)}</span>
              <span className="text-xs font-bold text-gray-500">ج.م</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 mr-auto font-sans">
                {analytics.overallOverdueRate}% من الحالات
              </span>
            </div>
            <div className="text-xs text-gray-500 mt-1 flex items-center gap-1.5 font-medium">
              <span>{formatNumber(analytics.grandOverdueCases)} حالة بها أقساط متأخرة</span>
            </div>
          </div>
          <div className="absolute bottom-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-400 to-amber-600"></div>
        </div>

        {/* Exempted Total & Cases */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-purple-100 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-purple-700">إجمالي مبالغ الإعفاءات</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
              🕊️
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg sm:text-2xl font-black text-purple-600 font-sans flex items-baseline gap-2">
              <span>{formatNumber(analytics.grandTotalExempted)}</span>
              <span className="text-xs font-bold text-gray-500">ج.م</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 mr-auto font-sans">
                {analytics.overallExemptedRate}% معفى
              </span>
            </div>
            <div className="text-xs text-gray-500 mt-1 flex items-center gap-1.5 font-medium">
              <span>{formatNumber(analytics.grandExemptedCases)} حالة معفاة لظروف قهرية</span>
            </div>
          </div>
          <div className="absolute bottom-0 right-0 left-0 h-1 bg-gradient-to-r from-purple-400 to-purple-600"></div>
        </div>
      </div>

      {/* DUAL PIE CHARTS (أعداد المشاريع VS المبالغ الإجمالية) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Pie Chart 1: Distribution by Count of Projects */}
        <SvgPieChart
          data={analytics.categoriesList}
          valueKey="count"
          labelKey="name"
          title="مقارنة أعداد المشروعات بحسب النوع"
          subTitle="نسبة وتوزيع عدد الحالات المنفذة لكل نوع مشروع"
          unit="حالة"
          colors={chartColors}
          selectedLabel={selectedCategory}
          onSliceClick={(name) => setSelectedCategory(selectedCategory === name ? null : name)}
        />

        {/* Pie Chart 2: Distribution by Total Amount */}
        <SvgPieChart
          data={analytics.categoriesList}
          valueKey="totalValue"
          labelKey="name"
          title="مقارنة المبالغ الإجمالية للمشروعات بحسب النوع"
          subTitle="نسبة وتوزيع رأس المال والتمويل المصروف لكل نوع مشروع"
          unit="ج.م"
          colors={chartColors}
          selectedLabel={selectedCategory}
          onSliceClick={(name) => setSelectedCategory(selectedCategory === name ? null : name)}
        />
      </div>

      {/* Selected Category Filter Banner */}
      {selectedCategory && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between animate-fade-in shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">🎯</span>
            <div>
              <span className="text-xs text-amber-800 font-bold">تصفية نشطة للنوع: </span>
              <span className="text-sm font-black text-[#002f6c]">«{selectedCategory}»</span>
            </div>
          </div>
          <button
            onClick={() => setSelectedCategory(null)}
            className="px-3 py-1 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition-all"
          >
            إلغاء التصفية ✕
          </button>
        </div>
      )}

      {/* Main Breakdown: Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h2 className="text-base font-bold text-[#002f6c] flex items-center gap-2">
              <span>📋</span>
              <span>جدول تفصيل نسب المشاريع ومؤشرات السداد والتعثر</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              يعرض النسبة العددية للحالات، نسبة رأس المال المصروف، ومعدلات السداد والمتأخرات لكل نوع
            </p>
          </div>

          <div className="text-xs font-bold bg-blue-50 text-blue-800 px-3 py-1.5 rounded-xl border border-blue-100">
            إجمالي الأنشطة: {analytics.categoriesList.length}
          </div>
        </div>

        {/* Detailed Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs sm:text-sm">
            <thead className="bg-[#002f6c]/5 text-[#002f6c] font-black border-b border-gray-200">
              <tr>
                <th className="py-3 px-3 sm:px-4">#</th>
                <th className="py-3 px-3 sm:px-4">نوع المشروع (التصنيف)</th>
                <th className="py-3 px-3 sm:px-4 text-center">عدد الحالات المنفذة</th>
                <th className="py-3 px-3 sm:px-4 text-center">نسبة الحالات (%)</th>
                <th className="py-3 px-3 sm:px-4">إجمالي التمويل (ج.م)</th>
                <th className="py-3 px-3 sm:px-4 text-center">نسبة التمويل (%)</th>
                <th className="py-3 px-3 sm:px-4">المسدد (ج.م)</th>
                <th className="py-3 px-3 sm:px-4 text-center">نسبة السداد</th>
                <th className="py-3 px-3 sm:px-4">المتأخرات</th>
                <th className="py-3 px-3 sm:px-4">الإعفاءات</th>
                <th className="py-3 px-3 sm:px-4 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 font-medium">
              {analytics.categoriesList.length === 0 ? (
                <tr>
                  <td colSpan="11" className="py-8 text-center text-gray-400 font-medium">
                    لا توجد مشاريع منفذة مطابقة لمعايير البحث الحالية
                  </td>
                </tr>
              ) : (
                analytics.categoriesList.map((cat, idx) => {
                  const sliceColor = chartColors[idx % chartColors.length];
                  const isSelected = selectedCategory === cat.name;

                  return (
                    <tr
                      key={cat.name}
                      className={`hover:bg-blue-50/50 transition-colors ${
                        isSelected ? 'bg-amber-50/70 font-semibold' : ''
                      }`}
                    >
                      <td className="py-3 px-3 sm:px-4 text-gray-500 font-sans">{idx + 1}</td>
                      <td className="py-3 px-3 sm:px-4">
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: sliceColor }}></span>
                          <span className="font-bold text-gray-900">{cat.name}</span>
                        </div>
                        {cat.rawTypesList.length > 1 && (
                          <div className="text-[11px] text-gray-500 mt-0.5 truncate max-w-xs" title={cat.rawTypesList.join('، ')}>
                            يشمل: {cat.rawTypesList.join('، ')}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-center font-bold text-gray-900 font-sans">
                        {formatNumber(cat.count)}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-center">
                        <span className="font-bold font-sans px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-xs">
                          {cat.casesPercentage}%
                        </span>
                      </td>
                      <td className="py-3 px-3 sm:px-4 font-bold text-gray-900 font-sans">
                        {formatNumber(cat.totalValue)}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-center">
                        <span className="font-bold font-sans px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 text-xs">
                          {cat.valuePercentage}%
                        </span>
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-emerald-600 font-bold font-sans">
                        {formatNumber(cat.totalPaid)}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <div className="w-12 bg-gray-200 h-2 rounded-full overflow-hidden hidden sm:block">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${Math.min(100, cat.collectionRate)}%` }}
                            ></div>
                          </div>
                          <span className="font-bold font-sans text-xs text-emerald-700">
                            {cat.collectionRate}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 sm:px-4">
                        {cat.overdueAmount > 0 ? (
                          <span className="text-amber-600 font-bold font-sans text-xs">
                            {formatNumber(cat.overdueAmount)} ج.م ({cat.overdueCount})
                          </span>
                        ) : (
                          <span className="text-gray-400 text-xs">لا يوجد</span>
                        )}
                      </td>
                      <td className="py-3 px-3 sm:px-4">
                        {cat.totalExempted > 0 ? (
                          <span className="text-purple-600 font-bold font-sans text-xs">
                            {formatNumber(cat.totalExempted)} ج.م ({cat.exemptedCount})
                          </span>
                        ) : (
                          <span className="text-gray-400 text-xs">لا يوجد</span>
                        )}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-center">
                        <button
                          onClick={() => setSelectedCategory(isSelected ? null : cat.name)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                            isSelected
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'bg-gray-100 hover:bg-[#002f6c] hover:text-white text-gray-700'
                          }`}
                        >
                          {isSelected ? 'إخفاء الحالات' : 'عرض الحالات'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {analytics.categoriesList.length > 0 && (
              <tfoot className="bg-gray-50 border-t-2 border-gray-300 font-black text-gray-900">
                <tr>
                  <td colSpan="2" className="py-3 px-4 text-right">الإجمالي الكلي</td>
                  <td className="py-3 px-4 text-center font-sans">{formatNumber(analytics.grandTotalCases)}</td>
                  <td className="py-3 px-4 text-center font-sans">100%</td>
                  <td className="py-3 px-4 font-sans">{formatNumber(analytics.grandTotalValue)}</td>
                  <td className="py-3 px-4 text-center font-sans">100%</td>
                  <td className="py-3 px-4 text-emerald-600 font-sans">{formatNumber(analytics.grandTotalPaid)}</td>
                  <td className="py-3 px-4 text-center text-emerald-700 font-sans">{analytics.overallCollectionRate}%</td>
                  <td className="py-3 px-4 text-amber-600 font-sans">{formatNumber(analytics.grandTotalOverdue)}</td>
                  <td className="py-3 px-4 text-purple-600 font-sans">{formatNumber(analytics.grandTotalExempted)}</td>
                  <td className="py-3 px-4"></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Drill-down Section: Cases of Selected Category */}
      {selectedCategory && (
        <div className="bg-white rounded-2xl shadow-sm border border-amber-200 p-5 animate-fade-in">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 border-b border-gray-100">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl">🔍</span>
                <h3 className="text-base sm:text-lg font-black text-[#002f6c]">
                  تفاصيل حالات مشروع: <span className="text-amber-600">«{selectedCategory}»</span>
                </h3>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                عرض المستفيدين المسجلين تحت هذا النشاط في مختلف الكنائس والمناطق
              </p>
            </div>
            <button
              onClick={() => setSelectedCategory(null)}
              className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-all"
            >
              إغلاق التفاصيل ✕
            </button>
          </div>

          {/* Cases Table */}
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-gray-50 text-gray-700 font-bold border-b border-gray-200">
                <tr>
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">اسم الحالة المستفيدة</th>
                  <th className="py-2.5 px-3">المسمى المسجل</th>
                  <th className="py-2.5 px-3">المنطقة / الكنيسة</th>
                  <th className="py-2.5 px-3">تاريخ التنفيذ</th>
                  <th className="py-2.5 px-3">قيمة المشروع</th>
                  <th className="py-2.5 px-3">المسدد</th>
                  <th className="py-2.5 px-3">المتبقي</th>
                  <th className="py-2.5 px-3 text-center">حالة السداد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium">
                {filteredCases
                  .filter(c => resolveCanonicalProject(c.caseObj.executedProjectType || c.caseObj.projectType, projectDictionary) === selectedCategory)
                  .map((item, idx) => {
                    const pct = item.totalAmt > 0 ? Math.round((item.totalPaid / item.totalAmt) * 100) : 0;
                    return (
                      <tr key={item.caseObj.id || idx} className="hover:bg-amber-50/40">
                        <td className="py-2.5 px-3 text-gray-500 font-sans">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-bold text-gray-900">
                          {item.caseObj.caseName || item.caseObj.name || item.caseObj.beneficiaryName}
                        </td>
                        <td className="py-2.5 px-3 text-gray-600">
                          {item.caseObj.executedProjectType || item.caseObj.projectType}
                        </td>
                        <td className="py-2.5 px-3 text-gray-600">
                          {item.regionName} - {item.churchName}
                        </td>
                        <td className="py-2.5 px-3 font-sans text-gray-500">
                          {item.caseObj.executionDate || item.visitDate || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-gray-900 font-sans">
                          {formatNumber(item.totalAmt)} ج.م
                        </td>
                        <td className="py-2.5 px-3 font-bold text-emerald-600 font-sans">
                          {formatNumber(item.totalPaid)} ج.م
                        </td>
                        <td className="py-2.5 px-3 font-sans">
                          {formatNumber(item.remainingAmt)} ج.م
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {item.isExempted ? (
                            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-800">
                              معفى
                            </span>
                          ) : item.isCompleted ? (
                            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                              مكتمل (100%)
                            </span>
                          ) : item.isOverdue ? (
                            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                              متأخر ({pct}%)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                              جاري ({pct}%)
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
