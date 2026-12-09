@echo off
echo Memulai Server SIM-Santri (Backend Laravel port 8000 dan Frontend React port 5173)...
start "SIM-Santri Backend (Laravel API)" cmd /k "set PATH=C:\laragon\bin\php\php-8.4.12-nts-Win32-vs17-x64;%PATH% && cd /d c:\laragon\www\AppsPesantren\backend && php artisan serve --host=127.0.0.1 --port=8000"
start "SIM-Santri Frontend (React Vite PWA)" cmd /k "cd /d c:\laragon\www\AppsPesantren\frontend && npm.cmd run dev"
echo Kedua server telah dijalankan. Buka http://localhost:5173 di browser Anda.
