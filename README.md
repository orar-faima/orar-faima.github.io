# Aplicația Orar FAIMA, legată la Supabase

Site static (HTML + JS, fără build), pentru GitHub Pages. Datele se citesc abia după autentificare, iar baza trimite fiecăruia doar ce are voie să vadă.

| Fișier | Rol |
|---|---|
| `config.js` | adresa proiectului Supabase și cheia **publică** (singurul fișier de completat) |
| `date.js` | singurul care vorbește cu Supabase: autentificare, schimbarea parolei, termenul pentru preferințe, citire, salvarea preferințelor, publicarea orarului |
| `mutare.js` | mutarea manuală: locurile libere, regulile încălcate, orarul după mutare |
| `app.js`, `index.html`, `style.css` | interfața pentru administrator, profesor și student |
| `worker.js`, `generator.js` | generatorul, rulat în fundal în browser |
| `diagonala.js` | caseta tăiată pe diagonală: săptămâni impare sus, pare jos |
| `calendar.js` | săptămâna pară/impară și exportul în calendar (.ics) |
| `sali.js` | sălile libere, gradul de ocupare al sălilor și orele pe zile ale cadrelor |
| `excel.js` | descărcarea în Excel (ce se vede pe ecran sau orarul complet) |
| `lib/exceljs.min.js` | biblioteca ExcelJS 4.4.0 (licență MIT), încărcată doar la prima descărcare |
| `lib/qrcode.js` | biblioteca qrcode-generator 2.0.4 (licență MIT), pentru codurile QR |
| `lib/supabase.js` | biblioteca oficială supabase-js 2.121.0 (licență MIT) |

Nu puneți aici cheia secretă (`sb_secret_…` / `service_role`) sau parola bazei de date.

Orarul public al unei grupe: `?grupa=IEI1-1` sau `?grupa=IEI1-1a`, dacă administratorul a pornit linkurile din Setări.

Rulare locală: `python3 -m http.server` în acest folder, apoi http://localhost:8000.

## Scenarii adăugate pe 31.12.2026 (fără modificări în baza de date)
- **Zile prea încărcate** (Generare și fereastra de mutare): avertismente, nu blochează. Limitele sunt în `sali.js`, constanta `LIMITE`.
- **Șablon de disponibilitate** (profesor): zilele și orele alese rămân libere, restul devine roșu.
- **Listă pe zile**, începând cu ziua de azi: mereu pe telefon, la cerere pe calculator.
- **Programul zilei** (administrator): orele dintr-o dată, pe intervale și săli, cu ecran complet și printare.
- **O sală nu poate fi folosită** (Săli și încărcare): orele afectate și sălile potrivite libere. Nu schimbă orarul.
