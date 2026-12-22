    function InstallmentModal({ caseObj, churchName, regionName, visitDate = '', onSavePayments, onClose }) {
      const isReadOnlyMode = typeof window !== 'undefined' && (new URLSearchParams(window.location.search).get('mode') === 'view' || new URLSearchParams(window.location.search).get('readonly') === 'true');
      const fin = computeExecutedCaseFinancials(caseObj, visitDate);
      const totalAmount = fin.totalAmt;
      const monthlyAmount = fin.monthlyAmt;
      const totalMonths = fin.totalMonths;
      const payments = fin.payments;
      const totalPaid = fin.totalPaid;
      const isExempted = fin.isExempted;
      const exemptedAmount = fin.exemptedAmount;
      const remainingAmount = fin.remainingAmt;
      const isCompleted = fin.isCompleted;
      const paidPercentage = totalAmount > 0 ? Math.min(100, Math.round((totalPaid / totalAmount) * 100)) : 0;

      const [isSaving, setIsSaving] = useState(false);
      const [saveError, setSaveError] = useState('');
      const [saveNotice, setSaveNotice] = useState('');

      // Exemption modal dialog state
      const [showExemptionDialog, setShowExemptionDialog] = useState(false);
      const [exemptionReason, setExemptionReason] = useState(caseObj.exemptionReason || 'وفاة المستفيد');
      const [exemptionNotes, setExemptionNotes] = useState(caseObj.exemptionNotes || '');
      const [exemptedDate, setExemptedDate] = useState(() => caseObj.exemptedAt || new Date().toISOString().split('T')[0]);

      const handleConfirmExemption = async (e) => {
        if (e) e.preventDefault();
        if (!exemptionReason) {
          window.notifyWarning('يرجى اختيار سبب الإعفاء.');
          return;
        }
        setIsSaving(true);
        setSaveError('');
        try {
          const rem = Math.max(0, totalAmount - totalPaid);
          const res = await onSavePayments(payments, {
            isExempted: true,
            exemptionReason,
            exemptionNotes: exemptionNotes.trim(),
            exemptedAt: exemptedDate || new Date().toISOString().split('T')[0],
            exemptedAmount: rem
          });
          if (res && res.ok) {
            setShowExemptionDialog(false);
            if (!res.offline) {
              window.notifySuccess('تم بنجاح تسجيل إعفاء الحالة وإسقاط باقي الأقساط.');
            }
          } else {
            setSaveError((res && res.errorMsg) || 'تعذر حفظ الإعفاء. يرجى التأكد من الاتصال وصلاحية الحساب.');
          }
        } finally {
          setIsSaving(false);
        }
      };

      const handleCancelExemption = () => {
        window.showConfirm({
          title: 'إلغاء إعفاء الحالة',
          message: 'هل أنت متأكد من إلغاء الإعفاء واستئناف مطالبة الحالة بسداد باقي الأقساط؟',
          confirmText: 'نعم، إلغاء الإعفاء واستئناف السداد',
          cancelText: 'تراجع',
          onConfirm: async () => {
            const res = await onSavePayments(payments, {
              isExempted: false,
              exemptionReason: '',
              exemptionNotes: '',
              exemptedAt: '',
              exemptedAmount: 0
            });
            if (res && res.ok && !res.offline) {
              window.notifySuccess('تم إلغاء الإعفاء واستئناف السداد بنجاح.');
            }
          }
        });
      };

      // New payment form state (Always visible by default)
      const [newAmount, setNewAmount] = useState(() => {
        if (remainingAmount <= 0) return '';
        return monthlyAmount > 0 ? Math.min(monthlyAmount, remainingAmount) : remainingAmount;
      });
      const [newPaidDate, setNewPaidDate] = useState(() => getCurrentYearMonth());
      const [newNotes, setNewNotes] = useState('');

      // State for editing monthly installment & step-up tiers directly in modal
      const [isEditingMonthly, setIsEditingMonthly] = useState(false);
      const [tierPrevAmount, setTierPrevAmount] = useState('');
      const [tierNewAmount, setTierNewAmount] = useState('');
      const [tierEffectiveMonth, setTierEffectiveMonth] = useState(() => getCurrentYearMonth());
      const [tierApplyToAll, setTierApplyToAll] = useState(false);

      const handleOpenEditMonthly = () => {
        const existingTiers = fin.installmentTiers || [];
        let suggestedPrev = monthlyAmount || '';
        let suggestedMonth = getCurrentYearMonth();

        if (existingTiers.length > 0) {
          suggestedPrev = existingTiers[existingTiers.length - 1].amount;
        } else if (payments.length > 0 && monthlyAmount > 0) {
          const sortedPays = [...payments]
            .filter(p => (parseArabicNumeric(p?.amount) || 0) > 0 && p?.paidDate)
            .sort((a, b) => String(a.paidDate).localeCompare(String(b.paidDate)));
          const earlierDiff = sortedPays.find(p => {
            const amt = parseArabicNumeric(p.amount) || 0;
            return amt > 0 && amt < monthlyAmount;
          });
          if (earlierDiff) {
            suggestedPrev = parseArabicNumeric(earlierDiff.amount) || monthlyAmount;
            const firstMatchLater = sortedPays.find(p => (parseArabicNumeric(p.amount) || 0) === monthlyAmount);
            if (firstMatchLater && firstMatchLater.paidDate) {
              const ep = extractYearMonthParts(firstMatchLater.paidDate);
              suggestedMonth = `${ep.year}-${ep.month}`;
            } else {
              const ep = extractYearMonthParts(earlierDiff.paidDate);
              const nextM = shiftDateStrByMonths(`${ep.year}-${ep.month}`, 1);
              if (nextM) suggestedMonth = nextM.slice(0, 7);
            }
          }
        }

        setTierPrevAmount(suggestedPrev);
        setTierNewAmount(monthlyAmount || '');
        setTierEffectiveMonth(suggestedMonth);
        setTierApplyToAll(payments.length === 0 && existingTiers.length === 0);
        setIsEditingMonthly(true);
      };

      const handleSaveMonthlyTier = async (e) => {
        if (e) e.preventDefault();
        if (isSaving || isReadOnlyMode) return;
        const newAmt = parseArabicNumeric(tierNewAmount);
        const prevAmt = parseArabicNumeric(tierPrevAmount);
        if (!newAmt || newAmt <= 0) {
          window.notifyWarning('يرجى إدخال قيمة صحيحة للقسط الشهري الجديد.');
          return;
        }
        if (!tierApplyToAll && !tierEffectiveMonth) {
          window.notifyWarning('يرجى اختيار شهر بداية تطبيق القسط الجديد.');
          return;
        }

        setIsSaving(true);
        setSaveError('');
        try {
          const meta = applyInstallmentTierChange(caseObj, {
            previousAmount: prevAmt,
            newAmount: newAmt,
            effectiveFromMonth: tierEffectiveMonth,
            visitDate,
            applyToAllMonths: tierApplyToAll
          });
          const res = await onSavePayments(undefined, meta);
          if (res && res.ok) {
            setIsEditingMonthly(false);
            if (remainingAmount > 0) {
              setNewAmount(Math.min(meta.installmentAmount, remainingAmount));
            }
            if (!res.offline) {
              window.notifySuccess(
                meta.installmentTiers && meta.installmentTiers.length > 1
                  ? 'تم تحديث القسط الشهري وحفظ مراحل التعديل حسب الشهور بنجاح.'
                  : 'تم تحديث قيمة القسط الشهري بنجاح.'
              );
            }
          } else {
            setSaveError((res && res.errorMsg) || 'تعذر حفظ تعديل القسط على الخادم.');
          }
        } finally {
          setIsSaving(false);
        }
      };

      const handleRemoveInstallmentTier = async (fromMonthToRemove) => {
        if (isSaving || isReadOnlyMode) return;
        const currentTiers = Array.isArray(fin.installmentTiers) ? fin.installmentTiers : [];
        const remaining = currentTiers.filter(t => t.fromMonth !== fromMonthToRemove);
        const nextTiers = remaining.length <= 1 ? [] : remaining;
        const latestMonthly = remaining.length > 0 ? remaining[remaining.length - 1].amount : monthlyAmount;
        setIsSaving(true);
        setSaveError('');
        try {
          const res = await onSavePayments(undefined, {
            installmentTiers: nextTiers,
            installmentAmount: latestMonthly,
            executedInstallmentAmount: latestMonthly
          });
          if (res && res.ok && !res.offline) {
            window.notifySuccess('تم حذف مرحلة تعديل القسط وتحديث الجدول بنجاح.');
          } else if (!res || !res.ok) {
            setSaveError((res && res.errorMsg) || 'تعذر حذف مرحلة القسط.');
          }
        } finally {
          setIsSaving(false);
        }
      };

      // State for editing firstInstallmentDate directly in modal
      const [isEditingFirstDate, setIsEditingFirstDate] = useState(false);
      const [tempFirstDate, setTempFirstDate] = useState(caseObj.firstInstallmentDate || '');

      const handleSaveFirstDate = async () => {
        if (!tempFirstDate || isSaving) {
          if (!tempFirstDate) window.notifyWarning('يرجى اختيار تاريخ صحيح.');
          return;
        }
        setIsSaving(true);
        setSaveError('');
        try {
          const shiftedCase = shiftCasePaymentsByMonthChange(caseObj, tempFirstDate, visitDate);
          const res = await onSavePayments(shiftedCase.payments, { firstInstallmentDate: tempFirstDate });
          if (res && res.ok) {
            setIsEditingFirstDate(false);
            if (!res.offline) {
              window.notifySuccess('تم تحديث موعد استحقاق أول قسط وترحيل الشهور بنجاح.');
            }
          } else {
            setSaveError((res && res.errorMsg) || 'تعذر حفظ موعد أول قسط على الخادم.');
          }
        } finally {
          setIsSaving(false);
        }
      };

      const handleAddPayment = async (e) => {
        e.preventDefault();
        if (isSaving) return;
        if (isReadOnlyMode) {
          setSaveError('التطبيق مفتوح حالياً في وضع المشاهدة فقط ولا يمكن حفظ دفعات.');
          return;
        }
        const amt = parseArabicNumeric(newAmount);
        if (!amt || amt <= 0) {
          window.notifyWarning('يرجى إدخال مبلغ صحيح للسداد.');
          return;
        }

        const newPayment = {
          id: uuidv4(),
          amount: amt,
          paidDate: newPaidDate || getCurrentYearMonth(),
          recordedDate: new Date().toISOString().split('T')[0],
          notes: newNotes.trim()
        };

        const updatedPayments = [...payments, newPayment];
        setIsSaving(true);
        setSaveError('');
        setSaveNotice('');
        try {
          const res = await onSavePayments(updatedPayments);
          if (res && res.ok) {
            if (res.offline) {
              setSaveNotice('تم تسجيل الدفعة محلياً مؤقتاً لضعف أو انقطاع الإنترنت — ستُرفع تلقائياً فور عودة الاتصال.');
            } else {
              window.notifySuccess(`تم بنجاح تسجيل دفعة سداد بمبلغ ${formatNumber(amt)} ج.م`);
            }
            setNewNotes('');
            setNewPaidDate(getCurrentYearMonth());
            const newRem = Math.max(0, remainingAmount - amt);
            if (newRem > 0 && monthlyAmount > 0) {
              setNewAmount(Math.min(monthlyAmount, newRem));
            } else {
              setNewAmount('');
            }
          } else {
            setSaveError((res && res.errorMsg) || 'تعذر حفظ دفعة السداد على الخادم. تأكد من تسجيل الدخول بحساب معتمد والاتصال بالإنترنت.');
          }
        } catch (err) {
          console.error('Add payment error:', err);
          setSaveError('حدث خطأ غير متوقع أثناء حفظ الدفعة. يرجى إعادة المحاولة.');
        } finally {
          setIsSaving(false);
        }
      };

      // Edit payment state
      const [editingPaymentId, setEditingPaymentId] = useState(null);
      const [editAmount, setEditAmount] = useState('');
      const [editPaidDate, setEditPaidDate] = useState('');
      const [editNotes, setEditNotes] = useState('');

      const startEditingPayment = (p) => {
        setEditingPaymentId(p.id);
        setEditAmount(p.amount);
        const parts = extractYearMonthParts(p.paidDate);
        setEditPaidDate(`${parts.year}-${parts.month}`);
        setEditNotes(p.notes || '');
      };

      const handleSaveEditedPayment = async () => {
        if (isSaving) return;
        const amt = parseArabicNumeric(editAmount);
        if (!amt || amt <= 0) {
          window.notifyWarning('يرجى إدخال مبلغ صحيح.');
          return;
        }
        const updatedPayments = payments.map(p => {
          if (p.id === editingPaymentId) {
            return {
              ...p,
              amount: amt,
              paidDate: editPaidDate || getCurrentYearMonth(),
              notes: (editNotes || '').trim()
            };
          }
          return p;
        });
        setIsSaving(true);
        setSaveError('');
        try {
          const res = await onSavePayments(updatedPayments);
          if (res && res.ok) {
            if (!res.offline) {
              window.notifySuccess('تم تعديل بيانات دفعة السداد بنجاح!');
            }
            setEditingPaymentId(null);
          } else {
            setSaveError((res && res.errorMsg) || 'تعذر حفظ تعديل الدفعة على الخادم.');
          }
        } finally {
          setIsSaving(false);
        }
      };

      const cancelEditingPayment = () => {
        setEditingPaymentId(null);
      };

      const handleDeletePayment = (paymentId) => {
        window.showConfirm({
          title: 'حذف دفعة سداد',
          message: 'هل أنت متأكد من حذف هذه الدفعة المسجلة؟ سيتم إعادة حساب الرصيد والمتبقي تلقائياً.',
          confirmText: 'نعم، حذف الدفعة',
          cancelText: 'إلغاء',
          isDangerous: true,
          onConfirm: async () => {
            const updatedPayments = payments.filter(p => p.id !== paymentId);
            const res = await onSavePayments(updatedPayments);
            if (res && res.ok && !res.offline) {
              window.notifySuccess('تم حذف الدفعة المسجلة بنجاح.');
            }
          }
        });
      };

      // Generate expected monthly schedule (supports monthly installment step-ups) matched by YYYY-MM
      const scheduleInfo = buildCaseExpectedSchedule(caseObj, visitDate);
      const baseSchedule = scheduleInfo.rows.length > 0
        ? scheduleInfo.rows.map(row => ({
            ...row,
            paidDirect: 0,
            paidFromFront: 0,
            deductedFromBack: 0,
            excessOverMonth: 0,
            status: 'pending' // 'paid' | 'overpaid' | 'partial' | 'pending' | 'back_deducted' | 'back_paid'
          }))
        : (() => {
            const startRefStr = caseObj.firstInstallmentDate || caseObj.executionDate || visitDate || new Date().toISOString().split('T')[0];
            const rawDueStr = shiftDateStrByMonths(startRefStr, caseObj.firstInstallmentDate ? 0 : 1);
            const dp = extractYearMonthParts(rawDueStr);
            const dayMatch = String(rawDueStr || '').match(/^\d{4}[-/]\d{1,2}[-/](\d{1,2})/);
            const dayPart = dayMatch ? dayMatch[1].padStart(2, '0') : '01';
            return [{
              monthNum: 1,
              dueDateStr: `${dp.year}-${dp.month}-${dayPart}`,
              dueMonthKey: `${dp.year}-${dp.month}`,
              amount: 0,
              paidDirect: 0,
              paidFromFront: 0,
              deductedFromBack: 0,
              excessOverMonth: 0,
              status: 'paid'
            }];
          })();

      // Map recorded payments by their explicit YYYY-MM month key
      const monthToIdx = new Map();
      baseSchedule.forEach((row, idx) => {
        if (!monthToIdx.has(row.dueMonthKey)) {
          monthToIdx.set(row.dueMonthKey, idx);
        }
      });

      let unmappedPaidPool = 0;
      const recordedMonthsSet = new Set();

      payments.forEach(p => {
        const amt = parseArabicNumeric(p?.amount) || 0;
        if (amt <= 0) return;
        const parts = extractYearMonthParts(p?.paidDate);
        const pKey = `${parts.year}-${parts.month}`;
        if (p?.paidDate) recordedMonthsSet.add(pKey);

        if (monthToIdx.has(pKey)) {
          baseSchedule[monthToIdx.get(pKey)].paidDirect += amt;
        } else {
          unmappedPaidPool += amt;
        }
      });

      // Distribute any unmapped/pre-app lump payments sequentially onto unpaid months from the front
      if (monthlyAmount > 0 && unmappedPaidPool > 0) {
        for (let i = 0; i < baseSchedule.length && unmappedPaidPool > 0; i++) {
          const m = baseSchedule[i];
          const need = Math.max(0, m.amount - m.paidDirect);
          if (need > 0) {
            const take = Math.min(need, unmappedPaidPool);
            m.paidFromFront += take;
            unmappedPaidPool -= take;
          }
        }
      } else if (monthlyAmount <= 0) {
        baseSchedule.forEach(m => { m.paidFromFront = m.amount; });
      }

      // Calculate total excess (overpaid amounts within specific months + leftover unmapped surplus)
      let excess = unmappedPaidPool;
      baseSchedule.forEach(m => {
        const totalMonthPaid = m.paidDirect + m.paidFromFront;
        if (monthlyAmount > 0 && totalMonthPaid > m.amount) {
          const extra = totalMonthPaid - m.amount;
          m.excessOverMonth = extra;
          excess += extra;
        }
      });

      // Deduct excess backwards from the LAST installments
      let remainingExcess = excess;
      for (let i = baseSchedule.length - 1; i >= 0 && remainingExcess > 0; i--) {
        const m = baseSchedule[i];
        const totalMonthPaid = m.paidDirect + m.paidFromFront;
        const unpaidInMonth = Math.max(0, m.amount - totalMonthPaid);
        if (unpaidInMonth <= 0) continue;
        const deductAmt = Math.min(remainingExcess, unpaidInMonth);
        m.deductedFromBack = deductAmt;
        remainingExcess -= deductAmt;
      }

      // Finalize row display status
      baseSchedule.forEach(m => {
        const totalMonthPaid = m.paidDirect + m.paidFromFront;
        if (monthlyAmount <= 0) {
          m.status = 'paid';
        } else if (m.excessOverMonth > 0) {
          m.status = 'overpaid';
        } else if (totalMonthPaid >= m.amount) {
          m.status = 'paid';
        } else if (m.deductedFromBack >= m.amount) {
          m.status = 'back_paid';
        } else if (totalMonthPaid > 0 && totalMonthPaid + m.deductedFromBack >= m.amount) {
          m.status = 'paid';
        } else if (totalMonthPaid > 0) {
          m.status = 'partial';
        } else if (m.deductedFromBack > 0) {
          m.status = 'back_deducted';
        } else {
          m.status = 'pending';
        }
      });

      const schedule = baseSchedule;
      const firstDueDate = baseSchedule.length > 0 ? baseSchedule[0].dueDateStr : '—';
      const lastDueDate = baseSchedule.length > 0 ? baseSchedule[baseSchedule.length - 1].dueDateStr : '—';

      // Determine the last paid installment month from actual recorded payments
      let lastPaidInstallmentText = 'لم يُسدد أي قسط بعد';
      if (isCompleted && lastDueDate !== '—') {
        lastPaidInstallmentText = `${formatPaymentMonthDisplay(lastDueDate)} (مكتمل)`;
      } else if (recordedMonthsSet.size > 0) {
        const sortedMonths = Array.from(recordedMonthsSet).sort();
        const latestKey = sortedMonths[sortedMonths.length - 1];
        const matchedRow = monthToIdx.has(latestKey) ? baseSchedule[monthToIdx.get(latestKey)] : null;
        if (matchedRow && matchedRow.status === 'partial') {
          lastPaidInstallmentText = `${formatPaymentMonthDisplay(latestKey)} (جزئي: ${formatNumber(matchedRow.paidDirect + matchedRow.paidFromFront)} ج.م)`;
        } else {
          lastPaidInstallmentText = formatPaymentMonthDisplay(latestKey);
        }
      } else {
        const paidFrontEntries = baseSchedule.filter(s => s.status === 'paid' || s.status === 'overpaid');
        if (paidFrontEntries.length > 0) {
          lastPaidInstallmentText = formatPaymentMonthDisplay(paidFrontEntries[paidFrontEntries.length - 1].dueDateStr);
        }
      }

      const currentYearNum = new Date().getFullYear();
      const yearOptions = Array.from({ length: 11 }, (_, i) => String(currentYearNum - 4 + i));
      const newDateParts = extractYearMonthParts(newPaidDate);
      const editDateParts = extractYearMonthParts(editPaidDate);
      const tierEffectiveParts = extractYearMonthParts(tierEffectiveMonth);
      const selectedMonthExpected = getExpectedInstallmentForMonth(caseObj, newPaidDate, monthlyAmount);

      // Overdue & due calculations unified with InstallmentsPage & AnalyticsPage
      const todayStr = new Date().toISOString().split('T')[0];
      const dueInstallmentsCount = fin.dueInstallmentsCount;
      const expectedDueAmount = fin.expectedDueAmount;
      const overdueAmount = fin.overdueAmount;
      const overdueCount = fin.overdueCount;
      const isOverdue = fin.isOverdue;

      return (
        <div id="app-installment-modal" className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden border border-gray-100">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#002f6c] to-[#004b9b] text-white p-4 sm:p-5 flex justify-between items-center shrink-0">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xl">💳</span>
                  <h3 className="font-bold text-lg sm:text-xl">
                    سداد أقساط: {caseObj.caseName || caseObj.beneficiaryName || caseObj.name}
                  </h3>
                  {isExempted && (
                    <span className="bg-purple-500/90 text-white text-xs px-2.5 py-0.5 rounded-full font-bold border border-purple-300/40 shadow-xs">
                      💜 معفى من السداد ({caseObj.exemptionReason || 'وفاة المستفيد'})
                    </span>
                  )}
                </div>
                <div className="text-xs text-blue-100 mt-1 flex flex-wrap items-center gap-3">
                  <span>⛪ {churchName || '—'}</span>
                  <span>📍 {regionName || '—'}</span>
                  <span>💼 {caseObj.projectType || caseObj.caseType || 'مشروع'}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!isExempted && !isCompleted && totalAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowExemptionDialog(true)}
                    className="bg-purple-600/90 hover:bg-purple-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg border border-purple-400/40 transition-all flex items-center gap-1.5 shadow-xs"
                    title="إعفاء الحالة من باقي الأقساط لوفاة أو مرض"
                  >
                    <span>💜</span>
                    <span className="hidden sm:inline">إعفاء من السداد</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="text-white/80 hover:text-white hover:bg-white/10 p-1.5 rounded-lg transition-colors"
                >
                  <X size={22} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
              {/* Financial Quick Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3 text-center">
                  <span className="text-xs text-blue-800 font-semibold block">إجمالي المشروع</span>
                  <span className="font-sans font-bold text-base sm:text-lg text-blue-900 block mt-0.5">
                    {formatNumber(totalAmount)} ج.م
                  </span>
                </div>
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 text-center">
                  <span className="text-xs text-emerald-800 font-semibold block">إجمالي المسدد</span>
                  <span className="font-sans font-bold text-base sm:text-lg text-emerald-700 block mt-0.5">
                    {formatNumber(totalPaid)} ج.م
                  </span>
                </div>
                {isExempted ? (
                  <div className="bg-purple-50/80 border border-purple-300 rounded-xl p-3 text-center ring-1 ring-purple-200 shadow-xs">
                    <span className="text-xs text-purple-800 font-semibold block">المبلغ المعفى</span>
                    <span className="font-sans font-bold text-base sm:text-lg text-purple-900 block mt-0.5">
                      {formatNumber(exemptedAmount)} ج.م
                    </span>
                  </div>
                ) : (
                  <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 text-center">
                    <span className="text-xs text-amber-800 font-semibold block">المتبقي المطلوب</span>
                    <span className="font-sans font-bold text-base sm:text-lg text-amber-700 block mt-0.5">
                      {formatNumber(remainingAmount)} ج.م
                    </span>
                  </div>
                )}
                <div className={`${isExempted ? 'bg-slate-50 border-slate-200' : 'bg-purple-50/70 border-purple-200'} border rounded-xl p-3 text-center relative`}>
                  {!isExempted && !isReadOnlyMode && (
                    <button
                      type="button"
                      onClick={handleOpenEditMonthly}
                      className="absolute top-2 left-2 p-1 rounded-lg text-purple-700 hover:bg-purple-100 transition-colors"
                      title="تعديل / تعلية القسط من شهر محدد"
                    >
                      <Edit2 size={13} />
                    </button>
                  )}
                  <span className={`text-xs ${isExempted ? 'text-slate-600' : 'text-purple-800'} font-semibold block`}>
                    {isExempted ? 'المتبقي النشط' : 'القسط الشهري'}
                  </span>
                  <span className={`font-sans font-bold text-base sm:text-lg ${isExempted ? 'text-slate-500' : 'text-purple-700'} block mt-0.5`}>
                    {isExempted ? '0 ج.م (معفي)' : `${formatNumber(monthlyAmount)} ج.م`}
                  </span>
                  {!isExempted && fin.hasInstallmentTiers && (
                    <span className="text-[10px] font-bold text-purple-700 bg-purple-100 border border-purple-200 px-2 py-0.5 rounded-full inline-block mt-1">
                      تعديل متدرج ({fin.installmentTiers.length} مراحل)
                    </span>
                  )}
                </div>
              </div>

              {/* Inline Installment Tier / Step-up Editor */}
              {isEditingMonthly && !isExempted && (
                <form onSubmit={handleSaveMonthlyTier} className="bg-purple-50/80 border-2 border-purple-300 rounded-xl p-4 space-y-3 shadow-xs animate-fade-in">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="font-bold text-sm text-purple-950 flex items-center gap-2">
                      <span>📈</span>
                      <span>تعديل / تعلية قيمة القسط الشهري</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsEditingMonthly(false)}
                      className="text-purple-700 hover:bg-purple-200/70 p-1 rounded-lg text-xs font-bold"
                    >
                      ✕ إغلاق
                    </button>
                  </div>

                  {fin.installmentTiers && fin.installmentTiers.length > 0 && (
                    <div className="bg-white/80 border border-purple-200 rounded-lg p-2.5 space-y-1.5">
                      <div className="text-[11px] font-bold text-purple-900">مراحل القسط المسجلة حالياً:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {fin.installmentTiers.map((tier, idx) => (
                          <span key={tier.fromMonth} className="inline-flex items-center gap-1.5 bg-purple-100 text-purple-900 border border-purple-200 px-2.5 py-1 rounded-full text-[11px] font-bold">
                            <span>
                              {idx === 0 && (tier.fromMonth === '0000-01' || (scheduleInfo.startMonthKey && tier.fromMonth <= scheduleInfo.startMonthKey))
                                ? 'من البداية'
                                : `من ${formatPaymentMonthDisplay(tier.fromMonth)}`}
                              : <strong className="font-sans">{formatNumber(tier.amount)} ج.م</strong>
                            </span>
                            {fin.installmentTiers.length > 1 && idx > 0 && (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleRemoveInstallmentTier(tier.fromMonth)}
                                className="text-rose-600 hover:text-rose-800 hover:bg-rose-100 rounded-full w-4 h-4 flex items-center justify-center font-sans leading-none"
                                title="حذف هذه المرحلة"
                              >
                                ×
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    {!tierApplyToAll && (
                      <div>
                        <label className="block font-bold text-purple-950 mb-1">القسط السابق (للشهور الماضية) *</label>
                        <input
                          type="number"
                          min="1"
                          step="any"
                          required={!tierApplyToAll}
                          value={tierPrevAmount}
                          onChange={(e) => setTierPrevAmount(e.target.value)}
                          placeholder="مثلاً: 350"
                          className="w-full rounded-lg border border-purple-300 p-2 font-sans font-bold text-purple-950 bg-white outline-none focus:border-purple-600"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block font-bold text-purple-950 mb-1">القسط الجديد (ج.م) *</label>
                      <input
                        type="number"
                        min="1"
                        step="any"
                        required
                        value={tierNewAmount}
                        onChange={(e) => setTierNewAmount(e.target.value)}
                        placeholder="مثلاً: 500"
                        className="w-full rounded-lg border border-purple-300 p-2 font-sans font-bold text-purple-950 bg-white outline-none focus:border-purple-600"
                      />
                    </div>
                    {!tierApplyToAll && (
                      <div>
                        <label className="block font-bold text-purple-950 mb-1">تطبيق القسط الجديد بداية من شهر *</label>
                        <div className="grid grid-cols-5 gap-1.5">
                          <select
                            value={tierEffectiveParts.month}
                            onChange={(e) => setTierEffectiveMonth(`${tierEffectiveParts.year}-${e.target.value}`)}
                            className="col-span-3 rounded-lg border border-purple-300 p-2 font-bold text-purple-950 bg-white outline-none focus:border-purple-600"
                          >
                            {ARABIC_MONTHS.map(m => (
                              <option key={m.value} value={m.value}>{m.label}</option>
                            ))}
                          </select>
                          <select
                            value={tierEffectiveParts.year}
                            onChange={(e) => setTierEffectiveMonth(`${e.target.value}-${tierEffectiveParts.month}`)}
                            className="col-span-2 rounded-lg border border-purple-300 p-2 font-sans font-bold text-purple-950 bg-white outline-none focus:border-purple-600"
                          >
                            {yearOptions.map(y => (
                              <option key={y} value={y}>{y}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-purple-900 font-semibold cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={tierApplyToAll}
                      onChange={(e) => setTierApplyToAll(e.target.checked)}
                      className="rounded border-purple-400 text-purple-700 focus:ring-purple-500"
                    />
                    <span>تطبيق القسط الجديد على جميع الشهور من بداية المشروع (تجاهل أي قسط سابق مختلف)</span>
                  </label>

                  {!tierApplyToAll && parseArabicNumeric(tierPrevAmount) > 0 && parseArabicNumeric(tierNewAmount) > 0 && (
                    <div className="bg-white/90 border border-purple-200 rounded-lg px-3 py-2 text-[11px] text-purple-900">
                      💡 <strong>ملخص التعديل:</strong> الشهور قبل <strong className="font-sans">{formatPaymentMonthDisplay(tierEffectiveMonth)}</strong> تُحتسب بقسط <strong className="font-sans">{formatNumber(parseArabicNumeric(tierPrevAmount))} ج.م</strong>، ومن <strong className="font-sans">{formatPaymentMonthDisplay(tierEffectiveMonth)}</strong> بقسط <strong className="font-sans">{formatNumber(parseArabicNumeric(tierNewAmount))} ج.م</strong> دون احتساب فرق نقص على الشهور الماضية.
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingMonthly(false)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-gray-300 text-gray-700 text-xs font-bold hover:bg-gray-50"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="px-4 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold shadow-xs disabled:opacity-60"
                    >
                      {isSaving ? 'جارٍ الحفظ...' : '✓ حفظ تعديل القسط'}
                    </button>
                  </div>
                </form>
              )}

              {/* Exemption Alert Banner if exempted */}
              {isExempted && (
                <div className="bg-gradient-to-r from-purple-50 to-slate-50 border-2 border-purple-300 rounded-xl p-4 text-purple-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl shrink-0">💜</span>
                    <div>
                      <div className="font-bold text-sm text-purple-900 flex items-center gap-2">
                        <span>تم إعفاء هذه الحالة رسمياً من سداد باقي الأقساط</span>
                        <span className="bg-purple-200 text-purple-800 text-xs px-2 py-0.5 rounded-full font-bold">
                          معفي
                        </span>
                      </div>
                      <div className="text-xs text-purple-800 mt-1">
                        <strong>سبب الإعفاء:</strong> {caseObj.exemptionReason || 'وفاة المستفيد'}
                        {caseObj.exemptionNotes && <span className="text-gray-700"> — {caseObj.exemptionNotes}</span>}
                      </div>
                      <div className="text-[11px] text-purple-700 mt-0.5">
                        تاريخ الإعفاء: <strong className="font-sans">{caseObj.exemptedAt || '—'}</strong> • المبلغ المعفى المسقط: <strong className="font-sans">{formatNumber(exemptedAmount)} ج.م</strong> (تم تصفير المتبقي وإسقاط المتأخرات)
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelExemption}
                    className="bg-white hover:bg-purple-100 text-purple-800 border border-purple-300 text-xs font-bold px-3 py-2 rounded-lg transition-colors shrink-0 shadow-xs text-center"
                  >
                    إلغاء الإعفاء واستئناف السداد
                  </button>
                </div>
              )}

              {/* Overdue Alert Banner if overdue (only when NOT exempted) */}
              {!isExempted && isOverdue && (
                <div className="bg-rose-50 border-2 border-rose-300 rounded-xl p-3.5 flex items-center justify-between gap-3 text-rose-900 animate-pulse">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl shrink-0">⚠️</span>
                    <div>
                      <div className="font-bold text-sm">تنبيه: توجد أقساط متأخرة على هذه الحالة!</div>
                      <div className="text-xs text-rose-700 mt-0.5">
                        المستحق حتى تاريخ اليوم: <strong className="font-sans">{formatNumber(expectedDueAmount)} ج.م</strong> ({dueInstallmentsCount} أقساط مستحقة).
                      </div>
                    </div>
                  </div>
                  <div className="text-left shrink-0 bg-rose-100/80 px-3 py-1.5 rounded-lg border border-rose-200">
                    <span className="text-xs text-rose-700 font-semibold block">قيمة المتأخرات</span>
                    <span className="font-sans font-extrabold text-sm sm:text-base text-rose-700 block">
                      {formatNumber(overdueAmount)} ج.م ({overdueCount} قسط)
                    </span>
                  </div>
                </div>
              )}

              {/* Dates Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 bg-slate-50 p-3 rounded-xl border border-gray-200 text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 text-[#002f6c] flex items-center justify-center font-bold text-sm shrink-0">
                    📅
                  </div>
                  <div>
                    <div className="text-[11px] text-gray-500 font-medium">تاريخ تنفيذ المشروع</div>
                    <div className="font-sans font-bold text-gray-800 text-xs sm:text-sm">
                      {caseObj.executionDate || '—'}
                    </div>
                  </div>
                </div>

                {isEditingFirstDate ? (
                  <div className="flex flex-col gap-1 border-t sm:border-t-0 lg:border-r border-emerald-300 pt-2 sm:pt-0 lg:pr-2.5 bg-emerald-50/70 p-2 rounded-xl">
                    <span className="text-[11px] font-bold text-emerald-900">تعديل موعد أول قسط:</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="date"
                        value={tempFirstDate}
                        onChange={(e) => setTempFirstDate(e.target.value)}
                        className="rounded-lg border-2 border-emerald-400 p-1 text-xs font-sans font-bold text-emerald-950 outline-none w-full bg-white shadow-2xs"
                      />
                      <button
                        type="button"
                        onClick={handleSaveFirstDate}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-2 py-1 rounded-lg transition-colors shadow-2xs"
                        title="حفظ التاريخ الجديد"
                      >
                        ✓
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingFirstDate(false)}
                        className="bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-bold px-2 py-1 rounded-lg transition-colors"
                        title="إلغاء"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 border-t sm:border-t-0 lg:border-r border-gray-200 pt-2 sm:pt-0 lg:pr-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-sm shrink-0">
                        🚀
                      </div>
                      <div>
                        <div className="text-[11px] text-emerald-700 font-medium">تاريخ بداية السداد (أول قسط)</div>
                        <div className="font-sans font-bold text-emerald-900 text-xs sm:text-sm">
                          {firstDueDate}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setTempFirstDate(caseObj.firstInstallmentDate || firstDueDate || ''); setIsEditingFirstDate(true); }}
                      className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100 transition-colors"
                      title="تعديل موعد أول قسط"
                    >
                      <Edit2 size={13} />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2.5 border-t lg:border-t-0 lg:border-r border-gray-200 pt-2 lg:pt-0 lg:pr-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-sm shrink-0">
                    💳
                  </div>
                  <div>
                    <div className="text-[11px] text-amber-700 font-bold">آخر قسط مدفوع</div>
                    <div className="font-bold text-amber-950 text-xs sm:text-sm">
                      {lastPaidInstallmentText}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 border-t lg:border-t-0 lg:border-r border-gray-200 pt-2 lg:pt-0 lg:pr-2.5">
                  <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-800 flex items-center justify-center font-bold text-sm shrink-0">
                    🏁
                  </div>
                  <div>
                    <div className="text-[11px] text-purple-700 font-medium">تاريخ نهاية آخر قسط</div>
                    <div className="font-sans font-bold text-purple-900 text-xs sm:text-sm">
                      {lastDueDate}
                    </div>
                  </div>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold text-gray-700">
                  <span>نسبة السداد الإجمالية</span>
                  <span className="font-sans text-[#002f6c]">{paidPercentage}% ({formatNumber(totalPaid)} من {formatNumber(totalAmount)} ج.م)</span>
                </div>
                <div className="w-full bg-gray-200 h-3 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-500 ${isCompleted ? 'bg-emerald-500' : 'bg-gradient-to-r from-blue-600 to-emerald-500'}`} 
                    style={{ width: `${paidPercentage}%` }}
                  ></div>
                </div>
              </div>

              {/* Always Visible Record Payment Form or Exemption Notice */}
              {isExempted ? (
                <div className="bg-purple-50/70 border border-purple-200 rounded-xl p-4 text-center text-purple-900 text-xs font-semibold shadow-xs">
                  🔒 تم إيقاف تسجيل دفعات السداد لأن هذه الحالة معفاة رسمياً. في حال الرغبة بتسجيل مبالغ جديدة، يرجى النقر على زر <strong>إلغاء الإعفاء</strong> بالأعلى.
                </div>
              ) : (
                <div className="bg-emerald-50/50 border border-emerald-200 rounded-xl p-4 shadow-xs">
                  <div className="flex justify-between items-center mb-3">
                    <div className="font-bold text-sm text-[#002f6c] flex items-center gap-2">
                      <span className="text-base">💰</span>
                      <span>تسجيل دفعة سداد جديدة</span>
                    </div>
                    {isCompleted && (
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 rounded-full">
                        مكتمل السداد بالكامل ✅
                      </span>
                    )}
                  </div>

                  <form onSubmit={handleAddPayment} className="space-y-3">
                    {saveError && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-start gap-2">
                        <span>⚠️</span>
                        <span>{saveError}</span>
                      </div>
                    )}
                    {saveNotice && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-start gap-2">
                        <span>📡</span>
                        <span>{saveNotice}</span>
                      </div>
                    )}
                    {isReadOnlyMode && (
                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold">
                        👁️ وضع المشاهدة فقط: لا يمكن تسجيل أو تعديل دفعات السداد في هذا الوضع.
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">المبلغ المسدد (ج.م) *</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          required
                          disabled={isCompleted || isReadOnlyMode || isSaving}
                          value={newAmount}
                          onChange={(e) => setNewAmount(e.target.value)}
                          placeholder="المبلغ المدفوع..."
                          className="w-full rounded-lg border border-gray-300 p-2.5 text-sm focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 outline-none font-sans bg-white"
                        />
                        {selectedMonthExpected > 0 && !isCompleted && (
                          <div className="text-[10px] text-gray-500 mt-1 flex gap-2">
                            <span 
                              onClick={() => setNewAmount(Math.min(selectedMonthExpected, remainingAmount))} 
                              className="text-blue-600 cursor-pointer underline hover:text-blue-800 font-medium"
                            >
                              قسط الشهر ({formatNumber(Math.min(selectedMonthExpected, remainingAmount))})
                            </span>
                            {remainingAmount > 0 && remainingAmount !== selectedMonthExpected && (
                              <span 
                                onClick={() => setNewAmount(remainingAmount)} 
                                className="text-emerald-600 cursor-pointer underline hover:text-emerald-800 font-medium"
                              >
                                كامل المتبقي ({formatNumber(remainingAmount)})
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">شهر السداد *</label>
                        <div className="grid grid-cols-5 gap-1.5">
                          <select
                            disabled={isCompleted || isReadOnlyMode || isSaving}
                            value={newDateParts.month}
                            onChange={(e) => setNewPaidDate(`${newDateParts.year}-${e.target.value}`)}
                            className="col-span-3 rounded-lg border border-gray-300 p-2.5 text-sm font-bold text-[#002f6c] focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 outline-none bg-white"
                          >
                            {ARABIC_MONTHS.map(m => (
                              <option key={m.value} value={m.value}>{m.label}</option>
                            ))}
                          </select>
                          <select
                            disabled={isCompleted || isReadOnlyMode || isSaving}
                            value={newDateParts.year}
                            onChange={(e) => setNewPaidDate(`${e.target.value}-${newDateParts.month}`)}
                            className="col-span-2 rounded-lg border border-gray-300 p-2.5 text-sm font-sans font-bold text-gray-800 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 outline-none bg-white"
                          >
                            {yearOptions.map(y => (
                              <option key={y} value={y}>{y}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">ملاحظات التحصيل (اختياري)</label>
                        <input
                          type="text"
                          disabled={isCompleted}
                          value={newNotes}
                          onChange={(e) => setNewNotes(e.target.value)}
                          placeholder="مثلاً: قسط أكتوبر / دفع مقدم..."
                          className="w-full rounded-lg border border-gray-300 p-2.5 text-sm focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 outline-none bg-white"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={isCompleted || isReadOnlyMode || isSaving}
                        className={`px-6 py-2 rounded-lg text-xs sm:text-sm font-bold shadow transition-all flex items-center gap-1.5 ${
                          (isCompleted || isReadOnlyMode)
                            ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none' 
                            : 'bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white'
                        }`}
                      >
                        <CheckCircle size={16} />
                        <span>{isSaving ? 'جاري حفظ الدفعة...' : isCompleted ? 'تم سداد كامل المبلغ المطلوب ✅' : 'حفظ دفعة السداد'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Payments History List */}
              <div>
                <div className="flex justify-between items-center mb-2.5">
                  <h4 className="font-bold text-sm text-gray-900 flex items-center gap-1.5">
                    <span>📜</span> سجل الدفعات المسددة ({formatNumber(payments.length)})
                  </h4>
                  <span className="text-xs font-bold font-sans text-emerald-700">
                    مجموع المسدد: {formatNumber(totalPaid)} ج.م
                  </span>
                </div>

                {payments.length === 0 ? (
                  <div className="bg-gray-50 border border-dashed border-gray-300 rounded-xl p-6 text-center text-xs text-gray-500">
                    لم يتم تسجيل أي دفعات سداد لهذه الحالة حتى الآن.
                  </div>
                ) : (
                  <div className="border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-[#002f6c] text-white">
                        <tr>
                          <th className="p-2.5">#</th>
                          <th className="p-2.5">تاريخ السداد</th>
                          <th className="p-2.5">المبلغ المسدد</th>
                          <th className="p-2.5">ملاحظات</th>
                          <th className="p-2.5 text-center">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 bg-white">
                        {payments.map((p, idx) => {
                          const isEditing = editingPaymentId === p.id;
                          return (
                            <tr key={p.id || idx} className={`transition-colors ${isEditing ? 'bg-amber-50/70' : 'hover:bg-gray-50'}`}>
                              <td className="p-2.5 font-sans font-bold text-gray-500">{idx + 1}</td>
                              
                              {/* Date */}
                              <td className="p-2.5 font-medium text-gray-800">
                                {isEditing ? (
                                  <div className="flex items-center gap-1">
                                    <select
                                      value={editDateParts.month}
                                      onChange={e => setEditPaidDate(`${editDateParts.year}-${e.target.value}`)}
                                      className="p-1 border border-emerald-500 rounded text-xs font-bold bg-white focus:outline-none"
                                    >
                                      {ARABIC_MONTHS.map(m => (
                                        <option key={m.value} value={m.value}>{m.label}</option>
                                      ))}
                                    </select>
                                    <select
                                      value={editDateParts.year}
                                      onChange={e => setEditPaidDate(`${e.target.value}-${editDateParts.month}`)}
                                      className="p-1 border border-emerald-500 rounded font-sans text-xs font-bold bg-white focus:outline-none"
                                    >
                                      {yearOptions.map(y => (
                                        <option key={y} value={y}>{y}</option>
                                      ))}
                                    </select>
                                  </div>
                                ) : (
                                  <span>{formatPaymentMonthDisplay(p.paidDate)}</span>
                                )}
                              </td>

                              {/* Amount */}
                              <td className="p-2.5 font-sans font-bold text-emerald-700 text-sm">
                                {isEditing ? (
                                  <div className="flex items-center gap-1">
                                    <input 
                                      type="number" 
                                      step="any"
                                      value={editAmount} 
                                      onChange={e => setEditAmount(e.target.value)}
                                      className="w-24 p-1 border border-emerald-500 rounded font-sans text-xs bg-white focus:outline-none"
                                    />
                                    <span className="text-xs text-gray-500 font-sans">ج.م</span>
                                  </div>
                                ) : (
                                  `${formatNumber(p.amount)} ج.م`
                                )}
                              </td>

                              {/* Notes */}
                              <td className="p-2.5 text-gray-600">
                                {isEditing ? (
                                  <input 
                                    type="text" 
                                    value={editNotes} 
                                    onChange={e => setEditNotes(e.target.value)}
                                    placeholder="ملاحظات..."
                                    className="w-full min-w-[120px] p-1 border border-emerald-500 rounded text-xs bg-white focus:outline-none"
                                  />
                                ) : (
                                  p.notes || '—'
                                )}
                              </td>

                              {/* Actions */}
                              <td className="p-2.5 text-center">
                                {isEditing ? (
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={handleSaveEditedPayment}
                                      className="text-emerald-700 hover:text-emerald-900 bg-emerald-100 hover:bg-emerald-200 px-2 py-1 rounded text-xs font-bold transition-colors flex items-center gap-1"
                                      title="حفظ التعديل"
                                    >
                                      <CheckCircle size={14} />
                                      <span>حفظ</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={cancelEditingPayment}
                                      className="text-gray-500 hover:text-gray-700 bg-gray-100 hover:bg-gray-200 px-2 py-1 rounded text-xs font-medium transition-colors"
                                      title="إلغاء"
                                    >
                                      إلغاء
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => startEditingPayment(p)}
                                      className="text-blue-600 hover:text-blue-800 p-1.5 rounded-lg hover:bg-blue-50 transition-colors"
                                      title="تعديل الدفعة"
                                    >
                                      <Edit2 size={15} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeletePayment(p.id)}
                                      className="text-rose-500 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 transition-colors"
                                      title="حذف الدفعة"
                                    >
                                      <Trash2 size={15} />
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Theoretical Monthly Installment Schedule */}
              <div>
                <div className="flex justify-between items-center mb-2.5">
                  <h4 className="font-bold text-sm text-gray-900 flex items-center gap-1.5 flex-wrap">
                    <span>📅</span> جدول استحقاق الشهور المقدر ({totalMonths} شهر)
                    {fin.hasInstallmentTiers && (
                      <span className="text-[10px] font-bold text-purple-800 bg-purple-100 border border-purple-200 px-2 py-0.5 rounded-full">
                        تعلية قسط متدرجة ⚡
                      </span>
                    )}
                  </h4>
                  {excess > 0 && (
                    <span className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full font-sans">
                      خصم فائض {formatNumber(excess)} ج.م من نهاية الأقساط ⚡
                    </span>
                  )}
                </div>

                {excess > 0 && (
                  <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3 text-xs text-blue-900 flex items-center gap-2 mb-3 shadow-xs">
                    <span className="text-base">💡</span>
                    <span>
                      تم تحصيل فائض بمقدار <strong className="font-sans">{formatNumber(excess)} ج.م</strong> فوق القسط الشهري، وتم خصمه تلقائياً من <strong>نهاية جدول السداد (آخر قسط)</strong> لتسديده مبكراً دون التأثير على القسط التالي.
                    </span>
                  </div>
                )}

                <div className="border border-gray-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-gray-100 text-gray-700 sticky top-0">
                      <tr>
                        <th className="p-2">الشهر</th>
                        <th className="p-2">تاريخ الاستحقاق التقديري</th>
                        <th className="p-2">القسط المستحق</th>
                        <th className="p-2 text-center">حالة التغطية</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                      {schedule.map((sc) => {
                        const netDue = Math.max(0, sc.amount - sc.deductedFromBack);
                        const monthPaidTotal = sc.paidDirect + sc.paidFromFront;
                        return (
                          <tr key={sc.monthNum} className={`hover:bg-gray-50 transition-colors ${sc.deductedFromBack > 0 ? 'bg-blue-50/40' : sc.status === 'partial' ? 'bg-amber-50/40' : ''}`}>
                            <td className="p-2 font-sans font-medium text-gray-700">الشهر {sc.monthNum}</td>
                            <td className="p-2 font-sans text-gray-600">{sc.dueDateStr}</td>
                            <td className="p-2">
                              {sc.status === 'back_paid' ? (
                                <div>
                                  <span className="line-through text-gray-400 font-sans">{formatNumber(sc.amount)} ج.م</span>
                                  <span className="text-[10px] text-emerald-600 font-bold block">مُسدد بالكامل من الفائض</span>
                                </div>
                              ) : sc.status === 'overpaid' ? (
                                <div>
                                  <span className="font-sans font-bold text-emerald-800">{formatNumber(monthPaidTotal)} ج.م</span>
                                  <span className="text-[10px] text-blue-700 font-bold block font-sans">
                                    (القسط {formatNumber(sc.amount)} + {formatNumber(sc.excessOverMonth)} ج.م زيادة لآخر قسط)
                                  </span>
                                </div>
                              ) : sc.deductedFromBack > 0 ? (
                                <div>
                                  <span className="font-sans font-bold text-gray-800">{formatNumber(netDue)} ج.م</span>
                                  <span className="text-[10px] text-blue-600 font-medium block font-sans">(خُصم {formatNumber(sc.deductedFromBack)} ج.م من الفائض)</span>
                                </div>
                              ) : sc.status === 'partial' ? (
                                <div>
                                  <span className="font-sans font-bold text-amber-800">دُفع {formatNumber(monthPaidTotal)} ج.م</span>
                                  <span className="text-[10px] text-rose-600 font-bold block font-sans">متبقي {formatNumber(Math.max(0, sc.amount - monthPaidTotal))} من {formatNumber(sc.amount)}</span>
                                </div>
                              ) : (
                                <span className="font-sans font-bold text-gray-800">{formatNumber(sc.amount)} ج.م</span>
                              )}
                            </td>
                            <td className="p-2 text-center">
                              {sc.status === 'paid' && (
                                <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full text-[10px] font-bold">تم السداد ✅</span>
                              )}
                              {sc.status === 'overpaid' && (
                                <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-full text-[10px] font-bold">تم السداد بزيادة ✅⚡</span>
                              )}
                              {sc.status === 'back_paid' && (
                                <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-full text-[10px] font-bold">سُدد من الفائض ⚡</span>
                              )}
                              {sc.status === 'back_deducted' && (
                                <span className="bg-blue-100 text-blue-800 border border-blue-200 px-2 py-0.5 rounded-full text-[10px] font-bold font-sans">
                                  خصم {formatNumber(sc.deductedFromBack)} ج.م من الفائض ⚡
                                </span>
                              )}
                              {sc.status === 'partial' && (
                                <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full text-[10px] font-bold font-sans">
                                  سداد جزئي ({formatNumber(monthPaidTotal)} ج.م) {sc.dueDateStr <= todayStr ? '⚠️' : '⏳'}
                                </span>
                              )}
                              {sc.status === 'pending' && (
                                sc.dueDateStr <= todayStr ? (
                                  <span className="bg-rose-100 text-rose-800 border border-rose-200 px-2 py-0.5 rounded-full text-[10px] font-bold">
                                    ⚠️ متأخر ({sc.dueDateStr})
                                  </span>
                                ) : (
                                  <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full text-[10px]">بانتظار السداد</span>
                                )
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-between items-center shrink-0">
              <div>
                {isExempted ? (
                  <span className="text-xs text-purple-700 font-bold flex items-center gap-1.5">
                    <span>💜</span>
                    <span>حالة معفاة: تم إسقاط باقي الأقساط</span>
                  </span>
                ) : (
                  !isCompleted && totalAmount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowExemptionDialog(true)}
                      className="text-purple-700 hover:text-purple-900 hover:bg-purple-50 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 border border-purple-200"
                    >
                      <span>💜</span>
                      <span>إعفاء الحالة (وفاة / مرض)</span>
                    </button>
                  )
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2 rounded-lg text-sm font-bold text-white bg-[#002f6c] hover:bg-[#001f4c] shadow transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>

          {/* Exemption Confirmation Dialog Overlay */}
          {showExemptionDialog && (
            <div className="fixed inset-0 z-60 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 animate-fade-in">
              <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 border border-purple-200 space-y-4 text-right">
                <div className="flex items-center gap-2.5 text-purple-900 border-b border-purple-100 pb-3">
                  <span className="text-2xl">💜</span>
                  <div>
                    <h4 className="font-bold text-base">تسجيل إعفاء من سداد الأقساط</h4>
                    <p className="text-xs text-purple-700">للحالة: {caseObj.beneficiaryName || caseObj.name}</p>
                  </div>
                </div>

                <div className="bg-purple-50 p-3 rounded-xl border border-purple-200 text-xs text-purple-900 space-y-1.5">
                  <div className="flex justify-between">
                    <span>إجمالي المشروع:</span>
                    <strong className="font-sans">{formatNumber(totalAmount)} ج.م</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>المسدد حتى الآن:</span>
                    <strong className="font-sans text-emerald-700">{formatNumber(totalPaid)} ج.م</strong>
                  </div>
                  <div className="flex justify-between border-t border-purple-200 pt-1 font-bold">
                    <span>المتبقي المعفى الذي سيتم إسقاطه:</span>
                    <strong className="font-sans text-purple-800">{formatNumber(Math.max(0, totalAmount - totalPaid))} ج.م</strong>
                  </div>
                </div>

                <form onSubmit={handleConfirmExemption} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1">سبب الإعفاء *</label>
                    <select
                      value={exemptionReason}
                      onChange={(e) => setExemptionReason(e.target.value)}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-400 bg-white"
                      required
                    >
                      <option value="وفاة المستفيد">وفاة المستفيد</option>
                      <option value="مرض مزمن أو عجز يعيق العمل">مرض مزمن أو عجز يعيق العمل</option>
                      <option value="ظروف قهرية معتمدة من الكنيسة">ظروف قهرية معتمدة من الكنيسة</option>
                      <option value="تعثر شديد وضيق حال">تعثر شديد وضيق حال</option>
                      <option value="أخرى">أخرى (يرجى توضيح السبب بالملاحظات)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1">تاريخ الإعفاء *</label>
                    <input
                      type="date"
                      value={exemptedDate}
                      onChange={(e) => setExemptedDate(e.target.value)}
                      className="w-full text-xs p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-400"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1">ملاحظات وتفاصيل إضافية</label>
                    <textarea
                      rows="2"
                      value={exemptionNotes}
                      onChange={(e) => setExemptionNotes(e.target.value)}
                      placeholder="اكتب أي تفاصيل أخرى أو قرار أبونا أو اللجنة..."
                      className="w-full text-xs p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-400"
                    ></textarea>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="submit"
                      className="flex-1 bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs py-2.5 rounded-lg shadow-sm transition-colors"
                    >
                      تأكيد الإعفاء وإسقاط المتبقي
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowExemptionDialog(false)}
                      className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      );
    }