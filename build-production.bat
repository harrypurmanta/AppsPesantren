@echo off
echo Membangun ulang Frontend React JS untuk Production...
cd /d c:\laragon\www\AppsPesantren\frontend
call npm.cmd run build
if errorlevel 1 exit /b 1

echo Menyalin hasil build React JS ke root repository (siap git push ke hosting)...
if exist "c:\laragon\www\AppsPesantren\assets" rmdir /s /q "c:\laragon\www\AppsPesantren\assets"
xcopy /e /i /y "c:\laragon\www\AppsPesantren\frontend\dist\assets" "c:\laragon\www\AppsPesantren\assets" >nul
copy /y "c:\laragon\www\AppsPesantren\frontend\dist\index.html" "c:\laragon\www\AppsPesantren\index.html" >nul
copy /y "c:\laragon\www\AppsPesantren\frontend\dist\icon.svg" "c:\laragon\www\AppsPesantren\icon.svg" >nul
copy /y "c:\laragon\www\AppsPesantren\frontend\dist\manifest.webmanifest" "c:\laragon\www\AppsPesantren\manifest.webmanifest" >nul
copy /y "c:\laragon\www\AppsPesantren\frontend\dist\sw.js" "c:\laragon\www\AppsPesantren\sw.js" >nul

echo Selesai! File index.html dan assets/ di root telah diperbarui.
