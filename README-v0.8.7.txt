SALAH SAMBUNG — v0.8.8

Paket diagnostik untuk menelusuri kegagalan balasan PAP setelah teguran pertama/kedua.

Isi paket:
- SALAH-SAMBUNG-v0.8.8.html
- bank.json
- assets/audio dan assets/photos

Perubahan v0.8.8:
- Menambahkan pencatatan diagnostik pada learn(), papReply(), addMessage(), dan addPhotoMessage().
- Menangkap window.error dan unhandledrejection.
- Memperluas log fallback chat dengan snapshot rudeCount, papCount, papPending, blocked, characterNamed, rainaKnown, heart level, turn, dan playerName.
- Tidak mengubah teks dialog, alur teguran, logika PAP, love leveling, idle follow-up, Game Over, atau panggilan telepon.

Cara menggunakan:
1. Ekstrak seluruh folder.
2. Jalankan melalui server lokal atau cara menjalankan game yang biasa digunakan.
3. Ulangi skenario: kenalan → teguran pertama → minta PAP.
4. Buka Developer Tools → Console.
5. Jika error terjadi, salin seluruh grup log [SALAH SAMBUNG v0.8.8] ERROR dan kirimkan.

Pemeriksaan: JavaScript syntax dan bank.json divalidasi. Gameplay browser belum dijalankan di lingkungan ini.
