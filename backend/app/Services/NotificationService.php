<?php

namespace App\Services;

use App\Models\NotificationLog;
use App\Models\Santri;
use Illuminate\Support\Facades\Http;

class NotificationService
{
    public function notifyWalisOfSantri(
        Santri $santri,
        string $kategori,
        string $judul,
        string $pesan
    ): void {
        $santri->loadMissing('walis');

        foreach ($santri->walis as $wali) {
            $recipient = $wali->phone ?: ($wali->email ?: 'unknown');
            $status = 'simulated';
            $channel = 'whatsapp';

            $waEndpoint = config('services.whatsapp.endpoint');
            $waToken = config('services.whatsapp.token');
            $tgBotToken = config('services.telegram.bot_token');
            $tgChatId = config('services.telegram.default_chat_id');

            if ($waEndpoint && $waToken && $wali->phone) {
                try {
                    $resp = Http::timeout(4)
                        ->withHeaders(['Authorization' => $waToken])
                        ->post($waEndpoint, [
                            'target' => $wali->phone,
                            'message' => "*{$judul}*\n\n{$pesan}",
                        ]);
                    $status = $resp->successful() ? 'sent' : 'failed';
                } catch (\Throwable) {
                    $status = 'failed';
                }
            } elseif ($tgBotToken && $tgChatId) {
                $channel = 'telegram';
                $recipient = (string) $tgChatId;
                try {
                    $resp = Http::timeout(4)->post(
                        "https://api.telegram.org/bot{$tgBotToken}/sendMessage",
                        [
                            'chat_id' => $tgChatId,
                            'text' => "*{$judul}*\n{$pesan}",
                            'parse_mode' => 'Markdown',
                        ]
                    );
                    $status = $resp->successful() ? 'sent' : 'failed';
                } catch (\Throwable) {
                    $status = 'failed';
                }
            }

            NotificationLog::create([
                'wali_id' => $wali->id,
                'santri_id' => $santri->id,
                'channel' => $channel,
                'recipient' => $recipient,
                'kategori' => $kategori,
                'judul' => $judul,
                'pesan' => $pesan,
                'status' => $status,
            ]);
        }
    }
}
