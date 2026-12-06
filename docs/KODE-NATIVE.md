# Peta Kode Native Android (`native/`)

Proyek Android dibuat oleh `npx cap add android` (folder `android/` tidak di-commit), lalu `scripts/patch-android.mjs` menyalin berkas dari `native/` dan menambal manifest, gradle, serta `MainActivity`. Padanan HTML: `native/` adalah "ekstensi peramban" yang memberi halaman kemampuan yang biasanya tidak ada.

## Berkas

| Berkas | Fungsi |
|---|---|
| `java/KunciBelajarPlugin.java` | Plugin Capacitor `KunciBelajar`: `mulai`, `selesai`, `status` |
| `java/AdminPerangkat.java` | `DeviceAdminReceiver` kosong; syarat menjadi device owner |
| `java/SafeBrowserPlugin.java` | Plugin `SafeBrowser`: `buka(url, konfig)` |
| `java/SafeBrowserActivity.java` | Activity peramban aman (WebView dengan filter dan bilah alamat) |
| `java/FilterSitus.java` | Daftar blokir/izin dan pengaman pencarian: `boleh(url)`, `bebas()`, `amankanPencarian(url)` |
| `res/xml/device_admin.xml` | Kebijakan admin perangkat |

## Pengunci (Lock Task resmi)

`KunciBelajarPlugin.mulai`:
- Menyalakan `FLAG_KEEP_SCREEN_ON` dan `FLAG_SECURE`, mode immersive sticky.
- Bila aplikasi adalah **device owner**: `setLockTaskPackages`, matikan fitur sistem lewat `setLockTaskFeatures`, `setUninstallBlocked(true)`.
- `startLockTask()`.

`selesai`: lepas flag, buka blokir uninstall, `stopLockTask()`.

`status`: mengembalikan `terkunci` dari status Lock Task nyata, bukan variabel lokal. `kunci.js` memakainya untuk mendeteksi lepas sematan.

Tidak ada AccessibilityService, overlay (`SYSTEM_ALERT_WINDOW`), atau izin sensitif. Manifest hanya meminta `INTERNET`. Versi dengan AccessibilityService pernah dicoba dan **dibuang** karena Play Protect memblokir APK.

## Peramban aman

- Siswa: pencarian bebas terfilter (`FilterSitus`), tanpa membuka aplikasi lain.
- Guru: bebas + bookmark resmi.
- Dibuka sebagai Activity terpisah di dalam aplikasi yang sama, sehingga tetap berada dalam Lock Task.

## `scripts/patch-android.mjs`

1. Menyalin Java dan `device_admin.xml` ke proyek Android.
2. Memastikan `MainActivity.onCreate` memanggil `registerPlugin(KunciBelajarPlugin.class)` dan `registerPlugin(SafeBrowserPlugin.class)` (menyisipkan `onCreate` + `import android.os.Bundle` bila belum ada; template Capacitor tidak punya `onCreate`).
3. Manifest: tambah `SafeBrowserActivity` dan receiver `AdminPerangkat`.
4. Gradle: `minifyEnabled false`; tanda tangan rilis opsional dari `KEYSTORE_*`.

Jalankan ulang setiap `npx cap sync`.

## Peringatan

- Berkas Java yang **dihapus** harus dihapus juga di repo (`git rm`), jika tidak, build gagal karena referensi yatim.
- ID aplikasi: `id.my.smpsainslis.belajar`. Perintah device owner bergantung padanya.
- Capacitor 9: Node >= 24, JDK 21.
