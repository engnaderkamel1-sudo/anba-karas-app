// ================================================================
// COMPONENT: UserProfileModal (Edit Profile / Display Name)
// ================================================================

function UserProfileModal({ currentUser, onClose, onProfileUpdated }) {
    const [name, setName] = useState(currentUser?.name || '');
    const [phone, setPhone] = useState(currentUser?.phone || '');
    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        const trimmedName = name.trim();
        if (!trimmedName) {
            setErrorMsg('يرجى إدخال اسم الخادم بالكامل.');
            return;
        }

        setIsSaving(true);
        try {
            const updates = {
                name: trimmedName,
                phone: phone.trim()
            };
            const updatedUser = await AuthService.updateUserProfile(currentUser.uid, updates);

            // Also update live presence if collaboration is active
            if (typeof CollaborationService !== 'undefined') {
                CollaborationService.startPresence(updatedUser);
            }

            if (typeof window.notifySuccess === 'function') {
                window.notifySuccess('تم تحديث الاسم والبيانات بنجاح!');
            }
            if (onProfileUpdated) onProfileUpdated(updatedUser);
            onClose();
        } catch (err) {
            console.error('Error updating profile:', err);
            setErrorMsg('حدث خطأ أثناء حفظ البيانات. يرجى المحاولة مرة أخرى.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in" onClick={onClose}>
            <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden border border-gray-100 animate-scale-up" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className="bg-[#002f6c] p-4 text-white flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-amber-400 text-blue-950 font-bold flex items-center justify-center text-sm shadow-md">
                            {(name || currentUser?.email || 'خ')[0].toUpperCase()}
                        </div>
                        <div>
                            <h3 className="font-bold text-sm">تعديل بيانات الحساب</h3>
                            <p className="text-[10px] text-blue-200">الاسم الذي يظهر لزملائك الخدام</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="text-white/80 hover:text-white p-1 rounded-lg transition-colors">
                        <X size={18} />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-5 space-y-4">
                    {errorMsg && (
                        <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl text-xs font-medium">
                            {errorMsg}
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">البريد الإلكتروني (غير قابل للتعديل):</label>
                        <input
                            type="text"
                            disabled
                            value={currentUser?.email || ''}
                            className="w-full px-3 py-2 text-xs bg-gray-100 text-gray-500 rounded-xl border border-gray-200 font-sans text-left cursor-not-allowed"
                            dir="ltr"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">الاسم الكامل (الظاهر للجميع) *:</label>
                        <input
                            type="text"
                            required
                            placeholder="مثال: نادر رضا، جورج سمير..."
                            value={name}
                            onChange={e => setName(e.target.value)}
                            className="w-full px-3 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:border-[#002f6c] outline-none font-bold text-gray-800 transition-all"
                        />
                        <p className="text-[10px] text-gray-400 mt-1">يظهر هذا الاسم في جلسات البث الحي وشريط المتواجدين الآن.</p>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">رقم الهاتف / واتساب (اختياري):</label>
                        <input
                            type="tel"
                            placeholder="01xxxxxxxxx"
                            value={phone}
                            onChange={e => setPhone(e.target.value)}
                            className="w-full px-3 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:border-[#002f6c] outline-none font-sans text-left transition-all"
                            dir="ltr"
                        />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-xs text-gray-600 hover:bg-gray-100 rounded-xl transition-colors font-medium"
                        >
                            إلغاء
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="px-5 py-2 text-xs font-bold text-white bg-[#002f6c] hover:bg-blue-900 rounded-xl transition-all shadow-md flex items-center gap-1.5"
                        >
                            {isSaving ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
