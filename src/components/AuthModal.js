// ================================================================
// COMPONENT: Auth Modal (Login, Register, Forgot Password, Pending)
// ================================================================

function AuthModal({ userProfile, onAuthSuccess }) {
    const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
    
    // Login form state
    const [loginEmail, setLoginEmail] = useState('');
    const [loginPassword, setLoginPassword] = useState('');
    const [rememberMe, setRememberMe] = useState(true);
    const [showLoginPassword, setShowLoginPassword] = useState(false);
    const [showRegPassword, setShowRegPassword] = useState(false);

    // Register form state
    const [regName, setRegName] = useState('');
    const [regPhone, setRegPhone] = useState('');
    const [regEmail, setRegEmail] = useState('');
    const [regPassword, setRegPassword] = useState('');
    const [regConfirmPassword, setRegConfirmPassword] = useState('');

    // Forgot password state
    const [forgotEmail, setForgotEmail] = useState('');
    const [resetSent, setResetSent] = useState(false);

    const [isLoading, setIsLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const handleLogin = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        if (!loginEmail.trim() || !loginPassword) {
            setErrorMsg('يرجى إدخال البريد الإلكتروني وكلمة السر.');
            return;
        }

        setIsLoading(true);
        try {
            const profile = await AuthService.loginUser(loginEmail, loginPassword);
            if (onAuthSuccess) onAuthSuccess(profile);
        } catch (err) {
            console.error(err);
            if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
                setErrorMsg('البريد الإلكتروني أو كلمة السر غير صحيحة.');
            } else if (err.code === 'auth/too-many-requests') {
                setErrorMsg('تم حظر المحاولات مؤقتاً بسبب تكرار كلمة السر الخاطئة. يرجى المحاولة لاحقاً.');
            } else {
                setErrorMsg(err.message || 'فشل تسجيل الدخول. تأكد من تفعيل الاتصال بالإنترنت.');
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        setErrorMsg('');

        if (!regName.trim()) {
            setErrorMsg('يرجى كتابة اسم الخادم بالكامل.');
            return;
        }
        if (!regEmail.trim() || !regEmail.includes('@')) {
            setErrorMsg('يرجى إدخال بريد إلكتروني صحيح.');
            return;
        }
        if (regPassword.length < 6) {
            setErrorMsg('كلمة السر يجب ألا تقل عن 6 أحرف أو أرقام.');
            return;
        }
        if (regPassword !== regConfirmPassword) {
            setErrorMsg('كلمتا السر غير متطابقتين.');
            return;
        }

        setIsLoading(true);
        try {
            const profile = await AuthService.registerUser(regName, regPhone, regEmail, regPassword);
            if (profile && (profile.role === 'admin' || profile.status === 'approved')) {
                window.notifySuccess('تم تسجيل دخولك بنجاح كمسؤول للنظام!');
            } else {
                window.notifySuccess('تم إرسال طلب الحساب وهو قيد المراجعة والاعتماد!');
            }
            if (onAuthSuccess) onAuthSuccess(profile);
        } catch (err) {
            console.error(err);
            if (err.code === 'auth/email-already-in-use') {
                setErrorMsg('هذا البريد الإلكتروني مسجل بالفعل. يمكنك التبديل لتبويب "تسجيل الدخول" والدخول به.');
            } else if (err.code === 'auth/invalid-email') {
                setErrorMsg('صيغة البريد الإلكتروني غير صحيحة.');
            } else {
                setErrorMsg(err.message || 'حدث خطأ أثناء إنشاء الحساب.');
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleForgotPassword = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        if (!forgotEmail.trim() || !forgotEmail.includes('@')) {
            setErrorMsg('يرجى إدخال البريد الإلكتروني بشكل صحيح.');
            return;
        }

        setIsLoading(true);
        try {
            await AuthService.sendPasswordReset(forgotEmail);
            setResetSent(true);
            window.notifySuccess('تم إرسال رابط استعادة كلمة السر إلى بريدك الإلكتروني.');
        } catch (err) {
            console.error(err);
            if (err.code === 'auth/user-not-found') {
                setErrorMsg('لا يوجد حساب مسجل بهذا البريد الإلكتروني.');
            } else {
                setErrorMsg('حدث خطأ أثناء إرسال الرابط. تأكد من صحة البريد.');
            }
        } finally {
            setIsLoading(false);
        }
    };

    // PENDING APPROVAL SCREEN
    if (userProfile && userProfile.status === 'pending') {
        return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gradient-to-br from-[#001f4c] via-[#002f6c] to-[#011430] text-white animate-fade-in">
                <div className="bg-white text-gray-900 rounded-3xl shadow-2xl p-6 sm:p-8 max-w-md w-full text-center border-t-4 border-amber-400">
                    <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-inner">
                        <Clock size={36} className="animate-pulse" />
                    </div>
                    
                    <h2 className="text-xl font-black text-[#002f6c] mb-2">الحساب قيد المراجعة والاعتماد</h2>
                    
                    <p className="text-sm text-gray-600 leading-relaxed mb-6">
                        أهلاً بك يا خادم <strong className="text-blue-900">{userProfile.name || userProfile.email}</strong>. 
                        تم تسجيل طلب انضمامك بنجاح، ولدواعي أمن وسرية بيانات إخوة الرب، يلزم موافقة مسؤول الخدمة لتفعيل حسابك أولاً.
                    </p>

                    <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3 text-xs text-blue-900 text-right space-y-1.5 mb-6">
                        <div className="flex justify-between">
                            <span className="text-gray-500">البريد:</span>
                            <span className="font-bold font-sans">{userProfile.email}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-gray-500">حالة الحساب:</span>
                            <span className="font-bold text-amber-600">بانتظار موافقة المسؤول</span>
                        </div>
                    </div>

                    <div className="flex flex-col gap-2">
                        <button 
                            onClick={() => window.location.reload()}
                            className="w-full py-2.5 bg-[#002f6c] hover:bg-[#001f4c] text-white font-bold rounded-xl text-sm transition-all shadow-md flex items-center justify-center gap-2"
                        >
                            <RotateCcw size={16} /> فحص وتحديث الحالة الآن
                        </button>
                        <button 
                            onClick={() => AuthService.logoutUser(userProfile).then(() => window.location.reload())}
                            className="w-full py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-1.5"
                        >
                            <LogOut size={14} /> تسجيل الخروج
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // BLOCKED SCREEN
    if (userProfile && userProfile.status === 'blocked') {
        return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 text-white animate-fade-in">
                <div className="bg-white text-gray-900 rounded-2xl p-8 max-w-sm w-full text-center border-t-4 border-rose-500">
                    <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <ShieldAlert size={36} />
                    </div>
                    <h2 className="text-xl font-black text-rose-700 mb-2">تم تعطيل هذا الحساب</h2>
                    <p className="text-sm text-gray-600 mb-6">
                        يرجى مراجعة مسؤول الخدمة لمعرفة سبب تعطيل الحساب.
                    </p>
                    <button 
                        onClick={() => AuthService.logoutUser(userProfile).then(() => window.location.reload())}
                        className="w-full py-2.5 bg-gray-800 text-white font-bold rounded-xl text-sm"
                    >
                        تسجيل الخروج
                    </button>
                </div>
            </div>
        );
    }

    // MAIN AUTH SCREEN (LOGIN / REGISTER / FORGOT)
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-gradient-to-br from-[#001433] via-[#002f6c] to-[#011430] text-gray-900 overflow-y-auto">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-white/20 animate-fade-in my-auto">
                
                {/* Header with App Logo & Saint Image */}
                <div className="bg-gradient-to-b from-[#002f6c] to-[#001f4c] p-6 text-white text-center relative">
                    <div className="w-16 h-16 rounded-full mx-auto p-0.5 bg-gradient-to-tr from-amber-400 to-yellow-200 shadow-lg mb-3">
                        <img src={typeof ANBA_KARAS_SPLASH_IMAGE !== "undefined" ? ANBA_KARAS_SPLASH_IMAGE : ""} alt="أنبا كاراس" className="w-full h-full object-cover rounded-full" />
                    </div>
                    <h1 className="text-xl font-black text-amber-300">خدمة الأنبا كاراس</h1>
                    <p className="text-xs text-blue-200 mt-0.5">متابعة واعتماد المشاريع والأقساط</p>
                </div>

                {/* Tabs for Login / Register */}
                <div className="flex border-b border-gray-200 bg-gray-50/80">
                    <button
                        type="button"
                        onClick={() => { setMode('login'); setErrorMsg(''); }}
                        className={`flex-1 py-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all ${
                            mode === 'login' 
                                ? 'bg-white text-[#002f6c] border-b-2 border-[#002f6c] shadow-sm' 
                                : 'text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        <User size={16} />
                        <span>تسجيل الدخول</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => { setMode('register'); setErrorMsg(''); }}
                        className={`flex-1 py-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all ${
                            mode === 'register' 
                                ? 'bg-white text-[#002f6c] border-b-2 border-[#002f6c] shadow-sm' 
                                : 'text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        <Users size={16} />
                        <span>إنشاء حساب خادم جديد</span>
                    </button>
                </div>

                {/* Body Form */}
                <div className="p-6">
                    {errorMsg && (
                        <div className="mb-4 bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl text-xs font-medium flex items-start gap-2 animate-shake">
                            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-500" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    {/* 1. LOGIN FORM */}
                    {mode === 'login' && (
                        <form onSubmit={handleLogin} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">البريد الإلكتروني:</label>
                                <div className="relative">
                                    <Mail size={16} className="absolute right-3 top-3 text-gray-400" />
                                    <input
                                        type="email"
                                        required
                                        placeholder="example@gmail.com"
                                        value={loginEmail}
                                        onChange={e => setLoginEmail(e.target.value)}
                                        className="w-full pr-9 pl-3 py-2 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:border-[#002f6c] focus:outline-none transition-all font-sans text-left"
                                        dir="ltr"
                                    />
                                </div>
                            </div>

                            <div>
                                <div className="flex justify-between items-center mb-1">
                                    <label className="block text-xs font-bold text-gray-700">كلمة السر:</label>
                                    <button 
                                        type="button" 
                                        onClick={() => { setMode('forgot'); setErrorMsg(''); setResetSent(false); }}
                                        className="text-[11px] text-blue-700 hover:underline font-bold"
                                    >
                                        نسيت كلمة السر؟
                                    </button>
                                </div>
                                <div className="relative">
                                    <Lock size={16} className="absolute right-3 top-3 text-gray-400" />
                                    <input
                                        type={showLoginPassword ? "text" : "password"}
                                        required
                                        placeholder="••••••••"
                                        value={loginPassword}
                                        onChange={e => setLoginPassword(e.target.value)}
                                        className="w-full pr-9 pl-10 py-2 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:border-[#002f6c] focus:outline-none transition-all font-sans text-left"
                                        dir="ltr"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowLoginPassword(prev => !prev)}
                                        className="absolute left-3 top-2.5 text-gray-400 hover:text-gray-700 transition-colors p-0.5 rounded"
                                        tabIndex={-1}
                                        title={showLoginPassword ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
                                    >
                                        {showLoginPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-center justify-between text-xs text-gray-600 pt-1">
                                <label className="flex items-center gap-2 cursor-pointer select-none">
                                    <input 
                                        type="checkbox" 
                                        checked={rememberMe} 
                                        onChange={e => setRememberMe(e.target.checked)} 
                                        className="rounded text-[#002f6c] focus:ring-0"
                                    />
                                    <span>تذكر تسجيل دخولي دائماً</span>
                                </label>
                            </div>

                            <button
                                type="submit"
                                disabled={isLoading}
                                className="w-full mt-2 py-3 bg-[#002f6c] hover:bg-[#001f4c] text-white font-bold rounded-xl text-sm transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {isLoading ? (
                                    <><Clock size={16} className="animate-spin" /> جاري التحقق والدخول...</>
                                ) : (
                                    <><User size={16} /> دخول للتطبيق</>
                                )}
                            </button>
                        </form>
                    )}

                    {/* 2. REGISTER FORM */}
                    {mode === 'register' && (
                        <form onSubmit={handleRegister} className="space-y-3">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">الاسم بالكامل (ثلاثي):</label>
                                <div className="relative">
                                    <User size={16} className="absolute right-3 top-3 text-gray-400" />
                                    <input
                                        type="text"
                                        required
                                        placeholder="الخادم / مينا سمير"
                                        value={regName}
                                        onChange={e => setRegName(e.target.value)}
                                        className="w-full pr-9 pl-3 py-2 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:border-[#002f6c] focus:outline-none transition-all"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">رقم الهاتف (اختياري):</label>
                                <div className="relative">
                                    <Phone size={16} className="absolute right-3 top-3 text-gray-400" />
                                    <input
                                        type="tel"
                                        placeholder="012xxxxxxxx"
                                        value={regPhone}
                                        onChange={e => setRegPhone(e.target.value)}
                                        className="w-full pr-9 pl-3 py-2 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:border-[#002f6c] focus:outline-none transition-all font-sans text-left"
                                        dir="ltr"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">البريد الإلكتروني:</label>
                                <div className="relative">
                                    <Mail size={16} className="absolute right-3 top-3 text-gray-400" />
                                    <input
                                        type="email"
                                        required
                                        placeholder="servant@gmail.com"
                                        value={regEmail}
                                        onChange={e => setRegEmail(e.target.value)}
                                        className="w-full pr-9 pl-3 py-2 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:border-[#002f6c] focus:outline-none transition-all font-sans text-left"
                                        dir="ltr"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1">كلمة السر:</label>
                                    <div className="relative">
                                        <input
                                            type={showRegPassword ? "text" : "password"}
                                            required
                                            placeholder="••••••••"
                                            value={regPassword}
                                            onChange={e => setRegPassword(e.target.value)}
                                            className="w-full pr-3 pl-8 py-2 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:border-[#002f6c] focus:outline-none transition-all font-sans text-left"
                                            dir="ltr"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowRegPassword(prev => !prev)}
                                            className="absolute left-2 top-2.5 text-gray-400 hover:text-gray-700 p-0.5"
                                            tabIndex={-1}
                                        >
                                            {showRegPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                                        </button>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1">تأكيد كلمة السر:</label>
                                    <div className="relative">
                                        <input
                                            type={showRegPassword ? "text" : "password"}
                                            required
                                            placeholder="••••••••"
                                            value={regConfirmPassword}
                                            onChange={e => setRegConfirmPassword(e.target.value)}
                                            className="w-full pr-3 pl-8 py-2 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:border-[#002f6c] focus:outline-none transition-all font-sans text-left"
                                            dir="ltr"
                                        />
                                    </div>
                                </div>
                            </div>

                            <p className="text-[11px] text-gray-500 bg-amber-50 p-2 rounded-lg border border-amber-200">
                                🔒 لحماية وسرية البيانات، سيتم تفعيل حسابك مباشرة فور موافقة مسؤول الخدمة.
                            </p>

                            <button
                                type="submit"
                                disabled={isLoading}
                                className="w-full mt-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {isLoading ? (
                                    <><Clock size={16} className="animate-spin" /> جاري إنشاء الحساب...</>
                                ) : (
                                    <><Users size={16} /> تسجيل الحساب وإرسال للموافقة</>
                                )}
                            </button>
                        </form>
                    )}

                    {/* 3. FORGOT PASSWORD FORM */}
                    {mode === 'forgot' && (
                        <div className="space-y-4">
                            <div className="text-center">
                                <Key size={32} className="text-amber-500 mx-auto mb-2" />
                                <h3 className="font-bold text-base text-gray-800">استعادة كلمة السر</h3>
                                <p className="text-xs text-gray-500 mt-1">
                                    أدخل بريدك الإلكتروني المسجل وسيقوم النظام بإرسال رابط رسمي آمن لتعيين كلمة سر جديدة.
                                </p>
                            </div>

                            {resetSent ? (
                                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl text-xs text-center space-y-3">
                                    <p className="font-bold">✅ تم إرسال رابط التعيين بنجاح!</p>
                                    <p>يرجى فحص صندوق الوارد (أو مجلد الرسائل غير المرغوب فيها Spam) في بريدك الإلكتروني واتباع الرابط.</p>
                                    <button
                                        onClick={() => { setMode('login'); setResetSent(false); }}
                                        className="w-full py-2 bg-emerald-600 text-white font-bold rounded-lg"
                                    >
                                        العودة لتسجيل الدخول
                                    </button>
                                </div>
                            ) : (
                                <form onSubmit={handleForgotPassword} className="space-y-3">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 mb-1">البريد الإلكتروني:</label>
                                        <div className="relative">
                                            <Mail size={16} className="absolute right-3 top-3 text-gray-400" />
                                            <input
                                                type="email"
                                                required
                                                placeholder="your-email@gmail.com"
                                                value={forgotEmail}
                                                onChange={e => setForgotEmail(e.target.value)}
                                                className="w-full pr-9 pl-3 py-2 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:border-[#002f6c] focus:outline-none transition-all font-sans text-left"
                                                dir="ltr"
                                            />
                                        </div>
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={isLoading}
                                        className="w-full py-2.5 bg-[#002f6c] hover:bg-[#001f4c] text-white font-bold rounded-xl text-sm transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
                                    >
                                        {isLoading ? <Clock size={16} className="animate-spin" /> : <Key size={16} />}
                                        <span>إرسال رابط استعادة كلمة السر</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => { setMode('login'); setErrorMsg(''); }}
                                        className="w-full py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs transition-all"
                                    >
                                        إلغاء والعودة للدخول
                                    </button>
                                </form>
                            )}
                        </div>
                    )}
                </div>

                {/* Footer Security Notice */}
                <div className="bg-gray-50 px-6 py-3 border-t border-gray-100 text-center text-[11px] text-gray-400 flex items-center justify-center gap-1">
                    <Shield size={12} className="text-emerald-500" />
                    <span>منظومة آمنة ومحمية بـ Firebase Security Rules</span>
                </div>
            </div>
        </div>
    );
}
