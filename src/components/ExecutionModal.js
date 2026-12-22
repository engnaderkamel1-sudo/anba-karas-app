    function ExecutionModal({ caseData, churchName, onSave, onClose, onRequestTransfer = null }) {
      const [status, setStatus] = useState(caseData?.status || 'executed');
      const [executedProjectType, setExecutedProjectType] = useState(caseData?.executedProjectType || caseData?.projectType || '');
      const [executedProjectValue, setExecutedProjectValue] = useState(caseData?.executedProjectValue ?? caseData?.projectValue ?? '');
      const [executedInstallmentAmount, setExecutedInstallmentAmount] = useState(caseData?.executedInstallmentAmount ?? caseData?.installmentAmount ?? '');
      const [executionDate, setExecutionDate] = useState(caseData?.executionDate || new Date().toISOString().split('T')[0]);
      const [executionNotes, setExecutionNotes] = useState(caseData?.executionNotes || caseData?.notes || '');

      const handleSave = () => {
        onSave({
          ...caseData,
          status,
          executedProjectType: executedProjectType ? String(executedProjectType).trim() : '',
          executedProjectValue: parseArabicNumeric(executedProjectValue) || 0,
          executedInstallmentAmount: parseArabicNumeric(executedInstallmentAmount) || 0,
          executionDate,
          executionNotes: executionNotes ? String(executionNotes).trim() : ''
        });
      };

      return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border border-gray-100 flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-gray-100 bg-[#002f6c] text-white flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Zap size={20} className="text-[#d4af37]" />
                  تحديث وتأكيد تنفيذ المشروع
                </h3>
                <p className="text-xs text-blue-200 mt-0.5">الحالة: {caseData?.name} {churchName ? `(${churchName})` : ''}</p>
              </div>
              <button onClick={onClose} className="text-white/80 hover:text-white p-1"><X size={20} /></button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">حالة المشروع</label>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatus(key)}
                      className={`flex flex-col items-center justify-center p-2.5 rounded-lg border text-xs font-bold transition-all ${
                        status === key 
                          ? 'border-[#002f6c] bg-blue-50 text-[#002f6c] shadow-sm ring-2 ring-[#002f6c]/20'
                          : 'border-gray-200 hover:bg-gray-50 text-gray-600'
                      }`}
                    >
                      <span className="text-base mb-1">{cfg.icon}</span>
                      <span>{cfg.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {status === 'executed' && (
                <div className="bg-emerald-50/50 border border-emerald-200 rounded-xl p-4 space-y-4 animate-fade-in">
                  <div className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle size={16} /> بيانات التنفيذ الفعلي على الأرض
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">نوع المشروع الفعلي</label>
                    <MicInput value={executedProjectType} onValueChange={setExecutedProjectType} placeholder="نوع المشروع بعد التنفيذ" />
                    {caseData?.projectType && caseData?.projectType !== executedProjectType && (
                      <p className="text-[11px] text-gray-500 mt-1">النوع المبدئي: {caseData.projectType}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">قيمة المشروع الفعلية (ج.م)</label>
                      <MicInput isNumeric value={executedProjectValue} onValueChange={setExecutedProjectValue} placeholder="0" />
                      {caseData?.projectValue && (
                        <p className="text-[11px] text-gray-500 mt-1">المبدئي: {formatNumber(caseData.projectValue)} ج.م</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">قيمة القسط الفعلي (ج.م)</label>
                      <MicInput isNumeric value={executedInstallmentAmount} onValueChange={setExecutedInstallmentAmount} placeholder="0" />
                      {caseData?.installmentAmount && (
                        <p className="text-[11px] text-gray-500 mt-1">المبدئي: {formatNumber(caseData.installmentAmount)} ج.م</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">تاريخ التنفيذ الفعلي</label>
                    <input 
                      type="date" 
                      value={executionDate} 
                      onChange={e => setExecutionDate(e.target.value)} 
                      className="w-full rounded-md border border-gray-300 p-2 text-sm focus:border-[#002f6c] focus:ring-1 focus:ring-[#002f6c] outline-none font-sans"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">ملاحظات مسؤول القرية بعد التنفيذ</label>
                    <MicInput value={executionNotes} onValueChange={setExecutionNotes} placeholder="أي ملاحظات إضافية حول التنفيذ..." />
                  </div>
                </div>
              )}

              {status === 'cancelled' && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-3 animate-fade-in">
                  <label className="block text-xs font-semibold text-rose-800 mb-1">سبب إلغاء أو عدم تنفيذ المشروع</label>
                  <MicInput value={executionNotes} onValueChange={setExecutionNotes} placeholder="اكتب سبب عدم التنفيذ..." />
                </div>
              )}
            </div>

            <div className="p-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between gap-2 shrink-0">
              <div>
                {onRequestTransfer && caseData && (
                  <button
                    type="button"
                    onClick={() => onRequestTransfer(caseData)}
                    className="px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors flex items-center gap-1.5"
                    title="نقل الحالة إلى كنيسة أخرى في نفس الزيارة"
                  >
                    <ArrowRightLeft size={15} />
                    <span>نقل لكنيسة</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button onClick={onClose} className="px-5 py-2 rounded-md text-sm font-medium text-gray-600 hover:bg-gray-200 transition-colors">إلغاء</button>
                <button onClick={handleSave} className="px-6 py-2 rounded-md text-sm font-medium text-white bg-[#002f6c] hover:bg-[#001f4c] transition-colors shadow-sm">
                  حفظ وتحديث الحالة
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // --- EXCEL IMPORT MODAL ---
    function ExcelImportModal({ visitData, onApplyUpdates, onClose }) {
      const [fileName, setFileName] = useState('');
      const [matchedItems, setMatchedItems] = useState([]);
      const [unmatchedRows, setUnmatchedRows] = useState([]);
      const [selectedIds, setSelectedIds] = useState({});
      const [executionDate, setExecutionDate] = useState(new Date().toISOString().split('T')[0]);
      const [isProcessing, setIsProcessing] = useState(false);

      const existingCases = [];
      (visitData.churches || []).forEach(ch => {
        (ch.servantsGroups || []).forEach(sg => {
          (sg.cases || []).forEach(c => {
            existingCases.push({
              caseObj: c,
              churchId: ch.id,
              groupId: sg.id,
              churchName: ch.churchName || '',
              regionName: ch.regionName || '',
              villageName: ch.villageName || '',
              servantsNames: sg.servantsNames || ''
            });
          });
        });
      });

      const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setFileName(file.name);
        setIsProcessing(true);

        const reader = new FileReader();
        reader.onload = (evt) => {
          try {
            const bstr = evt.target.result;
            const wb = XLSX.read(bstr, { type: 'binary' });
            const wsName = wb.SheetNames[0];
            const ws = wb.Sheets[wsName];
            const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

            const matches = [];
            const unmatched = [];
            const initialSelected = {};

            rows.forEach((row, idx) => {
              const rowName = row['اسم الحالة'] || row['الحالة'] || row['الاسم'] || row['اسم_الحالة'] || '';
              if (!rowName || String(rowName).includes('الإجمالي') || String(rowName).includes('اجمالي')) {
                return;
              }

              const normRowName = normalizeArabicText(rowName);
              const rowChurch = normalizeArabicText(row['اسم الكنيسة'] || row['الكنيسة'] || '');
              const newProjectType = String(row['نوع المشروع المنفذ'] || row['نوع المشروع'] || row['المشروع'] || '').trim();
              const newProjectVal = parseArabicNumeric(row['القيمة المنفذة'] || row['القيمة الفعلية'] || row['قيمة المشروع المنفذ'] || row['قيمة المشروع'] || row['القيمة'] || row['المبلغ']) || 0;
              const newInstallmentVal = parseArabicNumeric(row['القسط المنفذ'] || row['القسط الفعلي'] || row['قيمة القسط المنفذ'] || row['قيمة القسط'] || row['القسط']) || 0;
              const newNotes = String(row['ملاحظات التنفيذ'] || row['ملاحظات'] || '').trim();

              let found = existingCases.find(ec => {
                const ecName = normalizeArabicText(ec.caseObj.name);
                if (ecName === normRowName) {
                  if (rowChurch && normalizeArabicText(ec.churchName)) {
                    return normalizeArabicText(ec.churchName).includes(rowChurch) || rowChurch.includes(normalizeArabicText(ec.churchName));
                  }
                  return true;
                }
                return false;
              });

              if (!found) {
                found = existingCases.find(ec => {
                  const ecName = normalizeArabicText(ec.caseObj.name);
                  return (ecName.length > 5 && normRowName.length > 5 && (ecName.includes(normRowName) || normRowName.includes(ecName)));
                });
              }

              if (found) {
                const effectiveVal = newProjectVal > 0 ? newProjectVal : (found.caseObj.executedProjectValue || found.caseObj.projectValue);
                const effectiveInst = newInstallmentVal > 0 ? newInstallmentVal : (found.caseObj.executedInstallmentAmount || found.caseObj.installmentAmount);
                const effectiveType = newProjectType || found.caseObj.executedProjectType || found.caseObj.projectType;

                const hasValueChanged = effectiveVal !== found.caseObj.projectValue;
                const hasInstChanged = effectiveInst !== found.caseObj.installmentAmount;
                const hasTypeChanged = effectiveType !== found.caseObj.projectType;

                const matchObj = {
                  rowIdx: idx,
                  existing: found,
                  excelData: {
                    name: rowName,
                    projectType: effectiveType,
                    projectValue: effectiveVal,
                    installmentAmount: effectiveInst,
                    notes: newNotes || found.caseObj.notes || ''
                  },
                  hasChanges: hasValueChanged || hasInstChanged || hasTypeChanged
                };

                matches.push(matchObj);
                initialSelected[found.caseObj.id] = true;
              } else {
                unmatched.push({
                  rowIdx: idx,
                  name: rowName,
                  church: row['اسم الكنيسة'] || '',
                  projectType: newProjectType,
                  projectValue: newProjectVal,
                  installmentAmount: newInstallmentVal,
                  notes: newNotes
                });
              }
            });

            setMatchedItems(matches);
            setUnmatchedRows(unmatched);
            setSelectedIds(initialSelected);
          } catch (err) {
            console.error("Excel parse error:", err);
            alert('حدث خطأ أثناء قراءة ملف الإكسيل. يرجى التأكد من صيغة الملف.');
          } finally {
            setIsProcessing(false);
          }
        };
        reader.readAsBinaryString(file);
      };

      const toggleSelectAll = () => {
        const allSelected = matchedItems.every(m => selectedIds[m.existing.caseObj.id]);
        const next = {};
        matchedItems.forEach(m => {
          next[m.existing.caseObj.id] = !allSelected;
        });
        setSelectedIds(next);
      };

      const handleApply = () => {
        const selectedMatches = matchedItems.filter(m => selectedIds[m.existing.caseObj.id]);
        if (selectedMatches.length === 0) {
          alert('برجاء تحديد حالة واحدة على الأقل لتحديثها.');
          return;
        }

        onApplyUpdates(selectedMatches, executionDate);
        onClose();
      };

      return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl overflow-hidden border border-gray-100 flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-gray-100 bg-[#002f6c] text-white flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Upload size={20} className="text-[#d4af37]" />
                  استيراد ومطابقة كشف التنفيذ الفعلي من الإكسيل
                </h3>
                <p className="text-xs text-blue-200 mt-0.5">مطابقة الحالات آلياً وتحديث القيم وتحويلها إلى مشاريع منفذة</p>
              </div>
              <button onClick={onClose} className="text-white/80 hover:text-white p-1"><X size={20} /></button>
            </div>

            <div className="p-5 space-y-5 overflow-y-auto flex-1">
              {!matchedItems.length && !unmatchedRows.length && (
                <div className="border-2 border-dashed border-[#002f6c]/30 hover:border-[#002f6c] rounded-xl p-8 text-center bg-blue-50/30 transition-colors">
                  <FileSpreadsheet size={48} className="mx-auto text-[#002f6c] mb-3 opacity-80" />
                  <p className="text-gray-700 font-bold mb-1">اختر ملف الإكسيل المُعدل من مسؤول القرية</p>
                  <p className="text-gray-500 text-xs mb-4">يدعم ملفات (.xlsx, .xls) التي تم تصديرها من التطبيق سابقاً بعد تعديلها</p>
                  <label className="inline-flex items-center gap-2 bg-[#002f6c] hover:bg-[#001f4c] text-white px-5 py-2.5 rounded-lg cursor-pointer font-medium text-sm transition-colors shadow-sm">
                    <Upload size={18} />
                    <span>اختيار ملف الإكسيل</span>
                    <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              )}

              {isProcessing && (
                <div className="text-center py-10">
                  <div className="w-8 h-8 border-4 border-[#002f6c] border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                  <p className="text-gray-600 font-medium text-sm">جاري قراءة ومطابقة بيانات الإكسيل...</p>
                </div>
              )}

              {(matchedItems.length > 0 || unmatchedRows.length > 0) && (
                <div className="space-y-4 animate-fade-in">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-gray-50 p-4 rounded-xl border border-gray-200">
                    <div className="flex flex-wrap items-center gap-2">
                      <FileSpreadsheet size={20} className="text-[#002f6c]" />
                      <span className="font-bold text-gray-800 text-sm">{fileName}</span>
                      <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-0.5 rounded-full">
                        تم مطابقة {matchedItems.length} حالة
                      </span>
                      {unmatchedRows.length > 0 && (
                        <span className="bg-amber-100 text-amber-800 text-xs font-bold px-2.5 py-0.5 rounded-full">
                          {unmatchedRows.length} غير متطابقة
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <div className="flex items-center gap-1.5 text-xs text-gray-600">
                        <span>تاريخ التنفيذ:</span>
                        <input 
                          type="date" 
                          value={executionDate} 
                          onChange={e => setExecutionDate(e.target.value)} 
                          className="border border-gray-300 rounded px-2 py-1 text-xs font-sans outline-none focus:border-[#002f6c]"
                        />
                      </div>
                      <label className="text-xs text-[#002f6c] hover:underline cursor-pointer flex items-center gap-1">
                        <input type="file" accept=".xlsx,.xls" onChange={handleFileUpload} className="hidden" />
                        تغيير الملف
                      </label>
                    </div>
                  </div>

                  <div className="border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                    <div className="bg-gray-100 px-4 py-2.5 border-b border-gray-200 flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <input 
                          type="checkbox" 
                          id="selectAllMatches"
                          checked={matchedItems.length > 0 && matchedItems.every(m => selectedIds[m.existing.caseObj.id])} 
                          onChange={toggleSelectAll} 
                          className="w-4 h-4 text-[#002f6c] rounded"
                        />
                        <label htmlFor="selectAllMatches" className="text-xs font-bold text-gray-700 cursor-pointer">
                          تحديد كل الحالات المتطابقة ({matchedItems.length})
                        </label>
                      </div>
                      <span className="text-xs text-gray-500">
                        المحدد للتحديث: {Object.values(selectedIds).filter(Boolean).length}
                      </span>
                    </div>

                    <div className="max-h-72 overflow-y-auto">
                      <table className="w-full text-xs text-right">
                        <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 uppercase sticky top-0">
                          <tr>
                            <th className="p-2.5 w-10 text-center">اختيار</th>
                            <th className="p-2.5">اسم الحالة</th>
                            <th className="p-2.5">الكنيسة</th>
                            <th className="p-2.5">نوع المشروع</th>
                            <th className="p-2.5 text-center">القيمة (المبدئي ⬅️ الفعلي)</th>
                            <th className="p-2.5 text-center">القسط (المبدئي ⬅️ الفعلي)</th>
                            <th className="p-2.5 text-center">الحالة الناتجة</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {matchedItems.map((m) => {
                            const isSelected = !!selectedIds[m.existing.caseObj.id];
                            const oldVal = m.existing.caseObj.projectValue;
                            const newVal = m.excelData.projectValue;
                            const valChanged = newVal !== oldVal;

                            const oldInst = m.existing.caseObj.installmentAmount;
                            const newInst = m.excelData.installmentAmount;
                            const instChanged = newInst !== oldInst;

                            const oldType = m.existing.caseObj.projectType;
                            const newType = m.excelData.projectType;
                            const typeChanged = newType !== oldType;

                            return (
                              <tr key={m.existing.caseObj.id} className={`hover:bg-blue-50/40 transition-colors ${isSelected ? 'bg-blue-50/20' : 'opacity-60'}`}>
                                <td className="p-2.5 text-center">
                                  <input 
                                    type="checkbox" 
                                    checked={isSelected} 
                                    onChange={() => setSelectedIds(p => ({ ...p, [m.existing.caseObj.id]: !p[m.existing.caseObj.id] }))} 
                                    className="w-4 h-4 text-[#002f6c] rounded"
                                  />
                                </td>
                                <td className="p-2.5 font-bold text-gray-900">{m.existing.caseObj.name}</td>
                                <td className="p-2.5 text-gray-600">{m.existing.churchName}</td>
                                <td className="p-2.5">
                                  {typeChanged ? (
                                    <span className="text-amber-800 font-medium">
                                      <span className="line-through text-gray-400 ml-1">{oldType}</span>
                                      <span>{newType}</span>
                                    </span>
                                  ) : (
                                    <span className="text-gray-700">{oldType}</span>
                                  )}
                                </td>
                                <td className="p-2.5 text-center font-sans">
                                  {valChanged ? (
                                    <div className="flex items-center justify-center gap-1 font-bold text-emerald-700">
                                      <span className="line-through text-gray-400 text-[10px]">{formatNumber(oldVal)}</span>
                                      <span>⬅️</span>
                                      <span>{formatNumber(newVal)} ج.م</span>
                                    </div>
                                  ) : (
                                    <span className="text-gray-700">{formatNumber(oldVal)} ج.م</span>
                                  )}
                                </td>
                                <td className="p-2.5 text-center font-sans">
                                  {instChanged ? (
                                    <div className="flex items-center justify-center gap-1 font-bold text-emerald-700">
                                      <span className="line-through text-gray-400 text-[10px]">{formatNumber(oldInst)}</span>
                                      <span>⬅️</span>
                                      <span>{formatNumber(newInst)} ج.م</span>
                                    </div>
                                  ) : (
                                    <span className="text-gray-700">{formatNumber(oldInst)} ج.م</span>
                                  )}
                                </td>
                                <td className="p-2.5 text-center">
                                  <StatusBadge status="executed" />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {unmatchedRows.length > 0 && (
                    <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
                      <div className="font-bold flex items-center gap-1 mb-1">
                        <AlertTriangle size={14} /> تنبيه: يوجد {unmatchedRows.length} صفوف في الإكسيل لم يتم العثور على اسم مطابق لها في هذه الزيارة (سيتم تجاهلها):
                      </div>
                      <div className="text-gray-600 max-h-20 overflow-y-auto">
                        {unmatchedRows.map((u, i) => (
                          <span key={i} className="inline-block bg-white px-2 py-0.5 rounded border border-amber-200 mr-1 mb-1">
                            {u.name} {u.church ? `(${u.church})` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-between items-center shrink-0">
              <button onClick={onClose} className="px-5 py-2 rounded-md text-sm font-medium text-gray-600 hover:bg-gray-200 transition-colors">إلغاء</button>
              
              {(matchedItems.length > 0) && (
                <button 
                  onClick={handleApply} 
                  disabled={Object.values(selectedIds).filter(Boolean).length === 0}
                  className="px-6 py-2.5 rounded-md text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-md flex items-center gap-2"
                >
                  <CheckCircle size={18} />
                  <span>تطبيق التحديثات وتحويل ({Object.values(selectedIds).filter(Boolean).length}) حالة إلى "مشروع منفذ"</span>
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    // --- CASE MODAL ---
    function CaseModal({ caseData, onSave, onClose, onRequestTransfer = null }) {
      const [formData, setFormData] = useState(caseData || {
        id: uuidv4(), name: '', projectType: '', projectValue: '', installmentAmount: '', notes: '',
        status: 'initial', executedProjectType: '', executedProjectValue: '', executedInstallmentAmount: '',
        executionDate: new Date().toISOString().split('T')[0], executionNotes: ''
      });

      const handleSave = () => {
        if (!formData.name) { alert('برجاء إدخال اسم الحالة'); return; }
        onSave({
          ...formData,
          status: formData.status || 'initial',
          projectValue: parseArabicNumeric(formData.projectValue) || 0,
          installmentAmount: parseArabicNumeric(formData.installmentAmount) || 0,
          executedProjectValue: parseArabicNumeric(formData.executedProjectValue) || parseArabicNumeric(formData.projectValue) || 0,
          executedInstallmentAmount: parseArabicNumeric(formData.executedInstallmentAmount) || parseArabicNumeric(formData.installmentAmount) || 0,
          executedProjectType: formData.executedProjectType ? String(formData.executedProjectType).trim() : formData.projectType,
          executionNotes: formData.executionNotes ? String(formData.executionNotes).trim() : ''
        });
      };

      return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border border-gray-100 flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-gray-100 bg-[#002f6c] text-white flex justify-between items-center shrink-0">
              <h3 className="font-bold text-lg">{caseData ? 'تعديل الحالة' : 'إضافة حالة جديدة'}</h3>
              <button onClick={onClose} className="text-white/80 hover:text-white p-1"><X size={20} /></button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              {/* Status Selector */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">حالة المشروع</label>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFormData({ ...formData, status: key })}
                      className={`flex items-center justify-center gap-1.5 p-2 rounded-lg border text-xs font-bold transition-all ${
                        (formData.status || 'initial') === key
                          ? 'border-[#002f6c] bg-blue-50 text-[#002f6c] ring-2 ring-[#002f6c]/20'
                          : 'border-gray-200 hover:bg-gray-50 text-gray-600'
                      }`}
                    >
                      <span>{cfg.icon}</span>
                      <span>{cfg.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">اسم الحالة *</label>
                <MicInput value={formData.name} onValueChange={(v) => setFormData({...formData, name: v})} placeholder="الاسم ثلاثي" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">نوع المشروع المبدئي</label>
                <MicInput value={formData.projectType} onValueChange={(v) => setFormData({...formData, projectType: v})} placeholder="مثل: بقالة، ملابس..." />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">قيمة المشروع (ج.م)</label>
                  <MicInput isNumeric value={formData.projectValue} onValueChange={(v) => setFormData({...formData, projectValue: v})} placeholder="0" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">قيمة القسط (ج.م)</label>
                  <MicInput isNumeric value={formData.installmentAmount} onValueChange={(v) => setFormData({...formData, installmentAmount: v})} placeholder="0" />
                </div>
              </div>

              {/* Executed Extra Fields */}
              {formData.status === 'executed' && (
                <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5 space-y-3 animate-fade-in">
                  <div className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                    <CheckCircle size={14} /> بيانات التنفيذ الفعلي (إذا اختلفت عن المبدئي)
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">نوع المشروع الفعلي</label>
                    <MicInput value={formData.executedProjectType || formData.projectType} onValueChange={(v) => setFormData({...formData, executedProjectType: v})} placeholder="النوع الفعلي المنفذ" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">القيمة الفعلية (ج.م)</label>
                      <MicInput isNumeric value={formData.executedProjectValue ?? formData.projectValue} onValueChange={(v) => setFormData({...formData, executedProjectValue: v})} placeholder="0" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">القسط الفعلي (ج.م)</label>
                      <MicInput isNumeric value={formData.executedInstallmentAmount ?? formData.installmentAmount} onValueChange={(v) => setFormData({...formData, executedInstallmentAmount: v})} placeholder="0" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">تاريخ التنفيذ</label>
                    <input type="date" value={formData.executionDate || new Date().toISOString().split('T')[0]} onChange={e => setFormData({...formData, executionDate: e.target.value})} className="w-full border border-gray-300 rounded p-1.5 text-xs font-sans outline-none" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">ملاحظات التنفيذ</label>
                    <MicInput value={formData.executionNotes} onValueChange={(v) => setFormData({...formData, executionNotes: v})} placeholder="ملاحظات بعد التنفيذ..." />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ملاحظات عامة (اختياري)</label>
                <MicInput value={formData.notes} onValueChange={(v) => setFormData({...formData, notes: v})} placeholder="أي ملاحظات إضافية" />
              </div>
            </div>
            <div className="p-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between gap-2 shrink-0">
              <div>
                {caseData && onRequestTransfer && (
                  <button
                    type="button"
                    onClick={() => onRequestTransfer(caseData)}
                    className="px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors flex items-center gap-1.5"
                    title="نقل الحالة إلى كنيسة أخرى في نفس الزيارة"
                  >
                    <ArrowRightLeft size={15} />
                    <span>نقل لكنيسة</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button onClick={onClose} className="px-5 py-2 rounded-md text-sm font-medium text-gray-600 hover:bg-gray-200 transition-colors">إلغاء</button>
                <button onClick={handleSave} className="px-5 py-2 rounded-md text-sm font-medium text-white bg-[#002f6c] hover:bg-[#001f4c] transition-colors shadow-sm">حفظ الحالة</button>
              </div>
            </div>
          </div>
        </div>
      );
    }

        // --- EDIT CHURCH MODAL ---
    function EditChurchModal({ churchInfo, onSave, onClose, existingRegions = [], existingVillages = [] }) {
      const [name, setName] = useState(churchInfo.churchName || '');
      const [region, setRegion] = useState(churchInfo.regionName || '');
      const [village, setVillage] = useState(churchInfo.villageName || '');

      const handleSave = () => {
        if (!name.trim()) { alert('\u0628\u0631\u062c\u0627\u0621 \u0625\u062f\u062e\u0627\u0644 \u0627\u0633\u0645 \u0627\u0644\u0643\u0646\u064a\u0633\u0629'); return; }
        onSave(churchInfo.churchId, name.trim(), region.trim(), village.trim());
      };

      return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" onClick={onClose}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-100" onClick={e => e.stopPropagation()}>
            <div className="p-4 border-b border-gray-100 bg-[#002f6c] text-white flex justify-between items-center">
              <h3 className="font-bold text-base flex items-center gap-2">
                <span>{'\u26ea'}</span>
                <span>{'\u062a\u0639\u062f\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0643\u0646\u064a\u0633\u0629'}</span>
              </h3>
              <button type="button" onClick={onClose} className="text-white/80 hover:text-white p-1">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4 text-right">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">{'\u0627\u0633\u0645 \u0627\u0644\u0643\u0646\u064a\u0633\u0629 *'}</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder={'\u0645\u062b\u0644\u0627\u064b: \u0643\u0646\u064a\u0633\u0629 \u0627\u0644\u0645\u0644\u0627\u0643 \u0645\u064a\u062e\u0627\u0626\u064a\u0644'}
                  className="w-full text-sm border border-gray-200 rounded-lg p-2.5 outline-none focus:border-[#002f6c] focus:ring-1 focus:ring-[#002f6c]"
                  autoFocus
                />
              </div>
              <div>
                <SmartAutocompleteInput
                  label={'\u0627\u0644\u0645\u0646\u0637\u0642\u0629 (\u0627\u0644\u0645\u0631\u0643\u0632)'}
                  value={region}
                  onChange={setRegion}
                  options={existingRegions}
                  placeholder={'\u0627\u062e\u062a\u0631 \u0623\u0648 \u0627\u0643\u062a\u0628 \u0627\u0644\u0645\u0631\u0643\u0632 (\u0645\u062b\u0644\u0627\u064b: \u0623\u0628\u0648 \u0642\u0631\u0642\u0627\u0635\u060c \u0645\u0637\u0627\u064a...)'}
                />
              </div>
              <div>
                <SmartAutocompleteInput
                  label={'\u0627\u0644\u0642\u0631\u064a\u0629 / \u0627\u0644\u0639\u0646\u0648\u0627\u0646'}
                  value={village}
                  onChange={setVillage}
                  options={existingVillages}
                  placeholder={'\u0627\u062e\u062a\u0631 \u0623\u0648 \u0627\u0643\u062a\u0628 \u0627\u0644\u0642\u0631\u064a\u0629 (\u0645\u062b\u0644\u0627\u064b: \u0623\u0628\u0648 \u0642\u0631\u0642\u0627\u0635 \u0627\u0644\u0628\u0644\u062f\u060c \u062e\u0631\u0641\u0627\u0646...)'}
                />
              </div>
            </div>
            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs sm:text-sm font-medium text-gray-600 hover:bg-gray-200 rounded-lg transition-colors"
              >
                {'\u0625\u0644\u063a\u0627\u0621'}
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-5 py-2 text-xs sm:text-sm font-bold bg-[#002f6c] text-white hover:bg-[#001f4c] rounded-lg shadow-sm transition-colors"
              >
                {'\u062d\u0641\u0638 \u0627\u0644\u062a\u0639\u062f\u064a\u0644\u0627\u062a'}
              </button>
            </div>
          </div>
        </div>
      );
    }


    // --- ADD CHURCH MODAL ---
    function AddChurchModal({ defaultRegion = '', onSave, onClose, existingRegions = [], existingVillages = [] }) {
      const [region, setRegion] = useState(defaultRegion || '');
      const [village, setVillage] = useState('');
      const [name, setName] = useState('');

      const handleSave = () => {
        const cleanRegion = (region || '').trim();
        const cleanVillage = (village || '').trim();
        const cleanName = (name || '').trim();

        if (!cleanRegion && !cleanVillage && !cleanName) {
          alert('برجاء إدخال اسم الكنيسة أو القرية على الأقل.');
          return;
        }

        const canonicalReg = typeof normalizeRegionName === 'function' ? normalizeRegionName(cleanRegion || cleanVillage) : (cleanRegion || 'منطقة عامة');
        const finalChurchName = cleanName || cleanVillage || 'كنيسة عامة';
        const finalVillageName = cleanVillage || cleanName || finalChurchName;

        onSave({
          regionName: canonicalReg,
          villageName: finalVillageName,
          churchName: finalChurchName
        });
      };

      return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" onClick={onClose}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-100" onClick={e => e.stopPropagation()}>
            <div className="p-4 border-b border-gray-100 bg-[#002f6c] text-white flex justify-between items-center">
              <h3 className="font-bold text-base flex items-center gap-2">
                <span className="text-lg">⛪</span>
                <span>{defaultRegion ? `إضافة كنيسة بمركز (${defaultRegion})` : 'إضافة كنيسة / قرية جديدة'}</span>
              </h3>
              <button type="button" onClick={onClose} className="text-white/80 hover:text-white p-1">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4 text-right">
              <div>
                <SmartAutocompleteInput
                  label="المركز / المنطقة التابع لها:"
                  value={region}
                  onChange={setRegion}
                  options={existingRegions.length > 0 ? existingRegions : ['أبو قرقاص', 'مطاي', 'بني مزار', 'سمالوط', 'مغاغة', 'دير مواس', 'ملوي', 'المنيا']}
                  placeholder="مثلاً: مطاي، أبو قرقاص..."
                  autoFocus={!defaultRegion}
                />
              </div>
              <div>
                <SmartAutocompleteInput
                  label="اسم القرية / البلد:"
                  value={village}
                  onChange={setVillage}
                  options={existingVillages}
                  placeholder="مثلاً: قطوشة، أبو قرقاص البلد، الفكرية..."
                  autoFocus={Boolean(defaultRegion)}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">اسم الكنيسة:</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="مثلاً: كنيسة رئيس الملائكة ميخائيل"
                  className="w-full text-sm border border-gray-200 rounded-lg p-2.5 outline-none focus:border-[#002f6c] focus:ring-1 focus:ring-[#002f6c]"
                />
              </div>
            </div>
            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs sm:text-sm font-medium text-gray-600 hover:bg-gray-200 rounded-lg transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-5 py-2 text-xs sm:text-sm font-bold bg-[#002f6c] text-white hover:bg-[#001f4c] rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
              >
                <Plus size={16} />
                <span>حفظ وإضافة الكنيسة</span>
              </button>
            </div>
          </div>
        </div>
      );
    }


    // --- TRANSFER CASE(S) MODAL (SINGLE OR BULK WITHIN SAME VISIT) ---
    function TransferCaseModal({ visit, initialCaseIds = [], onConfirmTransfer, onClose }) {
      const allVisitCases = React.useMemo(() => {
        const list = [];
        (visit?.churches || []).forEach(ch => {
          (ch.servantsGroups || []).forEach(sg => {
            (sg.cases || []).forEach(c => {
              list.push({
                id: c.id,
                name: c.caseName || c.name || 'حالة بدون اسم',
                projectType: c.executedProjectType || c.projectType || '',
                churchId: ch.id,
                churchName: ch.churchName || 'كنيسة غير محددة',
                regionName: ch.regionName || '',
                villageName: ch.villageName || '',
                groupId: sg.id,
                servantsNames: sg.servantsNames || ''
              });
            });
          });
        });
        return list;
      }, [visit]);

      const existingRegions = React.useMemo(() => {
        const s = new Set();
        (visit?.churches || []).forEach(ch => {
          if (ch.regionName && ch.regionName !== 'منطقة غير محددة') s.add(ch.regionName);
        });
        return Array.from(s).sort((a, b) => a.localeCompare(b, 'ar'));
      }, [visit]);

      const existingVillages = React.useMemo(() => {
        const s = new Set();
        (visit?.churches || []).forEach(ch => {
          if (ch.villageName) s.add(ch.villageName);
        });
        return Array.from(s).sort((a, b) => a.localeCompare(b, 'ar'));
      }, [visit]);

      const [selectedIds, setSelectedIds] = useState(() => new Set(initialCaseIds));
      const [showExtraPicker, setShowExtraPicker] = useState(false);
      const [extraSearch, setExtraSearch] = useState('');
      const [isSaving, setIsSaving] = useState(false);

      const selectedItems = React.useMemo(
        () => allVisitCases.filter(item => selectedIds.has(item.id)),
        [allVisitCases, selectedIds]
      );

      const sourceChurchIds = React.useMemo(
        () => new Set(selectedItems.map(i => i.churchId)),
        [selectedItems]
      );

      const availableTargetChurches = React.useMemo(() => {
        const churches = visit?.churches || [];
        if (sourceChurchIds.size === 1) {
          const onlySrcId = Array.from(sourceChurchIds)[0];
          return churches.filter(ch => ch.id !== onlySrcId);
        }
        return churches;
      }, [visit, sourceChurchIds]);

      const [mode, setMode] = useState(() => (availableTargetChurches.length > 0 ? 'existing' : 'new_church'));
      const [targetChurchId, setTargetChurchId] = useState(() => availableTargetChurches[0]?.id || '');
      const [servantMode, setServantMode] = useState('keep_original'); // 'keep_original' | 'visit_group' | 'new_group'
      const [targetGroupId, setTargetGroupId] = useState('');
      const [newServantsNames, setNewServantsNames] = useState('');

      const [newChurchName, setNewChurchName] = useState('');
      const [newRegionName, setNewRegionName] = useState(() => selectedItems[0]?.regionName || '');
      const [newVillageName, setNewVillageName] = useState('');

      const allVisitGroups = React.useMemo(() => {
        const list = [];
        (visit?.churches || []).forEach(ch => {
          (ch.servantsGroups || []).forEach((sg, idx) => {
            const cleanName = (sg.servantsNames || '').trim();
            list.push({
              id: sg.id,
              churchId: ch.id,
              churchName: ch.churchName || 'كنيسة',
              regionName: ch.regionName || '',
              servantsNames: cleanName,
              casesCount: (sg.cases || []).length,
              label: `${cleanName ? `خدام: ${cleanName}` : `مجموعة بدون اسم (${formatNumber(idx + 1)})`} — ${ch.churchName || 'كنيسة'} (${formatNumber((sg.cases || []).length)} حالة)`
            });
          });
        });
        return list.sort((a, b) => {
          const aIsTarget = mode === 'existing' && a.churchId === targetChurchId ? 0 : 1;
          const bIsTarget = mode === 'existing' && b.churchId === targetChurchId ? 0 : 1;
          if (aIsTarget !== bIsTarget) return aIsTarget - bIsTarget;
          return a.label.localeCompare(b.label, 'ar');
        });
      }, [visit, mode, targetChurchId]);

      const originalServantPreview = React.useMemo(() => {
        const names = Array.from(new Set(selectedItems.map(i => (i.servantsNames || '').trim() || 'بدون اسم خادم')));
        return names.join(' ، ');
      }, [selectedItems]);

      React.useEffect(() => {
        if (mode === 'existing') {
          const valid = availableTargetChurches.some(ch => ch.id === targetChurchId);
          if (!valid) {
            const first = availableTargetChurches[0];
            setTargetChurchId(first?.id || '');
          }
        }
      }, [availableTargetChurches, mode, targetChurchId]);

      React.useEffect(() => {
        if (servantMode === 'visit_group' && allVisitGroups.length > 0) {
          const exists = allVisitGroups.some(g => g.id === targetGroupId);
          if (!exists) {
            setTargetGroupId(allVisitGroups[0].id);
          }
        }
      }, [servantMode, allVisitGroups, targetGroupId]);

      const handleChangeTargetChurch = (chId) => {
        setTargetChurchId(chId);
      };

      const toggleCaseSelection = (caseId) => {
        setSelectedIds(prev => {
          const next = new Set(prev);
          if (next.has(caseId)) next.delete(caseId);
          else next.add(caseId);
          return next;
        });
      };

      const orderedPickableCases = React.useMemo(() => {
        const q = extraSearch.trim().toLowerCase();
        const filtered = allVisitCases.filter(item => {
          if (!q) return true;
          return (
            item.name.toLowerCase().includes(q) ||
            item.churchName.toLowerCase().includes(q) ||
            item.projectType.toLowerCase().includes(q)
          );
        });
        return filtered.sort((a, b) => {
          const aSame = sourceChurchIds.has(a.churchId) ? 0 : 1;
          const bSame = sourceChurchIds.has(b.churchId) ? 0 : 1;
          if (aSame !== bSame) return aSame - bSame;
          return a.churchName.localeCompare(b.churchName, 'ar');
        });
      }, [allVisitCases, extraSearch, sourceChurchIds]);

      const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        if (selectedIds.size === 0 || isSaving) return;

        let targetConfig = null;
        if (mode === 'existing') {
          if (!targetChurchId) {
            alert('برجاء اختيار الكنيسة المستهدفة.');
            return;
          }
          targetConfig = {
            mode: 'existing',
            targetChurchId,
            servantMode,
            targetGroupId: servantMode === 'visit_group' ? targetGroupId : '',
            newServantsNames: servantMode === 'new_group' ? newServantsNames.trim() : ''
          };
        } else {
          if (!newChurchName.trim()) {
            alert('برجاء إدخال اسم الكنيسة الجديدة.');
            return;
          }
          targetConfig = {
            mode: 'new_church',
            churchName: newChurchName.trim(),
            regionName: newRegionName.trim(),
            villageName: newVillageName.trim(),
            servantMode,
            targetGroupId: servantMode === 'visit_group' ? targetGroupId : '',
            newServantsNames: servantMode === 'new_group' ? newServantsNames.trim() : ''
          };
        }

        setIsSaving(true);
        try {
          const res = await onConfirmTransfer(Array.from(selectedIds), targetConfig);
          if (res !== false) {
            onClose();
          }
        } finally {
          setIsSaving(false);
        }
      };

      const canSubmit = selectedIds.size > 0 && (
        (mode === 'existing' && !!targetChurchId) ||
        (mode === 'new_church' && !!newChurchName.trim())
      );

      return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 z-[60] animate-fade-in" onClick={onClose}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[92vh] overflow-hidden border border-gray-200 flex flex-col text-right" onClick={e => e.stopPropagation()}>
            <div className="p-4 border-b border-gray-100 bg-gradient-to-l from-indigo-800 to-[#002f6c] text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/15 rounded-xl">
                  <ArrowRightLeft size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base sm:text-lg">نقل حالات إلى كنيسة أخرى</h3>
                  <p className="text-[11px] sm:text-xs text-blue-100">
                    زيارة: {visit?.location || visit?.date || 'الحالية'} — يتم نقل الحالة بجميع بياناتها وأقساطها تلقائياً
                  </p>
                </div>
              </div>
              <button type="button" onClick={onClose} className="text-white/80 hover:text-white p-1 rounded-lg">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 text-xs sm:text-sm">
                {/* Selected Cases Summary */}
                <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-indigo-950 text-xs sm:text-sm">
                      الحالات المحددة للنقل ({formatNumber(selectedItems.length)})
                    </span>
                    {allVisitCases.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setShowExtraPicker(p => !p)}
                        className="text-xs font-bold text-indigo-700 hover:text-indigo-900 bg-white border border-indigo-300 px-2.5 py-1 rounded-lg shadow-2xs transition-colors"
                      >
                        {showExtraPicker ? 'إخفاء قائمة الحالات ▲' : '➕ إضافة أو تعديل الحالات معها'}
                      </button>
                    )}
                  </div>

                  {selectedItems.length === 0 ? (
                    <div className="text-rose-700 text-xs font-bold py-1">
                      لم يتم تحديد أي حالة بعد. اختر حالة واحدة على الأقل من القائمة أدناه.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                      {selectedItems.map(item => (
                        <span
                          key={item.id}
                          className="inline-flex items-center gap-1.5 bg-white border border-indigo-200 text-gray-800 px-2.5 py-1 rounded-lg text-xs font-bold shadow-2xs"
                        >
                          <span>{item.name}</span>
                          <span className="text-[10px] font-normal text-gray-500">({item.churchName})</span>
                          {selectedItems.length > 1 && (
                            <button
                              type="button"
                              onClick={() => toggleCaseSelection(item.id)}
                              className="text-gray-400 hover:text-rose-600 mr-0.5"
                              title="إزالة من النقل"
                            >
                              <X size={12} />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  )}

                  {showExtraPicker && (
                    <div className="mt-2 pt-2 border-t border-indigo-200 space-y-2 animate-fade-in">
                      <input
                        type="text"
                        value={extraSearch}
                        onChange={e => setExtraSearch(e.target.value)}
                        placeholder="ابحث باسم الحالة أو الكنيسة لإضافتها مع النقل..."
                        className="w-full text-xs border border-indigo-200 bg-white rounded-lg px-3 py-1.5 outline-none focus:border-indigo-500"
                      />
                      <div className="max-h-40 overflow-y-auto bg-white border border-indigo-100 rounded-lg divide-y divide-gray-100">
                        {orderedPickableCases.map(item => {
                          const checked = selectedIds.has(item.id);
                          return (
                            <label
                              key={item.id}
                              className={`flex items-center justify-between gap-2 px-3 py-2 cursor-pointer text-xs hover:bg-indigo-50/50 ${checked ? 'bg-indigo-50/70 font-bold' : ''}`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleCaseSelection(item.id)}
                                  className="rounded border-gray-300 text-indigo-700 focus:ring-indigo-500"
                                />
                                <span className="truncate text-gray-900">{item.name}</span>
                                {item.projectType && (
                                  <span className="text-[10px] text-gray-500 truncate">({item.projectType})</span>
                                )}
                              </div>
                              <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded shrink-0">
                                {item.churchName}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Mode Selector */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-2">اختر الوجهة داخل نفس الزيارة:</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={availableTargetChurches.length === 0}
                      onClick={() => setMode('existing')}
                      className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                        mode === 'existing'
                          ? 'bg-[#002f6c] text-white border-[#002f6c] shadow-sm'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100 disabled:opacity-45 disabled:cursor-not-allowed'
                      }`}
                    >
                      <span>⛪</span>
                      <span>كنيسة موجودة ({formatNumber(availableTargetChurches.length)})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('new_church')}
                      className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                        mode === 'new_church'
                          ? 'bg-[#002f6c] text-white border-[#002f6c] shadow-sm'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <span>➕</span>
                      <span>كنيسة جديدة في الزيارة</span>
                    </button>
                  </div>
                </div>

                {/* Existing Church Target */}
                {mode === 'existing' && (
                  <div className="space-y-3 bg-gray-50 border border-gray-200 rounded-xl p-3.5">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1.5">الكنيسة المستهدفة *</label>
                      <select
                        value={targetChurchId}
                        onChange={e => handleChangeTargetChurch(e.target.value)}
                        className="w-full rounded-xl border border-gray-300 bg-white p-2.5 text-xs sm:text-sm font-bold text-gray-900 outline-none focus:border-[#002f6c]"
                      >
                        {availableTargetChurches.map(ch => (
                          <option key={ch.id} value={ch.id}>
                            {ch.churchName || 'كنيسة'} — {ch.regionName || 'منطقة غير محددة'}{ch.villageName ? ` (${ch.villageName})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* New Church Target */}
                {mode === 'new_church' && (
                  <div className="space-y-3 bg-blue-50/50 border border-blue-200 rounded-xl p-3.5">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">اسم الكنيسة الجديدة *</label>
                      <input
                        type="text"
                        required
                        value={newChurchName}
                        onChange={e => setNewChurchName(e.target.value)}
                        placeholder="مثلاً: كنيسة السيدة العذراء"
                        className="w-full rounded-xl border border-gray-300 bg-white p-2.5 text-xs sm:text-sm font-bold outline-none focus:border-[#002f6c]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <SmartAutocompleteInput
                          label="المنطقة / المركز"
                          value={newRegionName}
                          onChange={setNewRegionName}
                          options={existingRegions}
                          placeholder="اختر أو اكتب المركز..."
                        />
                      </div>
                      <div>
                        <SmartAutocompleteInput
                          label="القرية (اختياري)"
                          value={newVillageName}
                          onChange={setNewVillageName}
                          options={existingVillages}
                          placeholder="اسم القرية إن وجد..."
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Servants Group Assignment (Default: Keep Original Servant, or Pick from All Visit Groups, or Type New) */}
                <div className="space-y-2.5 bg-amber-50/50 border border-amber-200 rounded-xl p-3.5">
                  <label className="block text-xs font-bold text-amber-950">
                    مجموعة الخدام المسؤولة في الكنيسة المستهدفة:
                  </label>
                  <div className="space-y-2 text-xs">
                    <label className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${servantMode === 'keep_original' ? 'bg-white border-[#002f6c] ring-1 ring-[#002f6c]/20' : 'bg-white/60 border-gray-200 hover:bg-white'}`}>
                      <input
                        type="radio"
                        name="transferServantMode"
                        checked={servantMode === 'keep_original'}
                        onChange={() => setServantMode('keep_original')}
                        className="mt-0.5 text-[#002f6c]"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-gray-900">الاحتفاظ بنفس اسم الخادم الأصلي (افتراضي)</div>
                        <div className="text-[11px] text-indigo-800 mt-0.5 truncate">
                          الخادم: {originalServantPreview || 'بدون اسم خادم'}
                        </div>
                      </div>
                    </label>

                    {allVisitGroups.length > 0 && (
                      <label className={`flex flex-col gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors ${servantMode === 'visit_group' ? 'bg-white border-[#002f6c] ring-1 ring-[#002f6c]/20' : 'bg-white/60 border-gray-200 hover:bg-white'}`}>
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="transferServantMode"
                            checked={servantMode === 'visit_group'}
                            onChange={() => setServantMode('visit_group')}
                            className="text-[#002f6c]"
                          />
                          <span className="font-bold text-gray-900">
                            تغيير المجموعة (اختيار من جميع مجاميع النزلة: {formatNumber(allVisitGroups.length)})
                          </span>
                        </div>
                        {servantMode === 'visit_group' && (
                          <select
                            value={targetGroupId}
                            onChange={e => setTargetGroupId(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white p-2 text-xs font-medium text-gray-900 outline-none focus:border-[#002f6c]"
                          >
                            {allVisitGroups.map(g => (
                              <option key={g.id} value={g.id}>
                                {mode === 'existing' && g.churchId === targetChurchId ? `★ [في الكنيسة المستهدفة] ${g.label}` : g.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </label>
                    )}

                    <label className={`flex flex-col gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors ${servantMode === 'new_group' ? 'bg-white border-[#002f6c] ring-1 ring-[#002f6c]/20' : 'bg-white/60 border-gray-200 hover:bg-white'}`}>
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="transferServantMode"
                          checked={servantMode === 'new_group'}
                          onChange={() => setServantMode('new_group')}
                          className="text-[#002f6c]"
                        />
                        <span className="font-bold text-gray-900">كتابة اسم خادم / مجموعة جديدة</span>
                      </div>
                      {servantMode === 'new_group' && (
                        <input
                          type="text"
                          value={newServantsNames}
                          onChange={e => setNewServantsNames(e.target.value)}
                          placeholder="مثال: أ. مينا، أ. مارينا..."
                          className="w-full rounded-lg border border-gray-300 bg-white p-2 text-xs outline-none focus:border-[#002f6c]"
                        />
                      )}
                    </label>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSaving}
                  className="px-4 py-2 text-xs sm:text-sm font-medium text-gray-600 hover:bg-gray-200 rounded-xl transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={!canSubmit || isSaving}
                  className="px-5 py-2 text-xs sm:text-sm font-bold bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white rounded-xl shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <ArrowRightLeft size={16} />
                  <span>{isSaving ? 'جاري النقل...' : `تأكيد نقل (${formatNumber(selectedIds.size)}) حالة`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      );
    }


    // --- ADD REGION / CENTER MODAL ---
    function AddRegionModal({ onSave, onClose, existingRegions = [] }) {
      const [region, setRegion] = useState('');
      const [visitNumber, setVisitNumber] = useState('');

      const handleSave = () => {
        const cleanRegion = (region || '').trim();
        if (!cleanRegion) {
          alert('برجاء كتابة أو اختيار اسم المركز (مثلاً: أبو قرقاص، مطاي...)');
          return;
        }

        const canonicalReg = typeof normalizeRegionName === 'function' ? normalizeRegionName(cleanRegion) : cleanRegion;
        const vNumStr = (visitNumber || '').trim();

        onSave({
          regionName: canonicalReg,
          visitNumber: vNumStr
        });
      };

      return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" onClick={onClose}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-100" onClick={e => e.stopPropagation()}>
            <div className="p-4 border-b border-gray-100 bg-[#002f6c] text-white flex justify-between items-center">
              <h3 className="font-bold text-base flex items-center gap-2">
                <span className="text-lg">🏛️</span>
                <span>إضافة مركز / منطقة جديدة</span>
              </h3>
              <button type="button" onClick={onClose} className="text-white/80 hover:text-white p-1">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4 text-right">
              <div>
                <SmartAutocompleteInput
                  label="اسم المركز / المنطقة *:"
                  value={region}
                  onChange={setRegion}
                  options={existingRegions.length > 0 ? existingRegions : ['أبو قرقاص', 'مطاي', 'بني مزار', 'سمالوط', 'مغاغة', 'دير مواس', 'ملوي', 'المنيا', 'العدوة']}
                  placeholder="اختر أو اكتب اسم المركز (مثلاً: مطاي، أبو قرقاص...)"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-purple-900 mb-1 flex items-center justify-between">
                  <span>🔢 رقم الزيارة لهذا المركز:</span>
                  <span className="text-[11px] font-normal text-gray-500">(اختياري - مثلاً: 1 أو 2 أو 3)</span>
                </label>
                <input
                  type="text"
                  value={visitNumber}
                  onChange={e => setVisitNumber(e.target.value)}
                  placeholder="مثلاً: 3"
                  className="w-full text-sm border-2 border-purple-200 rounded-lg p-2.5 outline-none focus:border-purple-600 font-bold"
                />
              </div>
              <p className="text-xs text-gray-500 bg-gray-50 p-2.5 rounded-lg border border-gray-200">
                💡 سيتم إنشاء قسم مخصص لهذا المركز لتتمكن من إضافة كنائسه وقراه وقوائم خدامه بسهولة.
              </p>
            </div>
            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs sm:text-sm font-medium text-gray-600 hover:bg-gray-200 rounded-lg transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-5 py-2 text-xs sm:text-sm font-bold bg-[#002f6c] text-white hover:bg-[#001f4c] rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
              >
                <Plus size={16} />
                <span>حفظ وإضافة المركز</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    // --- SERVANTS GROUP VIEW ---
    function ServantsGroupView({
      group,
      churchId,
      onUpdateGroup,
      onDeleteGroup,
      serialMap,
      onEditCase,
      onDeleteCase,
      onExecuteCase,
      onTransferCase = null,
      isSelectionMode = false,
      selectedCaseIds = null,
      onToggleSelectCase = null,
      onToggleSelectGroup = null
    }) {
      const [isAddingCase, setIsAddingCase] = useState(false);
      const groupCases = group.cases || [];
      const allGroupSelected = isSelectionMode && groupCases.length > 0 && selectedCaseIds && groupCases.every(c => selectedCaseIds.has(c.id));

      const handleSaveCase = (newCase) => {
        onUpdateGroup(churchId, { ...group, cases: [...(group.cases || []), newCase] });
        setIsAddingCase(false);
      };

      return (
        <div className="bg-gray-50 border border-gray-200 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-gray-200 bg-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex-1 w-full max-w-md">
              <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1">أسماء الخدام المسؤولين</label>
              <MicInput value={group.servantsNames || ''} onValueChange={(v) => onUpdateGroup(churchId, {...group, servantsNames: v})} placeholder="أدخل أسماء الخدام" className="bg-white" disabled={isReadOnly} />
            </div>
            {!isReadOnly && <button onClick={() => { if(confirm('هل تريد حذف مجموعة الخدام وحالاتهم؟')) onDeleteGroup(churchId, group.id); }} className="text-red-500 hover:text-red-700 text-sm font-medium p-2">
              حذف المجموعة
            </button>}
          </div>
          
          <div className="p-0 overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#002f6c] text-white">
                <tr>
                  {isSelectionMode && (
                    <th className="px-2 py-3 text-center w-10">
                      <input
                        type="checkbox"
                        checked={allGroupSelected}
                        onChange={() => onToggleSelectGroup && onToggleSelectGroup(groupCases.map(c => c.id), !allGroupSelected)}
                        className="rounded border-white/60 text-indigo-600 focus:ring-0 cursor-pointer"
                        title="تحديد كل حالات هذه المجموعة"
                      />
                    </th>
                  )}
                  <th className="px-3 py-3 font-medium w-14 text-center"># (كنيسة)</th>
                  <th className="px-4 py-3 font-medium min-w-[140px]">اسم الحالة</th>
                  <th className="px-3 py-3 font-medium text-center w-28">حالة المشروع</th>
                  <th className="px-3 py-3 font-medium">نوع المشروع</th>
                  <th className="px-3 py-3 font-medium text-center">القيمة (ج.م)</th>
                  <th className="px-3 py-3 font-medium text-center">القسط (ج.م)</th>
                  <th className="px-4 py-3 font-medium">ملاحظات</th>
                  <th className="px-3 py-3 font-medium text-center w-32">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {(group.cases || []).length === 0 && (
                  <tr><td colSpan={isSelectionMode ? 9 : 8} className="px-4 py-8 text-center text-gray-500">لا توجد حالات مسجلة لهذه المجموعة.</td></tr>
                )}
                {(group.cases || []).map((c) => {
                  const isExec = c.status === 'executed';
                  const hasValDiff = isExec && c.executedProjectValue && c.executedProjectValue !== c.projectValue;
                  const hasInstDiff = isExec && c.executedInstallmentAmount && c.executedInstallmentAmount !== c.installmentAmount;
                  const hasTypeDiff = isExec && c.executedProjectType && c.executedProjectType !== c.projectType;
                  const isChecked = isSelectionMode && selectedCaseIds && selectedCaseIds.has(c.id);

                  return (
                    <tr key={c.id} className={isChecked ? "bg-indigo-50/80 transition-colors" : "hover:bg-blue-50/50 transition-colors"}>
                      {isSelectionMode && (
                        <td className="px-2 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={!!isChecked}
                            onChange={() => onToggleSelectCase && onToggleSelectCase(c.id)}
                            className="rounded border-gray-300 text-indigo-700 focus:ring-indigo-500 cursor-pointer w-4 h-4"
                          />
                        </td>
                      )}
                      <td className="px-3 py-3 text-center font-bold text-gray-500 font-sans">{formatNumber(serialMap[c.id])}</td>
                      <td className="px-4 py-3 font-medium text-gray-900">
                        <div>{c.name}</div>
                        {isExec && c.executionDate && (
                          <div className="text-[10px] text-emerald-700 font-sans mt-0.5">منفذ في: {c.executionDate}</div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <StatusBadge status={c.status || 'initial'} onClick={!isReadOnly ? () => onExecuteCase(c, churchId, group.id) : null} />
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
                          <span className="text-[#002f6c] font-semibold">{formatNumber(c.executedProjectValue || c.projectValue)}</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center font-sans">
                        {hasInstDiff ? (
                          <div>
                            <span className="font-bold text-emerald-700">{formatNumber(c.executedInstallmentAmount)}</span>
                            <span className="block text-[11px] text-gray-400 line-through">{formatNumber(c.installmentAmount)}</span>
                          </div>
                        ) : (
                          <span className="text-green-700 font-semibold">{formatNumber(c.executedInstallmentAmount || c.installmentAmount)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs">
                        <div>{c.notes || '-'}</div>
                        {c.executionNotes && (
                          <div className="text-[11px] text-emerald-800 bg-emerald-50 rounded p-1 mt-1 border border-emerald-100">
                            <strong>ملاحظات التنفيذ:</strong> {c.executionNotes}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {!isReadOnly && (
                            <button 
                              onClick={() => onExecuteCase(c, churchId, group.id)} 
                              className={`p-1.5 rounded transition-colors text-xs font-medium flex items-center gap-1 ${
                                isExec 
                                  ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200' 
                                  : 'text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-300'
                              }`} 
                              title={isExec ? "تعديل بيانات التنفيذ" : "تأكيد التنفيذ"}
                            >
                              <Zap size={14} />
                              <span className="hidden sm:inline">{isExec ? 'المنفذ' : 'تأكيد'}</span>
                            </button>
                          )}
                          {!isReadOnly && <button onClick={() => onEditCase(c, churchId, group.id)} className="text-blue-600 hover:text-blue-800 p-1" title="تعديل"><Edit2 size={16}/></button>}
                          {!isReadOnly && onTransferCase && <button onClick={() => onTransferCase(c)} className="text-indigo-600 hover:text-indigo-800 p-1" title="نقل لكنيسة أخرى"><ArrowRightLeft size={16}/></button>}
                          {!isReadOnly && <button onClick={() => onDeleteCase(c.id, churchId, group.id)} className="text-red-500 hover:text-red-700 p-1" title="حذف"><Trash2 size={16}/></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          
          <div className="p-3 border-t border-gray-200 bg-white">
            {!isReadOnly && <button onClick={() => setIsAddingCase(true)} className="flex items-center gap-1.5 text-sm font-medium text-[#002f6c] hover:text-[#004a8f] px-2 py-1 rounded">
              <Plus size={16} /> إضافة حالة جديدة
            </button>}
          </div>
          
          {isAddingCase && <CaseModal onSave={handleSaveCase} onClose={() => setIsAddingCase(false)} />}
        </div>
      );
    }

    // --- PAGE 1: ACTIVE VISIT ENTRY ---