// ================================================================
// COMPONENT: User Management Modal (Admin Approval & Servant Roles)
// ================================================================

function UserManagementModal({ isOpen, onClose, currentUser }) {
    const [users, setUsers] = useState([]);
    const [logs, setLogs] = useState([]);
    const [activeSubTab, setActiveSubTab] = useState('users'); // 'users' | 'logs'
    const [isLoading, setIsLoading] = useState(true);
    const [processingUid, setProcessingUid] = useState(null);

    useEffect(() => {
        if (!isOpen) return;
        loadData();
    }, [isOpen]);

    const loadData = async () => {
        setIsLoading(true);
        try {
            if (!db) return;
            // 1. Load users
            const usersSnap = await db.collection('users').orderBy('createdAt', 'desc').get();
            const uList = usersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setUsers(uList);

            // 2. Load activity logs
            const logsSnap = await db.collection('activity_logs').orderBy('timestamp', 'desc').limit(50).get();
            const lList = logsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setLogs(lList);
        } catch (e) {
            console.error('Error loading users/logs:', e);
            window.notifyError('تعذر تحميل بيانات المستخدمين أو السجلات.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleApprove = async (targetUser) => {
        setProcessingUid(targetUser.uid || targetUser.id);
        try {
            await AuthService.approveUser(targetUser.uid || targetUser.id, targetUser.name, currentUser);
            window.notifySuccess(`تم تفعيل وموافقة حساب الخادم (${targetUser.name}) بنجاح!`);
            await loadData();
        } catch (e) {
            console.error(e);
            window.notifyError('فشلت عملية الموافقة على الحساب.');
        } finally {
            setProcessingUid(null);
        }
    };

    const handleBlock = async (targetUser) => {
        window.showConfirm({
            title: 'حظر / تعطيل حساب الخادم',
            message: `هل أنت متأكد من تعطيل حساب الخادم (${targetUser.name})؟ لن يتمكن من فتح التطبيق مجدداً.`,
            confirmText: 'نعم، تعطيل الحساب',
            cancelText: 'إلغاء',
            isDangerous: true,
            onConfirm: async () => {
                setProcessingUid(targetUser.uid || targetUser.id);
                try {
                    await AuthService.blockUser(targetUser.uid || targetUser.id, targetUser.name, currentUser);
                    window.notifySuccess(`تم تعطيل حساب (${targetUser.name}) بنجاح.`);
                    await loadData();
                } catch (e) {
                    console.error(e);
                    window.notifyError('فشل تعطيل الحساب.');
                } finally {
                    setProcessingUid(null);
                }
            }
        });
    };

    if (!isOpen) return null;
    if (!currentUser || currentUser.role !== 'admin') return null;

    const pendingCount = users.filter(u => u.status === 'pending').length;

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-5 backdrop-blur-sm animate-fade-in" onClick={onClose}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                
                {/* Header */}
                <div className="bg-[#002f6c] p-4 sm:p-5 text-white flex justify-between items-center border-b border-[#001f4c]">
                    <div className="flex items-center gap-3">
                        <div className="bg-amber-400/20 p-2 rounded-xl text-amber-300 border border-amber-400/30">
                            <Users size={24} />
                        </div>
                        <div>
                            <h3 className="font-bold text-lg sm:text-xl text-white flex items-center gap-2">
                                إدارة الخدام وصلاحيات الدخول
                            </h3>
                            <p className="text-xs text-blue-200 mt-0.5">
                                اعتماد طلبات التسجيل، التحكم في الصلاحيات، ومتابعة سجل حركة الخدام
                            </p>
                        </div>
                    </div>
                    <button onClick={onClose} className="text-white/80 hover:text-white p-2 rounded-lg hover:bg-white/10 transition-colors">
                        <X size={24} />
                    </button>
                </div>

                {/* Sub-Header Tabs */}
                <div className="bg-gray-50 border-b border-gray-200 flex px-4 gap-2">
                    <button
                        onClick={() => setActiveSubTab('users')}
                        className={`py-3 px-4 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-2 transition-all ${
                            activeSubTab === 'users'
                                ? 'border-[#002f6c] text-[#002f6c] bg-white'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        <Users size={16} />
                        <span>قائمة الخدام والمستخدمين</span>
                        {pendingCount > 0 && (
                            <span className="bg-rose-500 text-white text-[10px] px-2 py-0.5 rounded-full font-bold animate-pulse">
                                {pendingCount} بانتظار الموافقة
                            </span>
                        )}
                    </button>

                    <button
                        onClick={() => setActiveSubTab('logs')}
                        className={`py-3 px-4 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-2 transition-all ${
                            activeSubTab === 'logs'
                                ? 'border-[#002f6c] text-[#002f6c] bg-white'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        <History size={16} />
                        <span>سجل نشاط الخدام (Audit Log)</span>
                    </button>
                </div>

                {/* Body Content */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#f8fafc]">
                    {isLoading ? (
                        <div className="py-16 text-center text-gray-400 flex flex-col items-center justify-center">
                            <Clock size={36} className="animate-spin text-[#002f6c] mb-3" />
                            <p className="font-medium text-gray-600">جاري تحميل بيانات الخدام...</p>
                        </div>
                    ) : activeSubTab === 'users' ? (
                        <div className="space-y-3">
                            {users.length === 0 ? (
                                <p className="text-center text-gray-500 py-12">لا يوجد مستخدمون مسجلون بعد.</p>
                            ) : (
                                users.map(u => {
                                    const isPending = u.status === 'pending';
                                    const isBlocked = u.status === 'blocked';
                                    const isAdmin = u.role === 'admin';
                                    const isSelf = currentUser && (currentUser.uid === u.uid || currentUser.email === u.email);

                                    return (
                                        <div key={u.id || u.uid} className={`bg-white border rounded-xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 transition-all ${
                                            isPending ? 'border-amber-400 ring-2 ring-amber-100 bg-amber-50/20' : 'border-gray-200'
                                        }`}>
                                            <div className="flex items-start gap-3">
                                                <div className={`p-2.5 rounded-xl shrink-0 ${
                                                    isAdmin ? 'bg-purple-100 text-purple-800' : isPending ? 'bg-amber-100 text-amber-800' : 'bg-blue-50 text-[#002f6c]'
                                                }`}>
                                                    <User size={22} />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="font-bold text-gray-900 text-sm sm:text-base">
                                                            {u.name || 'بدون اسم'}
                                                        </span>
                                                        {isAdmin && (
                                                            <span className="bg-purple-100 text-purple-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                                                مسؤول الخدمة (Admin)
                                                            </span>
                                                        )}
                                                        {isPending && (
                                                            <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                                                                <Clock size={10} /> بانتظار موافقتك
                                                            </span>
                                                        )}
                                                        {isBlocked && (
                                                            <span className="bg-rose-100 text-rose-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                                                معطل / محظور
                                                            </span>
                                                        )}
                                                        {u.status === 'approved' && !isAdmin && (
                                                            <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                                                خادم معتمد ✅
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-gray-500 mt-1 font-sans">
                                                        {u.email} {u.phone ? `• 📞 ${u.phone}` : ''}
                                                    </p>
                                                    <p className="text-[11px] text-gray-400 mt-0.5">
                                                        تاريخ التسجيل: {u.createdAt ? new Date(u.createdAt).toLocaleDateString('ar-EG') : 'غير مسجل'}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Action Buttons */}
                                            {!isSelf && (
                                                <div className="flex items-center gap-2 shrink-0 justify-end pt-2 md:pt-0 border-t md:border-t-0">
                                                    {isPending && (
                                                        <button
                                                            onClick={() => handleApprove(u)}
                                                            disabled={processingUid === (u.uid || u.id)}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm transition-all disabled:opacity-50"
                                                        >
                                                            <CheckCircle size={14} />
                                                            <span>موافقة وتفعيل الحساب</span>
                                                        </button>
                                                    )}

                                                    {!isBlocked && !isAdmin && (
                                                        <button
                                                            onClick={() => handleBlock(u)}
                                                            disabled={processingUid === (u.uid || u.id)}
                                                            className="flex items-center gap-1 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition-all disabled:opacity-50"
                                                        >
                                                            <ShieldAlert size={14} />
                                                            <span>تعطيل الحساب</span>
                                                        </button>
                                                    )}

                                                    {isBlocked && (
                                                        <button
                                                            onClick={() => handleApprove(u)}
                                                            disabled={processingUid === (u.uid || u.id)}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-50"
                                                        >
                                                            <RotateCcw size={14} />
                                                            <span>إلغاء الحظر وتفعيل</span>
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    ) : (
                        /* ACTIVITY LOG TAB */
                        <div className="space-y-2">
                            {logs.length === 0 ? (
                                <p className="text-center text-gray-500 py-12">لا توجد حركات مسجلة بعد في السجل.</p>
                            ) : (
                                logs.map(log => (
                                    <div key={log.id} className="bg-white border border-gray-200 p-3 rounded-xl flex items-center justify-between gap-3 text-xs">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2 h-2 rounded-full bg-[#002f6c]"></span>
                                            <strong className="text-[#002f6c]">{log.userName}:</strong>
                                            <span className="text-gray-700">{log.details}</span>
                                        </div>
                                        <span className="text-gray-400 whitespace-nowrap font-sans">
                                            {log.dateStr} - {log.timeStr}
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="bg-white p-3 border-t border-gray-200 flex justify-end px-5">
                    <button onClick={onClose} className="px-5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-lg text-xs">
                        إغلاق
                    </button>
                </div>
            </div>
        </div>
    );
}
