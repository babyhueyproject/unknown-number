SALAH SAMBUNG — v0.8.7 (MODULAR PACKAGE)
Baby Huey Project

STRUKTUR FILE
- SALAH-SAMBUNG-v0.8.7.html : tampilan HTML dan CSS.
- app.js                   : seluruh JavaScript/game engine, termasuk diagnostik.
- Bank.json                : bank percakapan/teks yang dimuat oleh app.js.
- assets/                  : foto karakter dan audio.

KETIGANYA TERINTEGRASI: HTML memanggil app.js melalui <script src="./app.js">.
JavaScript memuat Bank.json menggunakan fetch("./Bank.json"). Karena itu,
jalankan melalui web server (misalnya localhost atau GitHub Pages), bukan
dengan membuka file HTML langsung menggunakan file://.

CARA UJI DIAGNOSTIK
1. Ekstrak seluruh ZIP; jangan pisahkan file dari foldernya.
2. Jalankan folder melalui localhost atau hosting.
3. Ulangi skenario: kenalan -> teguran pertama (🖤) -> minta PAP.
4. Buka Developer Tools > Console.
5. Jika fallback error muncul, salin seluruh grup log [SALAH SAMBUNG v0.8.7] ERROR
   beserta stack trace dan kirimkan untuk dianalisis.

CATATAN
- Paket ini memisahkan JavaScript dari HTML tanpa mengubah alur game.
- Bank.json tetap menjadi file data terpisah dan dipanggil oleh JavaScript.
- Semua aset harus tetap berada di folder assets sesuai struktur ZIP.
- Pemeriksaan sintaks JavaScript dan parsing JSON dilakukan saat paket dibuat.
- Gameplay browser belum dinyatakan lulus uji; skenario PAP setelah teguran perlu diuji.
