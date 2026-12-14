# ThermoTrack — IoT Medical Diagnostic & Temperature Monitoring

**ThermoTrack** adalah aplikasi web pemantauan suhu tubuh dan jarak pengukuran berbasis IoT yang terintegrasi dengan mikrokontroler **ESP32** dan **Firebase Realtime Database**. Pada tahap prototipe ini, pembacaan suhu disimulasikan menggunakan potensiometer dan tombol fisik **SAVE** sebelum dihubungkan ke sensor inframerah & jarak secara penuh.

## Fitur Utama
* **Google Sign-In & Pairing Perangkat:** Autentikasi pengguna melalui Firebase Authentication dan pemantauan data berdasarkan Device ID (`THM-001`).
* **Dashboard Real-Time:** Pembaruan langsung nilai suhu (`suhu`) dan jarak (`jarak`), ringkasan statistik, grafik riwayat menggunakan **Chart.js**, serta tabel histori pengukuran.
* **Pengiriman Data Berbasis Tombol SAVE:** Data dikirim dari ESP32 ke path `devices/THM-001/measurements` di Firebase Realtime Database saat tombol SAVE ditekan.

## Perangkat Keras & Pin ESP32 (Prototipe)
* **Mikrokontroler:** ESP32 Dev Board
* **Simulasi Suhu (Potensiometer):** `GPIO 34` (ADC)
* **Tombol SAVE (ke GND, `INPUT_PULLUP`):** `GPIO 27`
* **Sinkronisasi Waktu:** NTP (`pool.ntp.org`, zona waktu WIB / `UTC+7`)

## Struktur Proyek
* `index.html` — Struktur halaman web dashboard ThermoTrack.
* `style.css` — Styling antarmuka web.
* `app.js` — Logika Google Sign-In, koneksi Firebase Realtime Database, grafik Chart.js, dan tabel riwayat.
* `thermotrack_esp32.ino` — Kode ESP32 untuk membaca input/simulasi, mengambil waktu epoch NTP, dan mengirim data ke Firebase Realtime Database.
* `.gitignore` — Daftar file/folder lokal yang diabaikan Git.

## Menjalankan Web Dashboard Secara Lokal
1. Buka folder proyek di **Visual Studio Code**.
2. Jalankan menggunakan **Live Server** (misalnya di `http://127.0.0.1:5500`).
3. Login menggunakan akun Google yang terdaftar dan hubungkan ke Device ID `THM-001`.

## Catatan Keamanan & Status Prototipe
* Pembacaan data pada Firebase Realtime Database dibatasi untuk pengguna terautentikasi (`auth != null`) dengan aturan masa berlaku yang dikonfigurasi pada proyek Firebase.
* Ganti kredensial Wi-Fi placeholder di kode ESP32 dengan kredensial jaringan lokal saat melakukan *flashing* ke perangkat keras.