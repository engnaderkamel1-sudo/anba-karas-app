function InstallmentsGeoView({
  geoRegionsData,
  filteredGeoRegions,
  expandedGeoRegions,
  toggleGeoRegion,
  expandedGeoChurches,
  toggleGeoChurch,
  triggerBatchPayment,
  setActiveModalCaseInfo,
  setEditingCaseInfo,
  handleDeleteCase,
  onOpenTransfer = null
}) {
  const [selectionVisitId, setSelectionVisitId] = useState(null);
  const [selectedCaseIds, setSelectedCaseIds] = useState(() => new Set());

  const toggleSelectCase = (caseId) => {
    setSelectedCaseIds(prev => {
      const next = new Set(prev);
      if (next.has(caseId)) next.delete(caseId);
      else next.add(caseId);
      return next;
    });
  };

  const toggleSelectVisitGroup = (casesList, shouldSelect) => {
    setSelectedCaseIds(prev => {
      const next = new Set(prev);
      (casesList || []).forEach(it => {
        if (shouldSelect) next.add(it.caseObj.id);
        else next.delete(it.caseObj.id);
      });
      return next;
    });
  };
  const handleOpenEditCase = (item) => {
    if (!setEditingCaseInfo || !item || !item.caseObj) return;
    setEditingCaseInfo({
      visitId: item.visitId,
      churchId: item.churchId,
      groupId: item.groupId,
      caseObj: item.caseObj,
      formValues: {
        caseName: item.caseObj.caseName || item.caseObj.name || '',
        nationalId: item.caseObj.nationalId || '',
        projectType: item.caseObj.executedProjectType || item.caseObj.projectType || '',
        projectValue: item.caseObj.executedProjectValue || item.caseObj.projectValue || 0,
        installmentAmount: item.caseObj.executedInstallmentAmount || item.caseObj.installmentAmount || 0,
        executionDate: item.caseObj.executionDate || '',
        firstInstallmentDate: item.caseObj.firstInstallmentDate || '',
        notes: item.caseObj.notes || ''
      }
    });
  };
  return (
    <div className="space-y-3">
      {selectionVisitId && onOpenTransfer && (
        <div className="sticky top-20 z-20 bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 shadow-md animate-fade-in">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-indigo-950">
            <ArrowRightLeft size={16} className="text-indigo-700" />
            <span>وضع التحديد للنقل — تم تحديد ({formatNumber(selectedCaseIds.size)}) حالة</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={selectedCaseIds.size === 0}
              onClick={() => {
                onOpenTransfer(selectionVisitId, Array.from(selectedCaseIds), () => {
                  setSelectedCaseIds(new Set());
                  setSelectionVisitId(null);
                });
              }}
              className="px-4 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:opacity-45 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors flex items-center gap-1.5"
            >
              <ArrowRightLeft size={14} />
              <span>نقل المحدد ({formatNumber(selectedCaseIds.size)})</span>
            </button>
            <button
              type="button"
              onClick={() => { setSelectedCaseIds(new Set()); setSelectionVisitId(null); }}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 text-xs font-bold transition-colors"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}
              
                <div>
                  {(filteredGeoRegions || geoRegionsData || []).length === 0 ? (
                    <div className="bg-white rounded-2xl p-12 text-center text-gray-400 text-sm border border-gray-100 shadow-sm space-y-3">
                      <div className="text-3xl">🏛️</div>
                      <div className="font-bold text-gray-700">لا توجد مناطق أو كنائس مطابقة لمعايير البحث.</div>
                      <p className="text-xs text-gray-500">
                        تأكد من كتابة الاسم بصورة صحيحة أو إلغاء فلاتر البحث المختارة.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {(filteredGeoRegions || geoRegionsData || []).map(reg => {
                        const isRegExpanded = expandedGeoRegions[reg.regionName] !== false;
                        const regProgress = reg.totalVal > 0 ? Math.min(100, Math.round((reg.paidVal / reg.totalVal) * 100)) : 0;

                        return (
                          <div key={reg.regionName} className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                            {/* Region Accordion Header */}
                            <div
                              onClick={() => toggleGeoRegion(reg.regionName)}
                              className="p-4 sm:p-5 bg-gradient-to-r from-[#002f6c]/10 to-blue-50/40 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 cursor-pointer hover:bg-[#002f6c]/15 transition-colors select-none"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xl">🏛️</span>
                                <h3 className="font-bold text-base sm:text-lg text-[#002f6c]">{reg.regionName}</h3>
                                <div className="flex flex-wrap gap-2 items-center mr-2">
                                  <span className="bg-white text-[#002f6c] border border-blue-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                    ⛪ {formatNumber(reg.churches.length)} كنائس
                                  </span>
                                  <span className="bg-white text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                    📊 {formatNumber(reg.casesCount)} مشاريع
                                  </span>
                                  <span className="bg-white text-blue-900 border border-blue-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                    💰 {formatNumber(reg.totalVal)} ج.م
                                  </span>
                                  <span className="bg-white text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                    ✅ {formatNumber(reg.paidVal)} ج.م ({regProgress}%)
                                  </span>
                                  <span className="bg-white text-rose-700 border border-rose-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                    ⏳ {formatNumber(reg.remVal)} ج.م متبقي
                                  </span>
                                  {reg.exemptedCasesCount > 0 && (
                                    <span className="bg-purple-50 text-purple-800 border border-purple-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                      💜 معفى: {formatNumber(reg.exemptedAmount)} ج.م ({reg.exemptedCasesCount} حالة)
                                    </span>
                                  )}
                                  {reg.overdueCasesCount > 0 ? (
                                    <span className="bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                      ⚠️ المتأخرات: {formatNumber(reg.overdueAmount)} ج.م ({reg.overdueCasesCount} حالة • {reg.overdueInstallments} قسط • {reg.overduePct}%)
                                    </span>
                                  ) : (
                                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full text-xs font-bold font-sans shadow-sm">
                                      ✅ السداد منتظم
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 mr-auto sm:mr-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    triggerBatchPayment(`سداد قسط لمنطقة: ${reg.regionName} (كل النزلات)`, reg.cases, null);
                                  }}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-sm flex items-center gap-1.5 transition-all"
                                  title={`تسجيل سداد قسط لجميع حالات منطقة ${reg.regionName}`}
                                >
                                  <CreditCard size={14} />
                                  <span>سداد المنطقة كلها</span>
                                </button>
                                <div className="text-gray-500">
                                  {isRegExpanded ? <ChevronUp size={22} /> : <ChevronDown size={22} />}
                                </div>
                              </div>
                            </div>

                            {/* Churches within Region */}
                            {isRegExpanded && (
                              <div className="divide-y divide-gray-100 bg-gray-50/30 p-3 sm:p-4 space-y-4">
                                {reg.churches.map(ch => {
                                  const isChExpanded = expandedGeoChurches[ch.key] !== false;
                                  const chProgress = ch.totalVal > 0 ? Math.min(100, Math.round((ch.paidVal / ch.totalVal) * 100)) : 0;

                                  return (
                                    <div key={ch.key} className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
                                      {/* Church Header */}
                                      <div
                                        onClick={() => toggleGeoChurch(ch.key)}
                                        className="p-3.5 sm:p-4 bg-gray-50/80 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 cursor-pointer hover:bg-gray-100/90 transition-colors select-none"
                                      >
                                        <div className="flex items-center gap-2">
                                          <div className="text-gray-400">
                                            {isChExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                                          </div>
                                          <span className="text-base">⛪</span>
                                          <h4 className="font-bold text-sm sm:text-base text-gray-900">
                                            {ch.churchName}
                                            {ch.villageName && (
                                              <span className="text-xs font-normal text-gray-500 mr-2">
                                                • {ch.villageName}
                                              </span>
                                            )}
                                          </h4>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 mr-6 sm:mr-0">
                                          <span className="bg-white text-blue-900 border border-blue-200 px-2 py-0.5 rounded-md text-[11px] font-bold font-sans">
                                            🗂️ {formatNumber(ch.visits.length)} زيارات
                                          </span>
                                          <span className="bg-white text-gray-700 border border-gray-200 px-2 py-0.5 rounded-md text-[11px] font-bold font-sans">
                                            📊 {formatNumber(ch.casesCount)} مشاريع
                                          </span>
                                          <span className="bg-white text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md text-[11px] font-bold font-sans">
                                            ✅ {formatNumber(ch.paidVal)} ج.م ({chProgress}%)
                                          </span>
                                          <span className="bg-white text-rose-700 border border-rose-200 px-2 py-0.5 rounded-md text-[11px] font-bold font-sans">
                                            ⏳ {formatNumber(ch.remVal)} ج.م متبقي
                                          </span>
                                          {ch.exemptedCasesCount > 0 && (
                                            <span className="bg-purple-50 text-purple-800 border border-purple-200 px-2 py-0.5 rounded-md text-[11px] font-bold font-sans">
                                              💜 معفى: {formatNumber(ch.exemptedAmount)} ج.م ({ch.exemptedCasesCount})
                                            </span>
                                          )}
                                          <span className="bg-white text-amber-800 border border-amber-200 px-2 py-0.5 rounded-md text-[11px] font-bold font-sans">
                                            📅 {formatNumber(ch.monthlyInst)} ج.م/شهر
                                          </span>
                                          {ch.overdueCasesCount > 0 ? (
                                            <span className="bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-md text-[11px] font-bold font-sans">
                                              ⚠️ المتأخرات: {formatNumber(ch.overdueAmount)} ج.م ({ch.overdueCasesCount} حالة • {ch.overdueInstallments} قسط • {ch.overduePct}%)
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
                                              triggerBatchPayment(`سداد قسط لكنيسة: ${ch.churchName} (كل النزلات)`, ch.cases, null);
                                            }}
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shadow-sm flex items-center gap-1 transition-all mr-1"
                                            title={`تسجيل سداد قسط لجميع حالات كنيسة ${ch.churchName}`}
                                          >
                                            <CreditCard size={13} />
                                            <span>سداد الكنيسة كلها</span>
                                          </button>
                                        </div>
                                      </div>

                                      {/* Church Visits and Cases Container */}
                                      {isChExpanded && (
                                        <div className="p-3 sm:p-4 space-y-4 bg-gray-50/30">
                                          {ch.visits.map(vData => {
                                            return (
                                              <div key={vData.visitId} className="border border-blue-100 rounded-xl overflow-hidden bg-white shadow-xs">
                                                {/* Visit Partition Banner */}
                                                <div className="bg-gradient-to-r from-blue-50 to-indigo-50/40 p-2.5 sm:p-3 border-b border-blue-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                                                  <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-sm">🏛️</span>
                                                    <span className="font-bold text-xs sm:text-sm text-[#002f6c]">{vData.visitLocation || 'زيارة بدون اسم'}</span>
                                                    <span className="text-xs text-gray-500 font-sans flex items-center gap-1 mr-2">
                                                      <Calendar size={13} className="text-gray-400" />
                                                      <span>{vData.visitDate}</span>
                                                    </span>
                                                    <span className="bg-white text-[#002f6c] border border-blue-200 text-[10px] font-bold px-2 py-0.5 rounded-full font-sans">
                                                      {formatNumber(vData.cases.length)} حالات بهذه النزلة
                                                    </span>
                                                    {vData.exemptedCasesCount > 0 && (
                                                      <span className="bg-purple-100 text-purple-800 border border-purple-200 text-[10px] font-bold px-2 py-0.5 rounded-full font-sans">
                                                        💜 معفى: {formatNumber(vData.exemptedAmount)} ج.م ({vData.exemptedCasesCount})
                                                      </span>
                                                    )}
                                                    {vData.overdueCasesCount > 0 ? (
                                                      <span className="bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-bold px-2 py-0.5 rounded-full font-sans">
                                                        ⚠️ متأخرات: {formatNumber(vData.overdueAmount)} ج.م ({vData.overdueCasesCount} حالة • {vData.overdueInstallments} قسط)
                                                      </span>
                                                    ) : (
                                                      <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full font-sans">
                                                        ✅ سداد منتظم
                                                      </span>
                                                    )}
                                                  </div>

                                                  <div className="flex items-center gap-1.5">
                                                    {onOpenTransfer && (
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          if (selectionVisitId === vData.visitId) {
                                                            setSelectionVisitId(null);
                                                            setSelectedCaseIds(new Set());
                                                          } else {
                                                            setSelectionVisitId(vData.visitId);
                                                            setSelectedCaseIds(new Set());
                                                          }
                                                        }}
                                                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 border ${
                                                          selectionVisitId === vData.visitId
                                                            ? 'bg-indigo-700 text-white border-indigo-700 hover:bg-indigo-800'
                                                            : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                                                        }`}
                                                        title="تحديد عدة حالات من هذه الزيارة ونقلها معاً"
                                                      >
                                                        <ArrowRightLeft size={12} />
                                                        <span>{selectionVisitId === vData.visitId ? 'إنهاء التحديد' : 'تحديد ونقل'}</span>
                                                      </button>
                                                    )}
                                                    <button
                                                      type="button"
                                                      onClick={() => triggerBatchPayment(`سداد قسط لنزلة (${vData.visitLocation} - ${vData.visitDate}) بكنيسة ${ch.churchName}`, vData.cases, vData.visitId)}
                                                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 shadow-sm"
                                                      title="تسجيل سداد قسط لحالات هذه النزلة فقط"
                                                    >
                                                      <CreditCard size={12} />
                                                      <span>سداد هذه النزلة ({vData.cases.length})</span>
                                                    </button>
                                                  </div>
                                                </div>

                                                {/* Desktop Table View */}
                                                <div className="hidden md:block overflow-x-auto">
                                                  <table className="w-full text-right text-xs">
                                                    <thead className="bg-gray-50 text-gray-600 font-bold border-b border-gray-200">
                                                      <tr>
                                                        {selectionVisitId === vData.visitId && (() => {
                                                          const allSelected = vData.cases.length > 0 && vData.cases.every(it => selectedCaseIds.has(it.caseObj.id));
                                                          return (
                                                            <th className="p-3 w-10 text-center">
                                                              <input
                                                                type="checkbox"
                                                                checked={allSelected}
                                                                onChange={() => toggleSelectVisitGroup(vData.cases, !allSelected)}
                                                                className="rounded border-gray-300 text-indigo-700 focus:ring-indigo-500 cursor-pointer"
                                                                title="تحديد كل حالات هذه الكنيسة"
                                                              />
                                                            </th>
                                                          );
                                                        })()}
                                                        <th className="p-3 w-12 text-center">م</th>
                                                        <th className="p-3">اسم المستفيد</th>
                                                        <th className="p-3">نوع المشروع المنفذ</th>
                                                        <th className="p-3">تاريخ التنفيذ</th>
                                                        <th className="p-3">أصل المبلغ</th>
                                                        <th className="p-3">القسط الشهري</th>
                                                        <th className="p-3">المسدد والمتبقي</th>
                                                        <th className="p-3">نسبة السداد</th>
                                                        <th className="p-3 text-center">الحالة</th>
                                                        <th className="p-3 text-center w-28">الإجراءات</th>
                                                      </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-gray-100">
                                                      {vData.cases.map((item, cIdx) => {
                                                        const pPct = item.totalAmt > 0 ? Math.min(100, Math.round((item.totalPaid / item.totalAmt) * 100)) : 0;
                                                        const isChecked = selectionVisitId === vData.visitId && selectedCaseIds.has(item.caseObj.id);
                                                        return (
                                                          <tr key={item.caseObj.id || cIdx} className={isChecked ? "bg-indigo-50/70 transition-colors" : "hover:bg-blue-50/30 transition-colors"}>
                                                            {selectionVisitId === vData.visitId && (
                                                              <td className="p-3 text-center">
                                                                <input
                                                                  type="checkbox"
                                                                  checked={isChecked}
                                                                  onChange={() => toggleSelectCase(item.caseObj.id)}
                                                                  className="rounded border-gray-300 text-indigo-700 focus:ring-indigo-500 cursor-pointer w-4 h-4"
                                                                />
                                                              </td>
                                                            )}
                                                            <td className="p-3 text-center font-sans text-gray-400 font-bold">{cIdx + 1}</td>
                                                            <td className="p-3 font-bold text-gray-900">
                                                              <div>{item.caseObj.caseName}</div>
                                                              {item.caseObj.nationalId && (
                                                                <div className="text-[10px] text-gray-400 font-sans mt-0.5">رقم قومي: {item.caseObj.nationalId}</div>
                                                              )}
                                                              <div className="text-[10px] text-gray-500 font-normal">الخدام: {item.servantsNames || '—'}</div>
                                                            </td>
                                                            <td className="p-3 font-medium text-blue-900">
                                                              {item.caseObj.executedProjectType || item.caseObj.projectType || '—'}
                                                            </td>
                                                            <td className="p-3 font-sans text-gray-500">
                                                              {item.caseObj.executionDate || '—'}
                                                            </td>
                                                            <td className="p-3 font-sans font-bold text-gray-900">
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
                                                            <td className="p-3 w-28">
                                                              <div className="flex justify-between text-[10px] font-bold font-sans text-gray-600 mb-1">
                                                                <span>{pPct}%</span>
                                                              </div>
                                                              <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                                                                <div 
                                                                  className={`h-full ${item.isExempted ? 'bg-purple-600' : item.isCompleted ? 'bg-emerald-500' : 'bg-blue-600'}`} 
                                                                  style={{ width: `${pPct}%` }}
                                                                />
                                                              </div>
                                                            </td>
                                                            <td className="p-3 text-center">
                                                              {item.isExempted ? (
                                                                <span className="bg-purple-100 text-purple-800 border border-purple-300 px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1" title={item.exemptionReason ? `سبب الإعفاء: ${item.exemptionReason}` : ''}>
                                                                  <span>💜</span> معفى {item.exemptionReason ? `(${item.exemptionReason})` : ''}
                                                                </span>
                                                              ) : item.isCompleted ? (
                                                                <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                                                                  <span>✅</span> مكتمل
                                                                </span>
                                                              ) : item.isOverdue ? (
                                                                <span className="bg-rose-100 text-rose-800 border border-rose-300 px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 font-sans" title={`المستحق حتى اليوم: ${formatNumber(item.expectedDueAmount)} ج.م`}>
                                                                  <span>⚠️</span> متأخر ({item.overdueCount} قسط • {formatNumber(item.overdueAmount)} ج.م)
                                                                </span>
                                                              ) : item.totalPaid > 0 ? (
                                                                <span className="bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                                                                  <span>🔄</span> جاري
                                                                </span>
                                                              ) : (
                                                                <span className="bg-gray-100 text-gray-700 border border-gray-300 px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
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
                                                                {onOpenTransfer && (
                                                                  <button
                                                                    type="button"
                                                                    onClick={() => onOpenTransfer(item.visitId, [item.caseObj.id])}
                                                                    className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold p-1.5 rounded-lg shadow-2xs flex items-center justify-center transition-colors"
                                                                    title="نقل الحالة لكنيسة أخرى"
                                                                  >
                                                                    <ArrowRightLeft size={13} />
                                                                  </button>
                                                                )}
                                                              </div>
                                                            </td>
                                                          </tr>
                                                        );
                                                      })}
                                                    </tbody>
                                                  </table>
                                                </div>

                                                {/* Mobile Touch Cards View */}
                                                <div className="md:hidden divide-y divide-gray-100 p-2.5 space-y-2.5 bg-gray-50/50">
                                                  {vData.cases.map((item, cIdx) => {
                                                    const pPct = item.totalAmt > 0 ? Math.min(100, Math.round((item.totalPaid / item.totalAmt) * 100)) : 0;
                                                    const isChecked = selectionVisitId === vData.visitId && selectedCaseIds.has(item.caseObj.id);
                                                    return (
                                                      <div key={item.caseObj.id || cIdx} className={isChecked ? "bg-indigo-50/70 rounded-xl p-3 border-2 border-indigo-400 shadow-xs space-y-2.5" : "bg-white rounded-xl p-3 border border-gray-200 shadow-xs space-y-2.5"}>
                                                        <div className="flex justify-between items-start gap-2">
                                                          <div className="flex items-start gap-2">
                                                            {selectionVisitId === vData.visitId && (
                                                              <input
                                                                type="checkbox"
                                                                checked={isChecked}
                                                                onChange={() => toggleSelectCase(item.caseObj.id)}
                                                                className="rounded border-gray-300 text-indigo-700 focus:ring-indigo-500 cursor-pointer w-4 h-4 mt-0.5"
                                                              />
                                                            )}
                                                            <div>
                                                              <div className="font-bold text-xs sm:text-sm text-gray-900">{item.caseObj.caseName}</div>
                                                              {item.caseObj.nationalId && (
                                                                <div className="text-[10px] text-gray-500 font-sans mt-0.5">رقم قومي: {item.caseObj.nationalId}</div>
                                                              )}
                                                              <div className="text-[10px] text-gray-500 mt-0.5">الخدام: {item.servantsNames || '—'}</div>
                                                            </div>
                                                          </div>
                                                          {item.isExempted ? (
                                                            <span className="bg-purple-100 text-purple-800 border border-purple-300 px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0">
                                                              💜 معفى {item.exemptionReason ? `(${item.exemptionReason})` : ''}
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

                                                        <div className="grid grid-cols-3 gap-1.5 text-center bg-gray-50 p-2 rounded-lg border border-gray-100">
                                                          <div>
                                                            <div className="text-[9px] text-gray-500">أصل المبلغ</div>
                                                            <div className="font-bold text-[11px] font-sans text-gray-900 mt-0.5">{formatNumber(item.totalAmt)} ج.م</div>
                                                          </div>
                                                          <div>
                                                            <div className="text-[9px] text-gray-500">المسدد</div>
                                                            <div className="font-bold text-[11px] font-sans text-emerald-700 mt-0.5">{formatNumber(item.totalPaid)} ج.م</div>
                                                          </div>
                                                          <div>
                                                            {item.isExempted ? (
                                                              <>
                                                                <div className="text-[9px] text-purple-600">المعفى</div>
                                                                <div className="font-bold text-[11px] font-sans text-purple-700 mt-0.5">{formatNumber(item.exemptedAmount)} ج.م</div>
                                                              </>
                                                            ) : (
                                                              <>
                                                                <div className="text-[9px] text-gray-500">المتبقي</div>
                                                                <div className="font-bold text-[11px] font-sans text-rose-600 mt-0.5">{formatNumber(item.remainingAmt)} ج.م</div>
                                                              </>
                                                            )}
                                                          </div>
                                                        </div>

                                                        <div className="space-y-1">
                                                          <div className="flex justify-between text-[10px] text-gray-600 font-sans">
                                                            <span>القسط: <strong className="text-amber-800">{formatNumber(item.monthlyAmt)}</strong> ج.م / شهر</span>
                                                            <span className="font-bold text-[#002f6c]">{pPct}%</span>
                                                          </div>
                                                          <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                                                            <div 
                                                              className={`h-full ${item.isExempted ? 'bg-purple-600' : item.isCompleted ? 'bg-emerald-500' : 'bg-blue-600'}`} 
                                                              style={{ width: `${pPct}%` }}
                                                            />
                                                          </div>
                                                        </div>

                                                        <div className="flex items-center gap-1.5">
                                                          <button
                                                            type="button"
                                                            onClick={() => setActiveModalCaseInfo(item)}
                                                            className="flex-1 bg-[#002f6c] hover:bg-[#001f4c] text-white text-[11px] font-bold py-2 px-3 rounded-lg shadow-xs flex items-center justify-center gap-1.5 transition-colors"
                                                          >
                                                            <span>💵</span>
                                                            <span>سداد ومتابعة الأقساط</span>
                                                          </button>
                                                          <button
                                                            type="button"
                                                            onClick={() => handleOpenEditCase(item)}
                                                            className="p-2 rounded-lg bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 transition-colors"
                                                            title="تعديل بيانات الحالة"
                                                          >
                                                            <Edit2 size={14} className="text-amber-700" />
                                                          </button>
                                                          {onOpenTransfer && (
                                                            <button
                                                              type="button"
                                                              onClick={() => onOpenTransfer(item.visitId, [item.caseObj.id])}
                                                              className="p-2 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors"
                                                              title="نقل الحالة لكنيسة أخرى"
                                                            >
                                                              <ArrowRightLeft size={14} />
                                                            </button>
                                                          )}
                                                        </div>
                                                      </div>
                                                    );
                                                  })}
                                                </div>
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
                      })}
                    </div>
                  )}
                </div>
              
    </div>
  );
}
