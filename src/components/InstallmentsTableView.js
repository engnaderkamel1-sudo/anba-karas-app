function InstallmentsTableView({
  allExecutedCases,
  filteredCases,
  filterStatus,
  setFilterStatus,
  filterChurch,
  setFilterChurch,
  uniqueChurches,
  activeCount,
  completedCount,
  unpaidCount,
  overdueCasesCount,
  exemptedCasesCount,
  projectAnalyticsData,
  selectedAnalyticsCategory,
  setSelectedAnalyticsCategory,
  setShowProjectDictModal,
  setActiveModalCaseInfo,
  onEditCase = null,
  onOpenTransfer = null
}) {
  return (
    <div className="space-y-4">
                  <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 space-y-3">
                    <div className="flex flex-wrap gap-2 border-b border-gray-100 pb-3">
                      <button
                        type="button"
                        onClick={() => setFilterStatus('all')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          filterStatus === 'all' 
                            ? 'bg-[#002f6c] text-white shadow-sm' 
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        🌐 كل الحالات ({formatNumber(allExecutedCases.length)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterStatus('active')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          filterStatus === 'active' 
                            ? 'bg-amber-600 text-white shadow-sm' 
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        🔄 جاري السداد ({formatNumber(activeCount)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterStatus('completed')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          filterStatus === 'completed' 
                            ? 'bg-emerald-600 text-white shadow-sm' 
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        ✅ مكتمل السداد ({formatNumber(completedCount)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterStatus('unpaid')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          filterStatus === 'unpaid' 
                            ? 'bg-rose-600 text-white shadow-sm' 
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        ⏳ لم يبدأ السداد ({formatNumber(unpaidCount)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterStatus('overdue')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          filterStatus === 'overdue' 
                            ? 'bg-rose-700 text-white shadow-sm' 
                            : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                        }`}
                      >
                        ⚠️ المتأخرين ({formatNumber(overdueCasesCount)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterStatus('exempted')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          filterStatus === 'exempted' 
                            ? 'bg-purple-700 text-white shadow-sm' 
                            : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200'
                        }`}
                      >
                        💜 معفى ({formatNumber(exemptedCasesCount)})
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <select
                          value={filterChurch}
                          onChange={(e) => setFilterChurch(e.target.value)}
                          className="w-full py-2 px-3 text-xs rounded-xl border border-gray-200 focus:border-[#002f6c] outline-none bg-white font-medium"
                        >
                          <option value="">⛪ كل الكنائس ({formatNumber(uniqueChurches.length)})</option>
                          {uniqueChurches.map(c => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Cases Container */}
                  <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-4 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
                      <span className="font-bold text-xs sm:text-sm text-gray-800">
                        قائمة كل الحالات المنفذة ومتابعة السداد ({formatNumber(filteredCases.length)} حالة)
                      </span>
                    </div>

                    {filteredCases.length === 0 ? (
                      <div className="p-12 text-center text-gray-400 text-sm">
                        لا توجد حالات منفذة مطابقة لمعايير البحث الحالية. يمكنك إضافة مشاريع سابقة يدوياً أو استيرادها من Excel.
                      </div>
                    ) : (
                      <div>
                        {/* Desktop Table View (Hidden on mobile < 768px) */}
                        <div className="hidden md:block overflow-x-auto">
                          <table className="w-full text-right text-xs">
                            <thead className="bg-[#002f6c] text-white">
                              <tr>
                                <th className="p-3">#</th>
                                <th className="p-3">اسم المستفيد</th>
                                <th className="p-3">الزيارة / الكنيسة</th>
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
                              {filteredCases.map((item, idx) => {
                                const pPct = item.totalAmt > 0 ? Math.min(100, Math.round((item.totalPaid / item.totalAmt) * 100)) : 0;
                                return (
                                  <tr key={item.caseObj.id || idx} className="hover:bg-blue-50/50 transition-colors">
                                    <td className="p-3 font-sans font-bold text-gray-400">{idx + 1}</td>
                                    <td className="p-3 font-bold text-gray-900">
                                      <div>{item.caseObj.caseName}</div>
                                      {item.caseObj.nationalId && (
                                        <div className="text-[10px] text-gray-500 font-sans">{item.caseObj.nationalId}</div>
                                      )}
                                    </td>
                                    <td className="p-3 text-gray-600">
                                      <div className="font-semibold text-gray-800">{item.churchName}</div>
                                      <div className="text-[10px] text-gray-500">
                                        {item.visitLocation || 'زيارة'} • {item.regionName} {item.villageName ? `• ${item.villageName}` : ''}
                                      </div>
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
                                    <td className="p-3 w-36">
                                      <div className="flex justify-between text-[10px] font-bold font-sans text-gray-600 mb-1">
                                        <span>{pPct}%</span>
                                      </div>
                                      <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                                        <div 
                                          className={`h-full ${item.isExempted ? 'bg-purple-600' : item.isCompleted ? 'bg-emerald-500' : 'bg-blue-600'}`} 
                                          style={{ width: `${pPct}%` }}
                                        ></div>
                                      </div>
                                    </td>
                                    <td className="p-3 text-center">
                                      {item.isExempted ? (
                                        <span className="bg-purple-100 text-purple-800 border border-purple-300 px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1" title={item.exemptionReason ? `سبب الإعفاء: ${item.exemptionReason}` : ''}>
                                          <span>💜</span> معفى {item.exemptionReason ? `(${item.exemptionReason})` : ''}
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
                                        {onEditCase && (
                                          <button
                                            type="button"
                                            onClick={() => onEditCase(item)}
                                            className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold p-1.5 rounded-lg shadow-2xs flex items-center justify-center transition-colors"
                                            title="تعديل بيانات الحالة ومبلغها وقسطها"
                                          >
                                            <Edit2 size={13} className="text-amber-700" />
                                          </button>
                                        )}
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

                        {/* Mobile Touch Cards View (Shown only on mobile < 768px) */}
                        <div className="md:hidden divide-y divide-gray-100 p-3 space-y-3 bg-gray-50/60">
                          {filteredCases.map((item, idx) => {
                            const pPct = item.totalAmt > 0 ? Math.min(100, Math.round((item.totalPaid / item.totalAmt) * 100)) : 0;
                            return (
                              <div key={item.caseObj.id || idx} className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm space-y-3">
                                <div className="flex justify-between items-start gap-2">
                                  <div>
                                    <div className="font-bold text-sm text-gray-900">{item.caseObj.caseName}</div>
                                    {item.caseObj.nationalId && (
                                      <div className="text-[11px] text-gray-500 font-sans mt-0.5">رقم قومي: {item.caseObj.nationalId}</div>
                                    )}
                                    <div className="text-[11px] text-gray-600 font-medium mt-1">
                                      ⛪ {item.churchName} ({item.regionName} {item.villageName ? `• ${item.villageName}` : ''})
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
                                    {item.isExempted ? (
                                      <>
                                        <div className="text-[10px] text-purple-600">المعفى</div>
                                        <div className="font-bold text-xs font-sans text-purple-700 mt-0.5">{formatNumber(item.exemptedAmount)} ج.م</div>
                                      </>
                                    ) : (
                                      <>
                                        <div className="text-[10px] text-gray-500">المتبقي</div>
                                        <div className="font-bold text-xs font-sans text-rose-600 mt-0.5">{formatNumber(item.remainingAmt)} ج.م</div>
                                      </>
                                    )}
                                  </div>
                                </div>

                                {/* Installment & Progress Bar */}
                                <div className="space-y-1">
                                  <div className="flex justify-between text-[11px] text-gray-600 font-sans">
                                    <span>القسط: <strong className="text-amber-800">{formatNumber(item.monthlyAmt)}</strong> ج.م / شهر ({item.totalMonths} شهر)</span>
                                    <span className="font-bold text-[#002f6c]">{pPct}%</span>
                                  </div>
                                  <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                                    <div 
                                      className={`h-full ${item.isExempted ? 'bg-purple-600' : item.isCompleted ? 'bg-emerald-500' : 'bg-blue-600'}`} 
                                      style={{ width: `${pPct}%` }}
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
                                  {onEditCase && (
                                    <button
                                      type="button"
                                      onClick={() => onEditCase(item)}
                                      className="p-2.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 transition-colors"
                                      title="تعديل بيانات الحالة"
                                    >
                                      <Edit2 size={15} className="text-amber-700" />
                                    </button>
                                  )}
                                  {onOpenTransfer && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenTransfer(item.visitId, [item.caseObj.id])}
                                      className="p-2.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors"
                                      title="نقل الحالة لكنيسة أخرى"
                                    >
                                      <ArrowRightLeft size={15} />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
    </div>
  );
}