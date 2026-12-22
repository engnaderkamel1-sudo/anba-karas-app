    // ================================================================
    // EDIT VISIT SCHEDULE & INFO MODAL
    // ================================================================
    function EditVisitScheduleModal({ visit, onSave, onClose, onOpenFullEdit }) {
      if (!visit) return null;

      const [location, setLocation] = useState(visit.location || '');
      const [date, setDate] = useState(visit.date || '');
      const [notes, setNotes] = useState(visit.notes || '');

      const getCanonicalReg = (ch) => {
        const raw = (ch && ch.regionName ? String(ch.regionName).trim() : '');
        if (!raw) return '';
        return typeof normalizeRegionName === 'function' ? normalizeRegionName(raw) : raw;
      };

      // Determine default first installment date
      let defaultFirstDate = '';
      for (const ch of (visit.churches || [])) {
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
        defaultFirstDate = visit.firstInstallmentDate || visit.date || new Date().toISOString().split('T')[0];
      }

      const uniqueRegions = Array.from(new Set((visit.churches || []).map(ch => getCanonicalReg(ch)).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ar'));

      // Initialize map of church dates and canonical region dates
      const [churchDatesMap, setChurchDatesMap] = useState(() => {
        const map = {};
        (visit.churches || []).forEach(ch => {
          let chDate = '';
          for (const sg of (ch.servantsGroups || [])) {
            for (const c of (sg.cases || [])) {
              if (c.firstInstallmentDate) { chDate = c.firstInstallmentDate; break; }
            }
            if (chDate) break;
          }
          map[ch.id] = chDate || defaultFirstDate;
        });
        return map;
      });

      const regionDatesMapInit = {};
      (visit.churches || []).forEach(ch => {
        const reg = getCanonicalReg(ch);
        if (!reg || regionDatesMapInit[reg]) return;
        for (const sg of (ch.servantsGroups || [])) {
          for (const c of (sg.cases || [])) {
            if (c.firstInstallmentDate) { regionDatesMapInit[reg] = c.firstInstallmentDate; break; }
          }
          if (regionDatesMapInit[reg]) break;
        }
      });

      const [firstInstallmentDate, setFirstInstallmentDate] = useState(defaultFirstDate);
      const [scopeType, setScopeType] = useState('all'); // 'all' | 'region' | 'church' | 'custom_churches'
      const [selectedRegion, setSelectedRegion] = useState(uniqueRegions[0] || '');
      const [selectedChurchId, setSelectedChurchId] = useState((visit.churches || [])[0]?.id || '');

      const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        const trimmedLoc = location.trim();
        if (!trimmedLoc) {
          if (typeof window.notifyWarning === 'function') window.notifyWarning('يرجى إدخال اسم أو منطقة النزلة.');
          return;
        }

        let updatedChurches = visit.churches || [];

        if (scopeType === 'custom_churches') {
          updatedChurches = updatedChurches.map(ch => {
            const chDate = churchDatesMap[ch.id] || firstInstallmentDate;
            return {
              ...ch,
              servantsGroups: (ch.servantsGroups || []).map(sg => ({
                ...sg,
                cases: (sg.cases || []).map(c => shiftCasePaymentsByMonthChange(c, chDate, visit.date))
              }))
            };
          });
        } else if (scopeType === 'region') {
          updatedChurches = updatedChurches.map(ch => {
            if (getCanonicalReg(ch) !== selectedRegion) return ch;
            const rawReg = ch.regionName || '';
            let vName = ch.villageName || '';
            if (!vName) {
              if (rawReg.includes('البلد')) vName = 'أبو قرقاص البلد';
              else if (rawReg.includes('قطوش')) vName = 'قطوشة';
            }
            return {
              ...ch,
              regionName: selectedRegion || ch.regionName,
              villageName: vName || ch.villageName,
              servantsGroups: (ch.servantsGroups || []).map(sg => ({
                ...sg,
                cases: (sg.cases || []).map(c => shiftCasePaymentsByMonthChange(c, firstInstallmentDate, visit.date))
              }))
            };
          });
        } else if (scopeType === 'church') {
          updatedChurches = updatedChurches.map(ch => {
            if (ch.id !== selectedChurchId) return ch;
            return {
              ...ch,
              servantsGroups: (ch.servantsGroups || []).map(sg => ({
                ...sg,
                cases: (sg.cases || []).map(c => shiftCasePaymentsByMonthChange(c, firstInstallmentDate, visit.date))
              }))
            };
          });
        } else {
          // 'all'
          updatedChurches = updatedChurches.map(ch => ({
            ...ch,
            servantsGroups: (ch.servantsGroups || []).map(sg => ({
              ...sg,
              cases: (sg.cases || []).map(c => shiftCasePaymentsByMonthChange(c, firstInstallmentDate, visit.date))
            }))
          }));
        }

        const updatedVisit = {
          ...visit,
          location: trimmedLoc,
          date: date,
          firstInstallmentDate: scopeType === 'all' ? firstInstallmentDate : (visit.firstInstallmentDate || firstInstallmentDate),
          notes: notes.trim(),
          churches: updatedChurches,
          updatedAt: Date.now()
        };

        let res = { ok: true, offline: false };
        if (typeof onSave === 'function') {
          const saveRes = await onSave(updatedVisit);
          if (saveRes && typeof saveRes === 'object') {
            res = saveRes;
          }
        }
        if (res && res.ok) {
          if (!res.offline && typeof window.notifySuccess === 'function') {
            window.notifySuccess('تم تحديث بيانات النزلة ومواعيد الأقساط بنجاح!');
          }
          onClose();
        }
      };

      return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-fade-in" onClick={onClose}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-gray-100 overflow-hidden flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div className="bg-gradient-to-r from-[#002f6c] to-[#001f4c] text-white p-4 sm:p-5 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-xl">🗓️</span>
                <div>
                  <h3 className="font-bold text-base sm:text-lg">تعديل بيانات النزلة وموعد الأقساط</h3>
                  <p className="text-xs text-blue-200 mt-0.5">تحديث اسم وموعد النزلة وتاريخ بداية سداد الأقساط</p>
                </div>
              </div>
              <button type="button" onClick={onClose} className="text-white/70 hover:text-white p-1 rounded-lg text-lg">✕</button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 text-sm">
                
                {/* Location */}
                <div>
                  <label className="block font-bold text-gray-800 mb-1">اسم النزلة / المراكز / المناطق *</label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="مثال: أبو قرقاص + مطاي"
                    className="w-full rounded-xl border border-gray-300 p-2.5 text-sm font-bold text-[#002f6c] outline-none focus:border-[#002f6c] focus:ring-1 focus:ring-[#002f6c]"
                  />
                </div>

                {/* Dates Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">تاريخ النزلة / التنفيذ *</label>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-xl border border-gray-300 p-2.5 text-sm font-sans outline-none focus:border-[#002f6c]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-emerald-800 mb-1">🗓️ موعد استحقاق أول قسط *</label>
                    <input
                      type="date"
                      required
                      value={firstInstallmentDate}
                      onChange={(e) => setFirstInstallmentDate(e.target.value)}
                      className="w-full rounded-xl border-2 border-emerald-400 p-2.5 text-sm font-sans font-bold text-emerald-950 outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                {/* Scope selector */}
                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[#002f6c]">
                    <span>🎯 نطاق تطبيق موعد القسط:</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs text-center font-bold">
                    <button
                      type="button"
                      onClick={() => {
                        setScopeType('all');
                        setFirstInstallmentDate(defaultFirstDate);
                      }}
                      className={`py-1.5 px-2 rounded-lg border transition-all ${scopeType === 'all' ? 'bg-[#002f6c] text-white border-[#002f6c] shadow-xs' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'}`}
                    >
                      🏛️ النزلة بالكامل
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScopeType('region');
                        const targetReg = selectedRegion || uniqueRegions[0] || '';
                        if (targetReg && regionDatesMapInit[targetReg]) {
                          setFirstInstallmentDate(regionDatesMapInit[targetReg]);
                        }
                      }}
                      className={`py-1.5 px-2 rounded-lg border transition-all ${scopeType === 'region' ? 'bg-amber-600 text-white border-amber-600 shadow-xs' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'}`}
                    >
                      📍 منطقة محددة
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScopeType('church');
                        if (selectedChurchId && churchDatesMap[selectedChurchId]) {
                          setFirstInstallmentDate(churchDatesMap[selectedChurchId]);
                        }
                      }}
                      className={`py-1.5 px-2 rounded-lg border transition-all ${scopeType === 'church' ? 'bg-purple-600 text-white border-purple-600 shadow-xs' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'}`}
                    >
                      ⛪ كنيسة محددة
                    </button>
                    <button
                      type="button"
                      onClick={() => setScopeType('custom_churches')}
                      className={`py-1.5 px-2 rounded-lg border transition-all ${scopeType === 'custom_churches' ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'}`}
                    >
                      📋 مخصص للكنائس
                    </button>
                  </div>

                  {scopeType === 'region' && (
                    <div className="pt-2">
                      <label className="block text-xs font-bold text-gray-700 mb-1">اختر المنطقة:</label>
                      <select
                        value={selectedRegion}
                        onChange={(e) => {
                          const reg = e.target.value;
                          setSelectedRegion(reg);
                          if (reg && regionDatesMapInit[reg]) {
                            setFirstInstallmentDate(regionDatesMapInit[reg]);
                          }
                        }}
                        className="w-full rounded-lg border border-gray-300 p-2 text-xs font-bold text-[#002f6c] bg-white outline-none"
                      >
                        {uniqueRegions.map(r => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {scopeType === 'church' && (
                    <div className="pt-2">
                      <label className="block text-xs font-bold text-gray-700 mb-1">اختر الكنيسة:</label>
                      <select
                        value={selectedChurchId}
                        onChange={(e) => {
                          const cId = e.target.value;
                          setSelectedChurchId(cId);
                          if (cId && churchDatesMap[cId]) {
                            setFirstInstallmentDate(churchDatesMap[cId]);
                          }
                        }}
                        className="w-full rounded-lg border border-gray-300 p-2 text-xs font-bold text-[#002f6c] bg-white outline-none"
                      >
                        {(visit.churches || []).map(ch => (
                          <option key={ch.id} value={ch.id}>{ch.churchName} ({getCanonicalReg(ch) || 'عام'})</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {scopeType === 'custom_churches' && (
                    <div className="pt-2 max-h-40 overflow-y-auto space-y-1.5 border-t border-blue-200 mt-2">
                      {(visit.churches || []).map(ch => (
                        <div key={ch.id} className="flex items-center justify-between bg-white p-2 rounded-lg border border-gray-200 text-xs">
                          <span className="font-bold text-gray-800">{ch.churchName}</span>
                          <input
                            type="date"
                            value={churchDatesMap[ch.id] || firstInstallmentDate}
                            onChange={(e) => {
                              const val = e.target.value;
                              setChurchDatesMap(prev => ({ ...prev, [ch.id]: val }));
                            }}
                            className="border border-gray-300 rounded p-1 font-sans text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Notes */}
                <div>
                  <label className="block font-medium text-gray-700 mb-1 text-xs">ملاحظات إضافية (اختياري)</label>
                  <textarea
                    rows="2"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="أي ملاحظات خاصة بالنزلة..."
                    className="w-full rounded-xl border border-gray-300 p-2.5 text-xs outline-none focus:border-[#002f6c]"
                  />
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
                {onOpenFullEdit && (
                  <button
                    type="button"
                    onClick={() => { onClose(); onOpenFullEdit(visit); }}
                    className="text-xs text-[#002f6c] hover:underline flex items-center gap-1 font-bold"
                  >
                    <span>✏️</span> <span>فتح الاستمارة للتعديل الكامل للحالات</span>
                  </button>
                )}
                <div className="flex items-center gap-2 mr-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 hover:bg-gray-100 font-bold text-xs transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#002f6c] hover:bg-[#001f4c] text-white font-bold text-xs shadow-md transition-colors flex items-center gap-1.5"
                  >
                    <span>💾</span> <span>حفظ التعديلات</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      );
    }
