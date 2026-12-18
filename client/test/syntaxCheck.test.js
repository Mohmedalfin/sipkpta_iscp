import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { transformSync } from 'esbuild';

const filesToCheck = [
  'client/src/components/common/ModalHeader.jsx',
  'client/src/components/common/TableEmptyState.jsx',
  'client/src/components/common/ErrorBanner.jsx',
  'client/src/services/kaprodiFinalisasiKp.js',
  'client/src/hooks/useKaprodiFinalisasiKpList.js',
  'client/src/hooks/useDetailQuery.js',
  'client/src/components/kaprodi/manajemen-pembimbing/PembimbingStatusBadge.jsx',
  'client/src/components/kaprodi/manajemen-pembimbing/PembimbingSummaryCards.jsx',
  'client/src/components/kaprodi/manajemen-pembimbing/PembimbingToolbar.jsx',
  'client/src/components/kaprodi/manajemen-pembimbing/PembimbingTable.jsx',
  'client/src/components/kaprodi/manajemen-pembimbing/KelayakanChecklist.jsx',
  'client/src/components/kaprodi/manajemen-pembimbing/AssignSupervisorForm.jsx',
  'client/src/components/kaprodi/manajemen-pembimbing/SupervisorManagementCard.jsx',
  'client/src/components/kaprodi/manajemen-pembimbing/FinalisasiWorkspaceModal.jsx',
  'client/src/components/kaprodi/manajemen-pembimbing/BulkAssignSupervisorModal.jsx',
  'client/src/components/kaprodi/manajemen-pembimbing/index.js',
  'client/src/pages/kaprodi/FinalisasiPembimbingKpPage.jsx',
  'client/src/pages/kaprodi/ManajemenPembimbingPage.jsx',
  'client/src/pages/kaprodi/ManajemenPembimbingIscpPage.jsx',
  'client/src/pages/kaprodi/PenugasanReviewerKpPage.jsx',
  'client/src/pages/kaprodi/PenugasanReviewerPage.jsx',
  'client/src/pages/kaprodi/PenugasanReviewerIscpPage.jsx',
  'client/src/components/kaprodi/penugasan-reviewer/ReviewerSummaryCards.jsx',
  'client/src/components/kaprodi/penugasan-reviewer/ReviewerToolbar.jsx',
  'client/src/components/kaprodi/penugasan-reviewer/ReviewerTable.jsx',
  'client/src/components/kaprodi/penugasan-reviewer/AssignReviewerModal.jsx',
  'client/src/components/kaprodi/penugasan-reviewer/ReviewerDraftEditor.jsx',
  'client/src/components/kaprodi/penugasan-reviewer/index.js',
  'client/src/pages/reviewer/ReviewProposalPage.jsx',
  'client/src/components/reviewer/review-proposal/ReviewTaskTable.jsx',
  'client/src/components/reviewer/review-proposal/ReviewWorkspaceModal.jsx',
  'client/src/components/reviewer/review-proposal/BulkReviewModal.jsx',
  'client/src/pages/admin-prodi/VerifikasiPengajuanKpPage.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-kp/KpAdminTable.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-kp/KpAdminWorkspaceModal.jsx',
  'client/src/pages/admin-prodi/VerifikasiDataDiriPage.jsx',
  'client/src/components/admin-prodi/verifikasi-data-diri/ReviewWorkspaceModal.jsx',
  'client/src/components/admin-prodi/verifikasi-data-diri/RevisionNoteModal.jsx',
  'client/src/pages/admin-prodi/MasterDosenPage.jsx',
  'client/src/components/admin-prodi/master-dosen/DosenTable.jsx',
  'client/src/components/admin-prodi/master-dosen/DosenDetailModal.jsx',
  'client/src/components/admin-prodi/master-dosen/DosenFormModal.jsx',
  'client/src/components/admin-prodi/master-dosen/DosenImportModal.jsx',
  'client/src/pages/admin-prodi/MasterMahasiswaPage.jsx',
  'client/src/components/admin-prodi/master-mahasiswa/MahasiswaTable.jsx',
  'client/src/components/admin-prodi/master-mahasiswa/MahasiswaDetailModal.jsx',
  'client/src/components/admin-prodi/master-mahasiswa/MahasiswaFormModal.jsx',
  'client/src/components/admin-prodi/master-mahasiswa/MahasiswaImportModal.jsx',
  'client/src/pages/admin-prodi/AcademicSettingsPage.jsx',
  'client/src/components/admin-prodi/academic-settings/SettingsUi.jsx',
  'client/src/components/admin-prodi/academic-settings/SchedulePanel.jsx',
  'client/src/components/admin-prodi/academic-settings/ContinuationRequirementsTable.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-kp/KpAdminDecisionDialog.jsx',
  'client/src/components/mahasiswa/pengajuan-kp/KpDocumentUploader.jsx',
  'client/src/pages/admin-prodi/DashboardAdminProdiPage.jsx',
  'client/src/pages/mahasiswa/DashboardMahasiswaPage.jsx',
  'client/src/pages/mahasiswa/ProfilMahasiswaPage.jsx',
  'client/src/pages/mahasiswa/DokumenMahasiswaPage.jsx',
  'client/src/pages/mahasiswa/PengajuanKpPage.jsx',
  'client/src/components/mahasiswa/pengajuan-kp/KpApplicationTracker.jsx',
  'client/src/components/mahasiswa/pengajuan-bersama/ProposalRevisionPanel.jsx',
  'client/src/components/mahasiswa/pengajuan-bersama/ProposalRevisionForm.jsx',
  'client/src/services/bimbinganMahasiswa.js',
  'client/src/hooks/useBimbinganMahasiswaList.js',
  'client/src/hooks/useBimbinganFilters.js',
  'client/src/hooks/useStudentGuidanceForm.js',
  'client/src/components/common/BimbinganHistory.jsx',
  'client/src/components/common/BimbinganDetailParts.jsx',
  'client/src/components/common/BimbinganStatusBadge.jsx',
  'client/src/components/common/SummaryMetricContent.jsx',
  'client/src/components/mahasiswa/bimbingan/BimbinganProgressCard.jsx',
  'client/src/components/mahasiswa/bimbingan/BimbinganLockedState.jsx',
  'client/src/components/mahasiswa/bimbingan/BimbinganToolbar.jsx',
  'client/src/components/mahasiswa/bimbingan/BimbinganTable.jsx',
  'client/src/components/mahasiswa/bimbingan/BimbinganFormModal.jsx',
  'client/src/components/mahasiswa/bimbingan/BimbinganDetailModal.jsx',
  'client/src/components/mahasiswa/bimbingan/index.js',
  'client/src/pages/mahasiswa/BimbinganMahasiswaPage.jsx',
  'client/src/components/mahasiswa/bimbingan/BimbinganCompletionPanel.jsx',
  'client/src/components/common/QueryState.jsx',
  'client/src/components/common/WorkspaceUi.jsx',
  'client/src/hooks/useStudentGuidanceCompletion.js',
  'client/src/services/bimbinganPembimbing.js',
  'client/src/hooks/useBimbinganPembimbingList.js',
  'client/src/components/pembimbing/bimbingan/BimbinganSummaryCards.jsx',
  'client/src/components/pembimbing/bimbingan/BimbinganToolbar.jsx',
  'client/src/components/pembimbing/bimbingan/BimbinganTable.jsx',
  'client/src/components/pembimbing/bimbingan/BimbinganRosterTable.jsx',
  'client/src/components/pembimbing/bimbingan/BimbinganRosterToolbar.jsx',
  'client/src/components/pembimbing/bimbingan/BimbinganSearchField.jsx',
  'client/src/components/pembimbing/bimbingan/BimbinganNavigation.jsx',
  'client/src/components/pembimbing/bimbingan/BimbinganReviewModal.jsx',
  'client/src/components/pembimbing/bimbingan/BimbinganBulkModal.jsx',
  'client/src/components/pembimbing/bimbingan/index.js',
  'client/src/components/pembimbing/bimbingan/GuidanceReviewMaterial.jsx',
  'client/src/components/pembimbing/bimbingan/GuidanceReviewDecision.jsx',
  'client/src/hooks/useSupervisorGuidanceReview.js',
  'client/src/pages/pembimbing/BimbinganPembimbingPage.jsx',
  'client/src/pages/pembimbing/DaftarMahasiswaBimbinganPage.jsx',
  'client/src/pages/pembimbing/DetailMahasiswaBimbinganPage.jsx',
  'client/src/pages/pembimbing/PenyelesaianPembimbingPage.jsx',
  'client/src/components/pembimbing/penyelesaian/CompletionApprovalForm.jsx',
  'client/src/components/pembimbing/penyelesaian/CompletionDetail.jsx',
  'client/src/components/pembimbing/penyelesaian/CompletionBulkDialog.jsx',
  'client/src/components/pembimbing/penyelesaian/CompletionTable.jsx',
  'client/src/components/pembimbing/penyelesaian/CompletionToolbar.jsx',
  'client/src/components/pembimbing/penyelesaian/CompletionSummary.jsx',
  'client/src/components/pembimbing/penyelesaian/StageCompletionWorkspace.jsx',
  'client/src/pages/PlaceholderPage.jsx',
  'client/src/config/navigation.js',
  'client/src/pages/pembimbing/DashboardPembimbingPage.jsx',
  'client/src/components/pembimbing/dashboard/PembimbingDashboardPanels.jsx',
  'client/src/hooks/usePembimbingDashboard.js',
  'client/src/utils/pembimbingDashboard.js',
  'client/src/components/common/WhatsAppFloatingButton.jsx',
  'client/src/layouts/AppShell.jsx',
  'client/src/App.jsx',
  'client/src/services/pengajuanIscp.js',
  'client/src/services/adminPengajuanIscp.js',
  'client/src/utils/iscpForm.js',
  'client/src/pages/mahasiswa/PengajuanIscpPage.jsx',
  'client/src/components/mahasiswa/pengajuan-bersama/ApplicationScheduleBanner.jsx',
  'client/src/components/mahasiswa/pengajuan-iscp/IscpPrerequisiteCheck.jsx',
  'client/src/components/mahasiswa/pengajuan-bersama/ApplicationForm.jsx',
  'client/src/components/mahasiswa/pengajuan-bersama/ApplicationDocumentUploader.jsx',
  'client/src/components/mahasiswa/pengajuan-bersama/ApplicationChecklistSidebar.jsx',
  'client/src/components/mahasiswa/pengajuan-bersama/ApplicationTracker.jsx',
  'client/src/components/mahasiswa/pengajuan-bersama/ApplicationAdministrativeRevision.jsx',
  'client/src/components/mahasiswa/pengajuan-bersama/ApplicationProposalRevisionModal.jsx',
  'client/src/components/mahasiswa/pengajuan-bersama/ApplicationHistory.jsx',
  'client/src/components/mahasiswa/pengajuan-iscp/index.js',
  'client/src/components/mahasiswa/pengajuan-iscp/IscpApplicationWorkspace.jsx',
  'client/src/components/mahasiswa/pengajuan-ta/index.js',
  'client/src/components/mahasiswa/pengajuan-ta/TaApplicationWorkspace.jsx',
  'client/src/pages/mahasiswa/PengajuanTaPage.jsx',
  'client/src/components/mahasiswa/pengajuan-bersama/index.js',
  'client/src/components/mahasiswa/pengajuan-bersama/RegularApplicationWorkspace.jsx',
  'client/src/components/mahasiswa/pengajuan-bersama/ApplicationEligibilityCard.jsx',
  'client/src/pages/admin-prodi/VerifikasiPengajuanIscpPage.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-bersama/ApplicationReviewSummaryCards.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-bersama/ApplicationReviewToolbar.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-bersama/ApplicationReviewTable.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-bersama/ApplicationReviewDecisionDialog.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-bersama/ApplicationReviewWorkspaceModal.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-iscp/index.js',
  'client/src/components/admin-prodi/verifikasi-pengajuan-bersama/AdminApplicationReviewWorkspace.jsx',
  'client/src/pages/admin-prodi/VerifikasiPengajuanTaPage.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-ta/TaAdminApplicationWorkspace.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-iscp/IscpAdminApplicationWorkspace.jsx',
  'client/src/services/adminApplicationApi.js',
  'client/src/components/admin-prodi/verifikasi-pengajuan-bersama/DocumentReviewPanel.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-bersama/AcademicReviewPanel.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-bersama/ApplicationReviewPdfPanel.jsx',
  'client/src/components/admin-prodi/verifikasi-pengajuan-bersama/applicationReview.js',
  'client/src/components/admin-prodi/verifikasi-pengajuan-bersama/index.js',
  'client/src/services/adminPengajuanTa.js',
  'client/src/components/common/ContentState.jsx',
  'client/src/components/mahasiswa/StudentPageSkeleton.jsx',
  'client/src/components/mahasiswa/StudentPageLoadError.jsx',
  'client/src/hooks/useStudentPersonalData.js',
];

for (const relPath of filesToCheck) {
  test(`Syntax dan JSX transform valid untuk ${relPath}`, () => {
    const fullPath = path.resolve(relPath);
    assert.ok(fs.existsSync(fullPath), `File ${relPath} harus ada di disk`);

    const source = fs.readFileSync(fullPath, 'utf8');
    const isJsx = relPath.endsWith('.jsx');

    const result = transformSync(source, {
      loader: isJsx ? 'jsx' : 'js',
      jsx: 'automatic',
    });

    assert.ok(result.code, `Transformasi esbuild harus menghasilkan kode valid untuk ${relPath}`);
  });
}

test('Icons.jsx mengekspor IconClock dan seluruh ikon yang dipakai di komponen finalisasi-kp', async () => {
  const iconsPath = path.resolve('client/src/components/common/Icons.jsx');
  const iconsSource = fs.readFileSync(iconsPath, 'utf8');

  // Cari semua named export function Icon*
  const exportedIcons = new Set();
  const exportRegex = /export\s+function\s+(Icon[A-Za-z0-9_]+)/g;
  let match;
  while ((match = exportRegex.exec(iconsSource)) !== null) {
    exportedIcons.add(match[1]);
  }

  assert.ok(exportedIcons.has('IconClock'), 'IconClock harus diekspor oleh Icons.jsx');

  // Periksa semua import dari Icons.jsx di komponen finalisasi-kp
  for (const relPath of filesToCheck) {
    if (!relPath.endsWith('.jsx')) continue;
    const fullPath = path.resolve(relPath);
    const content = fs.readFileSync(fullPath, 'utf8');

    const importRegex = /import\s+\{([^}]+)\}\s+from\s+['"][^'"]*Icons(?:\.jsx)?['"]/g;
    let impMatch;
    while ((impMatch = importRegex.exec(content)) !== null) {
      const importedNames = impMatch[1]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      for (const name of importedNames) {
        assert.ok(
          exportedIcons.has(name),
          `Komponen ${relPath} mengimpor '${name}' yang tidak diekspor oleh Icons.jsx`
        );
      }
    }
  }
});

test('Seluruh relative import pada filesToCheck harus mengarah ke file yang ada di disk', () => {
  for (const relPath of filesToCheck) {
    const fullPath = path.resolve(relPath);
    const content = fs.readFileSync(fullPath, 'utf8');
    const dir = path.dirname(fullPath);

    const importRegex = /(?:import|export)\s+(?:(?:\{[^}]*\}|[\w$]+|\*\s+as\s+[\w$]+)\s+from\s+)?['"](\.[^'"]+)['"]/g;
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      const importTarget = match[1];
      const resolved = path.resolve(dir, importTarget);
      let exists = fs.existsSync(resolved);
      if (!exists) {
        for (const ext of ['.jsx', '.js', '/index.js', '/index.jsx']) {
          if (fs.existsSync(resolved + ext)) {
            exists = true;
            break;
          }
        }
      }
      assert.ok(
        exists,
        `File ${relPath} mengimpor relative path '${importTarget}' yang tidak ditemukan di disk`
      );
    }
  }
});

