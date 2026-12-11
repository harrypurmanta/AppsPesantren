#!/usr/bin/env bash
set -e

echo "===================================================="
echo "  SIM-Santri — Deployment Script (Hostinger / Linux)"
echo "===================================================="

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

# 1. Deteksi binary PHP >= 8.3 di Hostinger (CloudLinux / AlmaLinux)
PHP_BIN=""
for candidate in \
  /opt/alt/php84/usr/bin/php \
  /opt/alt/php83/usr/bin/php \
  "$(command -v php84 2>/dev/null || true)" \
  "$(command -v php83 2>/dev/null || true)" \
  "$(command -v php 2>/dev/null || true)"; do
  if [ -n "$candidate" ] && [ -x "$candidate" ]; then
    VER_ID=$("$candidate" -r "echo PHP_VERSION_ID;" 2>/dev/null || echo 0)
    if [ "$VER_ID" -ge 80300 ]; then
      PHP_BIN="$candidate"
      break
    fi
  fi
done

if [ -z "$PHP_BIN" ]; then
  echo "[ERROR] Tidak ditemukan PHP 8.3 atau PHP 8.4 di CLI."
  echo "Silakan aktifkan PHP 8.3 / 8.4 terlebih dahulu di Hostinger hPanel -> Advanced -> PHP Configuration."
  exit 1
fi

echo "[OK] Menggunakan PHP CLI: $PHP_BIN ($($PHP_BIN -r 'echo PHP_VERSION;'))"

# 2. Deteksi Composer
COMPOSER_BIN="$(command -v composer 2>/dev/null || true)"
if [ -z "$COMPOSER_BIN" ]; then
  if [ -f "$ROOT_DIR/backend/composer.phar" ]; then
    COMPOSER_BIN="$ROOT_DIR/backend/composer.phar"
  else
    echo "[INFO] Mengunduh composer.phar..."
    curl -sS https://getcomposer.org/installer | "$PHP_BIN" -- --install-dir="$ROOT_DIR/backend" --filename=composer.phar
    COMPOSER_BIN="$ROOT_DIR/backend/composer.phar"
  fi
fi

cd "$ROOT_DIR/backend"

# 3. Siapkan file .env production jika belum ada
if [ ! -f ".env" ]; then
  cp .env.production.example .env
  echo "[INFO] File backend/.env dibuat dari .env.production.example."
fi

# 4. Install dependensi Laravel (production)
echo "[INFO] Memasang dependensi Composer..."
"$PHP_BIN" "$COMPOSER_BIN" install --no-dev --optimize-autoloader --no-interaction

# 5. Set permission storage & cache
mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
chmod -R 775 storage bootstrap/cache || true

# 6. Generate APP_KEY jika masih kosong
if grep -q "^APP_KEY=$" .env; then
  "$PHP_BIN" artisan key:generate --force
fi

# 7. Cek apakah kredensial database MySQL sudah diisi
if grep -q "ISI_NAMA_DB_HOSTINGER" .env; then
  echo ""
  echo "=================================================================="
  echo "[TINDAKAN DIPERLUKAN] Kredensial MySQL belum diisi!"
  echo "1. Edit file: $ROOT_DIR/backend/.env"
  echo "   Ubah DB_DATABASE, DB_USERNAME, dan DB_PASSWORD sesuai database MySQL Hostinger Anda."
  echo "2. Jalankan kembali perintah: bash deploy-hostinger.sh"
  echo "=================================================================="
  exit 0
fi

# 8. Jalankan migrasi & seeder awal (hanya seed jika tabel users masih kosong)
echo "[INFO] Menjalankan migrasi database MySQL..."
"$PHP_BIN" artisan config:clear
"$PHP_BIN" artisan migrate --force

USER_COUNT=$("$PHP_BIN" artisan tinker --execute="echo \App\Models\User::count();" 2>/dev/null | tr -dc '0-9' || echo "0")
if [ "${USER_COUNT:-0}" -eq 0 ]; then
  echo "[INFO] Mengisi data awal pesantren (DatabaseSeeder)..."
  "$PHP_BIN" artisan db:seed --force
fi

"$PHP_BIN" artisan config:cache
"$PHP_BIN" artisan route:cache

echo ""
echo "===================================================="
echo "[SUKSES] SIM-Santri siap diakses di domain produksi!"
echo "===================================================="
