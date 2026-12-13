SALAH SAMBUNG — v0.8.10 Modular

Isi paket:
- SALAH-SAMBUNG-v0.8.10.html
- app.js
- bank.json
- assets/

Perubahan terbatas pada alur setelah teguran marah:
- Setelah teguran pertama (🖤), chat biasa dan permintaan PAP kembali diproses normal.
- Setelah teguran kedua (💔), chat biasa dan permintaan PAP kembali diproses normal.
- rudeCount tidak direset oleh chat atau PAP; hanya bertambah ketika pesan kasar terdeteksi.
- Pesan kasar ketiga tetap menjalankan alur pemblokiran yang sudah ada.
- Pemanggilan JSON tetap fetch("bank.json") tanpa awalan ./ karena file satu folder dengan app.js dan HTML.

Tidak mengubah aturan heart level, cooldown/kuota PAP, idle follow-up, foto, profil, panggilan, atau Game Over.

Jalankan melalui GitHub Pages atau server lokal (bukan file://), karena bank.json dimuat melalui fetch().
