param(
    [switch]$Watch
)

$appDir = $PSScriptRoot
if (-not $appDir) { $appDir = (Get-Location).Path }
$srcDir = Join-Path $appDir "src"
$outIndex = Join-Path $appDir "index.html"

$utf8 = [System.Text.Encoding]::UTF8
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Build-App {
    Write-Host "[Build] Bundling modular files from src/ into index.html..." -ForegroundColor Cyan

    $head = [System.IO.File]::ReadAllText((Join-Path $srcDir "template-head.html"), $utf8)
    $tail = [System.IO.File]::ReadAllText((Join-Path $srcDir "template-tail.html"), $utf8)

    # Modules in exact dependency order:
    $modules = @(
        "config/firebase.js",
        "config/splashImage.js",
        "utils/helpersAndIcons.js",
        "components/ToastsAndConfirms.js",
        "components/ExecutionModal.js",
        "pages/ActiveVisitForm.js",
        "pages/ArchivePage.js",
        "pages/TrashPage.js",
        "pages/ArchiveDetails.js",
        "pages/ExecutionPage.js",
        "components/InstallmentModal.js",
        "components/BatchPaymentModal.js",
        "components/AddLegacyProjectModal.js",
        "components/ImportLegacyExcelModal.js",
        "components/ProjectDictionaryModal.js",
        "components/InstallmentsGeoView.js",
        "components/InstallmentsTableView.js",
        "pages/InstallmentsPage.js",
        "pages/AnalyticsPage.js",
        "components/ExportModal.js",
        "services/backupService.js",
        "services/authService.js",
        "services/collaborationService.js",
        "components/BackupVersionsModal.js",
        "components/AuthModal.js",
        "components/UserManagementModal.js",
        "components/UserProfileModal.js",
        "components/UnifyNamesModal.js",
        "components/GlobalSearchModal.js",
        "components/EditVisitScheduleModal.js",
        "App.js"
    )

    $bodyParts = [System.Collections.Generic.List[string]]::new()
    $bodyParts.Add($head)

    foreach ($m in $modules) {
        $p = Join-Path $srcDir $m
        if (Test-Path $p) {
            $code = [System.IO.File]::ReadAllText($p, $utf8)
            $bodyParts.Add("// ================================================================")
            $bodyParts.Add("// MODULE: $m")
            $bodyParts.Add("// ================================================================")
            $bodyParts.Add($code)
        } else {
            Write-Warning "Missing module file: $p"
        }
    }

    

    $bodyParts.Add($tail)
    $finalContent = $bodyParts -join "`r`n"
    [System.IO.File]::WriteAllText($outIndex, $finalContent, $utf8NoBom)

    Write-Host "[Build] Successfully assembled index.html! (Length: $($finalContent.Length) chars)" -ForegroundColor Green
}

Build-App
