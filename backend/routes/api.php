<?php

use App\Http\Controllers\Api\AcademicController;
use App\Http\Controllers\Api\AdminMasterController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\FinancePaymentController;
use App\Http\Controllers\Api\PortalController;
use App\Http\Controllers\Api\PosKasirController;
use App\Http\Controllers\Api\ReportExportController;
use Illuminate\Support\Facades\Route;

Route::post('/auth/login', [AuthController::class, 'login']);

// FR-08 & FR-10: Webhook Payment Gateway (QRIS / Virtual Account)
Route::post('/webhooks/payment', [FinancePaymentController::class, 'handlePaymentWebhook']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    // Unduh Kuitansi PDF SPP (Wali Santri pemilik anak & Super Admin) - FR-09
    Route::get('/spp/{invoiceId}/receipt-pdf', [FinancePaymentController::class, 'downloadSppReceiptPdf']);

    // Modul B: Jadwal Kegiatan (Admin & Ustadz dapat menyusun jadwal - FR-04)
    Route::prefix('academic')->middleware('role:super_admin,ustadz')->group(function () {
        Route::get('/jadwals', [AcademicController::class, 'indexJadwals']);
        Route::post('/jadwals', [AcademicController::class, 'storeJadwal']);
        Route::put('/jadwals/{id}', [AcademicController::class, 'updateJadwal']);
        Route::delete('/jadwals/{id}', [AcademicController::class, 'destroyJadwal']);
        Route::post('/jadwals/{id}/restore', [AcademicController::class, 'restoreJadwal']);
    });

    // Super Admin / Tata Usaha
    Route::prefix('admin')->middleware('role:super_admin')->group(function () {
        Route::get('/summary', [AdminMasterController::class, 'summary']);
        Route::get('/master-options', [AdminMasterController::class, 'masterOptions']);

        Route::get('/santris', [AdminMasterController::class, 'indexSantris']);
        Route::post('/santris', [AdminMasterController::class, 'storeSantri']);
        Route::put('/santris/{id}', [AdminMasterController::class, 'updateSantri']);
        Route::delete('/santris/{id}', [AdminMasterController::class, 'destroySantri']);
        Route::post('/santris/{id}/restore', [AdminMasterController::class, 'restoreSantri']);

        Route::get('/kelas', [AdminMasterController::class, 'indexKelas']);
        Route::post('/kelas', [AdminMasterController::class, 'storeKelas']);
        Route::put('/kelas/{id}', [AdminMasterController::class, 'updateKelas']);
        Route::delete('/kelas/{id}', [AdminMasterController::class, 'destroyKelas']);
        Route::post('/kelas/{id}/restore', [AdminMasterController::class, 'restoreKelas']);

        Route::get('/kamars', [AdminMasterController::class, 'indexKamars']);
        Route::post('/kamars', [AdminMasterController::class, 'storeKamar']);
        Route::put('/kamars/{id}', [AdminMasterController::class, 'updateKamar']);
        Route::delete('/kamars/{id}', [AdminMasterController::class, 'destroyKamar']);
        Route::post('/kamars/{id}/restore', [AdminMasterController::class, 'restoreKamar']);

        Route::get('/users', [AdminMasterController::class, 'indexUsers']);
        Route::post('/users', [AdminMasterController::class, 'storeUser']);
        Route::put('/users/{id}', [AdminMasterController::class, 'updateUser']);
        Route::delete('/users/{id}', [AdminMasterController::class, 'destroyUser']);
        Route::post('/users/{id}/restore', [AdminMasterController::class, 'restoreUser']);

        Route::get('/kantin-tenants', [AdminMasterController::class, 'indexKantinTenants']);
        Route::post('/kantin-tenants', [AdminMasterController::class, 'storeKantinTenant']);
        Route::put('/kantin-tenants/{id}', [AdminMasterController::class, 'updateKantinTenant']);
        Route::delete('/kantin-tenants/{id}', [AdminMasterController::class, 'destroyKantinTenant']);
        Route::post('/kantin-tenants/{id}/restore', [AdminMasterController::class, 'restoreKantinTenant']);

        // Modul C & D (Admin Finance & Walk-in TU)
        Route::get('/finance/spp', [FinancePaymentController::class, 'adminIndexSpp']);
        Route::post('/finance/spp/generate', [FinancePaymentController::class, 'adminGenerateSpp']);
        Route::post('/finance/spp/{invoiceId}/pay-cash', [FinancePaymentController::class, 'adminMarkSppPaidCash']);
        Route::post('/finance/wallets/{santriId}/topup-cash', [FinancePaymentController::class, 'adminCashTopupWallet']);

        // Modul E: Pelaporan & Ekspor Data (Excel/CSV, PDF, ZIP Kuitansi Bulanan) - FR-14
        Route::get('/reports/overview', [ReportExportController::class, 'overview']);
        Route::get('/reports/spp/export-csv', [ReportExportController::class, 'exportSppCsv']);
        Route::get('/reports/spp/export-pdf', [ReportExportController::class, 'exportSppPdf']);
        Route::get('/reports/spp/export-zip', [ReportExportController::class, 'exportSppReceiptsZip']);
        Route::get('/reports/pos/export-csv', [ReportExportController::class, 'exportPosCsv']);
        Route::get('/reports/pos/export-pdf', [ReportExportController::class, 'exportPosPdf']);
    });

    // Wali Santri (Modul B, C, D)
    Route::prefix('wali')->middleware('role:wali_santri')->group(function () {
        Route::get('/santris/{santriId}/dashboard', [FinancePaymentController::class, 'waliChildDashboard']);
        Route::put('/santris/{santriId}/card-settings', [PortalController::class, 'updateWaliCardSettings']);
        Route::post('/spp/{invoiceId}/checkout', [FinancePaymentController::class, 'createSppCheckout']);
        Route::post('/santris/{santriId}/topup', [FinancePaymentController::class, 'createWalletTopupOrder']);
        Route::post('/payment-orders/{externalId}/simulate-pay', [FinancePaymentController::class, 'simulateWebhookForOrder']);
    });

    // Ustadz / Wali Kelas (Modul B: Presensi Cepat & Catatan Perkembangan)
    Route::prefix('ustadz')->middleware('role:ustadz,super_admin')->group(function () {
        Route::get('/overview', [PortalController::class, 'ustadzOverview']);
        Route::get('/presensi-session', [AcademicController::class, 'getPresensiSession']);
        Route::post('/presensi-session', [AcademicController::class, 'submitPresensiSession']);
        Route::get('/catatan-santris', [AcademicController::class, 'indexCatatanSantri']);
        Route::post('/catatan-santris', [AcademicController::class, 'storeCatatanSantri']);
        Route::delete('/catatan-santris/{id}', [AcademicController::class, 'destroyCatatanSantri']);
    });

    // Kasir Kantin / Koperasi (Modul D: POS Cashless QR/RFID + 4-Digit PIN)
    Route::prefix('kasir')->middleware('role:kasir,super_admin')->group(function () {
        Route::get('/lookup-card', [PosKasirController::class, 'lookupCard']);
        Route::get('/quick-santris', [PosKasirController::class, 'quickSantriList']);
        Route::post('/checkout', [PosKasirController::class, 'checkout']);
        Route::get('/daily-recap', [PosKasirController::class, 'dailyRecap']);
    });
});
