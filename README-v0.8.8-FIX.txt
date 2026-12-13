SALAH SAMBUNG — v0.8.8
BUGFIX: PAP DAN TEGURAN MARAH

Perbaikan:
1. app.js memuat bank.json menggunakan fetch("bank.json") tanpa awalan ./.
2. HTML memuat app.js menggunakan src="app.js" tanpa awalan ./.
3. Balasan teguran marah tahap 1 dan 2 serta sentinel PAP/BLOCKED dikembalikan langsung.
   Balasan kontrol tersebut tidak lagi melewati keepOneQuestion() dan timeAwareText().
4. Pemrosesan time-aware dan flirt tetap berlaku untuk balasan percakapan biasa.

Struktur:
- SALAH-SAMBUNG-v0.8.8.html
- app.js
- bank.json
- assets/

Jalankan melalui localhost atau hosting statis (misalnya GitHub Pages), karena browser
membatasi fetch JSON saat HTML dibuka langsung melalui file://.
