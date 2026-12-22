    function ArchivePage({ allVisits, onViewDetails, onEditVisit, onDeleteVisit, onEditVisitSchedule }) {
      if (allVisits.length === 0) {
        return (
          <div className="text-center py-20">
             <ListIcon size={48} className="mx-auto text-gray-300 mb-4" />
             <p className="text-gray-500 text-lg">لا توجد زيارات مسجلة في السجل.</p>
          </div>
        );
      }
      return (
        <div className="animate-fade-in">
          <h2 className="text-2xl font-bold text-[#002f6c] mb-6 flex items-center gap-2">
            <ListIcon size={24} className="text-[#d4af37]" /> سجل الزيارات والإحصائيات
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {allVisits.map(visit => {
               const churchesCount = (visit.churches||[]).length;
               const { totalCases: casesCount, cancelledCases: cancelledCount } = summarizeChurchesFinancials(visit.churches);
               return (
                 <div key={visit.id} onClick={() => onViewDetails(visit)} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 cursor-pointer hover:shadow-md hover:border-[#002f6c]/30 transition-all group">
                    <div className="flex justify-between items-start mb-3">
                       <h3 className="font-bold text-lg text-gray-900 group-hover:text-[#002f6c]">{visit.location || 'زيارة بدون اسم'}</h3>
                       <div className="flex items-center gap-2">
                           <div className="bg-gray-100 text-gray-500 text-xs px-2 py-1 rounded font-sans flex items-center gap-1"><Calendar size={12}/>{visit.date}</div>
                           {!isReadOnly && <button onClick={(e) => { e.stopPropagation(); if (onEditVisitSchedule) onEditVisitSchedule(visit); else onEditVisit(visit); }} className="text-amber-700 hover:text-amber-900 p-1.5 transition-colors bg-amber-50 hover:bg-amber-100 rounded-lg border border-amber-200" title="تعديل اسم وتاريخ النزلة وموعد أول قسط"><Edit2 size={14}/></button>}
                           {!isReadOnly && <button onClick={(e) => { e.stopPropagation(); onDeleteVisit(visit.id); }} className="text-gray-400 hover:text-red-600 p-1 transition-colors bg-gray-50 hover:bg-red-50 rounded" title="حذف الزيارة"><Trash2 size={16}/></button>}
                       </div>
                    </div>
                    <div className="flex gap-4 text-sm text-gray-600 mt-4 pt-4 border-t border-gray-50">
                       <div>كنائس: <span className="font-bold font-sans text-gray-900">{formatNumber(churchesCount)}</span></div>
                       <div>
                         حالات: <span className="font-bold font-sans text-gray-900">{formatNumber(casesCount)}</span>
                         {cancelledCount > 0 && (
                           <span className="text-xs font-bold text-rose-600 font-sans mr-1">(+ {formatNumber(cancelledCount)} ملغي)</span>
                         )}
                       </div>
                    </div>
                 </div>
               );
            })}
          </div>
        </div>
      );
    }


    // --- TRASH PAGE ---