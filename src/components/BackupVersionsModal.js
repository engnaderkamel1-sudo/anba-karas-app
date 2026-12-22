// ================================================================
// COMPONENT: Backup Versions & Restore Modal (File Versions)
// ================================================================

function BackupVersionsModal({ isOpen, onClose, allVisits, onRestoreSuccess }) {
    const [backups, setBackups] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRestoring, setIsRestoring] = useState(false);
    const [isCreatingSnapshot, setIsCreatingSnapshot] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [driveWebhookUrl, setDriveWebhookUrl] = useState(() => {
        try {
            return localStorage.getItem('anba_karas_drive_webhook_url') || '';
        } catch(e) {
            return '';
        }
    });
    const [showDriveConfig, setShowDriveConfig] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        loadBackups();
    }, [isOpen]);

    const loadBackups = async () => {
        setIsLoading(true);
        try {
            if (db) {
                const snap = await db.collection('backups').orderBy('updatedAt', 'desc').limit(30).get();
                const list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setBackups(list);
            } else {
                setBackups([]);
            }
        } catch (e) {
            console.error('Error fetching backups:', e);
            window.notifyError('تعذر تحميل سجل النسخ الاحتياطية.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleCreateNow = async () => {
        if (isReadOnly) {
            window.notifyWarning('أنت في وضع المشاهدة فقط.');
            return;
        }
        setIsCreatingSnapshot(true);
        try {
            await BackupService.createManualSnapshot(db, allVisits, 'نسخة فورية يدوية');
            window.notifySuccess('تم إنشاء نسخة احتياطية فورية وحفظها بنجاح!');
            await loadBackups();
        } catch (e) {
            console.error(e);
            window.notifyError('حدث خطأ أثناء أخذ النسخة الاحتياطية.');
        } finally {
            setIsCreatingSnapshot(false);
        }
    };

    const handleDownloadExcelCurrent = () => {
        BackupService.downloadExcelBackup(allVisits, `نسخة_كاملة_${BackupService.getTodayDateStr()}.xlsx`);
    };

    const writeVisitsInBatches = async (visitsList, normalizeId = false) => {
        const CHUNK_SIZE = 400;
        for (let i = 0; i < visitsList.length; i += CHUNK_SIZE) {
            const batch = db.batch();
            visitsList.slice(i, i + CHUNK_SIZE).forEach(v => {
                const docId = normalizeId ? (v.id || v.visitId || uuidv4()) : (v.id || v.visitId);
                const ref = db.collection('visits').doc(docId);
                batch.set(ref, normalizeId ? { ...v, id: docId } : v);
            });
            await batch.commit();
        }
    };

    const handleDownloadBackupExcel = async (backup) => {
        try {
            const parsed = await BackupService.readBackupData(db, backup);
            BackupService.downloadExcelBackup(parsed, `نسخة_${backup.date || backup.id}.xlsx`);
        } catch (e) {
            window.notifyError('تعذر تجهيز ملف الإكسيل لهذه النسخة.');
        }
    };

    const handleDownloadBackupJson = async (backup) => {
        try {
            const parsed = await BackupService.readBackupData(db, backup);
            BackupService.downloadJsonBackup(parsed, `backup_${backup.date || backup.id}.json`);
        } catch (e) {
            window.notifyError('تعذر تنزيل ملف النسخة.');
        }
    };

    const handleRestoreBackup = async (backup) => {
        if (isReadOnly) {
            window.notifyWarning('أنت في وضع المشاهدة فقط.');
            return;
        }

        let parsedData = [];
        try {
            parsedData = await BackupService.readBackupData(db, backup);
        } catch (e) {
            window.notifyError('الملف تالف ولا يمكن قراءته.');
            return;
        }

        window.showConfirm({
            title: `استرجاع نسخة (${backup.date || backup.id})`,
            message: `⚠️ تنبيه هام: سيتم استرجاع بيانات هذه النسخة (${backup.visitsCount || 0} زيارة و ${backup.casesCount || 0} حالة). سيقوم النظام أولاً بأخذ نسخة أمان احتياطية تلقائية للوضع الحالي قبل الاستبدال. هل تود الاستمرار؟`,
            confirmText: 'نعم، استرجع النسخة الآن',
            cancelText: 'إلغاء',
            isDangerous: true,
            onConfirm: async () => {
                setIsRestoring(true);
                try {
                    // 1. Create a safety snapshot of current state
                    await BackupService.createManualSnapshot(db, allVisits, 'نسخة أمان تلقائية قبل الاسترجاع');

                    // 2. Restore each visit to Firestore in safe batches
                    await writeVisitsInBatches(parsedData, false);

                    window.notifySuccess('تم استرجاع النسخة بنجاح تام وسيعاد تحميل البيانات!');
                    if (onRestoreSuccess) onRestoreSuccess(parsedData);
                    onClose();
                } catch (e) {
                    console.error('Restore error:', e);
                    window.notifyError('حدث خطأ أثناء استرجاع النسخة.');
                } finally {
                    setIsRestoring(false);
                }
            }
        });
    };

    const handleImportExternalJson = (e) => {
        if (isReadOnly) {
            window.notifyWarning('أنت في وضع المشاهدة فقط.');
            return;
        }
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const parsed = JSON.parse(event.target.result);
                if (!Array.isArray(parsed)) {
                    window.notifyError('صيغة الملف غير متطابقة. يجب أن يكون ملف مصفوفة زيارات JSON.');
                    return;
                }

                window.showConfirm({
                    title: 'استيراد نسخة احتياطية خارجية',
                    message: `تم العثور على (${parsed.length}) زيارة في الملف. هل تود استيرادها وحفظها في قاعدة البيانات السحابية؟`,
                    confirmText: 'تأكيد الاستيراد',
                    cancelText: 'إلغاء',
                    onConfirm: async () => {
                        setIsRestoring(true);
                        try {
                            await BackupService.createManualSnapshot(db, allVisits, 'نسخة أمان قبل استيراد خارجي');
                            await writeVisitsInBatches(parsed, true);
                            window.notifySuccess('تم استيراد الملف بنجاح!');
                            if (onRestoreSuccess) onRestoreSuccess(parsed);
                            onClose();
                        } catch (err) {
                            console.error(err);
                            window.notifyError('فشل استيراد الملف.');
                        } finally {
                            setIsRestoring(false);
                        }
                    }
                });
            } catch (err) {
                window.notifyError('الملف المختار ليس بصيغة JSON صحيحة.');
            }
        };
        reader.readAsText(file);
        e.target.value = ''; // Reset input
    };

    const handleDeleteBackup = (backup) => {
        if (isReadOnly) {
            window.notifyWarning('أنت في وضع المشاهدة فقط.');
            return;
        }

        window.showConfirm({
            title: 'حذف نسخة احتياطية',
            message: `هل أنت متأكد من حذف هذه النسخة الاحتياطية (${backup.date || backup.id})؟ لن تتمكن من استرجاعها بعد الحذف.`,
            confirmText: 'نعم، احذف النسخة نهائياً',
            cancelText: 'إلغاء',
            isDangerous: true,
            onConfirm: async () => {
                try {
                    if (db) {
                        if (backup.isChunked) {
                            const chunkSnap = await db.collection('backups').doc(backup.id).collection('chunks').get();
                            for (const cDoc of chunkSnap.docs) {
                                await cDoc.ref.delete();
                            }
                        }
                        await db.collection('backups').doc(backup.id).delete();
                    }
                    // Also clear local storage if matching
                    try {
                        localStorage.removeItem(`anba_karas_backup_${backup.date}`);
                    } catch(e) {}

                    setBackups(prev => prev.filter(b => b.id !== backup.id));
                    window.notifySuccess('تم حذف النسخة الاحتياطية بنجاح!');
                } catch (err) {
                    console.error('Delete backup error:', err);
                    window.notifyError('حدث خطأ أثناء حذف النسخة.');
                }
            }
        });
    };

    const saveDriveWebhook = () => {
        try {
            localStorage.setItem('anba_karas_drive_webhook_url', driveWebhookUrl.trim());
            window.notifySuccess('تم حفظ رابط Google Drive Webhook بنجاح!');
            setShowDriveConfig(false);
        } catch(e) {
            window.notifyError('تعذر الحفظ محلياً.');
        }
    };

    if (!isOpen) return null;

    const filteredBackups = backups.filter(b => 
        (b.date || '').includes(searchTerm) ||
        (b.formattedDate || '').includes(searchTerm) ||
        (b.label || '').includes(searchTerm)
    );

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-5 backdrop-blur-sm animate-fade-in" onClick={onClose}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                
                {/* Header */}
                <div className="bg-[#002f6c] p-4 sm:p-5 text-white flex justify-between items-center border-b border-[#001f4c]">
                    <div className="flex items-center gap-3">
                        <div className="bg-amber-400/20 p-2 rounded-xl text-amber-300 border border-amber-400/30">
                            <ShieldCheck size={24} />
                        </div>
                        <div>
                            <h3 className="font-bold text-lg sm:text-xl text-white flex items-center gap-2">
                                مركز النسخ الاحتياطي وتاريخ الإصدارات
                            </h3>
                            <p className="text-xs text-blue-200 mt-0.5">
                                حماية البيانات تلقائياً في نهاية كل يوم عمل مع تدوير آمن وحفظ شيتات الإكسيل
                            </p>
                        </div>
                    </div>
                    <button onClick={onClose} className="text-white/80 hover:text-white p-2 rounded-lg hover:bg-white/10 transition-colors">
                        <X size={24} />
                    </button>
                </div>

                {/* Sub-header Actions */}
                <div className="bg-blue-50/60 p-3 sm:p-4 border-b border-blue-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                        <button
                            onClick={handleCreateNow}
                            disabled={isCreatingSnapshot || isReadOnly}
                            className="flex items-center gap-1.5 bg-[#002f6c] hover:bg-[#001f4c] text-white px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold shadow-sm transition-all disabled:opacity-50"
                        >
                            <Save size={16} className={isCreatingSnapshot ? "animate-spin" : "text-amber-400"} />
                            <span>{isCreatingSnapshot ? "جاري إنشاء النسخة..." : "أخذ نسخة فورية الآن"}</span>
                        </button>

                        <button
                            onClick={handleDownloadExcelCurrent}
                            className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold shadow-sm transition-all"
                            title="تحميل شيت إكسيل شامل لجميع الزيارات والحالات والمشاريع الحالية"
                        >
                            <FileSpreadsheet size={16} />
                            <span>تحميل إكسيل كامل للبيانات</span>
                        </button>

                        <label className="flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition-all">
                            <Upload size={16} className="text-blue-600" />
                            <span>استيراد ملف JSON خارجي</span>
                            <input type="file" accept=".json" onChange={handleImportExternalJson} className="hidden" />
                        </label>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setShowDriveConfig(!showDriveConfig)}
                            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-all ${
                                driveWebhookUrl ? 'bg-amber-50 text-amber-900 border-amber-300' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                            }`}
                        >
                            <Cloud size={16} className={driveWebhookUrl ? "text-amber-600" : "text-gray-400"} />
                            <span>ربط Google Drive</span>
                        </button>
                    </div>
                </div>

                {/* Optional Google Drive Webhook Accordion */}
                {showDriveConfig && (
                    <div className="bg-amber-50/70 p-4 border-b border-amber-200 text-xs sm:text-sm text-gray-800 animate-fade-in">
                        <div className="font-bold text-amber-900 mb-1 flex items-center gap-2">
                            <span>📁</span> إعداد الرفع التلقائي إلى Google Drive (Webhook):
                        </div>
                        <p className="text-gray-600 mb-2 leading-relaxed">
                            يمكنك وضع رابط Google Apps Script Webhook لرفع نسخة شيت الإكسيل والـ JSON يومياً في مجلد مخصص على درايف تلقائياً في الخلفية.
                        </p>
                        <div className="flex gap-2">
                            <input 
                                type="url" 
                                placeholder="https://script.google.com/macros/s/.../exec"
                                value={driveWebhookUrl}
                                onChange={e => setDriveWebhookUrl(e.target.value)}
                                className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-xs bg-white text-left font-mono"
                                dir="ltr"
                            />
                            <button onClick={saveDriveWebhook} className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-4 py-1.5 rounded-lg text-xs">
                                حفظ الرابط
                            </button>
                        </div>
                    </div>
                )}

                {/* Search Bar */}
                <div className="p-3 bg-white border-b border-gray-100 flex items-center gap-3">
                    <div className="relative flex-1">
                        <Search size={16} className="absolute right-3 top-3 text-gray-400" />
                        <input
                            type="text"
                            placeholder="بحث في تواريخ وأسماء النسخ الاحتياطية..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="w-full pr-9 pl-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:border-[#002f6c] focus:outline-none transition-all"
                        />
                    </div>
                    <span className="text-xs text-gray-500 font-medium whitespace-nowrap bg-gray-100 px-2.5 py-1.5 rounded-lg">
                        المعروض: {filteredBackups.length} نسخة (الحد الأقصى للتخزين: 30)
                    </span>
                </div>

                {/* Backups List */}
                <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3 bg-[#f8fafc]">
                    {isLoading ? (
                        <div className="py-16 text-center text-gray-400 flex flex-col items-center justify-center">
                            <Clock size={36} className="animate-spin text-[#002f6c] mb-3" />
                            <p className="font-medium text-gray-600">جاري فحص وتحديث النسخ الاحتياطية السحابية...</p>
                        </div>
                    ) : filteredBackups.length === 0 ? (
                        <div className="py-16 text-center bg-white rounded-xl border border-dashed border-gray-300 p-8">
                            <ShieldAlert size={42} className="mx-auto text-amber-500 mb-3" />
                            <h4 className="font-bold text-gray-700 text-base mb-1">لا توجد نسخ احتياطية مسجلة بعد</h4>
                            <p className="text-xs text-gray-500 max-w-md mx-auto">
                                يقوم النظام بإنشاء نسخة تلقائياً في نهاية أي يوم يشهد إدخال أو تعديل بيانات، أو يمكنك النقر على زر <strong>"أخذ نسخة فورية الآن"</strong> أعلاه لحفظ أول نسخة سحابية فوراً.
                            </p>
                        </div>
                    ) : (
                        filteredBackups.map((b) => (
                            <div key={b.id} className="bg-white border border-gray-200 hover:border-blue-300 rounded-xl p-3.5 sm:p-4 shadow-sm hover:shadow transition-all flex flex-col md:flex-row md:items-center justify-between gap-3">
                                
                                {/* Info */}
                                <div className="flex items-start gap-3">
                                    <div className="bg-blue-50 text-[#002f6c] p-2.5 rounded-xl border border-blue-100 shrink-0 mt-0.5">
                                        <History size={20} />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-bold text-gray-900 text-sm sm:text-base font-sans">
                                                {b.date || b.id}
                                            </span>
                                            {b.label && (
                                                <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                                    {b.label}
                                                </span>
                                            )}
                                            {b.id === `backup_${BackupService.getTodayDateStr()}` && (
                                                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse">
                                                    نسخة اليوم النشطة
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {b.formattedDate || new Date(b.updatedAt).toLocaleString('ar-EG')}
                                        </p>
                                        <div className="flex items-center gap-3 mt-2 text-xs text-gray-600 font-medium">
                                            <span className="bg-gray-100 px-2 py-0.5 rounded">
                                                🏠 {formatNumber(b.visitsCount || 0)} زيارة
                                            </span>
                                            <span className="bg-gray-100 px-2 py-0.5 rounded">
                                                👥 {formatNumber(b.casesCount || 0)} حالة
                                            </span>
                                            <span className="bg-gray-100 px-2 py-0.5 rounded text-amber-800 bg-amber-50">
                                                ⚡ {formatNumber(b.projectsCount || 0)} مشروع
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="flex items-center gap-1.5 shrink-0 justify-end border-t md:border-t-0 pt-2 md:pt-0">
                                    <button
                                        onClick={() => handleDownloadBackupExcel(b)}
                                        className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold transition-colors"
                                        title="تحميل شيت إكسيل للنسخة"
                                    >
                                        <FileSpreadsheet size={14} />
                                        <span>إكسيل</span>
                                    </button>

                                    <button
                                        onClick={() => handleDownloadBackupJson(b)}
                                        className="flex items-center gap-1 px-2.5 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 rounded-lg text-xs font-bold transition-colors"
                                        title="تحميل ملف JSON كامل"
                                    >
                                        <Download size={14} />
                                        <span>JSON</span>
                                    </button>

                                    <button
                                        onClick={() => handleRestoreBackup(b)}
                                        disabled={isRestoring || isReadOnly}
                                        className="flex items-center gap-1 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
                                        title="استرجاع البيانات من هذا الإصدار"
                                    >
                                        <RotateCcw size={14} />
                                        <span>استرجاع الإصدار</span>
                                    </button>

                                    <button
                                        onClick={() => handleDeleteBackup(b)}
                                        disabled={isReadOnly}
                                        className="flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition-colors disabled:opacity-50"
                                        title="حذف هذه النسخة الاحتياطية"
                                    >
                                        <Trash2 size={14} />
                                        <span>حذف</span>
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Footer Info */}
                <div className="bg-white p-3 border-t border-gray-200 flex items-center justify-between text-xs text-gray-500 px-5">
                    <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                        نظام الحماية اليومي مفعل: يتم تحديث نسخة اليوم دورياً وحذف النسخ الأقدم من 30 يوماً تلقائياً.
                    </span>
                    <button onClick={onClose} className="px-4 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-bold">
                        إغلاق
                    </button>
                </div>

            </div>
        </div>
    );
}
