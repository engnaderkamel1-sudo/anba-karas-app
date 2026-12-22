# 🚨 MANDATORY INSTRUCTIONS & TOKEN ECONOMY RULES (قواعد إلزامية وترشيد استهلاك التوكنز)
# مشروع: خدمة الأنبا كاراس - متابعة المشاريع والأقساط

You MUST strictly adhere to the following rules in EVERY turn and across all conversations regarding this project:

## 1. ⚠️ Strict Requirement: Discuss Before Execution (ناقشني قبل ما تنفذ أي حاجة)
- **STRICT PROHIBITION:** DO NOT edit files, replace content, write new code, or push updates before explaining the proposed solution to the user in concise Arabic and receiving explicit user approval ("موافق", "نفذ", etc.).
- Always provide a clear, bulleted breakdown of the issue, root cause, and the proposed technical plan.

## 2. 📉 Token Economy & Context Preservation Rules (قواعد ترشيد استهلاك التوكنز والكريديت)
To conserve 70% to 80% of tokens and avoid context overflow:
1. **Targeted File Reading Only:**
   - NEVER read entire large files (> 100-200 lines) with `view_file` without line range constraints (`StartLine`, `EndLine`).
   - Read only the specific functions or JSX blocks relevant to the requested task.
2. **Minimal and Contiguous Edits:**
   - NEVER overwrite or dump an entire multi-thousand line component. Always use small, precise contiguous blocks with `replace_file_content` or lightweight node scripts.
3. **No Massive Search Dumps:**
   - Limit search outputs and avoid running wide regexes that dump hundreds of lines into context.
4. **Preserve Comments & Functionality:**
   - Maintain all existing comments, calculations, offline caching, and Firestore real-time listeners.
5. **🚫 NO IN-APP IMAGE GENERATION (منع توليد أو تعديل الصور داخلياً لتوفير الرصيد):**
   - NEVER call `generate_image` or use image editing tools internally as they consume huge amounts of credit and tokens.
   - Always provide the user with a tailored, professional English prompt (برومبت) to use externally (e.g. cleanup.pictures, Canva, Midjourney, Photoshop) alongside quick free tool recommendations.
6. **🚫 NO UNNECESSARY OR BULK FILE READING (منع قراءة ملفات غير معنية دون إذن مسبق):**
   - NEVER read, scan, compile, or test all/multiple project files in bulk.
   - When an error occurs, ONLY inspect the specific lines in the single file directly causing the error.
   - If there is any rare need to inspect additional files, you MUST ask for user permission first, explain the exact technical reason, and wait for approval before reading.
7. **🧠 Proactive Model Escalation Advice (اقتراح الترقية لموديل أعلى عند المهام المعقدة):**
   - إذا طلب المستخدم مهمة برمجية مركبة (مثل إعادة هيكلة عميقة للبيانات، خوارزميات معقدة، أو تتبع أخطاء متشابكة متعددة الأطراف) وشعر المساعد أن الموديل الحالي قد يتعثر فيها أو يستهلك محاولات وتوكنز كثيرة دون دقة:
   - **يجب على المساعد إبلاغ المستخدم فوراً وبكل أمانة قبل البدء**، واقتراح التبديل إلى موديل أعلى وأذكى (مثل الموديلات الأكبر / Pro أو تشغيل ميزة التفكير العميق) لضمان تنفيذ المهمة بدقة ومن أول مرة دون إهدار للوقت والرصيد.

## 3. 📂 Project Locations & Reference Documentation:
- **Comprehensive Handover Document:** `D:\Nader\المنيا\handover_context.md`
- **Source Code Directory:** `D:\Nader\المنيا\App\src\`
- **Bundler Script:** `D:\Nader\المنيا\App\build.ps1`
- **GitHub Push & Sync Script:** `push_to_github.ps1`
- **Excel Sample Sheet:** `D:\Nader\المنيا\المنيا 2026 مايو.xlsx`

## 4. 🚀 Build & Deployment Protocol:
After receiving user approval and making approved edits:
1. Locally, you may run `D:\Nader\المنيا\App\build.ps1` (or `node build.mjs` inside `D:\Nader\المنيا\App`) to verify the bundle.
2. The local Git repository is at `D:\Nader\المنيا\App` (connected to `engnaderkamel1-sudo/anba-karas-app`). Always run `git pull` before starting work and `git push` after changes.
3. On Vercel, `vercel.json` automatically runs `node build.mjs` on every push to `main` (so cloud/mobile edits to `src/` automatically build `index.html` and `version.json`).
4. Inform the user concisely of the outcome.
