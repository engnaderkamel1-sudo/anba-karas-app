    function AddLegacyProjectModal({ allVisits, onUpdateVisit, onClose, onOpenImportExcel }) {
      const activeVisits = (allVisits || []).filter(v => !v.isDeleted);

      // Unique lists for auto-suggest
      const existingRegions = Array.from(new Set(activeVisits.flatMap(v => (v.churches || []).map(ch => ch.regionName)).filter(Boolean))).sort();
      const existingChurches = Array.from(new Set(activeVisits.flatMap(v => (v.churches || []).map(ch => ch.churchName)).filter(Boolean))).sort();
      const rawTypes = activeVisits.flatMap(v => (v.churches || []).flatMap(ch => (ch.servantsGroups || []).flatMap(sg => (sg.cases || []).map(c => c.executedProjectType || c.projectType))));
      const dictTypes = buildEffectiveProjectDictionary(allVisits).map(c => c.name);
      const existingTypes = Array.from(new Set([...rawTypes, ...dictTypes].filter(Boolean))).sort();

      // Target visit selector & custom naming
      const [targetVisitChoice, setTargetVisitChoice] = useState('new_custom');
      const [customVisitLocation, setCustomVisitLocation] = useState('');
      const [customVisitDate, setCustomVisitDate] = useState(() => new Date().toISOString().split('T')[0]);

      // Form state
      const [caseName, setCaseName] = useState('');
      const [nationalId, setNationalId] = useState('');
      const [regionName, setRegionName] = useState('');
      const [churchName, setChurchName] = useState('');
      const [villageName, setVillageName] = useState('');
      const [projectType, setProjectType] = useState('');
      const [projectValue, setProjectValue] = useState('');
      const [installmentAmount, setInstallmentAmount] = useState('');
      const [executionDate, setExecutionDate] = useState(() => new Date().toISOString().split('T')[0]);
      const [alreadyPaidAmount, setAlreadyPaidAmount] = useState('');
      const [notes, setNotes] = useState('');

      const handleSubmit = async (e) => {
        e.preventDefault();
        const pVal = parseFloat(projectValue);
        const instAmt = parseFloat(installmentAmount);
        if (!caseName.trim()) { alert('يرجى كتابة اسم الحالة / المستفيد.'); return; }
        if (!pVal || pVal <= 0) { alert('يرجى إدخال قيمة صحيحة للمشروع.'); return; }
        if (!instAmt || instAmt <= 0) { alert('يرجى إدخال قيمة صحيحة للقسط الشهري.'); return; }
        if (!churchName.trim()) { alert('يرجى إدخال اسم الكنيسة.'); return; }

        const paidPrev = parseFloat(alreadyPaidAmount) || 0;

        const newCase = {
          id: uuidv4(),
          caseName: caseName.trim(),
          nationalId: nationalId.trim(),
          projectType: projectType.trim() || 'مشروع سابق',
          executedProjectType: projectType.trim() || 'مشروع سابق',
          projectValue: pVal,
          executedProjectValue: pVal,
          installmentAmount: instAmt,
          executedInstallmentAmount: instAmt,
          executionDate: executionDate || new Date().toISOString().split('T')[0],
          status: 'executed',
          notes: notes.trim(),
          payments: paidPrev > 0 ? [
            {
              id: uuidv4(),
              amount: paidPrev,
              paidDate: executionDate || new Date().toISOString().split('T')[0],
              notes: 'مسدد سابقاً قبل استخدام التطبيق'
            }
          ] : []
        };

        // Determine target visit object
        let targetVisit = null;
        if (targetVisitChoice === 'new_custom') {
          const cleanLoc = customVisitLocation.trim();
          if (!cleanLoc) {
            alert('يرجى كتابة المناطق أو اسم النزلة الجديدة.');
            return;
          }
          targetVisit = {
            id: uuidv4(),
            location: cleanLoc,
            date: customVisitDate || executionDate || new Date().toISOString().split('T')[0],
            churches: [],
            createdAt: Date.now() - 100000
          };
        } else {
          targetVisit = activeVisits.find(v => v.id === targetVisitChoice) || activeVisits[0];
        }

        // Find or create church in targetVisit
        const churches = [...(targetVisit.churches || [])];
        let churchIdx = churches.findIndex(ch => normalizeArabicText(ch.churchName) === normalizeArabicText(churchName) && (!regionName || normalizeArabicText(ch.regionName) === normalizeArabicText(regionName)));

        if (churchIdx === -1) {
          const newChurch = {
            id: uuidv4(),
            churchName: churchName.trim(),
            regionName: regionName.trim() || 'عام',
            villageName: villageName.trim(),
            servantsGroups: [
              {
                id: uuidv4(),
                servantsNames: 'خدام المتابعة',
                cases: [newCase]
              }
            ]
          };
          churches.push(newChurch);
        } else {
          const ch = { ...churches[churchIdx] };
          const sGroups = [...(ch.servantsGroups || [])];
          if (sGroups.length === 0) {
            sGroups.push({
              id: uuidv4(),
              servantsNames: 'خدام المتابعة',
              cases: [newCase]
            });
          } else {
            sGroups[0] = {
              ...sGroups[0],
              cases: [...(sGroups[0].cases || []), newCase]
            };
          }
          ch.servantsGroups = sGroups;
          churches[churchIdx] = ch;
        }

        const updatedVisit = {
          ...targetVisit,
          churches: churches
        };

        const res = await onUpdateVisit(updatedVisit, {
          action: 'إضافة حالة سابقة يدوياً',
          details: `إضافة الحالة (${caseName.trim()}) إلى زيارة (${updatedVisit.location || updatedVisit.date || updatedVisit.id}) بقيمة (${pVal}) وقسط (${instAmt}).`
        });
        if (res && res.ok) {
          if (!res.offline && typeof window.notifySuccess === 'function') {
            window.notifySuccess('تمت إضافة الحالة السابقة بنجاح كمشروع منفذ!');
          }
          onClose();
        }
      };

      return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-fade-in" onClick={onClose}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-gray-100 flex flex-col max-h-[92vh]" onClick={e => e.stopPropagation()}>
            <div className="bg-[#002f6c] p-4 sm:p-5 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-2xl">➕</span>
                <div>
                  <h3 className="font-bold text-base sm:text-lg">إضافة نزلة سابقة (قبل استخدام التطبيق)</h3>
                  <p className="text-xs text-blue-200 mt-0.5">تسجيل بيانات نزلة ومشاريع منفذة مسبقاً لإدراجها في متابعة وجدول الأقساط</p>
                </div>
              </div>
              <button onClick={onClose} className="text-white/80 hover:text-white p-1 rounded-lg transition-colors"><X size={22}/></button>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="flex border-b border-gray-200 bg-gray-50/80 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenImportExcel) onOpenImportExcel();
                }}
                className="flex-1 py-3 px-4 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 text-teal-700 hover:bg-teal-50 transition-all border-b-2 border-transparent"
              >
                <FileSpreadsheet size={18} className="text-teal-600" />
                <span>رفع شيت إكسيل (Excel) مجمع</span>
                <span className="bg-teal-100 text-teal-800 text-[10px] px-2 py-0.5 rounded-full font-bold">أسرع وأسهل</span>
              </button>

              <button
                type="button"
                className="flex-1 py-3 px-4 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 bg-white text-[#002f6c] border-b-2 border-[#002f6c] shadow-xs"
              >
                <span>✍️</span>
                <span>إدخال يدوي (حالة بحالة)</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4">
              {/* Shortcut Banner to Excel */}
              <div className="bg-gradient-to-r from-teal-50 via-emerald-50 to-teal-50 border-2 border-teal-300 rounded-2xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3 text-right">
                  <div className="p-2.5 bg-teal-600 text-white rounded-xl shadow-xs shrink-0">
                    <Upload size={20} />
                  </div>
                  <div>
                    <h4 className="font-bold text-xs sm:text-sm text-teal-950 flex items-center gap-1.5">
                      <span>هل لديك ملف إكسيل بكل الحالات والمشاريع السابقة؟</span>
                    </h4>
                    <p className="text-[11px] text-teal-700 mt-0.5">يمكنك رفع ملف إكسيل كامل وسيتم سحب وإدراج كل الحالات بضغطة زر واحدة دون الحاجة للكتابة اليدوية.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onOpenImportExcel) onOpenImportExcel();
                  }}
                  className="w-full sm:w-auto bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs py-2 px-3.5 rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
                >
                  <FileSpreadsheet size={15} />
                  <span>فتح رفع شيت Excel الآن</span>
                </button>
              </div>

              {/* Target Visit Destination */}
              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 space-y-3">
                <div>
                  <label className="block text-xs font-bold text-blue-900 mb-1.5">حفظ الحالة ضمن زيارة / نزلة:</label>
                  <select
                    value={targetVisitChoice}
                    onChange={e => setTargetVisitChoice(e.target.value)}
                    className="w-full bg-white rounded-lg border border-blue-300 p-2 text-xs font-bold text-[#002f6c] outline-none"
                  >
                    <option value="new_custom">➕ إنشاء نزلة جديدة (تحديد المناطق والتاريخ)</option>
                    {activeVisits.map(v => (
                      <option key={v.id} value={v.id}>زيارة سابقة: {v.location || 'بدون اسم'} ({v.date || 'بدون تاريخ'})</option>
                    ))}
                  </select>
                </div>

                {targetVisitChoice === 'new_custom' && (
                  <div className="bg-white p-3 rounded-lg border border-blue-200 space-y-2.5 animate-fade-in shadow-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                          المناطق / مراكز النزلة *
                        </label>
                        <input
                          type="text"
                          required
                          value={customVisitLocation}
                          onChange={e => {
                            setCustomVisitLocation(e.target.value);
                            if (!regionName) setRegionName(e.target.value);
                          }}
                          placeholder="مثال: مغاغة + ابو قرقاص أو ملوي"
                          className="w-full rounded-lg border border-gray-300 p-2 text-xs focus:border-[#002f6c] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                          تاريخ النزلة *
                        </label>
                        <input
                          type="date"
                          required
                          value={customVisitDate}
                          onChange={e => setCustomVisitDate(e.target.value)}
                          className="w-full rounded-lg border border-gray-300 p-2 text-xs focus:border-[#002f6c] outline-none font-sans"
                        />
                      </div>
                    </div>
                    <div className="bg-blue-50 text-blue-900 text-[11px] p-2 rounded border border-blue-200 flex flex-wrap items-center justify-between gap-1">
                      <span className="text-gray-500 font-medium">اسم وتسمية النزلة في التطبيق:</span>
                      <strong className="font-bold text-[#002f6c]">
                        زيارة: {customVisitLocation.trim() || 'اسم المناطق'} ({customVisitDate || 'التاريخ'})
                      </strong>
                    </div>
                  </div>
                )}
              </div>

              {/* Beneficiary Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">اسم المستفيد / الحالة *</label>
                  <input
                    type="text"
                    required
                    value={caseName}
                    onChange={e => setCaseName(e.target.value)}
                    placeholder="الاسم الرباعي للمستفيد..."
                    className="w-full rounded-lg border border-gray-300 p-2.5 text-xs sm:text-sm focus:border-[#002f6c] focus:ring-1 focus:ring-[#002f6c] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">الرقم القومي (اختياري)</label>
                  <input
                    type="text"
                    maxLength={14}
                    value={nationalId}
                    onChange={e => setNationalId(e.target.value)}
                    placeholder="14 رقم..."
                    className="w-full rounded-lg border border-gray-300 p-2.5 text-xs sm:text-sm focus:border-[#002f6c] focus:ring-1 focus:ring-[#002f6c] outline-none font-sans"
                  />
                </div>
              </div>

              {/* Church & Region */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">اسم المنطقة *</label>
                  <input
                    type="text"
                    required
                    list="region-list"
                    value={regionName}
                    onChange={e => setRegionName(e.target.value)}
                    placeholder="مثلاً: بني مزار..."
                    className="w-full rounded-lg border border-gray-300 p-2 text-xs sm:text-sm focus:border-[#002f6c] outline-none"
                  />
                  <datalist id="region-list">
                    {existingRegions.map(r => <option key={r} value={r} />)}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">اسم الكنيسة *</label>
                  <input
                    type="text"
                    required
                    list="church-list"
                    value={churchName}
                    onChange={e => setChurchName(e.target.value)}
                    placeholder="مثلاً: كنيسة الملاك..."
                    className="w-full rounded-lg border border-gray-300 p-2 text-xs sm:text-sm focus:border-[#002f6c] outline-none"
                  />
                  <datalist id="church-list">
                    {existingChurches.map(c => <option key={c} value={c} />)}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">اسم القرية (اختياري)</label>
                  <input
                    type="text"
                    value={villageName}
                    onChange={e => setVillageName(e.target.value)}
                    placeholder="القرية / العزبة..."
                    className="w-full rounded-lg border border-gray-300 p-2 text-xs sm:text-sm focus:border-[#002f6c] outline-none"
                  />
                </div>
              </div>

              {/* Project & Financials */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">نوع المشروع *</label>
                  <input
                    type="text"
                    required
                    list="type-list"
                    value={projectType}
                    onChange={e => setProjectType(e.target.value)}
                    placeholder="بقالة، مواشي، ترزية..."
                    className="w-full rounded-lg border border-gray-300 p-2 text-xs sm:text-sm focus:border-[#002f6c] outline-none"
                  />
                  <datalist id="type-list">
                    {existingTypes.map(t => <option key={t} value={t} />)}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">أصل قيمة المشروع (ج.م) *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={projectValue}
                    onChange={e => setProjectValue(e.target.value)}
                    placeholder="مثلاً: 15000"
                    className="w-full rounded-lg border border-gray-300 p-2 text-xs sm:text-sm focus:border-[#002f6c] outline-none font-sans font-bold text-gray-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">القسط الشهري (ج.م) *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={installmentAmount}
                    onChange={e => setInstallmentAmount(e.target.value)}
                    placeholder="مثلاً: 500"
                    className="w-full rounded-lg border border-gray-300 p-2 text-xs sm:text-sm focus:border-[#002f6c] outline-none font-sans font-bold text-amber-900"
                  />
                </div>
              </div>

              {/* Dates & Previous Payments */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-200">
                <div>
                  <label className="block text-xs font-bold text-emerald-900 mb-1">تاريخ تنفيذ المشروع الأصلي *</label>
                  <input
                    type="date"
                    required
                    value={executionDate}
                    onChange={e => setExecutionDate(e.target.value)}
                    className="w-full bg-white rounded-lg border border-emerald-300 p-2 text-xs sm:text-sm focus:border-emerald-600 outline-none font-sans"
                  />
                  <span className="text-[10px] text-emerald-700 block mt-1">تاريخ تسليم المشروع الفعلي للبدء في حساب شهور السداد</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-900 mb-1">إجمالي ما تم سداده سابقاً (ج.م)</label>
                  <input
                    type="number"
                    step="any"
                    value={alreadyPaidAmount}
                    onChange={e => setAlreadyPaidAmount(e.target.value)}
                    placeholder="0 إذا لم يسدد شيئاً..."
                    className="w-full bg-white rounded-lg border border-emerald-300 p-2 text-xs sm:text-sm focus:border-emerald-600 outline-none font-sans font-bold text-emerald-800"
                  />
                  <span className="text-[10px] text-emerald-700 block mt-1">سيتم تسجيل هذا المبلغ كدفعة سداد تلقائياً ويبدأ المتبقي منه</span>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">ملاحظات إضافية (اختياري)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="أي تفاصيل خاصة بالحالة..."
                  className="w-full rounded-lg border border-gray-300 p-2 text-xs sm:text-sm focus:border-[#002f6c] outline-none"
                />
              </div>

              <div className="pt-3 border-t border-gray-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#002f6c] hover:bg-[#001f4c] shadow transition-colors flex items-center gap-1.5"
                >
                  <CheckCircle size={16} />
                  <span>حفظ المشروع وإدراجه في الأقساط</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      );
    }

    // =========================================================================
    // --- COMPONENT: IMPORT LEGACY PROJECTS FROM EXCEL MODAL ---
    // =========================================================================