    function GlobalSearchModal({ isOpen, onClose, allVisits, onNavigateToCase, onQuickPay }) {
      const [searchQuery, setSearchQuery] = useState('');
      const [filterCategory, setFilterCategory] = useState('all'); // 'all' | 'beneficiary' | 'church' | 'notes'
      const inputRef = useRef(null);

      useEffect(() => {
        if (isOpen) {
          setSearchQuery('');
          setTimeout(() => {
            if (inputRef.current) inputRef.current.focus();
          }, 60);
        }
      }, [isOpen]);

      // Flatten all cases across all non-deleted visits
      const flattenedCases = React.useMemo(() => {
        const list = [];
        (allVisits || []).filter(v => !v.isDeleted).forEach(v => {
          (v.churches || []).forEach(ch => {
            (ch.servantsGroups || []).forEach(sg => {
              (sg.cases || []).forEach(c => {
                list.push({
                  visitId: v.id,
                  visitLocation: v.location || 'بدون اسم',
                  visitDate: v.date,
                  churchId: ch.id,
                  churchName: ch.churchName,
                  regionName: ch.regionName,
                  villageName: ch.villageName,
                  groupId: sg.id,
                  servantsNames: sg.servantsNames,
                  caseObj: c
                });
              });
            });
          });
        });
        return list;
      }, [allVisits]);

      const filteredResults = React.useMemo(() => {
        const q = normalizeArabicText(searchQuery);
        if (!q) return [];

        return flattenedCases.filter(item => {
          const c = item.caseObj;
          const normName = normalizeArabicText(c.name);
          const normNationalId = String(c.nationalId || '').trim();
          const normPhone = String(c.phone || '').trim();
          const normChurch = normalizeArabicText(item.churchName);
          const normRegion = normalizeArabicText(item.regionName);
          const normVillage = normalizeArabicText(item.villageName);
          const normServants = normalizeArabicText(item.servantsNames);
          const normProject = normalizeArabicText(c.executedProjectType || c.projectType);
          const normNotes = normalizeArabicText((c.notes || '') + ' ' + (c.executionNotes || ''));

          if (filterCategory === 'beneficiary') {
            return normName.includes(q) || normNationalId.includes(q) || normPhone.includes(q);
          }
          if (filterCategory === 'church') {
            return normChurch.includes(q) || normRegion.includes(q) || normVillage.includes(q);
          }
          if (filterCategory === 'notes') {
            return normNotes.includes(q) || normProject.includes(q);
          }

          return normName.includes(q) ||
                 normNationalId.includes(q) ||
                 normPhone.includes(q) ||
                 normChurch.includes(q) ||
                 normRegion.includes(q) ||
                 normVillage.includes(q) ||
                 normServants.includes(q) ||
                 normProject.includes(q) ||
                 normNotes.includes(q);
        }).slice(0, 30);
      }, [flattenedCases, searchQuery, filterCategory]);

      if (!isOpen) return null;

      return (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm p-3 sm:p-6 md:p-10 flex items-start justify-center animate-fade-in" onClick={onClose}>
          <div 
            className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-3xl overflow-hidden flex flex-col max-h-[85vh] mt-2 sm:mt-8"
            onClick={e => e.stopPropagation()}
          >
            {/* Header / Search Input */}
            <div className="p-3 sm:p-4 border-b border-gray-100 bg-slate-50/70 flex items-center gap-3">
              <div className="text-gray-400 pl-1">
                <Search size={22} className="text-[#002f6c]" />
              </div>
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="ابحث بالاسم، الرقم القومي، الهاتف، الكنيسة، القرية، أو نوع المشروع..."
                className="w-full bg-transparent text-sm sm:text-base text-gray-800 placeholder-gray-400 focus:outline-none font-medium"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="p-1 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-200 transition-colors"
                >
                  <X size={18} />
                </button>
              )}
              <div className="hidden sm:flex items-center gap-1 text-[11px] font-sans font-semibold text-gray-400 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-md">
                ESC
              </div>
            </div>

            {/* Filter Pills */}
            <div className="px-4 py-2 bg-gray-50 border-b border-gray-100 flex items-center gap-2 overflow-x-auto text-xs">
              <span className="text-gray-500 font-medium whitespace-nowrap">تصفية:</span>
              <button
                type="button"
                onClick={() => setFilterCategory('all')}
                className={`px-3 py-1 rounded-full font-bold transition-all whitespace-nowrap ${filterCategory === 'all' ? 'bg-[#002f6c] text-white shadow-sm' : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'}`}
              >
                الكل
              </button>
              <button
                type="button"
                onClick={() => setFilterCategory('beneficiary')}
                className={`px-3 py-1 rounded-full font-bold transition-all whitespace-nowrap ${filterCategory === 'beneficiary' ? 'bg-[#002f6c] text-white shadow-sm' : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'}`}
              >
                👤 المستفيدين
              </button>
              <button
                type="button"
                onClick={() => setFilterCategory('church')}
                className={`px-3 py-1 rounded-full font-bold transition-all whitespace-nowrap ${filterCategory === 'church' ? 'bg-[#002f6c] text-white shadow-sm' : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'}`}
              >
                ⛪ الكنائس والمناطق
              </button>
              <button
                type="button"
                onClick={() => setFilterCategory('notes')}
                className={`px-3 py-1 rounded-full font-bold transition-all whitespace-nowrap ${filterCategory === 'notes' ? 'bg-[#002f6c] text-white shadow-sm' : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'}`}
              >
                📝 المشاريع والملاحظات
              </button>
            </div>

            {/* Results Area */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 divide-y divide-gray-100 space-y-2">
              {!searchQuery.trim() ? (
                <div className="text-center py-12 text-gray-400 space-y-3">
                  <div className="text-4xl">🔍</div>
                  <div className="text-sm font-bold text-gray-700">البحث السريع الشامل (Universal Search)</div>
                  <p className="text-xs text-gray-400 max-w-md mx-auto">
                    اكتب أي جزء من اسم المستفيد، رقمه القومي، رقم هاتفه، أو اسم الكنيسة للوصول المباشر إلى أي حالة في قاعدة البيانات.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-2 text-[11px] text-gray-500">
                    <span className="bg-gray-100 px-2 py-1 rounded-md">💡 اضغط ESC للإغلاق</span>
                  </div>
                </div>
              ) : filteredResults.length === 0 ? (
                <div className="text-center py-12 text-gray-400 space-y-3">
                  <div className="text-3xl">🏜️</div>
                  <div className="text-sm font-bold text-gray-700">لم يتم العثور على أي نتائج مطابقة</div>
                  <p className="text-xs text-gray-400">
                    تأكد من كتابة الاسم أو الرقم بشكل صحيح، أو جرب اختيار تصفية "الكل".
                  </p>
                </div>
              ) : (
                filteredResults.map(item => {
                  const c = item.caseObj;
                  const totalAmt = parseFloat(c.executedProjectValue || c.projectValue) || 0;
                  const monthlyAmt = parseFloat(c.executedInstallmentAmount || c.installmentAmount) || 0;
                  const payments = c.payments || [];
                  const totalPaid = payments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
                  const remaining = Math.max(0, totalAmt - totalPaid);

                  return (
                    <div 
                      key={`${item.visitId}_${item.churchId}_${c.id}`}
                      className="pt-2 first:pt-0 bg-white hover:bg-blue-50/40 p-3 rounded-xl transition-colors border border-transparent hover:border-blue-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3"
                    >
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-gray-900">{c.name}</span>
                          <StatusBadge status={c.status || 'initial'} />
                          {c.nationalId && (
                            <span className="text-[11px] font-sans text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                              الرقم القومي: {c.nationalId}
                            </span>
                          )}
                          {c.phone && (
                            <span className="text-[11px] font-sans text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                              📞 {c.phone}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                          <span>⛪ {item.churchName}</span>
                          <span>•</span>
                          <span>🏛️ {item.regionName} {item.villageName ? `(${item.villageName})` : ''}</span>
                          <span>•</span>
                          <span>📅 زيارة: {item.visitDate}</span>
                          {c.projectType && (
                            <>
                              <span>•</span>
                              <span className="text-[#002f6c] font-medium">🏷️ {c.executedProjectType || c.projectType}</span>
                            </>
                          )}
                        </div>

                        {totalAmt > 0 && (
                          <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                            <span className="text-gray-600">القيمة: <strong className="font-sans text-[#002f6c]">{formatNumber(totalAmt)}</strong> ج.م</span>
                            <span className="text-emerald-700">المسدد: <strong className="font-sans">{formatNumber(totalPaid)}</strong> ج.م</span>
                            <span className="text-amber-800">المتبقي: <strong className="font-sans">{formatNumber(remaining)}</strong> ج.م</span>
                            {monthlyAmt > 0 && <span className="text-gray-500">القسط: <strong className="font-sans">{formatNumber(monthlyAmt)}</strong> ج.م</span>}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onQuickPay(item);
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-sm flex items-center gap-1"
                          title="تسجيل قسط / سداد"
                        >
                          <DollarSign size={13} />
                          <span>سداد قسط</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onNavigateToCase(item);
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 transition-all flex items-center gap-1"
                          title="عرض تفاصيل الزيارة والحالة"
                        >
                          <Eye size={13} />
                          <span>عرض</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Bar */}
            <div className="p-3 bg-gray-50 border-t border-gray-100 text-xs text-gray-500 flex justify-between items-center">
              <span>إجمالي الحالات: <strong className="font-sans">{formatNumber(flattenedCases.length)}</strong> حالة</span>
              {filteredResults.length > 0 && (
                <span className="text-[#002f6c] font-bold">تم العثور على {formatNumber(filteredResults.length)} نتيجة</span>
              )}
            </div>
          </div>
        </div>
      );
    }

