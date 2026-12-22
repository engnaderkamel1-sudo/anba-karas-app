// ================================================================
// SERVICE: Backup, File Versions & Excel Export Service
// ================================================================

const BackupService = (() => {
    let backupTimer = null;
    let hasEditsToday = false;

    // Helper: format YYYY-MM-DD
    const getTodayDateStr = () => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    // Build full structured Excel workbook from all visits data
    const generateAllDataWorkbook = (allVisits = []) => {
        if (typeof XLSX === 'undefined') {
            console.error('XLSX library is not loaded');
            return null;
        }

        const wb = XLSX.utils.book_new();

        // 1. SHEET: الحالات والزيارات
        const casesRows = [
            ['مسلسل', 'مكان الزيارة', 'تاريخ الزيارة', 'اسم المنطقة', 'اسم القرية', 'اسم الكنيسة', 'أسماء الخدام', 'اسم الحالة', 'الرقم القومي', 'الموبايل', 'نوع المشروع المقترح', 'قيمة المشروع (مبدئي)', 'قيمة القسط (مبدئي)', 'حالة المشروع', 'ملاحظات']
        ];

        // 2. SHEET: مشاريع التنفيذ
        const projectsRows = [
            ['مسلسل المشروع', 'تاريخ التنفيذ', 'اسم الحالة', 'الكنيسة', 'القرية', 'المنطقة', 'مكان الزيارة', 'نوع المشروع المقترح', 'نوع المشروع المنفذ', 'القيمة المعتمدة', 'القيمة المنفذة', 'القسط المنفذ', 'حالة التنفيذ', 'ملاحظات']
        ];

        // 3. SHEET: الأقساط والتحصيل
        const installmentsRows = [
            ['مسلسل القسط', 'اسم الحالة', 'الكنيسة', 'المنطقة', 'المشروع المنفذ', 'رقم القسط', 'قيمة القسط المطلوب', 'المبلغ المدفوع', 'المتبقي', 'حالة السداد', 'تاريخ الاستحقاق', 'تاريخ الدفع الفعلي', 'اسم المحصل', 'ملاحظات']
        ];

        let caseIdx = 1;
        let projIdx = 1;
        let instIdx = 1;

        allVisits.filter(v => !v.isDeleted).forEach(visit => {
            const loc = visit.location || '';
            const vDate = visit.date || '';
            (visit.churches || []).forEach(church => {
                const reg = church.regionName || '';
                const vil = church.villageName || '';
                const chName = church.churchName || '';

                // Extract all cases whether in servantsGroups or legacy church.cases
                const churchCases = [];
                if (Array.isArray(church.servantsGroups) && church.servantsGroups.length > 0) {
                    church.servantsGroups.forEach(sg => {
                        (sg.cases || []).forEach(c => {
                            churchCases.push({ caseData: c, servants: sg.servantsNames || '' });
                        });
                    });
                } else if (Array.isArray(church.cases) && church.cases.length > 0) {
                    church.cases.forEach(c => {
                        churchCases.push({ caseData: c, servants: church.servantName || '' });
                    });
                }

                churchCases.forEach(({ caseData: c, servants }) => {
                    const isExec = c.status === 'executed' || c.status === 'منفذ';
                    const isCancelled = c.status === 'cancelled' || c.status === 'ملغى';
                    const statusLabel = isExec ? 'مشروع منفذ' : (isCancelled ? 'ملغى' : 'موافقة مبدئية');

                    const caseDisplayName = c.name || c.caseName || '';
                    const projVal = parseFloat(c.projectValue) || parseFloat(c.projectCost) || 0;
                    const instVal = parseFloat(c.installmentAmount) || 0;
                    const execVal = isExec && c.executedProjectValue ? parseFloat(c.executedProjectValue) : (isExec ? projVal : 0);
                    const execInstVal = isExec && c.executedInstallmentAmount ? parseFloat(c.executedInstallmentAmount) : (isExec ? instVal : 0);
                    const execType = isExec ? (c.executedProjectType || c.projectType || '') : '';
                    const execDate = isExec ? (c.executionDate || '') : '';

                    let fullNotes = c.notes || '';
                    if (c.executionNotes) {
                        fullNotes = fullNotes ? `${fullNotes} | ملاحظات التنفيذ: ${c.executionNotes}` : `ملاحظات التنفيذ: ${c.executionNotes}`;
                    }

                    // 1. Record in Cases Sheet
                    casesRows.push([
                        caseIdx++,
                        loc,
                        vDate,
                        reg,
                        vil,
                        chName,
                        servants,
                        caseDisplayName,
                        c.nationalId || '',
                        c.phone || '',
                        c.projectType || '',
                        projVal,
                        instVal,
                        statusLabel,
                        fullNotes
                    ]);

                    // 2. Record in Executed Projects Sheet (ONLY if executed!)
                    if (isExec) {
                        projectsRows.push([
                            projIdx++,
                            execDate,
                            caseDisplayName,
                            chName,
                            vil,
                            reg,
                            loc,
                            c.projectType || '',
                            execType || c.projectType || '',
                            projVal,
                            execVal,
                            execInstVal,
                            'منفذ',
                            fullNotes
                        ]);
                    }

                    // 3. Record in Installments Sheet (from c.payments or legacy c.installments)
                    const paymentsList = Array.isArray(c.payments) && c.payments.length > 0 
                        ? c.payments 
                        : (Array.isArray(c.installments) ? c.installments : []);

                    if (paymentsList.length > 0) {
                        paymentsList.forEach((pay, pIdx) => {
                            const pAmount = parseFloat(pay.amount || pay.amountPaid) || 0;
                            const pDate = pay.paidDate || pay.date || '';
                            const pNotes = pay.notes || '';
                            installmentsRows.push([
                                instIdx++,
                                caseDisplayName,
                                chName,
                                reg,
                                execType || c.projectType || '',
                                pay.installmentNumber || (pIdx + 1),
                                execInstVal || instVal,
                                pAmount,
                                Math.max(0, (execVal || projVal) - pAmount),
                                'مسدد',
                                pay.dueDate || pDate,
                                pDate,
                                pay.collectorName || servants || '',
                                pNotes
                            ]);
                        });
                    }
                });
            });
        });

        // 4. SHEET: إحصائيات عامة
        const summaryRows = [
            ['البند الإحصائي', 'القيمة'],
            ['تاريخ إنشاء النسخة', new Date().toLocaleString('ar-EG')],
            ['إجمالي عدد الزيارات النشطة', allVisits.filter(v => !v.isDeleted).length],
            ['إجمالي عدد الحالات المسجلة', caseIdx - 1],
            ['إجمالي المشاريع المنفذة', projIdx - 1],
            ['إجمالي سجلات الأقساط', instIdx - 1]
        ];

        const wsCases = XLSX.utils.aoa_to_sheet(casesRows);
        const wsProjects = XLSX.utils.aoa_to_sheet(projectsRows);
        const wsInstallments = XLSX.utils.aoa_to_sheet(installmentsRows);
        const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);

        XLSX.utils.book_append_sheet(wb, wsSummary, 'ملخص عام');
        XLSX.utils.book_append_sheet(wb, wsProjects, 'مشاريع التنفيذ');
        XLSX.utils.book_append_sheet(wb, wsInstallments, 'الأقساط والتحصيل');
        XLSX.utils.book_append_sheet(wb, wsCases, 'سجل الحالات والزيارات');

        return wb;
    };

    // Download Excel on device
    const downloadExcelBackup = (allVisits, customName = '') => {
        const wb = generateAllDataWorkbook(allVisits);
        if (!wb) return;
        const filename = customName || `نسخة_احتياطية_خدمة_الانبا_كاراس_${getTodayDateStr()}.xlsx`;
        XLSX.writeFile(wb, filename);
    };

    // Download raw JSON snapshot
    const downloadJsonBackup = (snapshotData, customName = '') => {
        const filename = customName || `backup_anba_karas_${getTodayDateStr()}.json`;
        const blob = new Blob([JSON.stringify(snapshotData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    // Prune Firestore backups keeping only the latest 30 versions (and notify drive webhook if configured)
    const pruneOldBackups = async (dbInstance) => {
        if (!dbInstance) return;
        try {
            const snap = await dbInstance.collection('backups').orderBy('updatedAt', 'desc').get();
            const docs = snap.docs;
            if (docs.length > 30) {
                const toDelete = docs.slice(30);
                const batch = dbInstance.batch();
                const deletedDates = [];
                toDelete.forEach(doc => {
                    const data = doc.data() || {};
                    if (data.date) deletedDates.push(data.date);
                    batch.delete(doc.ref);
                });
                await batch.commit();
                console.log(`[BackupService] Pruned ${toDelete.length} old backup(s) exceeding 30 limit.`);

                // Optional: notify Google Drive webhook to remove files older than 30 if webhook is configured
                const driveWebhookUrl = localStorage.getItem('anba_karas_drive_webhook_url');
                if (driveWebhookUrl && deletedDates.length > 0) {
                    try {
                        fetch(driveWebhookUrl, {
                            method: 'POST',
                            mode: 'no-cors',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                action: 'prune_old_backups',
                                keepLimit: 30,
                                deletedDates: deletedDates
                            })
                        }).catch(() => {});
                    } catch(e) {}
                }
            }
        } catch (e) {
            console.warn('[BackupService] Backup pruning error:', e);
        }
    };

    // Keep only latest N daily localStorage backup keys so browser storage quota never overflows
    const pruneLocalBackups = (keepDays = 2) => {
        try {
            const keys = [];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith('anba_karas_backup_')) keys.push(k);
            }
            if (keys.length > keepDays) {
                keys.sort().reverse();
                keys.slice(keepDays).forEach(oldKey => localStorage.removeItem(oldKey));
            }
        } catch (e) {}
    };

    // Compute backup summary metrics without duplicating case-traversal loops
    const computeBackupStats = (allVisits = []) => {
        let totalCases = 0;
        let totalProjects = 0;
        const active = (allVisits || []).filter(v => !v.isDeleted);
        active.forEach(v => {
            (v.churches || []).forEach(ch => {
                const casesList = [];
                if (Array.isArray(ch.servantsGroups) && ch.servantsGroups.length > 0) {
                    ch.servantsGroups.forEach(sg => (sg.cases || []).forEach(c => casesList.push(c)));
                } else if (Array.isArray(ch.cases)) {
                    ch.cases.forEach(c => casesList.push(c));
                }

                casesList.forEach(c => {
                    totalCases++;
                    if (c.status === 'executed' || c.status === 'منفذ') {
                        totalProjects++;
                    }
                });
            });
        });
        return {
            visitsCount: active.length,
            casesCount: totalCases,
            projectsCount: totalProjects
        };
    };

    // Save backup payload directly or chunked if JSON exceeds Firestore 1MB doc limit
    const writeBackupToFirestore = async (dbInstance, docId, basePayload, visitsJson, mergeParent = false) => {
        const approxBytes = typeof Blob !== 'undefined' ? new Blob([visitsJson]).size : visitsJson.length * 2;
        const parentRef = dbInstance.collection('backups').doc(docId);

        if (approxBytes < 820000) {
            const payload = { ...basePayload, isChunked: false, chunkCount: 0, data: visitsJson };
            await parentRef.set(payload, mergeParent ? { merge: true } : undefined);
            return;
        }

        const CHUNK_CHAR_SIZE = 350000;
        const chunks = [];
        for (let i = 0; i < visitsJson.length; i += CHUNK_CHAR_SIZE) {
            chunks.push(visitsJson.slice(i, i + CHUNK_CHAR_SIZE));
        }

        for (let i = 0; i < chunks.length; i++) {
            await parentRef.collection('chunks').doc(String(i)).set({ index: i, chunk: chunks[i] });
        }

        const metaPayload = {
            ...basePayload,
            isChunked: true,
            chunkCount: chunks.length,
            data: ''
        };
        await parentRef.set(metaPayload, mergeParent ? { merge: true } : undefined);
    };

    // Read and parse visits array from either direct or chunked backup
    const readBackupData = async (dbInstance, backup) => {
        if (!backup) return [];
        if (!backup.isChunked) {
            return JSON.parse(backup.data || '[]');
        }
        if (!dbInstance) throw new Error('Database unavailable to read chunked backup');
        const snap = await dbInstance.collection('backups').doc(backup.id).collection('chunks').get();
        const parts = snap.docs
            .map(d => d.data())
            .sort((a, b) => (a.index || 0) - (b.index || 0))
            .map(d => d.chunk || '');
        return JSON.parse(parts.join('') || '[]');
    };

    // Perform actual save/update of today's backup
    const commitTodayBackup = async (dbInstance, allVisits) => {
        if (!dbInstance || !allVisits || allVisits.length === 0) return;
        const todayStr = getTodayDateStr();
        const docId = `backup_${todayStr}`;

        try {
            const stats = computeBackupStats(allVisits);
            const visitsJson = JSON.stringify(allVisits);

            // 1. Save to local cache first (keep only last 2 days to protect browser quota)
            try {
                pruneLocalBackups(1);
                localStorage.setItem(`anba_karas_backup_${todayStr}`, JSON.stringify({
                    date: todayStr,
                    updatedAt: Date.now(),
                    visits: allVisits
                }));
            } catch (e) {
                console.warn('Local backup caching error:', e);
            }

            // 2. Save/Update in Firestore under 'backups' collection (auto-chunked if large)
            const basePayload = {
                date: todayStr,
                updatedAt: Date.now(),
                formattedDate: new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
                visitsCount: stats.visitsCount,
                casesCount: stats.casesCount,
                projectsCount: stats.projectsCount
            };

            await writeBackupToFirestore(dbInstance, docId, basePayload, visitsJson, true);
            console.log(`[BackupService] Today's backup successfully updated: ${docId}`);

            // 3. Keep only latest 30 backups in Firestore
            await pruneOldBackups(dbInstance);

            // 4. Send to Webhook / Google Drive if configured
            const driveWebhookUrl = localStorage.getItem('anba_karas_drive_webhook_url');
            if (driveWebhookUrl) {
                sendBackupToDriveWebhook(driveWebhookUrl, allVisits, todayStr);
            }

        } catch (err) {
            console.error('[BackupService] Failed to commit backup:', err);
        }
    };

    // Send backup to Google Apps Script Webhook (for Google Drive auto upload)
    const sendBackupToDriveWebhook = async (webhookUrl, allVisits, dateStr) => {
        try {
            const payload = {
                action: 'upload_backup',
                date: dateStr,
                filename: `نسخة_احتياطية_خدمة_الانبا_كاراس_${dateStr}.json`,
                timestamp: Date.now(),
                data: allVisits
            };
            await fetch(webhookUrl, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            console.log('[BackupService] Dispatched backup to Google Drive webhook.');
        } catch (e) {
            console.warn('[BackupService] Webhook upload error:', e);
        }
    };

    // Debounced trigger called whenever ANY edit happens (accepts array or getter for freshest snapshot)
    const notifyDataChanged = (dbInstance, visitsOrGetter) => {
        hasEditsToday = true;
        try {
            localStorage.setItem('anba_karas_has_edits_' + getTodayDateStr(), 'true');
        } catch(e) {}

        // Debounce: update backup 5 seconds after edits stop
        if (backupTimer) clearTimeout(backupTimer);
        backupTimer = setTimeout(() => {
            const latestVisits = typeof visitsOrGetter === 'function' ? visitsOrGetter() : visitsOrGetter;
            commitTodayBackup(dbInstance, latestVisits);
        }, 5000);
    };

    // Emergency/Manual immediate snapshot
    const createManualSnapshot = async (dbInstance, allVisits, label = 'يدوية') => {
        const todayStr = getTodayDateStr();
        const timeStr = new Date().toTimeString().split(' ')[0].replace(/:/g, '-');
        const docId = `backup_${todayStr}_${timeStr}`;

        const stats = computeBackupStats(allVisits);
        const visitsJson = JSON.stringify(allVisits || []);

        const basePayload = {
            date: todayStr,
            time: timeStr,
            label,
            updatedAt: Date.now(),
            formattedDate: new Date().toLocaleString('ar-EG'),
            visitsCount: stats.visitsCount,
            casesCount: stats.casesCount,
            projectsCount: stats.projectsCount
        };

        if (dbInstance) {
            await writeBackupToFirestore(dbInstance, docId, basePayload, visitsJson, false);
            await pruneOldBackups(dbInstance);
        }
        return docId;
    };

    return {
        getTodayDateStr,
        generateAllDataWorkbook,
        downloadExcelBackup,
        downloadJsonBackup,
        commitTodayBackup,
        notifyDataChanged,
        createManualSnapshot,
        pruneOldBackups,
        readBackupData
    };
})();
