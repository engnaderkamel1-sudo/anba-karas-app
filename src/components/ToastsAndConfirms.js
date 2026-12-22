    // --- GLOBAL TOAST & NOTIFICATION BUS ---
    const toastListeners = new Set();
    const confirmListeners = new Set();

    window.showToast = (message, type = 'info', duration = 3500) => {
      const id = Date.now() + Math.random().toString(36).substring(2, 7);
      toastListeners.forEach(fn => fn({ id, message, type, duration }));
    };
    window.notifySuccess = (msg) => window.showToast && window.showToast(msg, 'success');
    window.notifyError = (msg) => window.showToast && window.showToast(msg, 'error');
    window.notifyWarning = (msg) => window.showToast && window.showToast(msg, 'warning');
    window.notifyInfo = (msg) => window.showToast && window.showToast(msg, 'info');

    window.showConfirm = ({ title, message, confirmText = 'تأكيد', cancelText = 'إلغاء', isDangerous = false, onConfirm }) => {
      confirmListeners.forEach(fn => fn({ title, message, confirmText, cancelText, isDangerous, onConfirm }));
    };

    function ToastContainer() {
      const [toasts, setToasts] = useState([]);

      useEffect(() => {
        const handler = (newToast) => {
          setToasts(prev => [...prev, newToast]);
          setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== newToast.id));
          }, newToast.duration || 3500);
        };
        toastListeners.add(handler);
        return () => toastListeners.delete(handler);
      }, []);

      const removeToast = (id) => setToasts(prev => prev.filter(t => t.id !== id));

      if (toasts.length === 0) return null;

      return (
        <div className="fixed top-4 left-4 sm:left-6 z-[99999] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
          {toasts.map(t => {
            const isSuccess = t.type === 'success';
            const isError = t.type === 'error';
            const isWarning = t.type === 'warning';

            const bgClass = isSuccess 
              ? 'bg-emerald-800/95 border-emerald-400 text-white shadow-emerald-900/30' 
              : isError 
              ? 'bg-rose-800/95 border-rose-400 text-white shadow-rose-900/30' 
              : isWarning 
              ? 'bg-amber-800/95 border-amber-400 text-white shadow-amber-900/30' 
              : 'bg-[#002f6c]/95 border-blue-400 text-white shadow-blue-900/30';

            const icon = isSuccess ? '✅' : isError ? '❌' : isWarning ? '⚠️' : 'ℹ️';

            return (
              <div
                key={t.id}
                onClick={() => removeToast(t.id)}
                className={`pointer-events-auto rounded-2xl p-3.5 shadow-2xl border flex items-center gap-3 backdrop-blur-md transition-all duration-300 transform translate-y-0 opacity-100 cursor-pointer animate-fade-in ${bgClass}`}
              >
                <span className="text-xl shrink-0">{icon}</span>
                <div className="flex-1 text-xs font-bold leading-relaxed">{t.message}</div>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); removeToast(t.id); }}
                  className="text-white/60 hover:text-white text-xs p-1"
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      );
    }

    function ConfirmDialogModal() {
      const [dialog, setDialog] = useState(null);

      useEffect(() => {
        const handler = (cfg) => setDialog(cfg);
        confirmListeners.add(handler);
        return () => confirmListeners.delete(handler);
      }, []);

      if (!dialog) return null;

      const handleConfirm = () => {
        const cb = dialog.onConfirm;
        setDialog(null);
        if (cb) cb();
      };

      const handleCancel = () => {
        setDialog(null);
      };

      return (
        <div className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 text-right space-y-4">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 ${dialog.isDangerous ? 'bg-rose-100 text-rose-600' : 'bg-blue-100 text-[#002f6c]'}`}>
                {dialog.isDangerous ? '⚠️' : '❓'}
              </div>
              <h3 className="font-bold text-base text-gray-900">{dialog.title || 'تأكيد الإجراء'}</h3>
            </div>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{dialog.message}</p>
            <div className="flex justify-end gap-2.5 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
              >
                {dialog.cancelText || 'إلغاء'}
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className={`px-5 py-2 text-xs font-bold text-white rounded-xl shadow-sm transition-all ${
                  dialog.isDangerous 
                    ? 'bg-rose-600 hover:bg-rose-700' 
                    : 'bg-[#002f6c] hover:bg-[#001f4c]'
                }`}
              >
                {dialog.confirmText || 'تأكيد'}
              </button>
            </div>
          </div>
        </div>
      );
    }


    // --- SHARED EXPORT DATA COLLECTOR ---
    const collectVisitExportData = (visitData, options = {}) => {
      const { scope = 'full', targetRegion = '', targetChurchId = '', includeCancelled = false } = options;
      let targetChurches = visitData?.churches || [];
      if (scope === 'region') {
        targetChurches = targetChurches.filter(ch => ch.regionName === targetRegion);
      } else if (scope === 'church') {
        targetChurches = targetChurches.filter(ch => ch.id === targetChurchId);
      }

      const churchesData = [];
      let grandTotalProjects = 0;
      let grandTotalCancelled = 0;
      let grandTotalApprovedValue = 0;
      let grandTotalExecutedValue = 0;
      let grandTotalApprovedInstallments = 0;
      let grandTotalExecutedInstallments = 0;

      targetChurches.forEach(churchLoc => {
        let churchSerial = 1;
        let churchCasesCount = 0;
        let churchCancelledCount = 0;
        let churchApprovedVal = 0;
        let churchApprovedInst = 0;
        let churchExecutedVal = 0;
        let churchExecutedInst = 0;
        const groupsData = [];

        (churchLoc.servantsGroups || []).forEach(sg => {
          const rows = [];
          (sg.cases || []).forEach(c => {
            if (c.status === 'cancelled' && !includeCancelled) return;
            const isExec = c.status === 'executed';
            const statusLabel = STATUS_CONFIG[c.status || 'initial']?.label || 'موافقة مبدئية';
            const projectVal = parseArabicNumeric(c.projectValue) || 0;
            const execVal = isExec && c.executedProjectValue ? parseArabicNumeric(c.executedProjectValue) : (isExec ? projectVal : '');
            const instVal = parseArabicNumeric(c.installmentAmount) || 0;
            const execInstVal = isExec && c.executedInstallmentAmount ? parseArabicNumeric(c.executedInstallmentAmount) : (isExec ? instVal : '');
            const execType = isExec ? (c.executedProjectType || c.projectType) : '';
            const execDate = isExec ? (c.executionDate || '') : '';
            let fullNotes = c.notes || '';
            if (c.executionNotes) {
              fullNotes = fullNotes ? `${fullNotes} | ملاحظات التنفيذ: ${c.executionNotes}` : `ملاحظات التنفيذ: ${c.executionNotes}`;
            }

            rows.push({
              serial: churchSerial++,
              caseObj: c,
              name: c.caseName || c.name || '',
              statusLabel,
              projectType: c.projectType || '',
              execType,
              projectVal,
              execVal,
              instVal,
              execInstVal,
              execDate,
              fullNotes
            });

            if (c.status === 'cancelled') {
              churchCancelledCount++;
              grandTotalCancelled++;
            } else {
              churchCasesCount++;
              grandTotalProjects++;
              churchApprovedVal += projectVal;
              churchApprovedInst += instVal;
              grandTotalApprovedValue += projectVal;
              grandTotalApprovedInstallments += instVal;
              if (isExec && typeof execVal === 'number') {
                churchExecutedVal += execVal;
                grandTotalExecutedValue += execVal;
              }
              if (isExec && typeof execInstVal === 'number') {
                churchExecutedInst += execInstVal;
                grandTotalExecutedInstallments += execInstVal;
              }
            }
          });
          if (rows.length > 0) {
            groupsData.push({ group: sg, servantsNames: sg.servantsNames || '', rows });
          }
        });

        if (groupsData.length > 0) {
          churchesData.push({
            church: churchLoc,
            groups: groupsData,
            totals: {
              casesCount: churchCasesCount,
              cancelledCount: churchCancelledCount,
              approvedValue: churchApprovedVal,
              approvedInstallments: churchApprovedInst,
              executedValue: churchExecutedVal,
              executedInstallments: churchExecutedInst
            }
          });
        }
      });

      return {
        churchesData,
        grandTotals: {
          projects: grandTotalProjects,
          cancelled: grandTotalCancelled,
          approvedValue: grandTotalApprovedValue,
          executedValue: grandTotalExecutedValue,
          approvedInstallments: grandTotalApprovedInstallments,
          executedInstallments: grandTotalExecutedInstallments
        }
      };
    };

    const escapeHtmlForPrint = (val) => String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .split('"').join('&quot;');

    const buildExportDocTitle = (visitData, options = {}, churchesData = []) => {
      const { scope = 'full', targetRegion = '', targetChurchObj = null } = options;
      let placeName = '';
      if (scope === 'region' && targetRegion) {
        placeName = targetRegion.trim();
      } else if (scope === 'church' && targetChurchObj) {
        placeName = targetChurchObj.churchName || 'كنيسة';
        if (targetChurchObj.regionName && !placeName.includes(targetChurchObj.regionName)) {
          placeName += ` (${targetChurchObj.regionName})`;
        }
      } else {
        const exportedRegions = Array.from(new Set(
          (churchesData || [])
            .map(e => (e.church?.regionName || '').trim())
            .filter(r => r && r !== 'منطقة غير محددة')
        ));
        if (exportedRegions.length > 1) {
          placeName = exportedRegions.join(' و');
        } else {
          placeName = (visitData?.location || '').trim() || exportedRegions[0] || 'الزيارة';
        }
      }
      const dateStr = (visitData?.date || '').trim();
      return `كشف ${placeName}${dateStr ? ` - ${dateStr}` : ''}`;
    };

    // --- SHARED REPORT HTML BUILDER (USED BY BOTH DIRECT PDF DOWNLOAD & PRINT PREVIEW) ---
    const buildPrintableReportParts = (visitData, options = {}) => {
      const { scope = 'full', targetRegion = '', targetChurchObj = null, template = 'servants' } = options;
      const { churchesData, grandTotals } = collectVisitExportData(visitData, options);

      if (churchesData.length === 0) {
        return null;
      }

      const docTitle = buildExportDocTitle(visitData, options, churchesData);
      const safeFileName = docTitle.replace(/[\\/:*?"<>|]/g, '_');
      const isServantsCompact = template === 'servants';
      const scopeLabel = scope === 'region'
        ? `منطقة / مركز: ${targetRegion}`
        : (scope === 'church' && targetChurchObj)
          ? `كنيسة: ${targetChurchObj.churchName}${targetChurchObj.regionName ? ` — ${targetChurchObj.regionName}` : ''}`
          : 'الزيارة بالكامل';

      const buildFlexRow = (cols, cells, isHead = false, isAlt = false) => {
        const tagClass = isHead ? 'flex-th' : 'flex-td';
        const rowClass = isHead ? 'flex-thead' : `flex-row${isAlt ? ' flex-row-alt' : ''}`;
        const cellsHtml = cells.map((c, i) =>
          `<div class="${tagClass} ${c.cls || ''}" style="width:${cols[i]}">${c.html}</div>`
        ).join('');
        return `<div class="${rowClass}">${cellsHtml}</div>`;
      };

      const buildServantsSectionHtml = (chEntry) => {
        const ch = chEntry.church;
        const churchTitle = [
          ch.churchName || 'كنيسة',
          ch.villageName ? `قرية ${ch.villageName}` : '',
          ch.regionName ? `مركز ${ch.regionName}` : ''
        ].filter(Boolean).join(' — ');

        const churchHeaderHtml = `
          <div class="church-header">
            <span>⛪ ${escapeHtmlForPrint(churchTitle)}</span>
            <span class="church-stats">${escapeHtmlForPrint(formatNumber(chEntry.totals.casesCount))} حالة • إجمالي المشاريع: ${escapeHtmlForPrint(formatNumber(chEntry.totals.approvedValue))} ج.م • إجمالي الأقساط: ${escapeHtmlForPrint(formatNumber(chEntry.totals.approvedInstallments))} ج.م</span>
          </div>
        `;

        const colWidths = ['6%', '25%', '21%', '13%', '13%', '22%'];
        const theadHtml = buildFlexRow(colWidths, [
          { cls: 'c-center', html: 'م' },
          { cls: 'c-center', html: 'اسم الحالة' },
          { cls: 'c-center', html: 'نوع المشروع' },
          { cls: 'c-center', html: 'القيمة ج.م' },
          { cls: 'c-center', html: 'القسط ج.م' },
          { cls: 'c-center', html: 'ملاحظات' }
        ], true);

        const groupsHtml = chEntry.groups.map((grp, grpIdx) => {
          const groupHeaderHtml = `<div class="group-header">👥 الخدام المسؤولون: <strong>${escapeHtmlForPrint(grp.servantsNames || 'غير محدد')}</strong> <span class="badge">${escapeHtmlForPrint(formatNumber(grp.rows.length))} حالة</span></div>`;
          const rowsArr = grp.rows.map((r, idx) => buildFlexRow(colWidths, [
            { cls: 'c-center c-num', html: escapeHtmlForPrint(formatNumber(r.serial)) },
            { cls: 'c-right c-bold', html: escapeHtmlForPrint(r.name) },
            { cls: 'c-right', html: escapeHtmlForPrint(r.projectType) },
            { cls: 'c-center c-num', html: escapeHtmlForPrint(formatNumber(r.projectVal)) },
            { cls: 'c-center c-num', html: escapeHtmlForPrint(formatNumber(r.instVal)) },
            { cls: 'c-right c-notes', html: escapeHtmlForPrint(r.fullNotes || '—') }
          ], false, idx % 2 === 1));

          const firstRow = rowsArr[0] || '';
          const restRows = rowsArr.slice(1).join('');
          return `
            <div class="group-block">
              <div class="keep-block">
                ${grpIdx === 0 ? churchHeaderHtml : ''}
                ${groupHeaderHtml}
                <div class="flex-table">${theadHtml}</div>
                <div class="flex-table">${firstRow}</div>
              </div>
              ${restRows ? `<div class="flex-table flex-body">${restRows}</div>` : ''}
            </div>
          `;
        }).join('');

        return `
          <section class="church-section">
            ${chEntry.groups.length === 0 ? churchHeaderHtml : ''}
            ${groupsHtml}
          </section>
        `;
      };

      const buildFullSectionHtml = (chEntry) => {
        const ch = chEntry.church;
        const churchTitle = [ch.churchName || 'كنيسة', ch.villageName || '', ch.regionName || ''].filter(Boolean).join(' — ');
        const churchHeaderHtml = `
          <div class="church-header">
            <span>⛪ ${escapeHtmlForPrint(churchTitle)}</span>
            <span class="church-stats">${escapeHtmlForPrint(formatNumber(chEntry.totals.casesCount))} حالة</span>
          </div>
        `;
        const colWidths = ['4%', '11%', '13%', '8%', '10%', '10%', '7%', '7%', '6%', '6%', '8%', '10%'];
        const theadHtml = buildFlexRow(colWidths, [
          { cls: 'c-center', html: 'م' },
          { cls: 'c-center', html: 'الخدام' },
          { cls: 'c-center', html: 'اسم الحالة' },
          { cls: 'c-center', html: 'الحالة' },
          { cls: 'c-center', html: 'المشروع' },
          { cls: 'c-center', html: 'المنفذ' },
          { cls: 'c-center', html: 'القيمة' },
          { cls: 'c-center', html: 'المنفذة' },
          { cls: 'c-center', html: 'القسط' },
          { cls: 'c-center', html: 'المنفذ' },
          { cls: 'c-center', html: 'التاريخ' },
          { cls: 'c-center', html: 'ملاحظات' }
        ], true);

        let flatIdx = 0;
        const allRowsArr = [];
        chEntry.groups.forEach(grp => {
          grp.rows.forEach(r => {
            allRowsArr.push(buildFlexRow(colWidths, [
              { cls: 'c-center c-num', html: escapeHtmlForPrint(formatNumber(r.serial)) },
              { cls: 'c-right', html: escapeHtmlForPrint(grp.servantsNames || '—') },
              { cls: 'c-right c-bold', html: escapeHtmlForPrint(r.name) },
              { cls: 'c-center', html: escapeHtmlForPrint(r.statusLabel) },
              { cls: 'c-right', html: escapeHtmlForPrint(r.projectType) },
              { cls: 'c-right', html: escapeHtmlForPrint(r.execType || '—') },
              { cls: 'c-center c-num', html: escapeHtmlForPrint(formatNumber(r.projectVal)) },
              { cls: 'c-center c-num', html: r.execVal !== '' ? escapeHtmlForPrint(formatNumber(r.execVal)) : '—' },
              { cls: 'c-center c-num', html: escapeHtmlForPrint(formatNumber(r.instVal)) },
              { cls: 'c-center c-num', html: r.execInstVal !== '' ? escapeHtmlForPrint(formatNumber(r.execInstVal)) : '—' },
              { cls: 'c-center c-num', html: escapeHtmlForPrint(r.execDate || '—') },
              { cls: 'c-right c-notes', html: escapeHtmlForPrint(r.fullNotes || '—') }
            ], false, flatIdx % 2 === 1));
            flatIdx++;
          });
        });

        const firstRow = allRowsArr[0] || '';
        const restRows = allRowsArr.slice(1).join('');

        return `
          <section class="church-section">
            <div class="keep-block">
              ${churchHeaderHtml}
              <div class="flex-table full-table">${theadHtml}</div>
              <div class="flex-table full-table">${firstRow}</div>
            </div>
            ${restRows ? `<div class="flex-table full-table flex-body">${restRows}</div>` : ''}
          </section>
        `;
      };

      const bodySectionsHtml = churchesData
        .map(chEntry => (isServantsCompact ? buildServantsSectionHtml(chEntry) : buildFullSectionHtml(chEntry)))
        .join('');

      const pageCssSize = isServantsCompact ? 'A4 portrait' : 'A4 landscape';
      const stylesCss = `
  @page { size: ${pageCssSize}; margin: 11mm; }
  .pdf-export-root, .pdf-export-root * { box-sizing: border-box; letter-spacing: 0 !important; word-spacing: 3px !important; font-feature-settings: normal !important; }
  .pdf-export-root {
    font-family: 'IBM Plex Sans Arabic', 'Tahoma', 'Cairo', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    direction: rtl;
    text-align: right;
  }
  .pdf-export-root .doc-header {
    border: 2px solid #002f6c;
    border-radius: 10px;
    padding: 12px 16px;
    margin-bottom: 12px;
    background: #f8fafc;
  }
  .pdf-export-root .doc-title-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    border-bottom: 1px solid #cbd5e1;
    padding-bottom: 8px;
    margin-bottom: 8px;
  }
  .pdf-export-root .doc-brand { font-size: 16px; font-weight: 800; color: #002f6c; }
  .pdf-export-root .doc-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    font-size: 12px;
    color: #334155;
  }
  .pdf-export-root .grand-summary {
    margin-bottom: 14px;
    background: #fef3c7;
    border: 2px solid #d97706;
    border-radius: 8px;
    padding: 10px 14px;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 10px;
    font-size: 12.5px;
    font-weight: 700;
    color: #78350f;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .pdf-export-root .church-section {
    margin-bottom: 14px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    overflow: hidden;
  }
  .pdf-export-root .church-header {
    background: #002f6c;
    color: #fff;
    padding: 8px 12px;
    font-size: 13px;
    font-weight: 700;
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    break-after: avoid;
    page-break-after: avoid;
  }
  .pdf-export-root .church-stats { font-size: 11px; color: #fde68a; font-weight: 600; }
  .pdf-export-root .group-block { border-top: 1px solid #e2e8f0; }
  .pdf-export-root .group-header {
    background: #eff6ff;
    color: #1e3a8a;
    padding: 6px 12px;
    font-size: 12px;
    border-bottom: 1px solid #dbeafe;
    break-after: avoid;
    page-break-after: avoid;
  }
  .pdf-export-root .badge {
    display: inline-block;
    background: #fff;
    border: 1px solid #bfdbfe;
    color: #1e40af;
    border-radius: 999px;
    padding: 1px 8px;
    font-size: 10px;
    font-weight: 700;
    margin-right: 6px;
  }
  .pdf-export-root .keep-block {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .pdf-export-root .flex-table {
    width: 100%;
    font-size: 11.5px;
    direction: rtl;
  }
  .pdf-export-root .full-table { font-size: 9.5px; }
  .pdf-export-root .flex-body { display: block; width: 100%; }
  .pdf-export-root .flex-thead,
  .pdf-export-root .flex-row {
    display: flex;
    flex-direction: row;
    align-items: stretch;
    width: 100%;
    border-top: 1px solid #cbd5e1;
    border-bottom: 1px solid #cbd5e1;
    border-right: 1px solid #cbd5e1;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .pdf-export-root .flex-thead {
    background: #f1f5f9;
    color: #0f172a;
    font-weight: 700;
  }
  .pdf-export-root .flex-row {
    background: #ffffff;
    margin-top: -1px;
  }
  .pdf-export-root .flex-row-alt { background: #f8fafc; }
  .pdf-export-root .flex-th,
  .pdf-export-root .flex-td {
    flex: 0 0 auto;
    box-sizing: border-box;
    border-left: 1px solid #cbd5e1;
    display: flex;
    align-items: center;
    min-width: 0;
    word-break: normal;
    overflow-wrap: normal;
    white-space: normal;
    line-height: 1.5;
  }
  .pdf-export-root .flex-th {
    padding: 6px 5px;
    justify-content: center;
    text-align: center;
  }
  .pdf-export-root .flex-td {
    padding: 5px 6px;
  }
  .pdf-export-root .c-center { justify-content: center; text-align: center; }
  .pdf-export-root .c-right { justify-content: flex-start; text-align: right; }
  .pdf-export-root .c-bold { font-weight: 700; color: #0f172a; }
  .pdf-export-root .c-num { font-weight: 600; direction: ltr; unicode-bidi: embed; }
  .pdf-export-root .c-notes { font-size: 10.5px; color: #475569; }
`;

      const contentHtml = `
  <div class="doc-header">
    <div class="doc-title-row">
      <div class="doc-brand">✝️ خدمة الأنبا كاراس لمتابعة المشاريع</div>
      <div style="font-size:13px;font-weight:700;color:#002f6c;display:flex;align-items:center;gap:6px;">
        <span>${escapeHtmlForPrint(docTitle.replace(/\s*-\s*\d{4}[-/]\d{1,2}[-/]\d{1,2}$/, ''))}</span>
        ${visitData?.date ? `<span dir="ltr" style="unicode-bidi:isolate;">${escapeHtmlForPrint(visitData.date)}</span>` : ''}
      </div>
    </div>
    <div class="doc-meta">
      <span><strong>الزيارة:</strong> ${escapeHtmlForPrint(visitData.location || 'بدون اسم')}</span>
      <span><strong>التاريخ:</strong> <span dir="ltr" style="unicode-bidi:isolate;">${escapeHtmlForPrint(visitData.date || '—')}</span></span>
      <span><strong>النطاق:</strong> ${escapeHtmlForPrint(scopeLabel)}</span>
      <span><strong>إجمالي الحالات:</strong> ${escapeHtmlForPrint(formatNumber(grandTotals.projects))} حالة</span>
    </div>
  </div>

  <div class="grand-summary">
    <span>الإجمالي العام: ${escapeHtmlForPrint(formatNumber(grandTotals.projects))} مشروع${grandTotals.cancelled > 0 ? ` + ${escapeHtmlForPrint(formatNumber(grandTotals.cancelled))} ملغي` : ''}</span>
    <span>إجمالي قيمة المشاريع: ${escapeHtmlForPrint(formatNumber(grandTotals.approvedValue))} ج.م</span>
    <span>إجمالي الأقساط الشهرية: ${escapeHtmlForPrint(formatNumber(grandTotals.approvedInstallments))} ج.م</span>
    ${!isServantsCompact ? `<span>المنفذ الفعلي: ${escapeHtmlForPrint(formatNumber(grandTotals.executedValue))} ج.م — القسط: ${escapeHtmlForPrint(formatNumber(grandTotals.executedInstallments))} ج.م</span>` : ''}
  </div>

  ${bodySectionsHtml}
`;

      return { docTitle, safeFileName, isServantsCompact, stylesCss, contentHtml };
    };

    // --- DIRECT 1-CLICK PDF DOWNLOAD (EXACT AUTOMATIC ARABIC FILENAME) ---
    const handleExportPdfDownload = async (visitData, options = {}) => {
      const parts = buildPrintableReportParts(visitData, options);
      if (!parts) {
        alert('لا توجد بيانات للتصدير.');
        return { ok: false };
      }
      if (typeof html2pdf === 'undefined') {
        return handleExportPdfPrint(visitData, options);
      }

      const captureWidth = parts.isServantsCompact ? 800 : 1140;

      const prevHtmlDir = document.documentElement.getAttribute('dir') || 'rtl';
      const rootEl = document.getElementById('root');
      const prevRootDisplay = rootEl ? rootEl.style.display : '';
      const prevScrollX = window.scrollX || 0;
      const prevScrollY = window.scrollY || 0;

      // Override html2pdf's automatic screen-centering margins so container always starts at x=0 on any viewport
      const overrideStyle = document.createElement('style');
      overrideStyle.id = 'pdf-capture-override-style';
      overrideStyle.textContent = `
        .html2pdf__overlay {
          position: fixed !important;
          top: 0 !important;
          left: 0 !important;
          right: auto !important;
          bottom: auto !important;
          width: ${captureWidth}px !important;
          min-width: ${captureWidth}px !important;
          height: auto !important;
          overflow: visible !important;
          opacity: 1 !important;
          z-index: 99990 !important;
          background: #ffffff !important;
        }
        .html2pdf__container {
          position: relative !important;
          top: 0 !important;
          left: 0 !important;
          right: auto !important;
          margin: 0 !important;
          padding: 0 !important;
          direction: rtl !important;
        }
      `;

      const reportNode = document.createElement('div');
      reportNode.className = 'pdf-export-root';
      reportNode.setAttribute('dir', 'rtl');
      reportNode.style.cssText = 'width:100%;margin:0;padding:8px;background:#ffffff;direction:rtl;text-align:right;';
      reportNode.innerHTML = `<style>${parts.stylesCss}</style>${parts.contentHtml}`;

      const loadingOverlay = document.createElement('div');
      loadingOverlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,47,108,0.94);color:#ffffff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;font-family:Cairo,Segoe UI,Tahoma,sans-serif;direction:rtl;font-size:16px;font-weight:700;';
      loadingOverlay.innerHTML = `<div style="font-size:32px;">📄</div><div>جاري تجهيز وتنزيل ملف PDF...</div><div style="font-size:12px;color:#cbd5e1;font-weight:500;">${escapeHtmlForPrint(parts.safeFileName)}.pdf</div>`;

      document.head.appendChild(overrideStyle);
      document.documentElement.setAttribute('dir', 'ltr');
      if (rootEl) rootEl.style.display = 'none';
      window.scrollTo(0, 0);
      document.body.appendChild(loadingOverlay);

      try {
        await new Promise(resolve => setTimeout(resolve, 150));
        await html2pdf()
          .set({
            margin: [8, 8, 8, 8],
            filename: `${parts.safeFileName}.pdf`,
            image: { type: 'png' },
            html2canvas: { scale: 3, useCORS: true, logging: false, scrollX: 0, scrollY: 0, windowWidth: captureWidth },
            jsPDF: { unit: 'mm', format: 'a4', orientation: parts.isServantsCompact ? 'portrait' : 'landscape' },
            pagebreak: { mode: ['css', 'legacy'], avoid: ['.flex-row', '.flex-thead', '.keep-block', '.doc-header', '.grand-summary', '.church-header', '.group-header'] }
          })
          .from(reportNode)
          .save();
        if (window.notifySuccess) {
          window.notifySuccess(`تم تنزيل الملف (${parts.safeFileName}.pdf) بنجاح!`);
        }
        return { ok: true, filename: `${parts.safeFileName}.pdf` };
      } catch (err) {
        console.error('Direct PDF generation error:', err);
        return handleExportPdfPrint(visitData, options);
      } finally {
        try { document.head.removeChild(overrideStyle); } catch (e) {}
        try { document.body.removeChild(loadingOverlay); } catch (e) {}
        if (rootEl) rootEl.style.display = prevRootDisplay;
        document.documentElement.setAttribute('dir', prevHtmlDir);
        window.scrollTo(prevScrollX, prevScrollY);
      }
    };

    // --- PDF / PRINT PREVIEW IN ISOLATED TAB ---
    const handleExportPdfPrint = (visitData, options = {}) => {
      const parts = buildPrintableReportParts(visitData, options);
      if (!parts) {
        alert('لا توجد بيانات للتصدير والطباعة.');
        return { ok: false };
      }

      const htmlDoc = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<title>${escapeHtmlForPrint(parts.docTitle)}</title>
<style>
  body { margin: 0; padding: 14px; background: #fff; font-family: 'Segoe UI', Tahoma, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; direction: rtl; }
  .no-print {
    position: sticky; top: 0; z-index: 100; background: #002f6c; color: #fff;
    padding: 10px 14px; border-radius: 10px; margin-bottom: 14px;
    display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  }
  .no-print button { border: none; border-radius: 8px; padding: 8px 14px; font-weight: 700; font-size: 12.5px; cursor: pointer; font-family: inherit; }
  .btn-print { background: #d4af37; color: #002f6c; }
  .btn-copy { background: #ffffff; color: #002f6c; }
  .btn-close { background: rgba(255,255,255,0.15); color: #fff; }
  ${parts.stylesCss}
  @media print {
    body { padding: 0; }
    .no-print { display: none !important; }
  }
</style>
</head>
<body>
  <div class="no-print">
    <div>
      <strong>${escapeHtmlForPrint(parts.docTitle)}</strong>
      <div style="font-size:11px;opacity:0.85;">يمكنك الطباعة مباشرة أو نسخ الاسم الجاهز للحفظ</div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn-copy" id="copy-title-btn" onclick="navigator.clipboard && navigator.clipboard.writeText(${JSON.stringify(parts.safeFileName)}).then(function(){var b=document.getElementById('copy-title-btn');if(b){b.textContent='✓ تم نسخ الاسم';setTimeout(function(){b.textContent='📋 نسخ اسم الملف';},1800);}})">📋 نسخ اسم الملف</button>
      <button class="btn-print" onclick="window.print()">🖨️ طباعة</button>
      <button class="btn-close" onclick="window.close()">إغلاق</button>
    </div>
  </div>
  <div class="pdf-export-root" dir="rtl">
    ${parts.contentHtml}
  </div>
  ${'<scr' + 'ipt>'}window.addEventListener('load',function(){setTimeout(function(){try{window.print();}catch(e){}},250);});${'</scr' + 'ipt>'}
</body>
</html>`;

      const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      setTimeout(() => { try { URL.revokeObjectURL(blobUrl); } catch (e) {} }, 300000);

      const win = window.open(blobUrl, '_blank', 'noopener,noreferrer');
      if (win) {
        return { ok: true, blobUrl };
      }
      return { ok: false, blocked: true, blobUrl };
    };

    // --- EXCEL EXPORT FUNCTION ---
    const handleExportExcel = (visitData, options = { scope: 'full', targetRegion: '', targetChurchId: '', targetChurchObj: null, includeCancelled: false, template: 'servants' }) => {
        if (typeof XLSX === 'undefined') {
          alert('مكتبة الإكسيل غير متوفرة.');
          return;
        }
        
        const { scope, targetRegion, targetChurchObj, template = 'servants' } = options;
        const { churchesData, grandTotals } = collectVisitExportData(visitData, options);

        if (churchesData.length === 0) {
          alert('لا توجد بيانات للتصدير.');
          return;
        }

        const docTitle = buildExportDocTitle(visitData, options, churchesData);
        const safeFileBase = docTitle.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_');

        if (template === 'servants') {
          const aoa = [];
          aoa.push([`خدمة الأنبا كاراس — ${docTitle}`, `الزيارة: ${visitData.location || 'بدون اسم'}`, `التاريخ: ${visitData.date || ''}`, '', '', '']);
          aoa.push(['', '', '', '', '', '']);

          const rowMeta = []; // track style type per row index
          rowMeta[0] = 'title';
          rowMeta[1] = 'spacer';

          churchesData.forEach((chEntry) => {
            const ch = chEntry.church;
            const chLabel = `⛪ ${ch.churchName || 'كنيسة'}${ch.villageName ? ` — قرية ${ch.villageName}` : ''}${ch.regionName ? ` (${ch.regionName})` : ''}`;
            chEntry.groups.forEach((grp) => {
              const groupIdx = aoa.length;
              aoa.push([chLabel, `👥 الخدام: ${grp.servantsNames || 'غير محدد'}`, `الحالات: ${grp.rows.length}`, '', '', '']);
              rowMeta[groupIdx] = 'section';

              const hdrIdx = aoa.length;
              aoa.push(['م', 'اسم الحالة', 'نوع المشروع', 'قيمة المشروع (ج.م)', 'القسط الشهري (ج.م)', 'ملاحظات']);
              rowMeta[hdrIdx] = 'header';

              grp.rows.forEach((r, rIdx) => {
                const idx = aoa.length;
                aoa.push([r.serial, r.name, r.projectType, r.projectVal, r.instVal, r.fullNotes]);
                rowMeta[idx] = rIdx % 2 === 0 ? 'even' : 'odd';
              });

              const spIdx = aoa.length;
              aoa.push(['', '', '', '', '', '']);
              rowMeta[spIdx] = 'spacer';
            });
          });

          const totalIdx = aoa.length;
          aoa.push(['الإجمالي العام', `${grandTotals.projects} مشروع`, '', grandTotals.approvedValue, grandTotals.approvedInstallments, '']);
          rowMeta[totalIdx] = 'summary';

          const ws = XLSX.utils.aoa_to_sheet(aoa);
          const stylesMap = {
            title: { fill: { fgColor: { rgb: "002F6C" } }, font: { color: { rgb: "FFFFFF" }, bold: true, sz: 13 }, alignment: { horizontal: "right", vertical: "center" } },
            section: { fill: { fgColor: { rgb: "DBEAFE" } }, font: { color: { rgb: "1E3A8A" }, bold: true, sz: 11 }, alignment: { horizontal: "right", vertical: "center" } },
            header: { fill: { fgColor: { rgb: "1E3A8A" } }, font: { color: { rgb: "FFFFFF" }, bold: true, sz: 11 }, alignment: { horizontal: "center", vertical: "center" }, border: { top: { style: 'thin', color: { rgb: "000000" } }, bottom: { style: 'thin', color: { rgb: "000000" } }, left: { style: 'thin', color: { rgb: "000000" } }, right: { style: 'thin', color: { rgb: "000000" } } } },
            even: { fill: { fgColor: { rgb: "FFFFFF" } }, font: { sz: 11 }, border: { top: { style: 'thin', color: { rgb: "CBD5E1" } }, bottom: { style: 'thin', color: { rgb: "CBD5E1" } }, left: { style: 'thin', color: { rgb: "CBD5E1" } }, right: { style: 'thin', color: { rgb: "CBD5E1" } } } },
            odd: { fill: { fgColor: { rgb: "F8FAFC" } }, font: { sz: 11 }, border: { top: { style: 'thin', color: { rgb: "CBD5E1" } }, bottom: { style: 'thin', color: { rgb: "CBD5E1" } }, left: { style: 'thin', color: { rgb: "CBD5E1" } }, right: { style: 'thin', color: { rgb: "CBD5E1" } } } },
            spacer: { fill: { fgColor: { rgb: "FFFFFF" } }, font: { sz: 10 } },
            summary: { fill: { fgColor: { rgb: "FEF3C7" } }, font: { bold: true, sz: 12, color: { rgb: "000000" } }, border: { top: { style: 'thin', color: { rgb: "000000" } }, bottom: { style: 'double', color: { rgb: "000000" } }, left: { style: 'thin', color: { rgb: "CBD5E1" } }, right: { style: 'thin', color: { rgb: "CBD5E1" } } } }
          };

          const range = XLSX.utils.decode_range(ws['!ref']);
          for (let R = range.s.r; R <= range.e.r; ++R) {
            const kind = rowMeta[R] || 'even';
            for (let C = range.s.c; C <= range.e.c; ++C) {
              const cellRef = XLSX.utils.encode_cell({ r: R, c: C });
              if (!ws[cellRef]) ws[cellRef] = { t: 's', v: '' };
              const st = JSON.parse(JSON.stringify(stylesMap[kind]));
              if (kind === 'even' || kind === 'odd' || kind === 'summary') {
                st.alignment = { horizontal: (C === 1 || C === 2 || C === 5) ? "right" : "center", vertical: "center" };
              }
              ws[cellRef].s = st;
            }
          }

          ws['!cols'] = [
            { wch: 10 },
            { wch: 28 },
            { wch: 24 },
            { wch: 18 },
            { wch: 18 },
            { wch: 32 }
          ];
          ws['!views'] = [{ RTL: true }];
          const wb = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(wb, ws, 'كشف الخدام');
          XLSX.writeFile(wb, `${safeFileBase}.xlsx`, { cellStyles: true });
          return;
        }

        const aoa = [];
        const headers = [
            'مسلسل الكنيسة', 'مكان الزيارة', 'تاريخ الزيارة', 'اسم المنطقة',
            'اسم القرية', 'اسم الكنيسة', 'أسماء الخدام', 'اسم الحالة',
            'حالة المشروع', 'نوع المشروع', 'نوع المشروع المنفذ',
            'قيمة المشروع (مبدئي)', 'القيمة المنفذة فعلياً', 'قيمة القسط (مبدئي)', 'القسط المنفذ',
            'تاريخ التنفيذ', 'ملاحظات'
        ];
        aoa.push(headers);

        churchesData.forEach((chEntry, index) => {
          const churchLoc = chEntry.church;
          chEntry.groups.forEach(grp => {
            grp.rows.forEach(r => {
              aoa.push([
                r.serial,
                visitData.location,
                visitData.date,
                churchLoc.regionName,
                churchLoc.villageName,
                churchLoc.churchName,
                grp.servantsNames,
                r.name,
                r.statusLabel,
                r.projectType,
                r.execType,
                r.projectVal,
                r.execVal,
                r.instVal,
                r.execInstVal,
                r.execDate,
                r.fullNotes
              ]);
            });
          });
          if (index < churchesData.length - 1) {
              aoa.push(new Array(headers.length).fill(''));
          }
        });

        // Final Summary Row
        aoa.push([
          'الإجمالي',
          '', '', '', '', '', '', '', '', '',
          grandTotals.cancelled > 0
            ? `${grandTotals.projects} مشروع (+ ${grandTotals.cancelled} ملغي)`
            : `${grandTotals.projects} مشروع`,
          grandTotals.approvedValue,
          grandTotals.executedValue,
          grandTotals.approvedInstallments,
          grandTotals.executedInstallments,
          '', ''
        ]);

        const ws = XLSX.utils.aoa_to_sheet(aoa);

        const headerStyle = {
            fill: { fgColor: { rgb: "1E3A8A" } },
            font: { color: { rgb: "FFFFFF" }, bold: true, sz: 12 },
            alignment: { horizontal: "center", vertical: "center" },
            border: {
                top: {style: 'thin', color: {rgb: "000000"}},
                bottom: {style: 'thin', color: {rgb: "000000"}},
                left: {style: 'thin', color: {rgb: "000000"}},
                right: {style: 'thin', color: {rgb: "000000"}}
            }
        };

        const evenStyle = {
            fill: { fgColor: { rgb: "FFFFFF" } },
            font: { sz: 11 },
            border: {
                top: {style: 'thin', color: {rgb: "CBD5E1"}},
                bottom: {style: 'thin', color: {rgb: "CBD5E1"}},
                left: {style: 'thin', color: {rgb: "CBD5E1"}},
                right: {style: 'thin', color: {rgb: "CBD5E1"}}
            }
        };

        const oddStyle = {
            fill: { fgColor: { rgb: "F1F5F9" } },
            font: { sz: 11 },
            border: {
                top: {style: 'thin', color: {rgb: "CBD5E1"}},
                bottom: {style: 'thin', color: {rgb: "CBD5E1"}},
                left: {style: 'thin', color: {rgb: "CBD5E1"}},
                right: {style: 'thin', color: {rgb: "CBD5E1"}}
            }
        };

        const separatorStyle = {
            fill: { fgColor: { rgb: "E2E8F0" } },
            font: { bold: true }
        };

        const summaryStyle = {
            fill: { fgColor: { rgb: "FEF3C7" } },
            font: { bold: true, sz: 12, color: { rgb: "000000"} },
            border: {
                top: {style: 'thin', color: {rgb: "000000"}},
                bottom: {style: 'double', color: {rgb: "000000"}},
                left: {style: 'thin', color: {rgb: "CBD5E1"}},
                right: {style: 'thin', color: {rgb: "CBD5E1"}}
            }
        };

        const range = XLSX.utils.decode_range(ws['!ref']);
        
        const rightAlignCols = [1, 3, 4, 5, 6, 7, 9, 10, 16]; // Indices of columns to right align
        
        let dataRowIdx = 0;

        for (let R = range.s.r; R <= range.e.r; ++R) {
            let isSeparator = false;
            let isSummary = (R === range.e.r);
            
            if (R > 0 && !isSummary) {
                // Check if separator
                const firstCell = ws[XLSX.utils.encode_cell({r: R, c: 0})];
                if (!firstCell || firstCell.v === '') {
                    isSeparator = true;
                } else {
                    dataRowIdx++;
                }
            }

            for (let C = range.s.c; C <= range.e.c; ++C) {
                const cellRef = XLSX.utils.encode_cell({ r: R, c: C });
                if (!ws[cellRef]) ws[cellRef] = { t: 's', v: '' }; // create cell if it doesn't exist
                
                let cell = ws[cellRef];
                
                let currentStyle = {};
                if (R === 0) {
                    currentStyle = JSON.parse(JSON.stringify(headerStyle));
                } else if (isSummary) {
                    currentStyle = JSON.parse(JSON.stringify(summaryStyle));
                } else if (isSeparator) {
                    currentStyle = JSON.parse(JSON.stringify(separatorStyle));
                } else {
                    currentStyle = JSON.parse(JSON.stringify(dataRowIdx % 2 === 0 ? evenStyle : oddStyle));
                }
                
                if (R > 0) {
                   if (rightAlignCols.includes(C)) {
                       currentStyle.alignment = { horizontal: "right", vertical: "center" };
                   } else {
                       currentStyle.alignment = { horizontal: "center", vertical: "center" };
                   }
                }
                
                cell.s = currentStyle;
            }
        }

        // Set column widths explicitly
        ws['!cols'] = [
            { wch: 14 }, // A: مسلسل الكنيسة
            { wch: 20 }, // B: مكان الزيارة
            { wch: 14 }, // C: تاريخ الزيارة
            { wch: 16 }, // D: اسم المنطقة
            { wch: 16 }, // E: اسم القرية
            { wch: 24 }, // F: اسم الكنيسة
            { wch: 26 }, // G: أسماء الخدام
            { wch: 24 }, // H: اسم الحالة
            { wch: 18 }, // I: حالة المشروع
            { wch: 20 }, // J: نوع المشروع
            { wch: 20 }, // K: نوع المشروع المنفذ
            { wch: 18 }, // L: قيمة المشروع (مبدئي)
            { wch: 18 }, // M: القيمة المنفذة فعلياً
            { wch: 16 }, // N: قيمة القسط (مبدئي)
            { wch: 16 }, // O: القسط المنفذ
            { wch: 16 }, // P: تاريخ التنفيذ
            { wch: 32 }  // Q: ملاحظات
        ];
        
        ws['!views'] = [{ RTL: true }];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'الزيارة');

        XLSX.writeFile(wb, `${safeFileBase}.xlsx`, { cellStyles: true });
    };

    // --- EXECUTION MODAL ---