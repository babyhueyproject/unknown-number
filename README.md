# SALAH SAMBUNG
### Interactive Chat Mystery — Baby Huey Project

Dokumentasi alur permainan dan gambaran sistem untuk **SALAH SAMBUNG v0.8.14 (Modular)**.

---

## 1. Gambaran Umum

**SALAH SAMBUNG** adalah game cerita interaktif berbasis percakapan. Pemain menerima pesan dari nomor tidak dikenal yang ternyata salah menghubungi nomor. Dari percakapan awal tersebut, pemain membangun interaksi dengan karakter Raina.

Permainan berlangsung melalui antarmuka chat. Respons Raina ditentukan oleh mesin percakapan lokal, data dialog di `bank.json`, kondisi hubungan, riwayat interaksi, serta pemicu khusus seperti permintaan foto, pesan kasar, dan tidak adanya balasan dari pemain.

Game dirancang berjalan tanpa layanan AI eksternal, tanpa API percakapan, dan tanpa server database. Data permainan disimpan di browser pemain.

## 2. Struktur Paket

```text
SALAH-SAMBUNG/
├── SALAH-SAMBUNG-v0.8.14.html   # Struktur halaman dan tampilan
├── app.js                       # Mesin permainan, alur, state, dan interaksi
├── bank.json                    # Bank cerita, dialog, aturan, dan data foto
├── assets/
│   ├── photos/                  # Foto profil dan foto yang dikirim Raina
│   └── audio/                   # Audio panggilan
└── README.md                    # Dokumentasi ini
```

Ketiga file utama (`HTML`, `app.js`, dan `bank.json`) berada dalam satu folder. `app.js` mengambil data dengan `fetch("bank.json?...")`; nama file harus tetap **huruf kecil: `bank.json`**.

Jalankan melalui web server atau hosting statis seperti GitHub Pages. Jangan membuka HTML melalui skema `file://`, karena browser dapat membatasi pembacaan JSON melalui `fetch()`.

## 3. Alur Cerita Utama

### 3.1 Splash dan masuk ke chat

1. Game menampilkan splash screen dan identitas SALAH SAMBUNG.
2. Pemain dapat masuk melalui tombol yang tersedia, atau game meneruskan ke percakapan setelah jeda singkat.
3. Game menampilkan rangkaian chat pembuka antara nomor tidak dikenal dan pemain.
4. Setelah itu pemain dapat mengetik pesan dan memulai interaksi bebas.

### 3.2 Kenalan dan pengenalan identitas

- Raina memulai sebagai nomor yang belum dikenal.
- Percakapan dan informasi yang diberikan pemain diproses oleh sistem pembelajaran lokal.
- Sistem mengenali informasi tertentu seperti nama pemain, topik, kata-kata, dan asosiasi dari percakapan.
- Ketika syarat pengenalan terpenuhi, identitas kontak diperbarui menjadi Raina dan informasi profilnya dapat dibuka.
- Data percakapan digunakan untuk memilih respons yang relevan dari bank dialog; ini bukan model AI generatif eksternal.

### 3.3 Percakapan sehari-hari

Pemain dapat mengirim pesan bebas. Mesin percakapan memproses teks, mengenali maksud dan topik, lalu memilih balasan berdasarkan:
- konteks percakapan dan kata yang pernah digunakan;
- informasi pemain yang telah dikenali;
- tingkat hubungan;
- bank small talk, perkenalan, flirting, slang, dan dialog berbasis waktu;
- aturan khusus seperti permintaan foto atau kata kasar.

Tidak semua teks pasti memiliki balasan khusus. Untuk pesan yang tidak cocok dengan pola atau bank dialog, sistem dapat menggunakan respons cadangan.

## 4. Sistem Kedekatan / Heart Level

Hubungan Raina dan pemain memiliki tujuh level kedekatan:

| Level | Simbol | Nama tahap |
|---:|:---:|---|
| 0 | 🤍 | Kenalan |
| 1 | 💛 | Mulai nyaman |
| 2 | 🧡 | Semakin dekat |
| 3 | 🤎 | Percaya |
| 4 | 💙 | Nyaman |
| 5 | 💜 | Terikat |
| 6 | ❤️ | Jatuh cinta |

### Aturan akumulasi waktu

- Satu level membutuhkan **15 menit waktu aktif**.
- Waktu aktif mulai dihitung ketika pemain mengirim pesan.
- Setelah tidak ada aktivitas pemain selama **5 menit**, akumulasi berhenti.
- Ketika pemain mengirim pesan lagi, jendela aktivitas berjalan kembali.
- Pesan follow-up otomatis dari Raina tidak dianggap sebagai aktivitas pemain dan tidak memperpanjang jendela waktu aktif.
- Progres hubungan disimpan agar dapat dilanjutkan setelah halaman dimuat ulang.

Level hubungan memengaruhi dialog, tampilan simbol kedekatan, dan kelayakan/ketersediaan respons PAP. Tahap akhir pada jalur follow-up dapat memaksa level hubungan menjadi ❤️ untuk kebutuhan adegan penutup.

## 5. Sistem PAP / Foto Raina

Pemain dapat meminta foto menggunakan kata atau frasa yang dikenali sistem, misalnya `PAP`, `foto`, `selfie`, atau `lihat wajah`.

Alur PAP dipengaruhi oleh:
- apakah identitas Raina sudah dikenali;
- jumlah foto yang sudah dikirim;
- status pengiriman foto yang sedang berlangsung;
- heart level;
- cooldown, kuota, tanggal, dan aturan foto khusus;
- pemilihan foto berdasarkan waktu lokal.

Ketika foto dikirim:
1. Raina mengirim pesan pengantar.
2. Foto ditambahkan ke percakapan setelah jeda singkat.
3. Sistem memperbarui jumlah foto dan status foto.
4. Foto yang sudah dikirim dapat dilihat melalui galeri profil.

Foto spesial digunakan pada jalur tertentu, termasuk momen khusus di tahap akhir follow-up. Pengiriman foto terakhir dalam jalur foto normal juga dapat memicu akhir jalur foto sesuai aturan di `app.js`.

## 6. Sistem Teguran dan Pemblokiran karena Pesan Kasar

Sistem mendeteksi daftar kata kasar melalui pola lokal. Hitungan pelanggaran disimpan pada state permainan.

| Pelanggaran | Respons Raina | Setelah respons |
|---|---|---|
| Kasar pertama | Teguran dengan 🖤 | Chat normal berlanjut |
| Kasar kedua | Teguran terakhir dengan 💔 | Chat normal berlanjut |
| Kasar ketiga | Pesan kecewa terakhir | Raina memblokir pemain |

Aturan penting:
- `rudeCount` hanya bertambah jika pesan baru terdeteksi sebagai pesan kasar.
- Chat biasa dan permintaan PAP tidak menambah atau mengurangi hitungan kasar.
- Setelah teguran pertama atau kedua, percakapan kembali menggunakan jalur respons normal.
- Pada pelanggaran ketiga, input dinonaktifkan dan jalur pemblokiran dijalankan.

## 7. Follow-up Otomatis saat Pemain Tidak Membalas

Sistem follow-up aktif ketika Raina telah mengirim pesan dan pemain tidak membalas. Setiap balasan pemain mengakhiri rangkaian menunggu yang sedang berjalan dan mereset hitungan follow-up.

### Jadwal follow-up v0.8.14

| Tahap | Waktu tunggu | Peristiwa |
|---|---:|---|
| 1 | 1 menit | Raina mengirim pesan follow-up pertama |
| 2 | 3 menit berikutnya | Raina mengirim pesan follow-up kedua |
| 3 | 5 menit berikutnya | Raina masuk ke adegan pengakuan terakhir |

Waktu di atas adalah jeda antar-tahap, bukan total kumulatif dari awal. Jika pemain membalas di antara tahap, rangkaian follow-up direset.

### Tahap ketiga dan Game Over

Jika pemain tetap tidak membalas sampai tahap ketiga:
1. Sistem menaikkan hubungan ke level ❤️ untuk adegan akhir.
2. Raina mengirim pesan pengakuan.
3. Raina mengirim tawaran/momen khusus.
4. Foto spesial dikirim.
5. Setelah jeda singkat, jalur berakhir dengan Game Over/pemblokiran.
6. Status panggilan masuk disiapkan untuk ditampilkan setelah pemain kembali ke halaman Home.

Follow-up memiliki state tersendiri yang disimpan di `localStorage`, termasuk tahap yang sedang berjalan dan waktu jatuh tempo. Jika halaman dimuat ulang, sistem mencoba melanjutkan timer yang tersimpan. Timer juga diperiksa kembali saat halaman menjadi terlihat atau dipulihkan.

## 8. Game Over, Panggilan, dan Berita

Pada akhir jalur follow-up:
- Raina memblokir pemain dan input chat dinonaktifkan.
- Ketika pemain kembali ke Home, sistem menampilkan panggilan masuk setelah jeda.
- Panggilan memiliki kontrol terima, tolak, dan akhiri.
- Audio penelepon menggunakan aset lokal `assets/audio/caller-serena.mp3`, dengan fallback pemutaran jika jalur Web Audio tidak tersedia.
- Setelah panggilan selesai, sistem menjadwalkan tampilan berita dalam game.
- Berita tersebut merupakan elemen fiksi/naratif di dalam SALAH SAMBUNG dan menjadi bagian dari misteri cerita.

Jalur pemblokiran karena tiga kali pesan kasar dan jalur akhir follow-up merupakan pemicu yang berbeda. Keduanya menggunakan status blokir, tetapi rangkaian panggilan dan berita pada jalur follow-up dikendalikan oleh flag khusus.

## 9. Profil dan Galeri

- Foto profil Raina menggunakan aset di `assets/photos/`.
- Profil menampilkan informasi karakter dan status hubungan.
- Galeri menampilkan foto-foto yang telah dikirim dalam percakapan.
- Foto dapat dibuka melalui tampilan viewer.
- Nama kontak dan simbol heart diperbarui mengikuti status pengenalan, kedekatan, dan teguran.

## 10. Audio dan Interaksi Antarmuka

Game menggunakan audio lokal yang dibuat atau diputar dari browser:
- bunyi notifikasi;
- bunyi pesan masuk;
- bunyi pesan keluar;
- ringtone panggilan;
- audio suara penelepon.

Browser dapat membatasi autoplay audio sebelum ada interaksi pengguna. Karena itu, audio diaktifkan kembali melalui interaksi seperti sentuhan, klik, atau tombol keyboard. Peringatan `AudioContext` terkait autoplay tidak selalu berarti mesin cerita gagal berjalan.

## 11. Penyimpanan dan Pemulihan Progres

Game menggunakan `localStorage` pada browser dan origin yang sama untuk menyimpan:
- progres percakapan dan state hubungan;
- kata, topik, dan asosiasi yang dipelajari;
- informasi profil pemain;
- status pengenalan Raina;
- hitungan PAP dan foto yang telah dikirim;
- hitungan pesan kasar dan status blokir;
- progres waktu aktif heart level;
- progres follow-up dan waktu jatuh tempo.

Konsekuensinya:
- Data tidak otomatis tersinkron antarperangkat atau browser.
- Menghapus data situs/browser dapat menghapus progres.
- Mengganti domain atau origin hosting dapat membuat penyimpanan lama tidak terbaca.
- Pada kondisi Game Over tertentu, sistem sengaja menghapus save utama agar sesi permainan berakhir; state follow-up dikelola secara terpisah.

## 12. Peran File

### `SALAH-SAMBUNG-v0.8.14.html`
Berisi struktur antarmuka, elemen chat, splash screen, profil, galeri, overlay panggilan, berita, serta stylesheet.

### `app.js`
Berisi:
- inisialisasi game dan pemuatan `bank.json`;
- state permainan dan penyimpanan;
- mesin percakapan dan pengenalan teks;
- sistem heart level;
- sistem PAP dan galeri;
- sistem teguran dan pemblokiran;
- timer follow-up;
- Game Over, panggilan, dan berita;
- pengendali antarmuka dan audio.

### `bank.json`
Berisi data cerita dan dialog, termasuk:
- `story`;
- `smallTalkBanks`;
- `acquaintanceBank`;
- `flirtBank`;
- `slangLexicon`;
- `timeContextPolicy`;
- `timeAwareConversationBank`;
- `intentBank`;
- `levelProgressionBank`;
- `idleFollowupBank`;
- `photoFiles` dan `photoCaptions`;
- metadata dan kebijakan persistensi.

### `assets/`
Berisi file media yang dipanggil oleh game. Nama dan lokasi file harus sesuai dengan referensi di `bank.json` dan `app.js`.

## 13. Catatan Pengembangan

1. Pertahankan nama dan struktur folder aset saat memperbarui paket.
2. Pastikan nama file bank adalah `bank.json` dengan huruf kecil.
3. HTML, `app.js`, dan `bank.json` harus berada di folder yang sama.
4. Jika mengubah nama file atau lokasi aset, perbarui referensi terkait.
5. Hindari mengubah alur yang tidak menjadi ruang lingkup perbaikan.
6. Setelah perubahan, periksa Console browser dan uji setidaknya: masuk dari splash, percakapan normal, PAP, teguran 1–3, follow-up 1–3, pemulihan setelah reload, dan Game Over.
7. Timer berbasis browser dapat tertunda ketika tab ditangguhkan oleh sistem operasi/browser. Saat halaman kembali aktif, aplikasi memeriksa apakah waktu jatuh tempo telah lewat.

---

**Versi dokumentasi:** v0.8.14  
**Proyek:** SALAH SAMBUNG — Baby Huey Project  
**Jenis:** Interactive chat mystery game  
