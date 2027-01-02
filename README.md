# Aplicația Orar FAIMA, legată la Supabase

Site static (HTML + JS, fără build), pentru GitHub Pages. Datele se citesc abia după autentificare, iar baza trimite fiecăruia doar ce are voie să vadă.

| Fișier | Rol |
|---|---|
| `config.js` | adresa proiectului Supabase și cheia **publică** (singurul fișier de completat) |
| `date.js` | singurul care vorbește cu Supabase: autentificare, intrarea cu cod pe email, schimbarea și resetarea parolei, termenul pentru preferințe, citire, salvarea preferințelor, publicarea orarului |
| `mutare.js` | mutarea manuală: locurile libere, regulile încălcate, orarul după mutare |
| `app.js`, `index.html`, `style.css` | interfața pentru administrator, profesor și student |
| `worker.js`, `generator.js` | generatorul, rulat în fundal în browser |
| `diagonala.js` | caseta tăiată pe diagonală: săptămâni impare sus, pare jos |
| `calendar.js` | săptămâna pară/impară și exportul în calendar (.ics) |
| `structura.js` | structura anului: felurile de perioade, verificarea lor, exemplul UPB 2026–2027 și lista documentelor din „Resurse” |
| `resurse/` | documentele care se pot deschide din aplicație (PDF-ul UPB cu structura anului) |
| `gestiune.js` | fila „Date”: ce tabele și ce câmpuri poate schimba administratorul, formularele și ștergerea |
| `sali.js` | sălile libere, gradul de ocupare al sălilor și orele pe zile ale cadrelor |
| `excel.js` | descărcarea în Excel (ce se vede pe ecran sau orarul complet) |
| `font/` | litera Archivo 6.0.2 (licență OFL, inclusă în dosar) |
| `cifre.js` | cifrele orarului scrise simplu: procente și comparații cu anul trecut |
| `intrare.js` | desenul animat de pe pagina de intrare |
| `lib/exceljs.min.js` | biblioteca ExcelJS 4.4.0 (licență MIT), încărcată doar la prima descărcare |
| `lib/qrcode.js` | biblioteca qrcode-generator 2.0.4 (licență MIT), pentru codurile QR |
| `lib/supabase.js` | biblioteca oficială supabase-js 2.121.0 (licență MIT) |

Nu puneți aici cheia secretă (`sb_secret_…` / `service_role`) sau parola bazei de date.

Orarul public al unei grupe: `?grupa=IEI1-1` sau `?grupa=IEI1-1a`, dacă administratorul a pornit linkurile din Setări.

Rulare locală: `python3 -m http.server` în acest folder, apoi http://localhost:8000.

## Scenarii adăugate pe 31.12.2026 (fără modificări în baza de date)
- **Zile prea încărcate** (Generare și fereastra de mutare): avertismente, nu blochează. Limitele sunt în `generator.js`, constanta `LIMITE`, iar generatorul ține cont de ele. Comutatorul „Evită și zilele de 8 ore” din Generare împarte și zilele de 8 ore.
- **Șablon de disponibilitate** (profesor): zilele și orele alese rămân libere, restul devine roșu.
- **Listă pe zile**, începând cu ziua de azi: mereu pe telefon, la cerere pe calculator.
- **Programul zilei** (administrator): orele dintr-o dată, pe intervale și săli, cu printare.
- **O sală nu poate fi folosită** (Săli și încărcare): orele afectate și sălile potrivite libere. Nu schimbă orarul.

## Pagini fără cont și aspect (31.12.2026)
- **?cauta** și **?azi**: căutare după materie sau profesor și programul zilei, fără cont. Se pornesc din Setări, după `10_cautare_publica.sql`.
- **Panoul din dreapta**: detaliile unei ore; administratorul poate muta direct în locurile care nu înrăutățesc orarul.
- **Aspect**: comutatoare ținute minte în browser (`localStorage`, cheia `aspect`); lista lor este constanta `ASPECT` din `app.js`.
- **Orele de vârf** (Săli și încărcare): cât la sută din săli și din cadre sunt ocupate în fiecare interval.
- După orice modificare a fișierelor, `versiune.py` pune o versiune nouă în `index.html`, ca browserul să nu amestece fișiere vechi cu noi.
- **Două orare alăturate** (Orar): doi profesori, două săli sau două grupe, cu „Mută aici” în intervalele libere. **Turul ghidat** pornește singur o singură dată pentru fiecare cont (semnul `tur_vazut` stă pe cont, în Supabase Auth); pașii lui sunt în constanta `TUR`.
- **Lacătul** (panoul unei ore, ca administrator): ora blocată rămâne exact pe loc la o generare nouă; dacă ar încălca o regulă obligatorie, generatorul o mută și spune de ce. **Jurnalul** (fila Jurnal) este scris de baza de date. Amândouă cer scriptul 12.

## Design (31.12.2026)

- Culorile sunt în `:root`, la începutul fișierului `style.css`.
- Meniul principal stă în antet (`#nav`), iar contul are un meniu separat (`#cont`): tur ghidat, schimbarea parolei, ieșire.
- Când o oră este mutată, funcția `cuZbor` din `app.js` o arată plecând din locul vechi spre cel nou. Animațiile se opresc singure dacă în sistem este ales „Reducere mișcare”.

## Pagina „Acasă” (31.12.2026)

- Se deschide prima după autentificare (`vAcasa` în `app.js`) și folosește datele deja citite, fără tabele noi în bază.
- **Administrator**: ce este de rezolvat (`deRezolvat`), sălile ocupate azi sau în următoarea zi cu ore, cifrele orarului publicat, ultimele modificări din jurnal (după scriptul 12).
- **Profesor** și **student**: ora care urmează, restul zilei și săptămâna pe scurt; profesorul vede și starea preferințelor.
- Comparația cu anul trecut se ascunde din comutatorul „Compară cu anul trecut” (Acasă, Generare, Aspect sau Setări); alegerea se ține minte în browser.

## Structura anului universitar (31.12.2026)

- Fila **Structura anului** (`vAn` în `app.js`): administratorul scrie cursurile, vacanțele, zilele libere și sesiunile; profesorii și studenții doar le citesc. Cere scriptul 14.
- Când semestrul are cel puțin o perioadă de cursuri, toată aplicația folosește structura (`semestrul` în `calendar.js`): săptămâna pară/impară, zilele libere, „Acasă”, „Programul zilei” și exportul în calendar. Altfel rămân valabile datele din Setări.
- Un document nou se pune în `resurse/` și se adaugă în lista `RESURSE` din `structura.js`.

## Gestionarea datelor (01.01.2027)

- Fila **Date** (`gestiune.js`): administratorul vede, caută, adaugă, modifică și șterge activități, discipline, cadre, studenți, departamente, specializări, serii, grupe, semigrupe, săli, clădiri și dotări. Cere scriptul 17; fără el, datele se pot doar vedea.
- Regulile sunt în bază: un rând folosit în altă parte nu se poate șterge, iar fiecare schimbare apare în Jurnal, cu valorile dinainte și de după.
- După o salvare, pagina spune dacă orarul publicat nu mai respectă o regulă. O ciornă nepublicată se pierde, fiindcă a fost făcută cu datele vechi.
- Un câmp nou se adaugă în constanta `TABELE` din `gestiune.js` și în `privat.coloane_gestiune` din scriptul 17.
