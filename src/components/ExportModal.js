            function ExportModal({ visit, onClose }) {
      const [scope, setScope] = useState('full');
      const [template, setTemplate] = useState('servants');
      const [selectedRegion, setSelectedRegion] = useState('');
      const [selectedChurchId, setSelectedChurchId] = useState('');
      const [includeCancelled, setIncludeCancelled] = useState(false);
      const [blockedPrintUrl, setBlockedPrintUrl] = useState(null);
      const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

      const uniqueRegions = [...new Set((visit?.churches || []).map(ch => ch.regionName).filter(Boolean))];
      // Store unique church objects to show name + region (and village if any)
      const churchOptions = (visit?.churches || []).filter(ch => ch.churchName).map(ch => ({
          id: ch.id,
          churchName: ch.churchName,
          regionName: ch.regionName,
          villageName: ch.villageName
      }));

      useEffect(() => {
         if (scope === 'region' && !selectedRegion && uniqueRegions.length > 0) setSelectedRegion(uniqueRegions[0]);
         if (scope === 'church' && !selectedChurchId && churchOptions.length > 0) setSelectedChurchId(churchOptions[0].id);
      }, [scope]);

      const handleExport = async (format = 'excel') => {
         const churchData = churchOptions.find(c => c.id === selectedChurchId);
         const opts = {
             scope,
             template,
             targetRegion: scope === 'region' ? selectedRegion : '',
             targetChurchId: scope === 'church' ? selectedChurchId : '',
             targetChurchObj: churchData,
             includeCancelled
         };
         if (format === 'pdf_download') {
             setIsDownloadingPdf(true);
             try {
                 const res = await handleExportPdfDownload(visit, opts);
                 if (res && res.blocked && res.blobUrl) {
                     setBlockedPrintUrl(res.blobUrl);
                     return;
                 }
                 if (res && res.ok) onClose();
             } finally {
                 setIsDownloadingPdf(false);
             }
         } else if (format === 'pdf_print') {
             const res = handleExportPdfPrint(visit, opts);
             if (res && res.blocked && res.blobUrl) {
                 setBlockedPrintUrl(res.blobUrl);
                 return;
             }
             if (res && res.ok) onClose();
         } else {
             handleExportExcel(visit, opts);
             onClose();
         }
      };

      return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-fade-in">
           <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
              <div className="bg-[#002f6c] p-4 text-white flex justify-between items-center shrink-0">
                 <h3 className="font-bold text-lg flex items-center gap-2"><Download size={20} className="text-[#d4af37]" /> تصدير وطباعة الكشوف</h3>
                 <button onClick={onClose} className="text-white/80 hover:text-white transition-colors"><X size={24} /></button>
              </div>
              <div className="p-4 sm:p-5 overflow-y-auto flex-1">
                 <p className="text-gray-600 mb-3 text-sm">اختر شكل الكشف ونطاق البيانات لزيارة <strong className="text-[#002f6c]">{visit.location || 'بدون اسم'}</strong>:</p>

                 {/* Template Selector */}
                 <div className="mb-4 bg-blue-50/50 border border-blue-200 rounded-xl p-3 space-y-2">
                    <div className="text-xs font-bold text-[#002f6c]">شكل الكشف والأعمدة:</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                       <label className={`flex flex-col gap-0.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${template === 'servants' ? 'border-[#002f6c] bg-white ring-2 ring-[#002f6c]/15' : 'border-gray-200 bg-white/60 hover:bg-white'}`}>
                          <div className="flex items-center gap-2">
                             <input type="radio" name="exportTemplate" value="servants" checked={template === 'servants'} onChange={() => setTemplate('servants')} className="text-[#002f6c]" />
                             <span className="font-bold text-xs text-gray-900">كشف مختصر للخدام</span>
                          </div>
                          <span className="text-[10px] text-gray-500 mr-5">الكنيسة والخادم في العنوان بالأعلى و٦ أعمدة واضحة بدون أعمدة فارغة</span>
                       </label>
                       <label className={`flex flex-col gap-0.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${template === 'full' ? 'border-[#002f6c] bg-white ring-2 ring-[#002f6c]/15' : 'border-gray-200 bg-white/60 hover:bg-white'}`}>
                          <div className="flex items-center gap-2">
                             <input type="radio" name="exportTemplate" value="full" checked={template === 'full'} onChange={() => setTemplate('full')} className="text-[#002f6c]" />
                             <span className="font-bold text-xs text-gray-900">كشف شامل (بعد التنفيذ)</span>
                          </div>
                          <span className="text-[10px] text-gray-500 mr-5">يشمل بيانات المبدئي والمنفذ الفعلي وتاريخ التنفيذ</span>
                       </label>
                    </div>
                 </div>
                 
                 <div className="space-y-3 mb-6">
                    <label className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${scope === 'full' ? 'border-[#002f6c] bg-blue-50/50' : 'border-gray-200 hover:bg-gray-50'}`}>
                       <input type="radio" name="exportScope" value="full" checked={scope === 'full'} onChange={() => setScope('full')} className="w-4 h-4 text-[#002f6c]" />
                       <span className="font-medium text-gray-800">تصدير الزيارة بالكامل</span>
                    </label>

                    <label className={`flex flex-col gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${scope === 'region' ? 'border-[#002f6c] bg-blue-50/50' : 'border-gray-200 hover:bg-gray-50'}`}>
                       <div className="flex items-center gap-3">
                          <input type="radio" name="exportScope" value="region" checked={scope === 'region'} onChange={() => setScope('region')} className="w-4 h-4 text-[#002f6c]" />
                          <span className="font-medium text-gray-800">تصدير حسب المنطقة</span>
                       </div>
                       {scope === 'region' && (
                          <div className="mr-7 mt-1">
                             <select value={selectedRegion} onChange={e => setSelectedRegion(e.target.value)} className="w-full border-gray-300 rounded-md shadow-sm focus:border-[#002f6c] focus:ring focus:ring-[#002f6c]/20 p-2 text-sm bg-white">
                                {uniqueRegions.map(r => <option key={r} value={r}>{r}</option>)}
                                {uniqueRegions.length === 0 && <option value="">لا توجد مناطق</option>}
                             </select>
                          </div>
                       )}
                    </label>

                    <label className={`flex flex-col gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${scope === 'church' ? 'border-[#002f6c] bg-blue-50/50' : 'border-gray-200 hover:bg-gray-50'}`}>
                       <div className="flex items-center gap-3">
                          <input type="radio" name="exportScope" value="church" checked={scope === 'church'} onChange={() => setScope('church')} className="w-4 h-4 text-[#002f6c]" />
                          <span className="font-medium text-gray-800">تصدير حسب الكنيسة</span>
                       </div>
                       {scope === 'church' && (
                          <div className="mr-7 mt-1">
                             <select value={selectedChurchId} onChange={e => setSelectedChurchId(e.target.value)} className="w-full border-gray-300 rounded-md shadow-sm focus:border-[#002f6c] focus:ring focus:ring-[#002f6c]/20 p-2 text-sm bg-white">
                                {churchOptions.map(c => (
                                    <option key={c.id} value={c.id}>
                                        {c.churchName} - {c.regionName} {c.villageName ? `(${c.villageName})` : ''}
                                    </option>
                                ))}
                                {churchOptions.length === 0 && <option value="">لا توجد كنائس</option>}
                             </select>
                          </div>
                       )}
                    </label>
                 </div>

                 <label className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors mb-4 ${includeCancelled ? 'border-rose-300 bg-rose-50/50' : 'border-gray-200 hover:bg-gray-50'}`}>
                    <input type="checkbox" checked={includeCancelled} onChange={(e) => setIncludeCancelled(e.target.checked)} className="w-4 h-4 rounded text-[#002f6c]" />
                    <div className="flex flex-col">
                       <span className="font-medium text-sm text-gray-800">تضمين الحالات الملغاة في الشيت</span>
                       <span className="text-[11px] text-gray-500">افتراضياً يتم تصدير المشاريع السارية والمنفذة فقط</span>
                    </div>
                 </label>

                 {blockedPrintUrl && (
                    <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-2">
                       <div className="font-bold">المتصفح منع فتح التبويب الجديد تلقائياً. اضغط على الرابط التالي لفتح صفحة الطباعة والحفظ:</div>
                       <a
                         href={blockedPrintUrl}
                         target="_blank"
                         rel="noopener noreferrer"
                         onClick={onClose}
                         className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#002f6c] text-white font-bold hover:bg-[#001f4c]"
                       >
                         <Printer size={14} /> <span>فتح الكشف للطباعة وحفظ PDF</span>
                       </a>
                    </div>
                 )}

                 <div className="flex flex-wrap gap-2 justify-end pt-3 border-t border-gray-100">
                    <button onClick={onClose} disabled={isDownloadingPdf} className="px-3.5 py-2 text-xs sm:text-sm text-gray-600 hover:bg-gray-100 rounded-lg font-medium transition-colors">إلغاء</button>
                    <button
                      onClick={() => handleExport('excel')}
                      disabled={isDownloadingPdf || (scope === 'region' && !selectedRegion) || (scope === 'church' && !selectedChurchId)}
                      className="px-3.5 py-2 bg-emerald-700 text-white hover:bg-emerald-800 rounded-lg text-xs sm:text-sm font-bold shadow transition-colors disabled:opacity-50 flex items-center gap-1.5"
                    >
                       <Download size={15} /> <span>تصدير إكسيل</span>
                    </button>
                    <button
                      onClick={() => handleExport('pdf_print')}
                      disabled={isDownloadingPdf || (scope === 'region' && !selectedRegion) || (scope === 'church' && !selectedChurchId)}
                      className="px-3.5 py-2 bg-slate-700 text-white hover:bg-slate-800 rounded-lg text-xs sm:text-sm font-bold shadow transition-colors disabled:opacity-50 flex items-center gap-1.5"
                      title="فتح صفحة معاينة والطباعة على ورق"
                    >
                       <Printer size={15} /> <span>طباعة</span>
                    </button>
                    <button
                      onClick={() => handleExport('pdf_download')}
                      disabled={isDownloadingPdf || (scope === 'region' && !selectedRegion) || (scope === 'church' && !selectedChurchId)}
                      className="px-4 py-2 bg-[#002f6c] text-white hover:bg-[#001f4c] rounded-lg text-xs sm:text-sm font-bold shadow transition-colors disabled:opacity-50 flex items-center gap-1.5"
                      title="تنزيل ملف PDF مباشرة بالاسم التلقائي"
                    >
                       <Download size={15} /> <span>{isDownloadingPdf ? 'جاري التجهيز...' : 'تنزيل PDF مباشر'}</span>
                    </button>
                 </div>
              </div>
           </div>
        </div>
      );
    }

    // --- GLOBAL UNIVERSAL SEARCH MODAL (OMNIBOX) ---