import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const srcDir = path.join(__dirname, 'src');
const outIndex = path.join(__dirname, 'index.html');
const outVersion = path.join(__dirname, 'version.json');

// Modules in exact dependency order (must stay in sync with build.ps1).
const modules = [
  'config/firebase.js',
  'config/splashImage.js',
  'utils/helpersAndIcons.js',
  'components/ToastsAndConfirms.js',
  'components/ExecutionModal.js',
  'pages/ActiveVisitForm.js',
  'pages/ArchivePage.js',
  'pages/TrashPage.js',
  'pages/ArchiveDetails.js',
  'pages/ExecutionPage.js',
  'components/InstallmentModal.js',
  'components/BatchPaymentModal.js',
  'components/AddLegacyProjectModal.js',
  'components/ImportLegacyExcelModal.js',
  'components/ProjectDictionaryModal.js',
  'components/InstallmentsGeoView.js',
  'components/InstallmentsTableView.js',
  'pages/InstallmentsPage.js',
  'pages/AnalyticsPage.js',
  'components/ExportModal.js',
  'services/backupService.js',
  'services/authService.js',
  'services/collaborationService.js',
  'components/BackupVersionsModal.js',
  'components/AuthModal.js',
  'components/UserManagementModal.js',
  'components/UserProfileModal.js',
  'components/UnifyNamesModal.js',
  'components/GlobalSearchModal.js',
  'components/EditVisitScheduleModal.js',
  'App.js',
];

function buildApp() {
  const buildId = Date.now().toString();
  const updatedAt = new Date().toISOString();

  let head = fs.readFileSync(path.join(srcDir, 'template-head.html'), 'utf8');
  let tail = fs.readFileSync(path.join(srcDir, 'template-tail.html'), 'utf8');

  // Keep index.html and version.json build IDs synchronized for the auto-updater.
  head = head.replace(
    /name="app-build-id" content="[^"]*"/,
    `name="app-build-id" content="${buildId}"`,
  );
  tail = tail.replace(
    /const CLIENT_BUILD_ID = "[^"]*"/,
    `const CLIENT_BUILD_ID = "${buildId}"`,
  );

  const parts = [head];
  for (const mod of modules) {
    const modPath = path.join(srcDir, mod);
    if (!fs.existsSync(modPath)) {
      console.error(`[Build] Missing required module: ${modPath}`);
      process.exit(1);
    }
    const code = fs.readFileSync(modPath, 'utf8');
    parts.push('// ================================================================');
    parts.push(`// MODULE: ${mod}`);
    parts.push('// ================================================================');
    parts.push(code);
  }
  parts.push(tail);

  const finalHtml = parts.join('\r\n');
  fs.writeFileSync(outIndex, finalHtml, 'utf8');
  fs.writeFileSync(outVersion, JSON.stringify({ buildId, updatedAt }), 'utf8');

  console.log(
    `[Build] Built index.html (${finalHtml.length} chars) and version.json (buildId=${buildId})`,
  );
}

buildApp();
