# SALAH SAMBUNG — v0.8.5

Game cerita interaktif berbasis web dari Baby Huey Project. Project ini menggunakan struktur folder dan harus dijalankan melalui hosting/server statis; bukan dengan membuka `index.html` langsung menggunakan `file://`.

## Ringkasan v0.8.5

v0.8.3 melanjutkan perbaikan v0.8.2 dan menambahkan halaman maintenance serta fallback untuk error JavaScript saat runtime.

### Fitur dan perbaikan yang termasuk

- **Bank percakapan:** menggunakan `Bank.json` hasil pengembangan v0.8.0, termasuk perluasan variasi dialog dan level progression `white` yang ditambahkan pada integrasi sebelumnya.
- **Pengenalan nama pemain:** nama satu kata tetap dapat dikenali meskipun pemain memperkenalkan diri setelah beberapa percakapan. Kata umum seperti `Pap`, `Foto`, dan `Selfie` dikecualikan agar tidak dianggap sebagai nama.
- **Love leveling aktif:** progres hubungan bertambah berdasarkan interaksi pemain. Timer aktif maksimal 5 menit setelah pesan pemain terakhir, lalu berhenti sampai pemain mengirim pesan lagi. Pesan otomatis Raina tidak dihitung sebagai aktivitas pemain.
- **Sistem panggilan:** tombol loudspeaker mengatur gain audio panggilan game ke 100%, bukan mengubah volume sistem HP/komputer. Mode normal menggunakan gain 75%.
- **Alur teguran dan blokir:** mempertahankan alur peringatan atas kata-kata kasar, pesan terakhir Raina sebelum pemblokiran, serta pencegahan pesan masuk setelah pemain diblokir.
- **Maintenance page:** tampilan maintenance Raina 9:16 terintegrasi langsung di `index.html` sebagai fallback internal. Tidak ada halaman `maintenance.html` terpisah dan tidak perlu file gambar maintenance eksternal.
- **Error fallback:** `index.html` menangani JavaScript runtime error, unhandled promise rejection, kegagalan inisialisasi, serta startup timeout 12 detik. Jika inisialisasi atau pemuatan `Bank.json` tidak selesai, splash digantikan oleh tampilan maintenance.

## Struktur project

- `index.html` — aplikasi utama game dan penanganan error runtime.
- `Bank.json` — bank cerita, dialog, kosakata, aturan percakapan, dan data foto.
- `assets/photos/` — foto profil dan foto PAP Raina.
- `assets/audio/caller-serena.mp3` — audio suara panggilan.

## Menjalankan secara lokal

1. Ekstrak seluruh ZIP ke satu folder.
2. Jalankan folder melalui server lokal, misalnya Live Server.
3. Buka alamat lokal yang diberikan server.
4. Jangan membuka `index.html` langsung dengan skema `file://`, karena aplikasi mengambil `Bank.json` menggunakan `fetch()`.

## Deploy ke GitHub Pages / hosting statis

1. Ekstrak ZIP.
2. Upload seluruh isi folder project ke root repository atau direktori publik hosting.
3. Pastikan `index.html`, `Bank.json`, `maintenance.html`, dan folder `assets/` berada pada struktur direktori yang sama seperti di paket.
4. Commit dan push perubahan.
5. Buka URL hosting untuk menjalankan game.

Halaman maintenance bukan halaman terpisah. Tampilan tersebut muncul otomatis dari dalam `index.html` ketika fallback error atau startup watchdog aktif.

## Batas penanganan error

Fallback maintenance pada `index.html` menangani:
- JavaScript runtime error yang terjadi setelah skrip fallback berhasil dijalankan.
- Unhandled promise rejection yang terjadi setelah fallback aktif.

Fallback ini **tidak** dapat menangani semua jenis gangguan hosting, misalnya:
- Server/hosting tidak dapat diakses.
- File `index.html` gagal diunduh.
- HTML gagal diparse sebelum skrip fallback berjalan.
- Kegagalan jaringan atau konfigurasi domain yang mencegah halaman dimuat.

Untuk gangguan tersebut, diperlukan halaman error atau konfigurasi fallback di sisi hosting.

## Sistem love leveling

- White: fase awal / orang asing.
- Yellow: mulai akrab.
- Orange: ketertarikan dan PDKT.
- Brown: kepercayaan dan keterbukaan.
- Blue: kedekatan emosional.
- Purple: hubungan semakin intim secara emosional.
- Red: kedekatan romantis penuh.

Progres level berjalan berdasarkan waktu interaksi aktif. Timer terus menghitung selama ada aktivitas pemain dan hanya mempertahankan jendela aktivitas hingga 5 menit setelah pesan pemain terakhir. Setelah melewati 5 menit tanpa balasan, progres berhenti dan berlanjut kembali saat pemain mengirim pesan.

## Aturan foto PAP

Data foto dan caption dikendalikan oleh `photoFiles` dan `photoCaptions` di `Bank.json`.

Ketika menambahkan foto:
1. Simpan file di `assets/photos/`.
2. Tambahkan nama file ke `photoFiles`.
3. Tambahkan caption pada indeks yang sama di `photoCaptions`.
4. Jangan mengubah urutan foto yang sudah ada tanpa memeriksa logika pemilihan foto di `index.html`.
5. Foto special moment `99_special-moment.jpg` harus tetap menjadi item terakhir.

## Catatan pengembangan

- Jangan mengubah nama key atau tipe data `Bank.json` tanpa memeriksa penggunaannya di JavaScript.
- Jangan menghapus file audio atau foto yang dirujuk oleh HTML/JSON.
- `acquaintanceBank.responsePatterns` tetap disimpan dalam `Bank.json`; keberadaannya di JSON tidak otomatis berarti JavaScript menggunakannya.
- Perubahan pada `index.html` dapat memengaruhi mekanik percakapan, foto, leveling, panggilan, penyimpanan, dan ending. Lakukan pengujian gameplay setelah perubahan kode.

## Riwayat versi

### v0.8.5 — Integrated maintenance screen
- Menghapus `maintenance.html` standalone dan salinan gambar maintenance eksternal.
- Mempertahankan tampilan maintenance sebagai layar internal yang dirender oleh `index.html` saat fallback aktif.
- Memperbarui README agar sesuai dengan struktur deployment terbaru.

### v0.8.4 — Splash startup watchdog
- Menambahkan watchdog 12 detik untuk mendeteksi splash yang tidak selesai karena inisialisasi tertahan.
- Mengarahkan kegagalan inisialisasi (termasuk kegagalan fetch/parse `Bank.json`) ke halaman maintenance.
- Menandai aplikasi siap setelah inisialisasi dan pemasangan event listener selesai.

### v0.8.3 — Maintenance fallback
- Menambahkan `maintenance.html` sebagai halaman maintenance mandiri.
- Menambahkan gambar Raina di `assets/maintenance/`.
- Menambahkan fallback pada `index.html` untuk JavaScript runtime error dan unhandled promise rejection.
- Memperbarui dokumentasi project sesuai struktur dan fitur v0.8.3.

### v0.8.2 — Player name recognition
- Memperbaiki pengenalan nama pemain satu kata agar tidak dibatasi hanya pada beberapa turn awal.
- Mengecualikan istilah umum seperti `Pap`, `Foto`, dan `Selfie` dari kandidat nama.

### v0.8.1 — Call audio loudspeaker
- Loudspeaker mengatur gain audio panggilan game menjadi 100%.
- Mode normal menggunakan gain 75%.
- Pengaturan ini tidak mengubah volume sistem perangkat.

### v0.8.0 — Expanded conversation bank
- Mengintegrasikan `Bank.json` hasil pengembangan dialog.
- Memperluas variasi percakapan pada berbagai kategori.
- Menambahkan data progression level white pada `levelProgressionBank`.

### v0.7.3 — Active love leveling
- Love leveling memakai waktu interaksi aktif.
- Timer aktif maksimal 5 menit setelah pesan pemain terakhir, kemudian berhenti.
- Mengirim pesan baru melanjutkan progres.
- Pesan otomatis Raina tidak dihitung sebagai aktivitas pemain dan tidak memperpanjang jendela aktivitas.

### v0.7.2 — Block and anger flow
- Pesan marah terakhir Raina ditampilkan sebelum notifikasi blokir pada jalur kata kasar.
- Respons tambahan setelah event blokir dicegah.
- Pesan masuk Raina dihentikan setelah `blocked=true`.
- Timer idle follow-up dibatalkan pada jalur Game Over akibat kata kasar.

### v0.7.1 — Profile and PAP fixes
- Memperbaiki pemulihan identitas kontak setelah reload.
- Penjelasan aturan/cooldown PAP diganti dengan respons karakter yang lebih natural.
