    // =========================================================================
    // --- COMPONENT: PROJECT DICTIONARY MANAGEMENT MODAL ---
    // =========================================================================
    function ProjectDictionaryModal({ allVisits, isOpen, onClose, onDictionaryUpdated }) {
      const [dictionary, setDictionary] = useState([]);
      const [newCategoryName, setNewCategoryName] = useState('');
      const [newAliasInputs, setNewAliasInputs] = useState({});
      const [searchFilter, setSearchFilter] = useState('');

      useEffect(() => {
        if (isOpen) {
          const dict = buildEffectiveProjectDictionary(allVisits);
          setDictionary(dict);
        }
      }, [isOpen, allVisits]);

      if (!isOpen) return null;

      const handleAddCategory = (e) => {
        e.preventDefault();
        const trimmed = newCategoryName.trim();
        if (!trimmed) return;

        const norm = normalizeArabicText(trimmed);
        const exists = dictionary.some(c => normalizeArabicText(c.name) === norm);
        if (exists) {
          alert('هذا المشروع مسجل بالفعل في القاموس!');
          return;
        }

        const updated = [
          { id: uuidv4(), name: trimmed, aliases: [] },
          ...dictionary
        ];
        setDictionary(updated);
        saveStoredProjectDictionary(updated);
        setNewCategoryName('');
        if (onDictionaryUpdated) onDictionaryUpdated(updated);
      };

      const handleRemoveCategory = (catId) => {
        const cat = dictionary.find(c => c.id === catId);
        if (!cat) return;

        if (confirm(`هل تريد حذف تصنيف "${cat.name}" من القاموس؟ (ستعود مسمياته كمشاريع فردية)`)) {
          const updated = dictionary.filter(c => c.id !== catId);
          setDictionary(updated);
          saveStoredProjectDictionary(updated);
          if (onDictionaryUpdated) onDictionaryUpdated(updated);
        }
      };

      const handleAddAlias = (catId) => {
        const inputVal = (newAliasInputs[catId] || '').trim();
        if (!inputVal) return;

        const normInput = normalizeArabicText(inputVal);
        const updated = dictionary.map(c => {
          if (c.id === catId) {
            const alreadyAlias = (c.aliases || []).some(a => normalizeArabicText(a) === normInput);
            if (alreadyAlias) return c;
            return {
              ...c,
              aliases: [...(c.aliases || []), inputVal]
            };
          }
          // Remove from other categories if present as alias or name
          return {
            ...c,
            aliases: (c.aliases || []).filter(a => normalizeArabicText(a) !== normInput)
          };
        });

        // Also if input was a standalone category, merge it in
        const filtered = updated.filter(c => c.id === catId || normalizeArabicText(c.name) !== normInput);

        setDictionary(filtered);
        saveStoredProjectDictionary(filtered);
        setNewAliasInputs(prev => ({ ...prev, [catId]: '' }));
        if (onDictionaryUpdated) onDictionaryUpdated(filtered);
      };

      const handleRemoveAlias = (catId, aliasToRemove) => {
        const updated = dictionary.map(c => {
          if (c.id === catId) {
            return {
              ...c,
              aliases: (c.aliases || []).filter(a => a !== aliasToRemove)
            };
          }
          return c;
        });
        setDictionary(updated);
        saveStoredProjectDictionary(updated);
        if (onDictionaryUpdated) onDictionaryUpdated(updated);
      };

      const filteredDictionary = dictionary.filter(cat => {
        if (!searchFilter.trim()) return true;
        const q = normalizeArabicText(searchFilter);
        return normalizeArabicText(cat.name).includes(q) ||
               (cat.aliases || []).some(a => normalizeArabicText(a).includes(q));
      });

      return (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center animate-fade-in" onClick={onClose}>
          <div 
            className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-[#002f6c] p-4 sm:p-5 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">📚</span>
                <div>
                  <h3 className="font-bold text-base sm:text-lg">قاموس وضبط مسميات المشاريع</h3>
                  <p className="text-xs text-blue-200 mt-0.5">
                    توحيد المسميات المتشابهة (مثل: خرفان، غنم، ماعز) لضمان دقة التحليلات والإحصائيات
                  </p>
                </div>
              </div>
              <button onClick={onClose} className="text-white/80 hover:text-white p-1 rounded-lg transition-colors">
                <X size={22} />
              </button>
            </div>

            {/* Quick Add Form + Search */}
            <div className="p-4 sm:p-5 bg-gray-50 border-b border-gray-200 space-y-3 shrink-0">
              <form onSubmit={handleAddCategory} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={e => setNewCategoryName(e.target.value)}
                  placeholder="اسم مشروع رئيسي جديد (مثال: تروسيكل، خرفان، بقالة...)"
                  className="flex-1 bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium outline-none focus:border-[#002f6c]"
                />
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold px-4 py-2 rounded-xl shadow-sm flex items-center justify-center gap-1.5 transition-all"
                >
                  <Plus size={16} />
                  <span>إضافة مشروع جديد</span>
                </button>
              </form>

              <div className="relative">
                <input
                  type="text"
                  value={searchFilter}
                  onChange={e => setSearchFilter(e.target.value)}
                  placeholder="بحث في أسماء ومرادفات المشاريع المسجلة..."
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs outline-none focus:border-[#002f6c]"
                />
              </div>
            </div>

            {/* Dictionary List */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5 flex-1 divide-y divide-gray-100">
              {filteredDictionary.length === 0 ? (
                <div className="py-12 text-center text-gray-400 text-xs sm:text-sm">
                  لا توجد مشاريع مطابقة.
                </div>
              ) : (
                filteredDictionary.map(cat => (
                  <div key={cat.id} className="pt-3.5 first:pt-0 space-y-2">
                    <div className="flex justify-between items-center gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-base">🏷️</span>
                        <span className="font-bold text-sm text-[#002f6c]">{cat.name}</span>
                        <span className="bg-blue-50 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-full font-sans">
                          {cat.aliases?.length ? `${cat.aliases.length} مرادفات` : 'اسم مباشر'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveCategory(cat.id)}
                        className="text-gray-400 hover:text-red-600 p-1 text-xs"
                        title="حذف هذا المشروع من القاموس"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    {/* Aliases Chips */}
                    <div className="flex flex-wrap items-center gap-1.5 pr-6">
                      <span className="text-[11px] text-gray-500 font-medium ml-1">يُحسب معه تلقائياً:</span>
                      {(!cat.aliases || cat.aliases.length === 0) ? (
                        <span className="text-[11px] text-gray-400 italic">لا توجد مرادفات إضافية</span>
                      ) : (
                        cat.aliases.map(alias => (
                          <span
                            key={alias}
                            className="bg-amber-50 text-amber-900 border border-amber-200/80 px-2 py-0.5 rounded-lg text-xs font-medium flex items-center gap-1 shadow-xs"
                          >
                            <span>{alias}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveAlias(cat.id, alias)}
                              className="text-amber-700 hover:text-red-700 ml-0.5 text-xs font-bold"
                              title="إزالة هذا المرادف"
                            >
                              ×
                            </button>
                          </span>
                        ))
                      )}
                    </div>

                    {/* Inline Add Alias Box */}
                    <div className="flex items-center gap-2 pr-6 pt-1 max-w-sm">
                      <input
                        type="text"
                        value={newAliasInputs[cat.id] || ''}
                        onChange={e => setNewAliasInputs({ ...newAliasInputs, [cat.id]: e.target.value })}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddAlias(cat.id); } }}
                        placeholder={`أضف مسمى بديل لـ "${cat.name}" (مثل: غنم، ماعز...)`}
                        className="flex-1 bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-xs outline-none focus:border-[#002f6c]"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddAlias(cat.id)}
                        className="bg-blue-50 text-[#002f6c] border border-blue-200 hover:bg-[#002f6c] hover:text-white px-2.5 py-1 rounded-lg text-xs font-bold transition-colors"
                      >
                        + دمج
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-3.5 bg-gray-50 border-t border-gray-200 flex justify-between items-center text-xs text-gray-500 shrink-0">
              <span>إجمالي المشاريع المضبوطة بالقاموس: <strong className="font-sans text-gray-800">{dictionary.length}</strong></span>
              <button
                type="button"
                onClick={onClose}
                className="bg-[#002f6c] hover:bg-[#001f4c] text-white font-bold px-4 py-1.5 rounded-xl transition-colors"
              >
                حفظ وإغلاق
              </button>
            </div>
          </div>
        </div>
      );
    }
