    function TrashPage({ deletedVisits, onRestore, onPermanentDelete, onEmptyTrash }) {
      if (deletedVisits.length === 0) {
        return (
          <div className="text-center py-20">
             <Trash2 size={48} className="mx-auto text-gray-300 mb-4" />
             <p className="text-gray-500 text-lg">سلة المهملات فارغة.</p>
          </div>
        );
      }
      return (
        <div className="animate-fade-in">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <h2 className="text-2xl font-bold text-[#002f6c] flex items-center gap-2">
                <Trash2 size={24} className="text-red-500" /> سلة المهملات
              </h2>
              {!isReadOnly && <button onClick={onEmptyTrash} className="flex items-center gap-2 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 px-4 py-2 rounded-md font-medium text-sm transition-colors border border-red-200 shadow-sm">
                 <AlertTriangle size={16} /> تفريغ سلة المهملات بالكامل
              </button>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {deletedVisits.map(visit => {
               const churchesCount = (visit.churches||[]).length;
               const now = Date.now();
               const deletedAt = visit.deletedAt || now;
               const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
               const timePassed = now - deletedAt;
               const daysRemaining = Math.max(0, Math.ceil((THIRTY_DAYS - timePassed) / (1000 * 60 * 60 * 24)));

               return (
                 <div key={visit.id} className="bg-white rounded-xl shadow-sm border border-red-100 p-5 group relative overflow-hidden">
                    <div className="absolute top-0 right-0 left-0 h-1 bg-red-200"></div>
                    <div className="flex justify-between items-start mb-3">
                       <h3 className="font-bold text-lg text-gray-800 line-through opacity-70">{visit.location || 'زيارة بدون اسم'}</h3>
                       <div className="bg-red-50 text-red-600 text-xs px-2 py-1 rounded font-sans flex items-center gap-1 font-bold">
                           متبقي {formatNumber(daysRemaining)} يوم
                       </div>
                    </div>
                    <div className="text-sm text-gray-500 mb-4 flex items-center gap-1">
                        <Calendar size={14}/> تاريخ الزيارة: {visit.date}
                    </div>
                    <div className="flex gap-2 text-sm mt-4 pt-4 border-t border-gray-50 justify-end">
                       {!isReadOnly && <>
                       <button onClick={() => onRestore(visit.id)} className="flex items-center gap-1 bg-gray-50 hover:bg-green-50 text-gray-600 hover:text-green-700 px-3 py-1.5 rounded-md transition-colors border border-gray-200 hover:border-green-300 font-medium text-xs shadow-sm">
                           <RotateCcw size={14} /> استعادة
                       </button>
                       <button onClick={() => onPermanentDelete(visit.id)} className="flex items-center gap-1 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white px-3 py-1.5 rounded-md transition-colors font-medium text-xs shadow-sm">
                           <Trash2 size={14} /> حذف نهائي للأبد
                       </button>
                       </>}
                    </div>
                 </div>
               );
            })}
          </div>
        </div>
      );
    }
