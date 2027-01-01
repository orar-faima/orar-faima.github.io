// Fila „Date” a administratorului: vizualizare, adăugare, modificare și ștergere pentru datele orarului.
// Aici sunt doar descrierea tabelelor și pagina; regulile (cine are voie, ce nu se poate șterge) sunt în bază, în scriptul 17.

const faraSemne = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const cate = (n, unu, multe) => (n === 1 ? unu : `${n}${n % 100 >= 20 || (n && n % 100 === 0) ? " de" : ""} ${multe}`);
const lista = (s) => (s || "").split(",").map((x) => x.trim()).filter(Boolean);
const LA_RAND = 50; // rânduri arătate odată

const TIP_ACT = { C: "Curs", S: "Seminar", L: "Laborator", P: "Proiect" };
const TIP_SALA = { amfiteatru: "Amfiteatru", seminar: "Sală de seminar", laborator: "Laborator" };
const TIP_DISC = { obligatorie: "Obligatorie", optionala: "Opțională", facultativa: "Facultativă" };
const CICLU = { licenta: "Licență", master: "Master" };
const perechi = (o) => Object.entries(o);

let D, N, esc; // datele aplicației, nomenclatoarele citite doar aici (dotări, departamente), funcția de scriere sigură în pagină
const dupaId = (l, id) => l.find((x) => x.id === +id);
const sortat = (l, f) => [...l].sort((a, b) => f(a).localeCompare(f(b), "ro", { numeric: true }));
const optiuni = (l, f) => sortat(l, f).map((x) => [x.id, f(x)]);
const cod = (x) => x.cod, numeP = (x) => `${x.nume} ${x.prenume}`, nume = (x) => x.nume;
const serieDe = (sg) => dupaId(D.grupe, dupaId(D.semigrupe, sg)?.grupa_id)?.serie_id;
const formatie = (a) => (a.semigrupa_id ? dupaId(D.semigrupe, a.semigrupa_id) : a.grupa_id ? dupaId(D.grupe, a.grupa_id) : dupaId(D.serii, a.serie_id))?.cod;
const pentruCine = (a) => (a.formatie_tip === "inscrisi" ? `studenții înscriși${a.serie_id ? ` (${formatie(a)})` : ""}` : `${{ serie: "seria", grupa: "grupa", semigrupa: "semigrupa" }[a.formatie_tip]} ${formatie(a)}`);
const idDotari = (r) => lista(r.dotari ?? r.dotari_laborator).map((c) => N.dotari.find((d) => d.cod === c)?.id).filter(Boolean);
const numeDotare = (c) => c.replaceAll("_", " ");
// disciplinele la care se pot înscrie studenții unei semigrupe
const deAles = (sg) => { const s = dupaId(D.serii, serieDe(sg)); return D.discipline.filter((d) => d.tip !== "obligatorie" && (!d.specializare_id || d.specializare_id === s?.specializare_id) && (!d.an_studiu || d.an_studiu === s?.an_studiu)); };

// formațiile care pot face disciplina aleasă: valoarea „grupa:3” spune tipul și id-ul
function formatii(v) {
  const d = dupaId(D.discipline, v.disciplina_id);
  if (!d) return [];
  const serii = D.serii.filter((s) => (!d.specializare_id || s.specializare_id === d.specializare_id) && (!d.an_studiu || s.an_studiu === d.an_studiu));
  const inscrisi = d.tip === "facultativa" ? [["inscrisi:", "Toți studenții înscriși"]] : d.tip === "optionala" ? serii.map((s) => [`inscrisi:${s.id}`, `Studenții înscriși din seria ${s.cod}`]) : [];
  const out = [...inscrisi];
  for (const s of sortat(serii, cod)) {
    out.push([`serie:${s.id}`, `Toată seria ${s.cod}`]);
    for (const g of sortat(D.grupe.filter((x) => x.serie_id === s.id), cod)) {
      out.push([`grupa:${g.id}`, `Grupa ${g.cod}`]);
      for (const x of sortat(D.semigrupe.filter((y) => y.grupa_id === g.id), cod)) out.push([`semigrupa:${x.id}`, `Semigrupa ${x.cod}`]);
    }
  }
  return out;
}
const SALA_IMPLICITA = { C: "amfiteatru", S: "seminar", P: "seminar", L: "laborator" };

// Câmp: { k: coloana, et: eticheta, fel: text | email | numar | ales | bifa | multe, cerut, optiuni, ajutor, min, max }.
// scrie(v) = ce se trimite la bază, când diferă de câmpuri; citeste(r) = valorile formularului pentru un rând existent.
const text = (k, et, cerut = false, x = {}) => ({ k, et, fel: "text", cerut, ...x });
const numar = (k, et, cerut, min, max, x = {}) => ({ k, et, fel: "numar", cerut, min, max, ...x });
const ales = (k, et, opt, cerut = false, x = {}) => ({ k, et, fel: "ales", optiuni: opt, cerut, ...x });
const EMAIL = (r) => ({ k: "email", et: "Email", fel: "email", cerut: true, ajutor: r ? "Cu acest email se intră în cont. Dacă îl schimbați, persoana are nevoie de un cont nou." : "Cu acest email va intra în aplicație, după ce îi faceți contul." });

const TABELE = {
  activitati: { grup: "Orar", titlu: "Activități", unu: "o activitate", multe: "activități", nou: "Activitate nouă", adauga: "Adaugă o activitate",
    despre: "Cine ce predă și cui. Din aceste rânduri se face orarul: fiecare rând este o oră de pus în orar.",
    ordine: (a) => `${dupaId(D.discipline, a.disciplina_id)?.nume} ${a.tip} ${formatie(a) || ""}`,
    numele: (a) => `${dupaId(D.discipline, a.disciplina_id)?.nume} (${a.tip}), ${pentruCine(a)}`,
    coloane: [["Disciplina", (a) => dupaId(D.discipline, a.disciplina_id)?.nume], ["Tip", (a) => TIP_ACT[a.tip]], ["Pentru", pentruCine], ["Cadru didactic", (a) => numeP(dupaId(D.cadre_didactice, a.cadru_id))], ["Cât de des", (a) => (a.frecventa === "saptamanal" ? "săptămânal" : "la două săptămâni")], ["Studenți", (a) => a.nr_studenti]],
    campuri: (v) => [
      ales("disciplina_id", "Disciplina", sortat(D.discipline.filter((d) => d.semestru === N.semestru || d.id === +v.disciplina_id), nume).map((d) => [d.id, `${d.nume} (${d.cod})`]), true, { reface: true }),
      ales("tip", "Tipul orei", perechi(TIP_ACT), true, { reface: true }),
      ales("formatie", "Pentru cine", formatii(v), true, { reface: true, gol: v.disciplina_id ? "Alegeți" : "Alegeți întâi disciplina" }),
      ales("cadru_id", "Cadru didactic", optiuni(D.cadre_didactice, numeP), true),
      ales("frecventa", "Cât de des", [["saptamanal", "În fiecare săptămână"], ["bisaptamanal", "O dată la două săptămâni"]], true),
      ales("tip_sala", "Ce fel de sală", perechi(TIP_SALA), true),
      ...(/^inscrisi/.test(v.formatie || "") ? [numar("nr_studenti", "Număr de studenți", false, 0, 2000, { ajutor: "Lăsați gol la o activitate nouă și se numără cei înscriși." })] : [])],
    citeste: (a) => ({ ...a, formatie: `${a.formatie_tip}:${(a.formatie_tip === "inscrisi" ? a.serie_id : a[a.formatie_tip + "_id"]) ?? ""}` }),
    implicit: { frecventa: "saptamanal" },
    laSchimbare: (v, k) => { if (k === "tip") v.tip_sala = SALA_IMPLICITA[v.tip] || ""; if (k === "disciplina_id" && !formatii(v).some(([x]) => x === v.formatie)) v.formatie = ""; },
    scrie: ({ formatie: f, ...v }) => {
      const [fel, id] = f.split(":"), g = fel === "semigrupa" ? dupaId(D.semigrupe, id).grupa_id : fel === "grupa" ? +id : null;
      const r = { ...v, formatie_tip: fel, semigrupa_id: fel === "semigrupa" ? +id : null, grupa_id: g, serie_id: g ? dupaId(D.grupe, g).serie_id : id ? +id : null, ore_saptamana: v.frecventa === "saptamanal" ? 2 : 1 };
      if (r.nr_studenti == null) delete r.nr_studenti;
      return r;
    } },
  discipline: { grup: "Orar", titlu: "Discipline", unu: "o disciplină", multe: "discipline", nou: "Disciplină nouă", adauga: "Adaugă o disciplină",
    despre: "Materiile din planul de învățământ. O disciplină apare în orar după ce are și activități.", ordine: nume, numele: nume,
    coloane: [["Disciplina", nume], ["Cod", cod], ["Specializare și an", (d) => [dupaId(D.specializari, d.specializare_id)?.cod, d.an_studiu && `anul ${d.an_studiu}`].filter(Boolean).join(", ") || "toți"], ["Fel", (d) => TIP_DISC[d.tip]], ["Dotări la laborator", (d) => lista(d.dotari_laborator).map(numeDotare).join(", ")]],
    campuri: (v) => [text("nume", "Nume", true), text("cod", "Cod", true), ales("tip", "Fel", perechi(TIP_DISC), true, { reface: true }),
      ...(v.tip === "optionala" ? [text("pachet_optional", "Pachetul opțional", true, { ajutor: "Opționalele din același pachet se țin în paralel, iar studentul alege una." })] : []),
      ales("specializare_id", "Specializare", optiuni(D.specializari, nume), false, { gol: "Toate" }), numar("an_studiu", "An de studiu", false, 1, 6),
      ales("semestru", "Semestrul", [[1, "1"], [2, "2"]], true), numar("credite", "Credite", false, 0, 60),
      numar("ore_curs", "Ore de curs pe săptămână", true, 0, 20), numar("ore_seminar", "Ore de seminar", true, 0, 20), numar("ore_laborator", "Ore de laborator", true, 0, 20), numar("ore_proiect", "Ore de proiect", true, 0, 20),
      ales("laborator_pe", "Laboratorul se face pe", [["grupa", "Grupă"], ["semigrupa", "Semigrupă"]], false, { gol: "Nu are laborator" }), ales("departament_id", "Departament", optiuni(N.departamente, nume), false, { gol: "Necompletat" }),
      { k: "dotari", et: "Ce trebuie să aibă laboratorul", fel: "multe", optiuni: optiuni(N.dotari, (d) => numeDotare(d.cod)) }],
    citeste: (d) => ({ ...d, dotari: idDotari({ dotari: d.dotari_laborator }) }),
    implicit: () => ({ semestru: N.semestru, tip: "obligatorie", ore_curs: 0, ore_seminar: 0, ore_laborator: 0, ore_proiect: 0 }),
    scrie: (v) => ({ pachet_optional: null, ...v }) },
  cadre_didactice: { grup: "Persoane", titlu: "Cadre didactice", unu: "un cadru didactic", multe: "cadre didactice", nou: "Cadru didactic nou", adauga: "Adaugă un cadru didactic",
    despre: "Profesorii care apar în orar. Preferințele lor de ore sunt în fila Preferințe cadre.", ordine: numeP, numele: numeP,
    coloane: [["Nume", numeP], ["Grad", (c) => [c.grad, c.titlu].filter(Boolean).join(" ")], ["Departament", (c) => dupaId(N.departamente, c.departament_id)?.nume], ["Email", (c) => c.email]],
    campuri: (v, r) => [text("nume", "Nume", true), text("prenume", "Prenume", true), text("grad", "Grad", true, { ajutor: "De exemplu: Prof., Conf., Lect., Asist." }), text("titlu", "Titlu", false, { ajutor: "De exemplu: dr. ing." }),
      EMAIL(r), text("cod", "Cod", true), ales("departament_id", "Departament", optiuni(N.departamente, nume), false, { gol: "Necompletat" }), numar("norma_ore", "Norma de ore pe săptămână", false, 0, 60), text("tip_angajare", "Angajare", false, { ajutor: "De exemplu: titular" })],
    implicit: () => ({ cod: urmatorul(D.cadre_didactice.map(cod), "CD") }) },
  studenti: { grup: "Persoane", titlu: "Studenți", unu: "un student", multe: "studenți", nou: "Student nou", adauga: "Adaugă un student",
    despre: "Semigrupa decide ce orar vede fiecare student. Tot aici se aleg opționalele și facultativele.", ordine: numeP, numele: numeP,
    coloane: [["Nume", numeP], ["Semigrupa", (s) => dupaId(D.semigrupe, s.semigrupa_id)?.cod], ["Număr matricol", (s) => s.nr_matricol], ["Email", (s) => s.email]],
    campuri: (v, r) => [text("nume", "Nume", true), text("prenume", "Prenume", true), text("nr_matricol", "Număr matricol", true), EMAIL(r), ales("semigrupa_id", "Semigrupa", optiuni(D.semigrupe, cod), true, { reface: true }),
      ...(v.semigrupa_id ? [{ k: "inscrieri", et: "Opționale și facultative", fel: "multe", optiuni: sortat(D.discipline.filter((d) => deAles(v.semigrupa_id).includes(d) || v.inscrieri?.includes(d.id)), nume).map((d) => [d.id, d.tip === "optionala" ? `${d.nume} (opțională, pachetul ${d.pachet_optional})` : /facultativ/i.test(d.nume) ? d.nume : `${d.nume} (facultativă)`]) }] : [])],
    citeste: (s) => ({ ...s, inscrieri: D.inscrieri_optionale.filter((i) => i.student_id === s.id).map((i) => i.disciplina_id) }),
    implicit: { inscrieri: [] },
    gresit: (v) => { const p = (v.inscrieri || []).map((i) => dupaId(D.discipline, i).pachet_optional).filter(Boolean), x = p.find((q, i) => p.indexOf(q) !== i); return x && `Alegeți o singură disciplină din pachetul ${x}.`; } },
  specializari: { grup: "Studii", titlu: "Specializări", unu: "o specializare", multe: "specializări", nou: "Specializare nouă", adauga: "Adaugă o specializare", despre: "Programele de licență și de master.", ordine: nume, numele: nume,
    coloane: [["Nume", nume], ["Cod", cod], ["Ciclu", (s) => CICLU[s.ciclu]], ["Durata", (s) => cate(s.durata_ani, "un an", "ani")]],
    campuri: () => [text("nume", "Nume", true), text("cod", "Cod", true), ales("ciclu", "Ciclu", perechi(CICLU), true), numar("durata_ani", "Durata în ani", true, 1, 6)] },
  serii: { grup: "Studii", titlu: "Serii", unu: "o serie", multe: "serii", nou: "Serie nouă", adauga: "Adaugă o serie", despre: "O serie este un an de studiu al unei specializări și are una sau mai multe grupe.", ordine: cod, numele: cod,
    coloane: [["Cod", cod], ["Specializare", (s) => dupaId(D.specializari, s.specializare_id)?.nume], ["An", (s) => s.an_studiu], ["Clădire preferată", (s) => dupaId(D.cladiri, s.cladire_preferata_id)?.nume]],
    campuri: () => [text("cod", "Cod", true), ales("specializare_id", "Specializare", optiuni(D.specializari, nume), true), numar("an_studiu", "An de studiu", true, 1, 6), ales("cladire_preferata_id", "Clădire preferată", optiuni(D.cladiri, nume), false, { gol: "Oricare" })] },
  grupe: { grup: "Studii", titlu: "Grupe", unu: "o grupă", multe: "grupe", nou: "Grupă nouă", adauga: "Adaugă o grupă", despre: "Numărul de studenți se adună singur din semigrupe. O grupă nouă are nevoie de cel puțin o semigrupă înainte să primească ore.", ordine: cod, numele: cod,
    coloane: [["Cod", cod], ["Serie", (g) => dupaId(D.serii, g.serie_id)?.cod], ["Studenți", (g) => g.nr_studenti], ["Semigrupe", (g) => sortat(D.semigrupe.filter((s) => s.grupa_id === g.id), cod).map(cod).join(", ")]],
    campuri: () => [text("cod", "Cod", true), ales("serie_id", "Serie", optiuni(D.serii, cod), true), { k: "noua", et: "Grupă nouă față de anul trecut", fel: "bifa" }], implicit: { noua: true } },
  semigrupe: { grup: "Studii", titlu: "Semigrupe", unu: "o semigrupă", multe: "semigrupe", nou: "Semigrupă nouă", adauga: "Adaugă o semigrupă", despre: "După numărul de studenți se aleg sălile destul de mari.", ordine: cod, numele: cod,
    coloane: [["Cod", cod], ["Grupa", (s) => dupaId(D.grupe, s.grupa_id)?.cod], ["Studenți", (s) => s.nr_studenti]],
    campuri: () => [text("cod", "Cod", true), ales("grupa_id", "Grupa", optiuni(D.grupe, cod), true), numar("nr_studenti", "Număr de studenți", true, 0, 500, { ajutor: "Se schimbă singur când adăugați sau ștergeți studenți, dacă este egal cu lista lor." })], implicit: { nr_studenti: 0 } },
  sali: { grup: "Spații", titlu: "Săli", unu: "o sală", multe: "săli", nou: "Sală nouă", adauga: "Adaugă o sală", despre: "Generatorul alege doar săli care se pot folosi, destul de mari și cu dotările cerute.", ordine: cod, numele: cod,
    coloane: [["Cod", cod], ["Clădire", (s) => dupaId(D.cladiri, s.cladire_id)?.nume], ["Tip", (s) => TIP_SALA[s.tip]], ["Locuri", (s) => s.capacitate], ["Dotări", (s) => lista(s.dotari).map(numeDotare).join(", ")], ["Se poate folosi", (s) => (s.activa ? "da" : "nu")]],
    campuri: () => [text("cod", "Cod", true), ales("cladire_id", "Clădire", optiuni(D.cladiri, nume), true), ales("tip", "Tip", perechi(TIP_SALA), true), numar("capacitate", "Locuri", true, 1, 2000),
      text("observatii", "Observații"), { k: "activa", et: "Sala se poate folosi", fel: "bifa" }, { k: "dotari", et: "Dotări", fel: "multe", optiuni: optiuni(N.dotari, (d) => numeDotare(d.cod)) }],
    citeste: (s) => ({ ...s, dotari: idDotari(s) }), implicit: { activa: true, dotari: [] } },
  cladiri: { grup: "Spații", titlu: "Clădiri", unu: "o clădire", multe: "clădiri", nou: "Clădire nouă", adauga: "Adaugă o clădire", despre: "Orarul evită drumurile între clădiri în aceeași zi.", ordine: nume, numele: nume,
    coloane: [["Nume", nume], ["Cod", cod], ["Adresă", (c) => c.adresa]], campuri: () => [text("nume", "Nume", true), text("cod", "Cod", true), text("adresa", "Adresă")] },
  dotari: { grup: "Spații", titlu: "Dotări", unu: "o dotare", multe: "dotări", nou: "Dotare nouă", adauga: "Adaugă o dotare", despre: "Ce poate avea o sală și ce poate cere un laborator.", ordine: cod, numele: (d) => numeDotare(d.cod),
    coloane: [["Nume", (d) => numeDotare(d.cod)]], campuri: () => [text("cod", "Nume", true, { ajutor: "Fără virgulă, de exemplu: videoproiector" })], citeste: (d) => ({ ...d, cod: numeDotare(d.cod) }), scrie: (v) => ({ cod: v.cod.replace(/\s+/g, "_") }),
    gresit: (v) => v.cod.includes(",") && "Numele nu poate avea virgulă. Adăugați câte o dotare pe rând." },
  departamente: { grup: "Persoane", titlu: "Departamente", unu: "un departament", multe: "departamente", nou: "Departament nou", adauga: "Adaugă un departament", despre: "Departamentele cadrelor didactice și ale disciplinelor.", ordine: nume, numele: nume,
    coloane: [["Nume", nume], ["Cod", cod]], campuri: () => [text("nume", "Nume", true), text("cod", "Cod", true)] },
};
const GRUPURI = ["Orar", "Persoane", "Studii", "Spații"];
const randuriDin = (t) => N[t] || D[t];
function urmatorul(coduri, prefix) { // CD29, CD30 → CD31
  const n = coduri.map((c) => c.startsWith(prefix) && /^\d+$/.test(c.slice(prefix.length)) && +c.slice(prefix.length)).filter(Boolean);
  return n.length ? prefix + String(Math.max(...n) + 1).padStart(2, "0") : "";
}

// ---------------------------------------------------------------- pagina
let tabel = "activitati", cautat = "", aratate = LA_RAND;
// ctx: { D, semestru, esc, unde, nomenclatoare(), folosiri(t,id), salveaza(t,id,date), sterge(t,id), dupa(), ciorna(), ocupat() }
export async function paginaDate(ctx, mesaj = "") {
  ({ D, esc } = ctx);
  const vz = ctx.unde;
  if (!N) vz.innerHTML = `<h2>Datele orarului</h2><p class="muted" role="status">Se încarcă…</p>`;
  const semn = vz.firstElementChild;
  try { const n = await ctx.nomenclatoare(); N = { ...n, semestru: ctx.semestru }; } catch (e) { if (vz.isConnected) vz.innerHTML = `<h2>Datele orarului</h2><div class="note">${esc(e.message)}</div>`; return; }
  if (!vz.isConnected || (semn && !semn.isConnected)) return;
  D = ctx.D;
  deseneaza(ctx, mesaj);
}
export const uitaDate = () => { N = null; tabel = "activitati"; cautat = ""; aratate = LA_RAND; };

function deseneaza(ctx, mesaj = "") {
  const T = TABELE[tabel], vz = ctx.unde, pot = N.pornit;
  vz.innerHTML = `<h2>Datele orarului</h2>
    ${pot ? "" : `<div class="note">Deocamdată datele se pot doar vedea. Ca să le puteți adăuga, modifica și șterge, rulați în Supabase scriptul 17_gestionarea_datelor.sql.</div>`}
    <div class="gest"><nav class="gest-nav" aria-label="Ce date vedeți">${GRUPURI.map((g) => `<div><h3>${g}</h3>${Object.entries(TABELE).filter(([, t]) => t.grup === g).map(([k, t]) => `<button data-tab="${k}"${k === tabel ? ' aria-current="true"' : ""}><span>${t.titlu}</span><span class="nr">${randuriDin(k).length}</span></button>`).join("")}</div>`).join("")}</nav>
    <label class="filtru gest-ales"><span>Ce date vedeți</span><select id="q-tabel">${GRUPURI.map((g) => `<optgroup label="${g}">${Object.entries(TABELE).filter(([, t]) => t.grup === g).map(([k, t]) => `<option value="${k}"${k === tabel ? " selected" : ""}>${t.titlu} (${randuriDin(k).length})</option>`).join("")}</optgroup>`).join("")}</select></label>
    <section class="gest-corp"><div class="cap"><h3 id="q-titlu" tabindex="-1">${T.titlu}</h3>${pot ? `<button class="pri" id="q-nou">${T.adauga}</button>` : ""}</div>
      <p class="muted">${T.despre}</p>
      <div id="q-mesaj" role="status">${mesaj}</div>
      <input type="search" id="q-cauta" placeholder="Caută în ${T.titlu.toLowerCase()}" aria-label="Caută în ${T.titlu.toLowerCase()}" value="${esc(cautat)}">
      <p class="muted" id="q-nr" role="status"></p><div class="scroll"><table class="stack gest-tab"><thead><tr>${T.coloane.map(([t]) => `<th>${t}</th>`).join("")}${pot ? "<th></th>" : ""}</tr></thead><tbody></tbody></table></div>
      <button id="q-mai" hidden>Arată mai multe</button></section></div>`;
  const $ = (id) => vz.querySelector("#" + id);
  const randuri = sortat(randuriDin(tabel), T.ordine).map((r) => { const c = T.coloane.map(([, f]) => String(f(r) ?? "")); return { r, c, t: faraSemne(c.join(" ")) }; });
  const umple = () => {
    const q = faraSemne(cautat).split(/\s+/).filter(Boolean), l = randuri.filter((x) => q.every((w) => x.t.includes(w)));
    vz.querySelector(".gest-tab tbody").innerHTML = l.slice(0, aratate).map(({ r, c }) => `<tr data-id="${r.id}">${c.map((x, i) => `<td>${i ? esc(x) : `<b>${esc(x)}</b>`}</td>`).join("")}${pot ? `<td class="gest-b"><button data-q="mod" aria-label="Modifică ${esc(T.numele(r))}">Modifică</button><button data-q="del" aria-label="Șterge ${esc(T.numele(r))}">Șterge</button></td>` : ""}</tr>`).join("");
    vz.querySelector(".gest-tab").hidden = !l.length;
    $("q-nr").textContent = !randuri.length ? "Nu există încă niciun rând." : !l.length ? "Nimic găsit. Încercați alt cuvânt." : q.length ? `Găsite: ${cate(l.length, T.unu, T.multe)}.` : l.length > aratate ? `${cate(l.length, T.unu, T.multe)}. Se văd primele ${aratate}.` : "";
    $("q-mai").hidden = l.length <= aratate;
  };
  umple();
  const schimba = (k) => { tabel = k; cautat = ""; aratate = LA_RAND; deseneaza(ctx); };
  vz.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { schimba(b.dataset.tab); vz.querySelector(`[data-tab="${tabel}"]`).focus(); }));
  $("q-tabel").onchange = (e) => { schimba(e.target.value); vz.querySelector("#q-tabel").focus(); };
  $("q-cauta").oninput = (e) => { cautat = e.target.value; aratate = LA_RAND; umple(); };
  $("q-mai").onclick = () => { aratate += LA_RAND; umple(); };
  if (!pot) return;
  $("q-nou").onclick = () => formular(ctx, null);
  vz.querySelector(".gest-tab").onclick = (e) => {
    const b = e.target.closest("[data-q]"); if (!b) return;
    const r = dupaId(randuriDin(tabel), b.closest("tr").dataset.id);
    (b.dataset.q === "mod" ? formular : stergere)(ctx, r);
  };
}

function fereastra(titlu) {
  const dlg = document.createElement("dialog"), inapoi = document.activeElement;
  dlg.className = "mutare gest-dlg"; dlg.setAttribute("aria-labelledby", "q-dt");
  dlg.innerHTML = `<h2 id="q-dt">${esc(titlu)}</h2><div id="q-dc"></div>`;
  document.body.append(dlg);
  dlg.onclose = () => { dlg.remove(); if (inapoi?.isConnected) inapoi.focus(); };
  dlg.addEventListener("cancel", (e) => { if (dlg.dataset.lucreaza) e.preventDefault(); });
  return dlg;
}
const notaCiorna = (ctx) => (ctx.ciorna() ? `<div class="note ciorna"><b>Aveți un orar nepublicat.</b> A fost făcut cu datele de dinainte, deci se pierde dacă salvați aici. Dacă vă trebuie, publicați-l întâi.</div>` : "");
// după o schimbare reușită: ce a ieșit, pe înțeles
function urmari(r, text) {
  const p = r.probleme || [];
  return `<p class="ok">${esc(text)}</p>${r.neplasate ? `<div class="note">${r.neplasate === 1 ? "Activitatea nu are încă loc în orar. Îl primește" : "Activitățile noi nu au încă loc în orar. Îl primesc"} la următoarea generare, din fila Generare.</div>` : ""}${p.length ? `<div class="note ciorna"><b>Orarul publicat nu mai respectă toate regulile:</b><ul>${p.slice(0, 6).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${p.length > 6 ? `<p>Și încă ${p.length - 6}.</p>` : ""}Mutați orele din fila Orar sau generați din nou orarul.</div>` : ""}`;
}

function formular(ctx, r) {
  const T = TABELE[tabel], t = tabel, dlg = fereastra(r ? T.numele(r) : T.nou), corp = dlg.querySelector("#q-dc");
  const imp = typeof T.implicit === "function" ? T.implicit() : T.implicit;
  let v = r ? (T.citeste ? T.citeste(r) : { ...r }) : { ...imp };
  const inceput = JSON.stringify(v);
  const camp = (c) => {
    const x = v[c.k], id = `q-${c.k}`, aj = c.ajutor ? `<small id="${id}-a">${c.ajutor}</small>` : "", a = `id="${id}" data-k="${c.k}"${c.ajutor ? ` aria-describedby="${id}-a"` : ""}${c.cerut ? ' aria-required="true"' : ""}`;
    if (c.fel === "multe") return `<fieldset class="lat"><legend>${c.et}</legend>${c.optiuni.length ? c.optiuni.map(([k, e]) => `<label class="bifa"><input type="checkbox" data-m="${c.k}" value="${k}"${x?.includes(k) ? " checked" : ""}>${esc(e)}</label>`).join("") : `<span class="muted">Nu există nimic de ales.</span>`}</fieldset>`;
    if (c.fel === "bifa") return `<label class="bifa lat"><input type="checkbox" ${a}${x ? " checked" : ""}>${c.et}</label>`;
    const et = `<label for="${id}">${c.et}${c.cerut ? "" : ` <span class="muted">(opțional)</span>`}</label>`;
    if (c.fel === "ales") return `<div>${et}<select ${a}><option value="">${c.gol || "Alegeți"}</option>${c.optiuni.map(([k, e]) => `<option value="${esc(k)}"${String(k) === String(x ?? "") ? " selected" : ""}>${esc(e)}</option>`).join("")}</select>${aj}</div>`;
    return `<div>${et}<input ${a} type="${{ numar: "number", email: "email" }[c.fel] || "text"}" value="${esc(x)}" autocomplete="off"${c.fel === "numar" ? ` min="${c.min}" max="${c.max}" step="1"` : ' maxlength="200"'}>${aj}</div>`;
  };
  corp.innerHTML = `<form novalidate><div class="gest-c"></div>${notaCiorna(ctx)}${r && ["activitati", "sali"].includes(t) ? `<p class="muted">Schimbările se văd imediat și în orarul publicat.</p>` : ""}<p class="err" id="q-er" role="alert"></p><div class="row"><button class="pri" type="submit" id="q-ok">Salvează</button><button type="button" id="q-x">Renunță</button></div></form>`;
  const zona = corp.querySelector(".gest-c"), er = corp.querySelector("#q-er"), f = corp.querySelector("form");
  const campuri = () => T.campuri(v, r), pune = () => { zona.innerHTML = campuri().map(camp).join(""); };
  const citeste = () => { for (const c of campuri()) {
    if (c.fel === "multe") v[c.k] = [...zona.querySelectorAll(`[data-m="${c.k}"]:checked`)].map((x) => +x.value);
    else { const e = zona.querySelector("#q-" + c.k); if (e) v[c.k] = c.fel === "bifa" ? e.checked : e.value.trim(); }
  } };
  pune();
  zona.onchange = (e) => {
    const k = e.target.dataset.k; if (!campuri().find((c) => c.k === k)?.reface) return;
    citeste(); T.laSchimbare?.(v, k); pune(); zona.querySelector("#q-" + k)?.focus();
  };
  corp.querySelector("#q-x").onclick = () => dlg.close();
  f.onsubmit = async (e) => {
    e.preventDefault(); citeste();
    const cs = campuri(); let rau = null, motiv = "";
    for (const c of cs) {
      const x = v[c.k], gol = x === "" || x == null;
      if (c.cerut && gol) motiv = `Completați câmpul „${c.et}”.`;
      else if (c.fel === "numar" && zona.querySelector("#q-" + c.k).validity.badInput) motiv = `La „${c.et}” scrieți un număr.`;
      else if (c.fel === "numar" && !gol && (!Number.isInteger(+x) || +x < c.min || +x > c.max)) motiv = `La „${c.et}” scrieți un număr întreg între ${c.min} și ${c.max}.`;
      else if (c.fel === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)) motiv = "Adresa de email nu este scrisă corect.";
      if (motiv) { rau = c; break; }
    }
    motiv ||= T.gresit?.(v) || (ctx.ocupat() ? "Se lucrează la orar chiar acum. Încercați din nou după ce se termină." : "");
    er.textContent = motiv;
    if (motiv) { if (rau) zona.querySelector("#q-" + rau.k)?.focus(); return; }
    let date = Object.fromEntries(cs.map((c) => [c.k, c.fel === "numar" || (c.fel === "ales" && /_id$|^semestru$/.test(c.k)) ? (v[c.k] === "" || v[c.k] == null ? null : +v[c.k]) : v[c.k] === "" ? null : v[c.k]]));
    if (r && inceput === JSON.stringify({ ...v, ...Object.fromEntries(Object.entries(date).filter(([k]) => k in v)) })) return dlg.close(); // nimic schimbat
    if (T.scrie) date = T.scrie(date);
    await lucreaza(ctx, dlg, er, () => ctx.salveaza(t, r?.id ?? null, date), r ? "Modificarea a fost salvată." : "Adăugat.");
  };
  dlg.showModal(); zona.querySelector("input,select")?.focus();
}

async function lucreaza(ctx, dlg, er, face, text) {
  const b = [...dlg.querySelectorAll("button")]; b.forEach((x) => (x.disabled = true)); dlg.dataset.lucreaza = 1; er.textContent = "";
  let rez;
  try { rez = await face(); } catch (e) { er.textContent = e.message; b.forEach((x) => (x.disabled = false)); delete dlg.dataset.lucreaza; return; }
  dlg.close();
  await ctx.dupa(urmari(rez, text));
}

async function stergere(ctx, r) {
  const T = TABELE[tabel], t = tabel, numele = T.numele(r), dlg = fereastra("Ștergere"), corp = dlg.querySelector("#q-dc");
  corp.innerHTML = `<p class="muted" role="status">Se verifică unde este folosit…</p>`;
  dlg.showModal();
  let f;
  try { f = await ctx.folosiri(t, r.id); } catch (e) { f = { eroare: e.message }; }
  if (!dlg.isConnected) return;
  const inchide = `<button type="button" id="q-x">`;
  if (f.eroare) corp.innerHTML = `<p class="err" role="alert">${esc(f.eroare)}</p>${inchide}Închide</button>`;
  else if (f.blocheaza.length) {
    const scoate = t === "sali" && r.activa;
    corp.innerHTML = `<p><b>${esc(numele)}</b> nu se poate șterge, pentru că apare la:</p><ul>${f.blocheaza.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <p>${t === "sali" ? (scoate ? "O puteți însă scoate din folosință: rămâne în istoric, dar nu mai primește ore la generare." : "Este deja scoasă din folosință, deci nu mai primește ore la generare.") : "Mutați sau ștergeți întâi ce este legat de acest rând."}</p>${scoate ? notaCiorna(ctx) : ""}<p class="err" id="q-er" role="alert"></p>
      <div class="row">${scoate ? `<button class="pri" id="q-scoate">Scoate din folosință</button>` : ""}${inchide}Închide</button></div>`;
  } else corp.innerHTML = `<p>Ștergeți definitiv <b>${esc(numele)}</b>?</p>${f.dispar.length ? `<p>Se șterg odată cu acest rând:</p><ul>${f.dispar.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${notaCiorna(ctx)}<p class="err" id="q-er" role="alert"></p>
      <div class="row"><button class="pri" id="q-da">Șterge</button>${inchide}Renunță</button></div>`;
  const er = corp.querySelector("#q-er"), x = corp.querySelector("#q-x");
  x.onclick = () => dlg.close(); x.focus();
  const porneste = (face, text) => { if (ctx.ocupat()) { er.textContent = "Se lucrează la orar chiar acum. Încercați din nou după ce se termină."; return; } lucreaza(ctx, dlg, er, face, text); };
  if (corp.querySelector("#q-da")) corp.querySelector("#q-da").onclick = () => porneste(() => ctx.sterge(t, r.id), "Șters.");
  if (corp.querySelector("#q-scoate")) corp.querySelector("#q-scoate").onclick = () => porneste(() => ctx.salveaza(t, r.id, { activa: false }), "Sala a fost scoasă din folosință.");
}
