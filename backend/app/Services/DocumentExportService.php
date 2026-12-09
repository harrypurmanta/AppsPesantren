<?php

namespace App\Services;

use App\Models\PosTransaction;
use App\Models\SppInvoice;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Collection;
use ZipArchive;

class DocumentExportService
{
    public function generateSppReceiptPdfBinary(SppInvoice $invoice): string
    {
        $invoice->loadMissing(['santri.walis', 'kelas']);
        $bulanNama = SppBillingService::namaBulan($invoice->bulan);
        $nominalFmt = 'Rp ' . number_format($invoice->nominal, 0, ',', '.');
        $paidAt = $invoice->paid_at ? $invoice->paid_at->format('d/m/Y H:i') : '-';
        $waliNames = $invoice->santri?->walis?->pluck('name')->join(', ') ?: '-';

        $html = <<<HTML
<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: DejaVu Sans, sans-serif; color: #1e293b; font-size: 12px; margin: 24px; }
  .box { border: 2px solid #4A7C59; border-radius: 8px; padding: 20px; }
  .header { border-bottom: 1px solid #cbd5e1; padding-bottom: 12px; margin-bottom: 16px; }
  .title { font-size: 18px; font-weight: bold; color: #2F4F39; margin: 0; }
  .sub { font-size: 11px; color: #64748b; margin-top: 3px; }
  .badge { display: inline-block; background: #E6EFE9; color: #2F4F39; font-weight: bold; padding: 4px 10px; border-radius: 4px; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  td { padding: 7px 4px; vertical-align: top; }
  .lbl { width: 36%; color: #64748b; }
  .val { font-weight: bold; color: #0f172a; }
  .amount-box { margin-top: 16px; background: #F4F8F5; border: 1px solid #A8C8B4; padding: 12px; text-align: right; }
  .amount { font-size: 18px; font-weight: bold; color: #2F4F39; }
  .footer { margin-top: 22px; font-size: 10px; color: #64748b; text-align: center; border-top: 1px dashed #cbd5e1; padding-top: 10px; }
</style>
</head>
<body>
  <div class="box">
    <div class="header">
      <div class="title">PESANTREN MODERN — SIM-SANTRI</div>
      <div class="sub">Bukti Pembayaran Resmi Iuran SPP Bulanan Santri</div>
    </div>
    <div><span class="badge">STATUS: LUNAS</span></div>
    <table>
      <tr><td class="lbl">No. Kuitansi</td><td class="val">{$invoice->receipt_number}</td></tr>
      <tr><td class="lbl">No. Tagihan</td><td class="val">{$invoice->nomor_tagihan}</td></tr>
      <tr><td class="lbl">Nama Santri / NIS</td><td class="val">{$invoice->santri?->nama_lengkap} ({$invoice->santri?->nis})</td></tr>
      <tr><td class="lbl">Kelas / Program</td><td class="val">{$invoice->kelas?->nama} ({$invoice->kelas?->program})</td></tr>
      <tr><td class="lbl">Wali Santri</td><td class="val">{$waliNames}</td></tr>
      <tr><td class="lbl">Periode SPP</td><td class="val">{$bulanNama} {$invoice->tahun}</td></tr>
      <tr><td class="lbl">Metode Pembayaran</td><td class="val">{$invoice->metode_bayar}</td></tr>
      <tr><td class="lbl">Waktu Pelunasan</td><td class="val">{$paidAt} WIB</td></tr>
    </table>
    <div class="amount-box">
      <div style="font-size:11px;color:#475569;">Total Dibayar</div>
      <div class="amount">{$nominalFmt}</div>
    </div>
    <div class="footer">
      Dokumen ini diterbitkan secara elektronik oleh Sistem Informasi Manajemen & Dompet Digital Pesantren (SIM-Santri) dan sah tanpa tanda tangan basah.
    </div>
  </div>
</body>
</html>
HTML;

        return Pdf::loadHTML($html)->setPaper('a5', 'landscape')->output();
    }

    public function generateSppReportPdfBinary(Collection $invoices, int $bulan, int $tahun): string
    {
        $bulanNama = SppBillingService::namaBulan($bulan);
        $totalTagihan = $invoices->sum('nominal');
        $totalLunas = $invoices->where('status', 'paid')->sum('nominal');
        $totalTunggakan = $invoices->where('status', 'unpaid')->sum('nominal');

        $rowsHtml = '';
        foreach ($invoices as $idx => $inv) {
            $no = $idx + 1;
            $nom = 'Rp ' . number_format($inv->nominal, 0, ',', '.');
            $st = $inv->status === 'paid' ? 'LUNAS' : 'BELUM LUNAS';
            $metode = $inv->metode_bayar ?: '-';
            $rowsHtml .= "<tr>
                <td>{$no}</td>
                <td>{$inv->nomor_tagihan}</td>
                <td>{$inv->santri?->nis} - {$inv->santri?->nama_lengkap}</td>
                <td>{$inv->kelas?->nama}</td>
                <td style='text-align:right;'>{$nom}</td>
                <td>{$st}</td>
                <td>{$metode}</td>
            </tr>";
        }

        if ($rowsHtml === '') {
            $rowsHtml = "<tr><td colspan='7' style='text-align:center;'>Tidak ada data tagihan pada periode ini.</td></tr>";
        }

        $fmtTotal = 'Rp ' . number_format($totalTagihan, 0, ',', '.');
        $fmtLunas = 'Rp ' . number_format($totalLunas, 0, ',', '.');
        $fmtTunggakan = 'Rp ' . number_format($totalTunggakan, 0, ',', '.');

        $html = <<<HTML
<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #1e293b; }
  h2 { margin: 0 0 4px 0; color: #2F4F39; }
  .summary { margin: 12px 0; padding: 10px; background: #F4F8F5; border: 1px solid #CDE0D4; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
  th { background: #E6EFE9; color: #2F4F39; }
</style>
</head>
<body>
  <h2>Rekapitulasi Pembayaran & Tunggakan SPP Santri</h2>
  <div>Periode: <strong>{$bulanNama} {$tahun}</strong></div>
  <div class="summary">
    Total Tagihan: <strong>{$fmtTotal}</strong> &nbsp;|&nbsp;
    Total Lunas: <strong>{$fmtLunas}</strong> &nbsp;|&nbsp;
    Total Tunggakan: <strong>{$fmtTunggakan}</strong>
  </div>
  <table>
    <thead>
      <tr>
        <th>No</th><th>No. Tagihan</th><th>Santri</th><th>Kelas</th><th>Nominal</th><th>Status</th><th>Metode</th>
      </tr>
    </thead>
    <tbody>{$rowsHtml}</tbody>
  </table>
</body>
</html>
HTML;

        return Pdf::loadHTML($html)->setPaper('a4', 'portrait')->output();
    }

    public function generatePosReportPdfBinary(Collection $transactions, string $startDate, string $endDate): string
    {
        $totalOmzet = $transactions->sum('nominal');
        $fmtOmzet = 'Rp ' . number_format($totalOmzet, 0, ',', '.');

        $rowsHtml = '';
        foreach ($transactions as $idx => $trx) {
            $no = $idx + 1;
            $waktu = $trx->created_at?->format('d/m/Y H:i') ?? '-';
            $tenant = $trx->kantinTenant?->nama_tenant ?? 'Umum';
            $nom = 'Rp ' . number_format($trx->nominal, 0, ',', '.');
            $rowsHtml .= "<tr>
                <td>{$no}</td>
                <td>{$waktu}</td>
                <td>{$trx->kode_transaksi}</td>
                <td>{$tenant}</td>
                <td>{$trx->santri?->nama_lengkap}</td>
                <td>{$trx->nama_item}</td>
                <td style='text-align:right;'>{$nom}</td>
            </tr>";
        }

        if ($rowsHtml === '') {
            $rowsHtml = "<tr><td colspan='7' style='text-align:center;'>Tidak ada transaksi kantin pada rentang tanggal ini.</td></tr>";
        }

        $html = <<<HTML
<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: DejaVu Sans, sans-serif; font-size: 10.5px; color: #1e293b; }
  h2 { margin: 0 0 4px 0; color: #2F4F39; }
  .summary { margin: 12px 0; padding: 10px; background: #F4F8F5; border: 1px solid #CDE0D4; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
  th { background: #E6EFE9; color: #2F4F39; }
</style>
</head>
<body>
  <h2>Laporan Arus Kas & Penjualan Cashless Kantin/Koperasi</h2>
  <div>Periode Tanggal: <strong>{$startDate} s/d {$endDate}</strong></div>
  <div class="summary">
    Jumlah Transaksi: <strong>{$transactions->count()}</strong> &nbsp;|&nbsp;
    Total Perputaran Dana (Settlement Kantin): <strong>{$fmtOmzet}</strong>
  </div>
  <table>
    <thead>
      <tr>
        <th>No</th><th>Waktu</th><th>Kode</th><th>Unit Kantin</th><th>Santri</th><th>Item Belanja</th><th>Nominal</th>
      </tr>
    </thead>
    <tbody>{$rowsHtml}</tbody>
  </table>
</body>
</html>
HTML;

        return Pdf::loadHTML($html)->setPaper('a4', 'landscape')->output();
    }

    public function buildMonthlyReceiptsZip(int $bulan, int $tahun): string
    {
        $paidInvoices = SppInvoice::with(['santri.walis', 'kelas'])
            ->where('bulan', $bulan)
            ->where('tahun', $tahun)
            ->where('status', 'paid')
            ->orderBy('id')
            ->get();

        $tempPath = storage_path('app/temp_kuitansi_' . $tahun . '_' . $bulan . '_' . uniqid() . '.zip');
        if (! is_dir(dirname($tempPath))) {
            mkdir(dirname($tempPath), 0755, true);
        }

        $zip = new ZipArchive();
        $zip->open($tempPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);

        if ($paidInvoices->isEmpty()) {
            $zip->addFromString(
                'INFORMASI.txt',
                "Belum terdapat kuitansi pembayaran SPP berstatus LUNAS pada periode {$bulan}/{$tahun}."
            );
        } else {
            foreach ($paidInvoices as $inv) {
                $pdfBinary = $this->generateSppReceiptPdfBinary($inv);
                $safeNo = preg_replace('/[^A-Za-z0-9\-_]/', '_', $inv->receipt_number ?: $inv->nomor_tagihan);
                $safeSiswa = preg_replace('/[^A-Za-z0-9\-_]/', '_', $inv->santri?->nama_lengkap ?? 'Santri');
                $zip->addFromString("{$safeNo}_{$safeSiswa}.pdf", $pdfBinary);
            }
        }

        $zip->close();

        return $tempPath;
    }
}
