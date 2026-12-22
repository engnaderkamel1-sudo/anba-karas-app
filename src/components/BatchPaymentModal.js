    // ================================================================
    // BATCH PAYMENT MODAL COMPONENT (سداد مجمع: للنزلة / المنطقة / الكنيسة)
    // ================================================================
    function BatchPaymentModal({
      title,
      targetCases,
      onConfirm,
      onClose
    }) {
      const [paidDate, setPaidDate] = useState(() => getCurrentYearMonth());
      const [notes, setNotes] = useState('سداد قسط شهري مجمع');
      const [isSubmitting, setIsSubmitting] = useState(false);
      const [submitError, setSubmitError] = useState('');

      const currentYearNum = new Date().getFullYear();
      const yearOptions = Array.from({ length: 11 }, (_, i) => String(currentYearNum - 4 + i));
      const paidDateParts = extractYearMonthParts(paidDate);

      const eligibleCases = targetCases.filter(item => {
        const c = item.caseObj || item;
        const fin = computeExecutedCaseFinancials(c, item.visitDate || '');
        return !fin.isExempted && !fin.isCompleted && fin.remainingAmt > 0;
      });

      // Track selected case IDs for payment (all eligible selected by default)
      const [selectedCaseIds, setSelectedCaseIds] = useState(() => {
        return new Set(eligibleCases.map(item => (item.caseObj ? item.caseObj.id : item.id)));
      });

      // Toggle selection
      const toggleSelectCase = (id) => {
        setSelectedCaseIds(prev => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      };

      const toggleSelectAll = () => {
        if (selectedCaseIds.size === eligibleCases.length) {
          setSelectedCaseIds(new Set());
        } else {
          setSelectedCaseIds(new Set(eligibleCases.map(item => (item.caseObj ? item.caseObj.id : item.id))));
        }
      };

      // Calculate totals for selected cases using unified financials helper
      let selectedCount = 0;
      let totalAmountToCollect = 0;

      eligibleCases.forEach(item => {
        const c = item.caseObj || item;
        const cid = c.id;
        if (selectedCaseIds.has(cid)) {
          selectedCount++;
          const fin = computeExecutedCaseFinancials(c, item.visitDate || '');
          const payAmt = fin.monthlyAmt > 0 ? Math.min(fin.monthlyAmt, fin.remainingAmt) : fin.remainingAmt;
          totalAmountToCollect += payAmt;
        }
      });

      const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSubmitting) return;
        if (selectedCaseIds.size === 0) {
          window.notifyWarning('برجاء تحديد حالة واحدة على الأقل للسداد.');
          return;
        }
        if (!paidDate) {
          window.notifyWarning('برجاء إدخال تاريخ السداد.');
          return;
        }
        setIsSubmitting(true);
        setSubmitError('');
        try {
          const res = await onConfirm(paidDate, notes, Array.from(selectedCaseIds));
          if (res && res.ok === false) {
            setSubmitError(res.errorMsg || 'تعذر حفظ السداد المجمع على الخادم. يرجى التأكد من الصلاحيات والإنترنت.');
          }
        } catch (err) {
          console.error('Batch payment error:', err);
          setSubmitError('حدث خطأ أثناء تنفيذ السداد المجمع.');
        } finally {
          setIsSubmitting(false);
        }
      };

      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-3xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-emerald-800 to-teal-900 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20">
                  <CreditCard size={22} className="text-emerald-300" />
                </div>
                <div>
                  <h3 className="font-bold text-lg sm:text-xl text-white">{title || 'سداد أقساط مجمع'}</h3>
                  <p className="text-xs text-emerald-100/80 mt-0.5">
                    تسجيل سداد قسط شهري لعدة حالات دفعة واحدة تلقائياً
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-white/80 hover:text-white p-2 rounded-xl hover:bg-white/10 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSubmit} className="p-5 space-y-5 overflow-y-auto flex-1">
              {/* Quick Metrics Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-emerald-50 rounded-2xl p-3 border border-emerald-100 flex flex-col justify-between">
                  <span className="text-xs text-emerald-800 font-bold">الحالات المحددة للسداد</span>
                  <div className="text-xl font-bold font-sans text-emerald-950 mt-1">
                    {formatNumber(selectedCount)} <span className="text-xs font-normal text-emerald-700">من {targetCases.length} حالة</span>
                  </div>
                </div>

                <div className="bg-blue-50 rounded-2xl p-3 border border-blue-100 flex flex-col justify-between">
                  <span className="text-xs text-blue-800 font-bold">إجمالي المبلغ المراد تحصيله</span>
                  <div className="text-xl font-bold font-sans text-blue-950 mt-1">
                    {formatNumber(totalAmountToCollect)} <span className="text-xs font-normal text-blue-700">ج.م</span>
                  </div>
                </div>

                <div className="bg-amber-50 rounded-2xl p-3 border border-amber-100 flex flex-col justify-between">
                  <span className="text-xs text-amber-800 font-bold">شهر السداد المسجل</span>
                  <div className="text-sm font-bold text-amber-950 mt-1 flex items-center gap-1.5">
                    <Calendar size={15} className="text-amber-700" />
                    <span>{formatPaymentMonthDisplay(paidDate)}</span>
                  </div>
                </div>
              </div>

              {/* Payment Settings Form (Month & Notes) */}
              <div className="bg-gray-50/80 p-4 rounded-2xl border border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    شهر السداد <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    <select
                      disabled={isSubmitting}
                      value={paidDateParts.month}
                      onChange={(e) => setPaidDate(`${paidDateParts.year}-${e.target.value}`)}
                      className="col-span-3 p-2.5 bg-white border border-gray-300 rounded-xl text-xs font-bold text-[#002f6c] focus:ring-2 focus:ring-emerald-500 outline-none"
                    >
                      {ARABIC_MONTHS.map(m => (
                        <option key={m.value} value={m.value}>{m.label}</option>
                      ))}
                    </select>
                    <select
                      disabled={isSubmitting}
                      value={paidDateParts.year}
                      onChange={(e) => setPaidDate(`${e.target.value}-${paidDateParts.month}`)}
                      className="col-span-2 p-2.5 bg-white border border-gray-300 rounded-xl text-xs font-sans font-bold text-gray-800 focus:ring-2 focus:ring-emerald-500 outline-none"
                    >
                      {yearOptions.map(y => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    ملاحظات أو بيان السداد
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="سداد قسط شهري مجمع..."
                    className="w-full p-2.5 bg-white border border-gray-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
              </div>

              {/* Cases List with Checkbox */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-800">
                    قائمة الحالات المشمولة ({eligibleCases.length} حالة جارية):
                  </span>
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className="text-xs font-bold text-emerald-700 hover:text-emerald-900 underline"
                  >
                    {selectedCaseIds.size === eligibleCases.length ? 'إلغاء تحديد الكل' : 'تحديد الكل'}
                  </button>
                </div>

                <div className="border border-gray-200 rounded-2xl overflow-hidden max-h-64 overflow-y-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-gray-100 text-gray-700 font-bold sticky top-0 border-b border-gray-200 z-10">
                      <tr>
                        <th className="p-2.5 w-10 text-center">
                          <input
                            type="checkbox"
                            checked={selectedCaseIds.size === eligibleCases.length && eligibleCases.length > 0}
                            onChange={toggleSelectAll}
                            className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                          />
                        </th>
                        <th className="p-2.5">المستفيد</th>
                        <th className="p-2.5">الكنيسة / المنطقة</th>
                        <th className="p-2.5">المتبقي</th>
                        <th className="p-2.5">قيمة القسط المسدد</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {eligibleCases.map(item => {
                        const c = item.caseObj || item;
                        const cid = c.id;
                        const fin = computeExecutedCaseFinancials(c, item.visitDate || '');
                        const remaining = fin.remainingAmt;
                        const payAmt = fin.monthlyAmt > 0 ? Math.min(fin.monthlyAmt, remaining) : remaining;
                        const isSelected = selectedCaseIds.has(cid);

                        return (
                          <tr
                            key={cid}
                            onClick={() => toggleSelectCase(cid)}
                            className={`cursor-pointer transition-colors ${isSelected ? 'bg-emerald-50/40 hover:bg-emerald-50' : 'bg-gray-50/50 hover:bg-gray-100 opacity-60'}`}
                          >
                            <td className="p-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSelectCase(cid)}
                                className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                              />
                            </td>
                            <td className="p-2.5 font-bold text-gray-900">
                              <div>{c.caseName}</div>
                              <div className="text-[10px] text-gray-500 font-normal">
                                {c.executedProjectType || c.projectType || 'مشروع'}
                              </div>
                            </td>
                            <td className="p-2.5 text-gray-600">
                              <div>{item.churchName || '—'}</div>
                              {item.regionName && <div className="text-[10px] text-gray-400">{item.regionName}</div>}
                              {item.visitDate && (
                                <div className="text-[10px] text-blue-600 font-sans mt-0.5">
                                  🏛️ {item.visitLocation ? `${item.visitLocation} • ` : ''}{item.visitDate}
                                </div>
                              )}
                            </td>
                            <td className="p-2.5 font-sans font-bold text-rose-700">
                              {formatNumber(remaining)} ج.م
                            </td>
                            <td className="p-2.5 font-sans font-bold text-emerald-700">
                              {formatNumber(payAmt)} ج.م
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {submitError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-start gap-2">
                  <span>⚠️</span>
                  <span>{submitError}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-3 border-t border-gray-100 flex flex-col-reverse sm:flex-row justify-end items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-xs font-bold hover:bg-gray-50 transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={selectedCount === 0 || isSubmitting}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all"
                >
                  <CheckCircle size={16} />
                  <span>{isSubmitting ? 'جاري تسجيل السداد...' : `تأكيد تسجيل السداد (${selectedCount} حالة • ${formatNumber(totalAmountToCollect)} ج.م)`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      );
    }
