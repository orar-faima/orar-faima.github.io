import { casete, detalii, triunghiuri } from "./diagonala.js";
import { cereCod, intraCuCod, codInCurs, uitaCodul, trebuieParola, cereResetare, puneParolaNoua, renuntaLaResetare, resetareInCurs, esteConectat, autentifica, iesire, turVazutPeCont, noteazaTurul, incarca, salveazaPreferinte, publicaOrar, versiuni, versiune, republica, starePreferinte, seteazaTermen, schimbaParola, seteazaSemestrul, salveazaStructura, seteazaLinkPublic, orarPublic, programPublic, seteazaCautarePublica, blocheazaOra, deblocheazaOra, citesteJurnalul, PAGINA_JURNAL, nomenclatoare, folosiriRand, salveazaRand, stergeRand } from "./date.js";
import { paginaDate, uitaDate } from "./gestiune.js";
import { excelVedere, excelComplet, titluOrar } from "./excel.js";
import { saptamanaCurenta, saptamani, descarcaIcs, semestrul, perioade, perioadeLa, eLibera } from "./calendar.js";
import { FELURI_PERIOADA, PENTRU, RESURSE, EXEMPLU as EXEMPLU_AN, greseala } from "./structura.js";
import { desen, anima } from "./intrare.js";
import { ADRESA_PUBLICA, AN_UNIVERSITAR, SEMESTRU } from "./config.js";
import { cifreSimple, cuCat, fataDe, procent, STARE } from "./cifre.js";
import { saliLibere, incarcareSali, incarcareCadre, dotariPosibile, zileIncarcate, saliInlocuitoare, LIMITE, activitatiIncarcate, harta } from "./sali.js";
import { locuri, muta, esteBisaptamanala } from "./mutare.js";

const ZILE = ["Luni", "Marți", "Miercuri", "Joi", "Vineri"];
const ORE = ["08–10", "10–12", "12–14", "14–16", "16–18", "18–20"];
const TIP = { C: "Curs", S: "Seminar", L: "Laborator", P: "Proiect" };
const CUL = { verde: "Prefer", portocaliu: "Mai degrabă nu", rosu: "Indisponibil", "": "Neutru" };
const nr = (x) => String(x).replace(".", ","); // 7.5 → 7,5
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (id) => document.getElementById(id);
// pictograme desenate din linii, în culoarea textului
const PIC = { tabel: "M3 5h18v14H3zM3 10h18M9 5v14", lista: "M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01", aspect: "M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  print: "M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z", descarca: "M12 4v11M7 11l5 5 5-5M4 20h16", doua: "M3 5h8v14H3zM13 5h8v14h-8z", calendar: "M4 6h16v15H4zM4 11h16M8 3v5M16 3v5", link: "M10 14a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l1-1",
  luna: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z", soare: "M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5", jos: "M6 9l6 6 6-6" };
const pic = (k) => `<svg class="pic" viewBox="0 0 24 24" aria-hidden="true"><path d="${PIC[k]}"/></svg>`;

let D, ORAR, PREF_LA, TERMEN = null, SEM = null, BRUT = null, BLOCATE = null, user = null, tab = null;
// BRUT = setările din bază, cu structura anului; SEM = semestrul calculat din ele pentru utilizatorul curent
let terminal = false;
function puneSem(brut) { BRUT = brut; SEM = semestrul(brut, terminal); }
function anTerminal() { // studentul din anul în care se dă licența sau disertația poate avea alte date
  if (user?.rol !== "student") return false;
  const e = ix.serie.get(ix.grupa.get(ix.sg.get(ix.stud.get(user.id).semigrupa_id).grupa_id).serie_id);
  const x = D.specializari?.find((y) => y.id === e.specializare_id);
  return !!x && e.an_studiu >= x.durata_ani && x.ciclu;
}
const ix = {};

// Datele se citesc abia după autentificare: baza trimite fiecăruia doar ce are voie să vadă.
async function porneste() {
  document.body.classList.remove("acasa");
  $("app").innerHTML = schelet("Se încarcă datele…");
  const [r, faraParola] = await Promise.all([incarca(), trebuieParola()]);
  if (r.cont && faraParola) return paginaParolaNoua(faraParola.email, true); // prima autentificare: orarul se deschide după alegerea parolei
  if (!r.cont) {
    await iesire();
    return login("Contul nu este înregistrat în aplicația de orar. Scrie administratorului.");
  }
  D = r.date; PREF_LA = r.prefActualizate; TERMEN = r.termen; BRUT = r.semestru; BLOCATE = r.blocate;
  ORAR = r.orar;
  const c = r.cont;
  indexeaza(); curataFiltrul();
  user = c.rol === "admin" ? { rol: "admin" } : c.rol === "profesor" ? { rol: "profesor", id: c.cadru_id }
    : { rol: "student", id: D.studenti[0].nr_matricol };
  terminal = anTerminal(); puneSem(BRUT);
  ultim = vazut = doua = null; pasi = []; refa = []; ciorna = structNoua = null; tab = null;
  document.body.classList.remove("acasa");
  deseneaza();
  if (ORAR) await turulLaPrimaIntrare();
}
async function iesi() {
  await iesire();
  inchideSertar(false); $("nav").innerHTML = ""; locFila = null;
  uitaDate(); D = ORAR = TERMEN = SEM = BRUT = structNoua = user = tab = ultim = vazut = ciorna = null; pasi = []; refa = [];
  login();
}

function indexeaza() {
  ix.cadru = new Map(D.cadre_didactice.map((c) => [c.id, c]));
  ix.sg = new Map(D.semigrupe.map((s) => [s.id, s]));
  ix.grupa = new Map(D.grupe.map((g) => [g.id, g]));
  ix.serie = new Map(D.serii.map((s) => [s.id, s]));
  ix.disc = new Map(D.discipline.map((d) => [d.cod, d]));
  ix.stud = new Map(D.studenti.map((s) => [s.nr_matricol, s]));
  ix.inscr = new Map();
  for (const r of D.inscrieri_optionale) (ix.inscr.get(r.student_id) || ix.inscr.set(r.student_id, new Set()).get(r.student_id)).add(r.disciplina_id);
}
const numeCadru = (c) => `${c.grad} ${c.prenume} ${c.nume}`;

// ------------------------------------------------------------------ cadru general
function deseneaza() {
  const who = $("who");
  const nume = user.rol === "admin" ? "Administrator orar" : user.rol === "profesor" ? numeCadru(ix.cadru.get(user.id))
    : (() => { const s = ix.stud.get(user.id); return `${s.prenume} ${s.nume} · ${ix.sg.get(s.semigrupa_id).cod}`; })();
  who.innerHTML = `<details id="cont"><summary><span>${esc(nume)}</span>${pic("jos")}</summary><div class="meniu"><button id="tur-start">Tur ghidat</button><button id="parola">Schimbă parola</button><button id="iesire">Ieșire</button></div></details>`;
  $("cont").onclick = (e) => { if (e.target.closest(".meniu button")) $("cont").open = false; };
  $("tur-start").onclick = pornesteTurul;
  $("parola").onclick = fereastraParola;
  $("iesire").onclick = iesi;
  inchideSertar(false);
  deseneazaFilele(true);
  $("app").innerHTML = `<section id="vz"></section>`;
  if (!ORAR && !((ultim || vazut || tab === "ist") && user.rol === "admin") && tab !== "acasa" && tab !== "gen" && tab !== "jur" && tab !== "date" && tab !== "set" && tab !== "an" && tab !== "pref" && tab !== "mypref") {
    $("vz").innerHTML = `<h2>Orarul nu este încă publicat</h2><p class="muted">Va apărea aici imediat ce îl publică administratorul.</p>`;
    return;
  }
  ({ acasa: vAcasa, orar: vAdminOrar, gen: vGenerare, pref: vPrefAdmin, date: vDate, mod: vModificari, zi: vZi, sali: vSali, ist: vIstoric, jur: vJurnal, an: vAn, set: vSetari, mypref: vPrefProf, orarmeu: vOrarMeu })[tab]();
}
// Filele din antet; se refac și singure, când se ascunde comparația cu anul trecut.
function deseneazaFilele(alunecand = false) {
  const tabs = user.rol === "admin" ? [["acasa", "Acasă"], ["orar", "Orar"], ["gen", "Generare"], ["pref", "Preferințe cadre"], ["date", "Date"], ...(AFIS.anterior ? [["mod", "Modificări"]] : []), ["zi", "Programul zilei"], ["sali", "Săli și încărcare"], ["ist", "Istoric"], ["jur", "Jurnal"], ["an", "Structura anului"], ["set", "Setări"]]
    : user.rol === "profesor" ? [["acasa", "Acasă"], ["mypref", "Preferințele mele"], ["orarmeu", "Orarul meu"], ["an", "Structura anului"]] : [["acasa", "Acasă"], ["orarmeu", "Orarul meu"], ["an", "Structura anului"]];
  if (!tabs.some((t) => t[0] === tab)) tab = tabs[0][0];
  $("nav").innerHTML = `<div class="tabs wrap" role="tablist">${tabs.map(([k, v]) => `<button role="tab" data-t="${k}" aria-selected="${k === tab}">${v}</button>`).join("")}<i class="ind" aria-hidden="true"></i></div>`;
  semnFila(alunecand);
  document.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => { tab = b.dataset.t; deseneaza(); }));
}

// Linia aurie de sub fila deschisă: alunecă de la fila de dinainte.
let locFila = null;
function semnFila(alunecand) {
  const b = document.querySelector('.tabs [aria-selected="true"]'), i = document.querySelector(".tabs .ind"); if (!b || !i) return;
  const t = b.parentElement, nou = [b.offsetLeft, b.offsetWidth], pune = ([x, w]) => { i.style.transform = `translateX(${x}px) scaleX(${w / 100})`; };
  if (alunecand && locFila) { t.scrollLeft = locFila[2]; pune(locFila); i.offsetWidth; i.classList.add("aluneca"); } else i.classList.remove("aluneca");
  pune(nou);
  if (b.offsetLeft < t.scrollLeft + 24 || b.offsetLeft + b.offsetWidth > t.scrollLeft + t.clientWidth - 24) t.scrollTo({ left: b.offsetLeft - (t.clientWidth - b.offsetWidth) / 2, behavior: alunecand && !faraMiscare() ? "smooth" : "auto" });
  locFila = [...nou, t.scrollLeft];
}
const faraMiscare = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
addEventListener("click", (e) => { if ($("cont")?.open && !e.target.closest("#cont")) $("cont").open = false; });
addEventListener("keydown", (e) => { if (e.key === "Escape" && $("cont")?.open) { $("cont").open = false; $("cont").firstElementChild.focus(); } });

// Redesenează orarul și arată mutarea: orele care și-au schimbat locul zboară de unde erau până unde sunt acum.
function cuZbor(redeseneaza) {
  const cheie = (a) => `${a.closest("[data-p]")?.dataset.p || ""}|${a.dataset.d}`, celula = (a) => { const s = a.closest(".slot"); return s && `${s.dataset.gc}/${s.dataset.gr}`; };
  const ore = () => [...document.querySelectorAll("#vz .week.orar .act[data-d]")];
  const vechi = new Map(ore().map((a) => { const q = a.getBoundingClientRect(); return [cheie(a), { x: q.left + scrollX, y: q.top + scrollY, celula: celula(a) }]; }));
  redeseneaza();
  requestAnimationFrame(() => ore().forEach((a) => {
    const v = vechi.get(cheie(a)); if (!v || v.celula === celula(a)) return;
    a.classList.add("aterizat"); a.addEventListener("animationend", (e) => { if (e.target === a) a.classList.remove("aterizat"); });
    if (faraMiscare()) return;
    const q = a.getBoundingClientRect(), dx = v.x - q.left - scrollX, dy = v.y - q.top - scrollY;
    a.classList.add("zboara");
    a.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 10}px) scale(1.04)`, offset: 0.5 }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.3,.1,.2,1)" }).onfinish = () => a.classList.remove("zboara");
  }));
}

// ------------------------------------------------------------------ aspect: comutatoare ținute minte în browser, pentru fiecare utilizator al lui
const ASPECT = [ // [cheia, implicit, titlul, explicația, doar administrator]
  ["azi", true, "Ziua de azi și ora curentă", "coloana de azi și intervalul în care suntem sunt marcate"],
  ["margine", true, "Culoare pe margine", "albastru = curs, verde = seminar, violet = laborator, roz = proiect"],
  ["iconite", true, "Semne pe casete", "⇄ mutată față de anul trecut, „nedorită” = profesorul ar prefera altă oră, lacăt = oră blocată", true],
  ["alarme", true, "Zile prea încărcate", "⚠ pe casetele din acele zile și lista din Generare", true],
  ["anterior", true, "Comparația cu anul trecut", "cifrele, etichetele din orar, fila Modificări și foaia din Excel care arată ce s-a schimbat", true],
  ["compact", false, "Mod compact", "casete mai mici, doar cu materia și sala, ca săptămâna să încapă mai ușor pe ecran"],
  ["focus", false, "Evidențiază lanțul", "când ții mouse-ul pe o oră, rămân clare doar orele aceluiași cadru sau din aceeași sală"],
  ["preferinte", false, "Preferințele cadrului în grilă", "fundal verde, portocaliu sau roșu când alegi un singur cadru", true],
];
const AFIS = Object.fromEntries(ASPECT.map(([k, v]) => [k, v]));
try { const x = JSON.parse(localStorage.getItem("aspect") || "{}"); for (const k in AFIS) if (typeof x[k] === "boolean") AFIS[k] = x[k]; } catch {}
const claseAspect = () => { for (const k of ["margine", "compact", "focus"]) document.body.classList.toggle("a-" + k, AFIS[k]); };
claseAspect();
const comutAnterior = () => `<label class="comut"><input type="checkbox" role="switch" data-aspect="anterior"${AFIS.anterior ? " checked" : ""}>Compară cu anul trecut</label>`;
const aspectHtml = () => `<div class="aspect">${ASPECT.filter((x) => !x[4] || user?.rol === "admin").map(([k, , t, e]) => `<label><input type="checkbox" role="switch" data-aspect="${k}"${AFIS[k] ? " checked" : ""}><span><b>${t}</b><br><span class="muted">${e}</span></span></label>`).join("")}</div>`;
function leagaAspect(unde, dupa) {
  unde.querySelectorAll("[data-aspect]").forEach((c) => (c.onchange = () => {
    AFIS[c.dataset.aspect] = c.checked; try { localStorage.setItem("aspect", JSON.stringify(AFIS)); } catch {}
    claseAspect(); aranjeaza(); potriveste(); if (user && c.dataset.aspect === "anterior") deseneazaFilele(); dupa?.();
  }));
}
function fereastraAspect() {
  const dlg = document.createElement("dialog");
  dlg.className = "mutare link"; dlg.setAttribute("aria-labelledby", "as-titlu");
  dlg.innerHTML = `<h2 id="as-titlu">Aspectul orarului</h2><p class="muted">Se ține minte doar în acest browser.</p>${aspectHtml()}<button class="pri" id="as-x">Gata</button>`;
  document.body.append(dlg);
  dlg.onclose = () => { dlg.remove(); if (user?.rol === "admin" && tab === "orar") vAdminOrar(); $("u-aspect")?.focus(); }; // semnele se desenează odată cu grila
  $("as-x").onclick = () => dlg.close();
  leagaAspect(dlg);
  dlg.showModal();
}
// blocuri gri în forma orarului, cât timp vin datele
const schelet = (text) => `<p class="muted" role="status">${text}</p><div class="schelet" aria-hidden="true">${Array.from({ length: 30 }, (_, i) => `<i${"110100101101011010110010110101"[i] === "1" ? "" : ' class="gol"'}></i>`).join("")}</div>`;

// ------------------------------------------------------------------ lacătul: orele pe care generatorul le lasă unde sunt
const LACAT = `<svg class="lacat" viewBox="0 0 12 14" width="10" height="12" aria-hidden="true"><path class="toarta" d="M3 6V4a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="1" y="6" width="10" height="7.5" rx="1.5" fill="currentColor"/></svg>`;
const blocareDe = (id) => (BLOCATE || []).find((b) => b.activitate_id === id);
const acelasiLoc = (r, b) => !!b && r.interval_id === b.interval_id && r.sala === b.sala && r.saptamani === b.saptamani;
const locBlocat = (b) => `${ZILE[Math.floor((b.interval_id - 1) / 6)]} ${ORE[(b.interval_id - 1) % 6]}, sala ${b.sala}${b.saptamani === "toate" ? "" : `, săpt. ${b.saptamani}`}`;

// ------------------------------------------------------------------ panoul din dreapta: detaliile unei ore și, pentru administrator, mutarea
let GRILA = new Map(); // activitățile desenate acum, după id
function inchideSertar(focus = true) {
  const el = $("sertar"); if (!el) return;
  const id = el.dataset.id; el.remove(); document.querySelectorAll(".aici,.aici-nu").forEach((b) => b.remove()); document.body.classList.remove("cu-sertar"); potriveste();
  document.querySelectorAll(".act.deschis").forEach((a) => a.classList.remove("deschis"));
  if (focus) document.querySelector(`#vz [data-d="${id}"]`)?.focus({ preventScroll: true });
}
const locuriBune = (O, x, sapt) => locuri(O.rezultat, D, x.activitate_id, sapt).filter((l) => !l.probleme.length && l.interval_id !== x.interval_id).map((l) => {
  const sala = (l.sali.find((q) => q.cod === x.sala) || l.sali[0]).cod, nou = muta(O, D, x.activitate_id, { interval_id: l.interval_id, saptamani: sapt, sala });
  return { l, sala, nou, rau: compromisuri(O, nou, l) };
});
const compromisuri = (O, nou, l) => { const a = O.statistici, b = nou.statistici;
  return [l.culoare === "portocaliu" && "profesorul preferă altă oră", b.ferestre_semigrupe > a.ferestre_semigrupe && "mai multe pauze goale", b.schimbari_cladire > a.schimbari_cladire && "mai multe drumuri între clădiri"].filter(Boolean).join(", "); };
function sertar(id, mesaj = "") {
  const x = GRILA.get(id); if (!x) return inchideSertar(false);
  const nouDeschis = !$("sertar"), admin = user?.rol === "admin", poate = admin && tab === "orar" && !vazut && !sePublica && !seGenereaza, O = ultim || ORAR;
  const el = $("sertar") || document.body.appendChild(Object.assign(document.createElement("aside"), { id: "sertar" }));
  el.setAttribute("role", "dialog"); el.setAttribute("aria-labelledby", "d-titlu"); el.dataset.id = id;
  const c = D && ix.cadru?.get(x.cadru_id), s = D?.sali?.find((q) => q.cod === x.sala), cl = s && D.cladiri?.find((q) => q.id === s.cladire_id);
  const rand = (k, v) => (v || v === 0 ? `<dt>${k}</dt><dd>${v}</dd>` : "");
  const bloc = admin ? blocareDe(id) : null, fixa = acelasiLoc(x, bloc);
  const sapt = x.saptamani, bune = poate && !fixa ? locuriBune(O, x, sapt) : [], curate = bune.filter((b) => !b.rau).sort((a, b) => (b.l.culoare === "verde") - (a.l.culoare === "verde")).slice(0, 5);
  el.innerHTML = `<div class="row mt-sus"><h2 id="d-titlu">${esc(x.disciplina)}</h2><button id="d-x">Închide</button></div>
    <p class="d-tip"><span class="sw-tip ${esc(x.tip)}"></span>${esc(TIP[x.tip])}${x.facultativ ? ", facultativ" : ""}</p>
    <dl>${rand("Când", `${ZILE[x.zi - 1]}, ${ORE[x.slot - 1]}${sapt === "toate" ? "" : `, săptămâni ${sapt}`}`)}${rand("Cadru didactic", esc(c ? `${c.grad}${c.titlu ? " " + c.titlu : ""} ${c.prenume} ${c.nume}` : x.cadru))}${rand("Formația", esc(x.formatie))}${rand("Studenți", x.nr_studenti)}
      ${rand("Sala", `${esc(x.sala)}${s ? ` · ${esc(s.tip)}, ${s.capacitate} locuri` : ""}`)}${rand("Clădirea", esc(cl?.nume || x.cladire))}${rand("Dotări", s?.dotari && esc(s.dotari.split(",").join(", ")))}
      ${admin ? rand("Preferința cadrului", { verde: "verde: preferă acest interval", portocaliu: "portocaliu: mai degrabă nu", rosu: "roșu: indisponibil" }[x.culoare_cadru]) + (!AFIS.anterior ? "" : rand("Față de anul trecut", esc(STARE[x.stare] || x.stare || "") + (x.anterior && x.stare !== "neschimbată" ? `<br>era ${ZILE[x.anterior.zi - 1]} ${ORE[x.anterior.slot - 1]}, sala ${esc(x.anterior.sala)}` : "")) + rand("De ce", esc(x.motiv || ""))) : ""}</dl>
    <p class="ok" role="status" id="d-st">${esc(mesaj)}</p>
    ${poate && BLOCATE ? `<div class="d-lacat${mesaj.startsWith("Blocată") ? " acum" : ""}">${fixa ? `<p><b>${LACAT} Oră blocată.</b> Generatorul o lasă aici. Ca să o muți, deblochează-o întâi.</p>` : bloc ? `<p>${LACAT} Este blocată pentru alt loc: ${esc(locBlocat(bloc))}. Acolo o va pune o generare nouă.</p>` : ""}
      ${fixa ? "" : `<button id="d-bloc">${bloc ? "Blocheaz-o aici" : "Blochează ora aici"}</button>`}${bloc ? `<button id="d-debloc">Deblochează</button>` : ""}</div>` : ""}
    ${poate && !fixa ? `<h3>Mută repede</h3><p class="muted">${curate.length ? "Locuri libere care nu înrăutățesc orarul:" : "Toate locurile libere au un compromis."}</p>
      <div class="d-loc">${curate.map((b, i) => `<button data-l="${i}">${ZILE[Math.floor((b.l.interval_id - 1) / 6)]} ${ORE[(b.l.interval_id - 1) % 6]}, sala ${esc(b.sala)}${b.l.culoare === "verde" ? ` <span class="tag nou">preferată de profesor</span>` : ""}</button>`).join("")}</div>
      <button class="pri" id="d-muta">Vezi toate locurile</button>` : ""}`;
  document.querySelectorAll(".act.deschis").forEach((a) => a.classList.remove("deschis"));
  document.querySelectorAll(`#vz [data-d="${id}"]`).forEach((a) => a.classList.add("deschis"));
  $("d-x").onclick = () => inchideSertar();
  if ($("d-muta")) $("d-muta").onclick = () => fereastraMutare(id);
  el.querySelectorAll("[data-l]").forEach((b) => (b.onclick = () => aplicaMutarea(curate[+b.dataset.l].nou, id)));
  const lacat = async (fn, text) => {
    el.querySelectorAll("button").forEach((b) => { if (b.id !== "d-x") b.disabled = true; });
    let m = text;
    try { BLOCATE = await fn(); } catch (err) { m = "Nu s-a salvat: " + err.message; }
    if (!user || tab !== "orar" || +$("sertar")?.dataset.id !== id) return;
    vAdminOrar(); if (GRILA.has(id)) { sertar(id, m); ($("d-debloc") || $("d-bloc") || $("d-x"))?.focus({ preventScroll: true }); }
  };
  if ($("d-bloc")) $("d-bloc").onclick = () => lacat(() => blocheazaOra(x), "Blocată. Rămâne aici și când generezi din nou.");
  if ($("d-debloc")) $("d-debloc").onclick = () => lacat(() => deblocheazaOra(id), "Deblocată.");
  marcheaza(O, poate && !fixa ? x : null);
  if (nouDeschis) { document.body.classList.add("cu-sertar"); potriveste(); $("d-x").focus({ preventScroll: true }); }
}
$("app").addEventListener("click", (e) => { const a = e.target.closest("[data-d]"); if (a) sertar(+a.dataset.d); });
$("app").addEventListener("keydown", (e) => { const a = e.target.closest?.("[data-d]"); if (a && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); sertar(+a.dataset.d); } });
addEventListener("keydown", (e) => { if (e.key === "Escape" && $("sertar") && !document.querySelector("dialog[open]")) inchideSertar(); });
// lanțul: orele aceluiași cadru (sau din aceeași sală) rămân clare
$("app").addEventListener("mouseover", (e) => {
  if (!AFIS.focus) return;
  const a = e.target.closest("[data-lant]"), w = document.querySelector(".week.orar"); if (!w) return;
  w.classList.toggle("lant", !!a); w.querySelectorAll("[data-lant]").forEach((x) => x.classList.toggle("in-lant", !!a && x.dataset.lant === a.dataset.lant));
});
$("app").addEventListener("mouseleave", () => document.querySelector(".week.lant")?.classList.remove("lant"));

// ------------------------------------------------------------------ turul ghidat: la prima deschidere (pe rol) și din butonul „Tur ghidat”
const TUR = {
  admin: ["orar", [
    ["#vz .filtre", "Alege ce orar vezi", "Pe serie, grupă sau semigrupă, pe cadru didactic, pe materie ori pe sală. „Toate” arată orarul integral."],
    ["#vz .act", "Mută o oră", "Apasă pe o oră: apar detaliile și locurile libere. Mutarea intră întâi într-o ciornă, pe care o publici când ești gata."],
    ["#vz .unelte", "Printează sau descarcă", "Printare pe A4, Excel pentru ce vezi acum sau pentru tot orarul. „Aspect” schimbă felul în care arată grila."],
    ['[data-t="date"]', "Ține datele la zi", "Profesori, studenți, săli, discipline și activități: le adaugi, le modifici sau le ștergi de aici."],
    ['[data-t="gen"]', "Generează orarul", "Aici se face orarul nou, pornind de la cel de anul trecut și de la preferințele cadrelor."]]],
  profesor: ["mypref", [
    ["#vz .pal", "Alege o culoare", "Verde = prefer, portocaliu = mai degrabă nu, roșu = indisponibil. Apoi apasă pe intervalele din calendar."],
    ["#sb", "Predai doar în anumite zile?", "Șablonul marchează dintr-o dată zilele și orele în care nu poți."],
    ["#p-save", "Salvează", "Preferințele ajung la administrator doar după salvare."],
    ['[data-t="orarmeu"]', "Orarul tău", "Aici vezi orele publicate, le poți printa sau descărca."]]],
  student: ["orarmeu", [
    ["#vz .week", "Orarul grupei", "Conține și opționalele alese. Apasă pe o oră ca să vezi sala, clădirea și profesorul."],
    ["#vz .unelte", "Ia orarul cu tine", "Îl poți printa sau descărca, iar când semestrul e stabilit îl poți adăuga în calendarul telefonului."],
    ["#u-aspect", "Schimbă aspectul", "Alege ce culori și ce semne vezi."]]],
};
function pornesteTurul() {
  if (!user || document.querySelector("dialog[open]")) return;
  const [fila, toti] = TUR[user.rol];
  if (user.rol === "admin") { vazut = null; doua = null; }
  inchideSertar(false); tab = fila; deseneaza();
  const pasiTur = toti.filter(([sel]) => document.querySelector(sel)); // de exemplu, după termen nu mai există culorile
  if (!pasiTur.length) return;
  const luminat = document.body.appendChild(Object.assign(document.createElement("div"), { id: "tur-loc" })), dlg = document.body.appendChild(Object.assign(document.createElement("dialog"), { id: "tur" }));
  let i = 0;
  const asaza = () => {
    const el = document.querySelector(pasiTur[i][0]); if (!el) return dlg.close();
    const q = el.getBoundingClientRect(), jos = Math.min(q.bottom, innerHeight - 8), sus = Math.max(q.top, 8);
    Object.assign(luminat.style, { left: q.left - 6 + "px", top: sus - 6 + "px", width: q.width + 12 + "px", height: jos - sus + 12 + "px" });
    const h = dlg.offsetHeight, w = dlg.offsetWidth, loc = jos + 18 + h < innerHeight ? jos + 18 : sus - 18 - h > 0 ? sus - 18 - h : innerHeight - h - 12;
    Object.assign(dlg.style, { left: Math.max(12, Math.min(q.left, innerWidth - w - 12)) + "px", top: loc + "px" });
  };
  const arata = () => {
    const [sel, t, x] = pasiTur[i], ultimul = i === pasiTur.length - 1;
    dlg.setAttribute("aria-labelledby", "tur-t");
    dlg.innerHTML = `<h2 id="tur-t">${t}</h2><p>${x}</p><div class="row"><span class="muted">${i + 1} din ${pasiTur.length}</span>${i ? `<button id="tur-b">Înapoi</button>` : ""}<button class="pri" id="tur-n">${ultimul ? "Gata" : "Înainte"}</button>${ultimul ? "" : `<button id="tur-x">Sari peste</button>`}</div>`;
    $("tur-n").onclick = () => { if (ultimul) dlg.close(); else { i++; arata(); } };
    if ($("tur-b")) $("tur-b").onclick = () => { i--; arata(); };
    if ($("tur-x")) $("tur-x").onclick = () => dlg.close();
    document.querySelector(sel).scrollIntoView({ block: "center" });
    asaza(); $("tur-n").focus({ preventScroll: true });
  };
  dlg.onclose = () => { removeEventListener("resize", asaza); luminat.remove(); dlg.remove(); scrollTo(0, 0); $("cont")?.firstElementChild.focus({ preventScroll: true }); };
  addEventListener("resize", asaza);
  try { localStorage.setItem("tur-" + user.rol, "1"); } catch {}
  dlg.showModal(); arata();
}
// Pornește singur doar la prima intrare a contului; după aceea numai din buton.
async function turulLaPrimaIntrare() {
  let aici = false; try { aici = !!localStorage.getItem("tur-" + user.rol); } catch {}
  const peCont = await turVazutPeCont();
  if (!aici && !peCont) pornesteTurul();
  if (!peCont) noteazaTurul();
}

// ------------------------------------------------------------------ tema: întâi cea a dispozitivului, apoi ce alege utilizatorul
function tema() {
  const b = $("tema"), inchisa = () => (document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light")) === "dark";
  const scrie = () => { const t = inchisa() ? "Mod luminos" : "Mod întunecat"; b.innerHTML = `${pic(inchisa() ? "soare" : "luna")}<span class="sr">${t}</span>`; b.title = t; };
  b.onclick = () => { const t = inchisa() ? "light" : "dark"; document.documentElement.dataset.theme = t; try { localStorage.setItem("tema", t); } catch {} scrie(); };
  matchMedia("(prefers-color-scheme:dark)").addEventListener("change", scrie);
  scrie();
}
tema();

// ------------------------------------------------------------------ schimbarea parolei
function fereastraParola() {
  const dlg = document.createElement("dialog");
  dlg.className = "mutare parola"; dlg.setAttribute("aria-labelledby", "pw-titlu");
  dlg.innerHTML = `<form id="pw-f" novalidate><h2 id="pw-titlu">Schimbă parola</h2>
    <label for="pw-v">Parola actuală</label><input id="pw-v" type="password" autocomplete="current-password">
    <label for="pw-n">Parola nouă (cel puțin 8 caractere)</label><input id="pw-n" type="password" autocomplete="new-password">
    <label for="pw-r">Parola nouă, încă o dată</label><input id="pw-r" type="password" autocomplete="new-password">
    <p class="err" id="pw-e" role="alert"></p>
    <div class="row"><button class="pri" type="submit" id="pw-ok">Salvează parola</button><button type="button" id="pw-x">Închide</button></div></form>`;
  document.body.append(dlg);
  dlg.onclose = () => { dlg.remove(); $("parola")?.focus(); };
  $("pw-x").onclick = () => dlg.close();
  $("pw-f").onsubmit = async (e) => {
    e.preventDefault();
    const [v, n, r2] = ["pw-v", "pw-n", "pw-r"].map((i) => $(i).value), er = $("pw-e"), b = $("pw-ok");
    er.textContent = !v ? "Introdu parola actuală." : n.length < 8 ? "Parola nouă trebuie să aibă cel puțin 8 caractere." : n !== r2 ? "Cele două parole noi nu sunt la fel." : n === v ? "Parola nouă trebuie să fie diferită de cea veche." : "";
    if (er.textContent) return;
    b.disabled = true;
    try {
      await schimbaParola(v, n);
      if (dlg.isConnected) { $("pw-f").innerHTML = `<h2 id="pw-titlu">Parola a fost schimbată</h2><p>De acum intri cu parola nouă.</p><button type="button" class="pri" id="pw-x">Închide</button>`; $("pw-x").onclick = () => dlg.close(); $("pw-x").focus(); }
    } catch (err) { er.textContent = err.message; b.disabled = false; }
  };
  dlg.showModal();
}

// Rama comună a paginilor de dinaintea autentificării; desenul rămâne pe loc când se schimbă doar formularul.
function cadruIntrare(continut) {
  $("who").innerHTML = $("nav").innerHTML = "";
  document.body.classList.add("acasa");
  if (!$("l-zona")) {
    $("app").innerHTML = `
  <section class="hero"><div class="wrap hero-in">
    <div class="hero-txt"><span class="seal"><img src="img/faima.png" alt="Sigla FAIMA"></span><div id="l-zona"></div></div>
    ${desen(ZILE)}
  </div></section>`;
    anima(document.querySelector(".foaie"));
  }
  $("l-zona").innerHTML = continut;
}

// Două căi pentru cine nu mai știe parola: intră acum cu un cod sau își pune o parolă nouă prin link.
function paginaUitat(email = "", eroare = "") {
  cadruIntrare(`
      <h1>Am uitat parola</h1>
      <form id="f-uitat" novalidate>
        <p>Introdu emailul contului. Poți intra acum cu un cod sau poți reseta parola.</p>
        <label for="u-email">Email</label>
        <input id="u-email" type="email" autocomplete="username" placeholder="emailul instituțional" value="${esc(email)}" required>
        <div class="row cai"><button class="pri" type="submit" id="u-cod">Intră cu un cod</button><button type="button" class="alta" id="u-link">Resetează parola</button></div>
        <p class="err" id="u-err" role="alert">${esc(eroare)}</p>
        <p><button type="button" class="leg" id="u-inapoi">Înapoi la autentificare</button></p>
      </form>`);
  $("u-email").focus();
  $("u-inapoi").onclick = () => login("", $("u-email").value);
  const trimite = async (cere, apoi) => {
    const b = [$("u-cod"), $("u-link")];
    b.forEach((x) => (x.disabled = true)); $("u-err").textContent = "";
    try { const x = await cere($("u-email").value); if ($("f-uitat")) apoi(x); }
    catch (err) { if ($("u-err")) { $("u-err").textContent = err.message; b.forEach((x) => (x.disabled = false)); } }
  };
  $("f-uitat").onsubmit = (e) => { e.preventDefault(); trimite(cereCod, paginaCod); };
  $("u-link").onclick = () => trimite(cereResetare, (adresa) => {
    // nu spunem dacă există contul, ca nimeni să nu poată afla cine este înscris
    cadruIntrare(`<h1 tabindex="-1" id="u-gata">Verifică emailul</h1>
      <p>Dacă există un cont pentru <b>${esc(adresa)}</b>, veți primi în câteva minute un email cu un link. Linkul poate fi folosit o singură dată.</p>
      <p>Nu a ajuns? Caută și în Spam.</p>
      <div class="row"><button type="button" class="pri" id="u-inapoi">Înapoi la autentificare</button></div>`);
    $("u-gata").focus();
    $("u-inapoi").onclick = () => login("", adresa);
  });
}

// prima = s-a intrat cu un cod și contul nu are încă parolă
function paginaParolaNoua(email, prima = false) {
  cadruIntrare(`
      <h1>${prima ? "Alege o parolă" : "Parolă nouă"}</h1>
      <form id="f-noua" novalidate>
        <p>${prima ? "De acum intri cu emailul și parola aleasă aici, pentru contul" : "Pentru contul"} <b>${esc(email)}</b></p>
        <input type="email" autocomplete="username" value="${esc(email)}" hidden>
        <label for="n-1">Parola nouă (cel puțin 8 caractere)</label>
        <input id="n-1" type="password" autocomplete="new-password" required>
        <label for="n-2">Parola nouă, încă o dată</label>
        <input id="n-2" type="password" autocomplete="new-password" required>
        <div class="row"><button class="pri" type="submit">Salvează parola</button><button type="button" class="leg" id="n-renunta">${prima ? "Ieși din cont" : "Renunță"}</button></div>
        <p class="err" id="n-err" role="alert"></p>
      </form>`);
  $("n-1").focus();
  $("n-renunta").onclick = async () => { await renuntaLaResetare(); login(); };
  $("f-noua").onsubmit = async (e) => {
    e.preventDefault();
    const n = $("n-1").value, er = $("n-err"), b = document.querySelector("#f-noua button[type=submit]");
    er.textContent = n.length < 8 ? "Parola nouă trebuie să aibă cel puțin 8 caractere." : n !== $("n-2").value ? "Cele două parole nu sunt la fel." : "";
    if (er.textContent) return;
    b.disabled = true;
    try { await puneParolaNoua(n); } catch (err) { er.textContent = err.message; b.disabled = false; return; }
    try { await porneste(); } catch (err) { login(err.message); }
  };
}

// Intrarea obișnuită: email și parolă. La prima autentificare, omul primește un cod pe email și își alege parola.
const CONTURI_TEST = [
  ["Administrator", "admin.orar@example.com"],
  ["Profesor", "sorin.oprea@prof.example.com"],
  ["Student", "miruna.vlad1001@stud.example.com"],
];
function paginaPrima(email = "") {
  cadruIntrare(`
      <h1>Prima autentificare</h1>
      <form id="f-email" novalidate>
        <p>Primești un cod pe email, apoi îți alegi parola.</p>
        <label for="c-email">Email</label>
        <input id="c-email" type="email" autocomplete="username" placeholder="emailul instituțional" value="${esc(email)}" required>
        <div class="row"><button class="pri" type="submit">Trimite codul</button><button type="button" class="leg" id="c-inapoi">Înapoi la autentificare</button></div>
        <p class="err" id="c-err" role="alert"></p>
      </form>`);
  $("c-email").focus();
  $("c-inapoi").onclick = () => login("", $("c-email").value);
  $("f-email").onsubmit = async (e) => {
    e.preventDefault();
    const b = document.querySelector("#f-email button[type=submit]");
    b.disabled = true; $("c-err").textContent = "";
    try { const c = await cereCod($("c-email").value); if ($("f-email")) paginaCod(c); }
    catch (err) { if ($("c-err")) { $("c-err").textContent = err.message; b.disabled = false; } }
  };
}

function paginaCod({ email, la }) {
  cadruIntrare(`
      <h1>Introdu codul</h1>
      <form id="f-cod" novalidate>
        <p>Dacă există un cont pentru <b>${esc(email)}</b>, codul ajunge pe email în cel mult câteva minute. Caută și în Spam.</p>
        <label for="c-cod">Codul din email</label>
        <input id="c-cod" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required>
        <div class="row"><button class="pri" type="submit">Intră în cont</button><button type="button" class="leg" id="c-alt"></button><button type="button" class="leg" id="c-inapoi">Alt email</button></div>
        <p class="err" id="c-err" role="alert"></p>
      </form>`);
  $("c-cod").focus();
  const alt = $("c-alt"), er = $("c-err");
  // Supabase trimite cel mult un cod pe minut aceluiași cont
  const ceas = () => {
    if (!alt.isConnected) return clearInterval(tic);
    const s = Math.ceil((la + 60e3 - Date.now()) / 1000);
    alt.disabled = s > 0; alt.textContent = s > 0 ? `Alt cod (peste ${s} s)` : "Trimite alt cod";
  };
  const tic = setInterval(ceas, 1000); ceas();
  alt.onclick = async () => {
    alt.disabled = true; er.textContent = "";
    try { la = (await cereCod(email)).la; $("c-cod").value = ""; $("c-cod").focus(); } catch (err) { er.textContent = err.message; }
    ceas();
  };
  $("c-inapoi").onclick = () => { uitaCodul(); login("", email); };
  $("f-cod").onsubmit = async (e) => {
    e.preventDefault();
    const b = document.querySelector("#f-cod button[type=submit]");
    b.disabled = true; er.textContent = "";
    try { await intraCuCod(email, $("c-cod").value); } catch (err) { er.textContent = err.message; b.disabled = false; return; }
    try { await porneste(); } catch (err) { login(err.message); }
  };
}

function login(eroare = "", email = "") {
  cadruIntrare(`
      <h1>Orar FAIMA</h1>
      <form id="f-login" novalidate>
        <label for="l-email">Email</label>
        <input id="l-email" type="email" autocomplete="username" placeholder="emailul instituțional" value="${esc(email)}" required>
        <label for="l-parola">Parolă</label>
        <input id="l-parola" type="password" autocomplete="current-password" required>
        <div class="row"><button class="pri" type="submit">Intră în cont</button><button type="button" class="leg" id="l-uitat">Am uitat parola</button></div>
        <p class="err" id="l-err" role="alert">${esc(eroare)}</p>
        <p class="prima">Nu ai încă parolă? <button type="button" class="leg" id="l-prima">Prima autentificare</button></p>
      </form>
      <div class="row test"><span>Conturi de test:</span>${CONTURI_TEST.map(([r, e]) => `<button type="button" class="ex" data-e="${esc(e)}" title="${esc(e)}">${r}</button>`).join("")}</div>
      <p id="l-public" hidden><a href="?cauta">Vezi orarul fără autentificare</a></p>`);
  document.querySelectorAll(".ex").forEach((b) => (b.onclick = () => { $("l-email").value = b.dataset.e; $("l-err").textContent = ""; $("l-parola").focus(); }));
  programPublic().then((p) => { if (p && $("l-public")) $("l-public").hidden = false; }).catch(() => {}); // linkul apare doar când căutarea e pornită
  $("l-prima").onclick = () => paginaPrima($("l-email").value);
  $("l-uitat").onclick = () => paginaUitat($("l-email").value);
  $("f-login").onsubmit = async (e) => {
    e.preventDefault();
    const b = document.querySelector("#f-login button[type=submit]");
    b.disabled = true; $("l-err").textContent = "";
    try {
      const r = await autentifica($("l-email").value, $("l-parola").value);
      if (r.eroare) { $("l-err").textContent = r.eroare; b.disabled = false; return; }
      await porneste();
    } catch (err) { login(err.message); }
  };
}

// ------------------------------------------------------------------ grila săptămânii
function actHtml(r, ce) {
  const tags = [], semn = (cls, semnul, text) => `<span class="semn ${cls}" role="img" aria-label="${esc(text)}" title="${esc(text)}">${semnul}</span>`;
  if (r.saptamani !== "toate") tags.push(`<span class="tag par">${r.saptamani === "impare" ? "impar" : "par"}</span>`);
  if (ce.stare) {
    if (AFIS.anterior) {
    if (r.stare === "nouă") tags.push(`<span class="tag nou">nou</span>`);
    else if (r.stare.startsWith("mutată")) tags.push(AFIS.iconite ? semn("mut", "⇄", `Mutată față de anul trecut: era ${ZILE[r.anterior.zi - 1]} ${ORE[r.anterior.slot - 1]}`) : `<span class="tag mut" title="era ${esc(ZILE[r.anterior.zi - 1] + " " + ORE[r.anterior.slot - 1])}">mutat</span>`);
    else if (r.stare === "altă sală") tags.push(`<span class="tag sala" title="era ${esc(r.anterior.sala)}">altă sală</span>`);
    }
    if (AFIS.iconite && acelasiLoc(r, blocareDe(r.activitate_id))) tags.push(semn("blocat", LACAT, "Oră blocată: generatorul o lasă aici"));
    if (AFIS.iconite && r.culoare_cadru === "portocaliu") tags.push(`<span class="tag mut" title="Profesorul ar prefera altă oră">nedorită</span>`);
    if (AFIS.alarme && ce.alarma?.has(r.activitate_id)) tags.push(semn("alarma", "⚠", "Zi prea încărcată pentru studenți sau pentru cadru"));
  }
  const cad = esc(r.cadru.replace(/ (\S+)$/, "\u00a0$1")) + "\u00a0· "; // în modul compact numele cadrului nu se vede
  return `<div class="act ${esc(r.tip)}" data-d="${r.activitate_id}" data-lant="${esc(ce.lantSala ? r.sala : r.cadru)}" title="${esc(TIP[r.tip])}${r.saptamani !== "toate" ? `, săptămâni ${r.saptamani}` : ""} – apasă pentru detalii"${ce.muta ? ` data-act="${r.activitate_id}"` : ""} tabindex="0" role="button"><b>${esc(r.disciplina)}</b> (${esc(r.tip)})${tags.join("")}<div class="m">${ce.cadru ? esc(detalii(r, ce)).replace(cad, `<span class="cad">${cad}</span>`) : esc(detalii(r, ce))}</div></div>`;
}
// caseta împărțită pe diagonală: săptămânile impare sus, cele pare jos; n = rânduri de text în fiecare jumătate, pe hârtie
function diaHtml({ sus, jos }, ce, n) {
  const j = (r, cls) => (r ? actHtml(r, ce).replace('class="act ', `class="act ${cls} `).replace("><b>", "><i></i><b>") : `<div class="${cls}"></div>`);
  const cul = (r) => (r ? `var(--${r.tip.toLowerCase()})` : "transparent");
  const mar = (r) => (r ? `var(--m${r.tip.toLowerCase()})` : "transparent");
  return `<div class="dia" style="--a:${cul(sus)};--b:${cul(jos)};--ma:${mar(sus)};--mb:${mar(jos)};--n:${n}">${j(sus, "sus")}${j(jos, "jos")}</div>`;
}
// Mărimea scrisului pe hârtie: cea mai mare cu care săptămâna încape pe o pagină A4 culcată.
// [clasa, scris în px, înălțimea unui rând, înălțimea minimă a unui interval, spațiu în plus la fiecare casetă]; la fel ca în style.css
const PE_HARTIE = [["p14", 14, 1.2, 92, 16], ["p12", 12, 1.2, 70, 10], ["p10", 10, 1.2, 44, 7], ["p9", 9.5, 1.12, 24, 4], ["p8", 8.5, 1.1, 20, 3]], INALT = 655, LAT = 192;
function pentruHartie(pe, ce) {
  const text = (r) => (r ? [`${r.disciplina} (${r.tip})${r.saptamani === "toate" ? "" : " impar"}`, detalii(r, ce)] : []);
  for (const [cls, px, lh, min, plus] of PE_HARTIE) {
    const W = LAT / (px * 0.54), n = new Map();
    let h = 0;
    for (let s = 1; s <= 6; s++) h += Math.max(min, ...ZILE.map((_, z) => (pe.get(z * 6 + s) || []).reduce((t, c) => {
      if (!c.r) { n.set(c, triunghiuri(text(c.sus), text(c.jos), W, 0.88).n); return t + 2 * n.get(c) * px * lh + plus; }
      const [a, b] = text(c.r); return t + (Math.ceil(a.length / W) + Math.ceil(b.length * 0.88 / W)) * px * lh + plus;
    }, 4)));
    if (h <= INALT || cls === PE_HARTIE.at(-1)[0]) return { cls, n };
  }
}
function grila(lista, ce = { formatie: true, cadru: true, stare: false }) {
  const pe = new Map();
  GRILA = new Map(lista.map((r) => [r.activitate_id, r]));
  for (const r of lista) if (r.zi) (pe.get(r.interval_id) || pe.set(r.interval_id, []).get(r.interval_id)).push(r);
  for (const [t, l] of pe) pe.set(t, casete(l.sort((a, b) => a.formatie.localeCompare(b.formatie))));
  const { cls, n } = pentruHartie(pe, ce);
  let h = `<div class="week orar ${cls}${clasaSapt()}"><div class="h blank"></div>`;
  // pe ecran lat: coloane = zile; pe telefon: CSS pune zilele una sub alta
  const cel = (z, s) => {
    const l = pe.get(z * 6 + s + 1) || [];
    return `<div class="slot${l.length ? "" : " gol"}${ce.pref?.[z * 6 + s + 1] ? ` pf-${ce.pref[z * 6 + s + 1]}` : ""}" style="grid-column:${z + 2};grid-row:${s + 2}"><span class="tm">${ORE[s]}</span>${l.map((c) => (c.r ? actHtml(c.r, ce) : diaHtml(c, ce, n.get(c)))).join("")}</div>`;
  };
  for (let z = 0; z < 5; z++) h += `<div class="h" style="grid-column:${z + 2};grid-row:1">${ZILE[z]}</div>`;
  for (let s = 0; s < 6; s++) h += `<div class="t" style="grid-column:1;grid-row:${s + 2}">${ORE[s]}</div>`;
  for (let z = 0; z < 5; z++) for (let s = 0; s < 6; s++) h += cel(z, s);
  const legenda = lista.some((r) => r.zi && r.saptamani !== "toate") ? `<p class="legenda">Caseta tăiată pe diagonală: sus săptămânile impare, jos săptămânile pare.</p>` : "";
  const tipuri = ["C", "S", "L", "P"].filter((t) => lista.some((r) => r.zi && r.tip === t));
  return h + `</div><p class="legenda doar-ecran">${tipuri.map((t) => `<span class="sw-tip ${t}"></span>${TIP[t]}`).join(" &nbsp; ")}</p>` + legenda;
}
// pe telefon grid-ul are o singură coloană: așezăm zilele în ordine (antet zi, apoi cele 6 intervale)
const mq = matchMedia("(max-width:760px)");
let sePrinteaza = false; // pe hârtie orarul are mereu zilele pe coloane
let modLista = false; try { modLista = localStorage.getItem("afisare") === "lista"; } catch {}
const ziAzi = () => { const z = new Date().getDay() - 1; return z >= 0 && z < 5 ? z : -1; }; // -1 în weekend
function aranjeaza() {
  const acum = new Date(), slotAcum = Math.floor((acum.getHours() - 8) / 2) + 1, sapt = saptamanaCurenta(SEM), eCurs = !sapt || sapt.fel === "curs";
  document.querySelectorAll(".week").forEach((w) => {
    const orar = w.classList.contains("orar"), lista = !sePrinteaza && (mq.matches || (orar && modLista)), azi = orar ? ziAzi() : -1, arata = AFIS.azi && !sePrinteaza, prima = Math.max(azi, 0);
    if (w.classList.contains("lista") !== lista) w.classList.toggle("lista", lista);
    w.querySelectorAll(".h:not(.blank),.slot").forEach((el) => {
      if (!el.dataset.gc) { el.dataset.gc = el.style.gridColumn; el.dataset.gr = el.style.gridRow; }
      const z = +el.dataset.gc - 2, r = +el.dataset.gr - 1;
      if (orar) { el.classList.toggle("azi", z === azi && arata); if (r) el.classList.toggle("acum", z === azi && r === slotAcum && arata && eCurs); }
      if (lista) {
        el.style.gridColumn = "1"; el.style.gridRow = String(((z - prima + 5) % 5) * 7 + r + 1); // orarul începe cu ziua de azi
      } else { el.style.gridColumn = el.dataset.gc; el.style.gridRow = el.dataset.gr; }
    });
  });
}
// pe ecran, casetele pe diagonală cresc până când textul încape în jumătatea lui (pe hârtie, din --n)
function potriveste() {
  let l = [...document.querySelectorAll(".dia")];
  l.forEach((d) => d.style.removeProperty("--h"));
  for (let k = 0; l.length && k < 40; k++) {
    l = l.filter((d) => [...d.children].some((j) => j.scrollHeight > j.clientHeight + 1));
    const h = l.map((d) => d.clientHeight + 8);
    l.forEach((d, i) => d.style.setProperty("--h", h[i] + "px"));
  }
}
let lat = innerWidth;
addEventListener("resize", () => { if (innerWidth !== lat && !sePrinteaza) { lat = innerWidth; aranjeaza(); potriveste(); } });
mq.addEventListener("change", aranjeaza);
setInterval(() => { if (!document.hidden && !sePrinteaza) aranjeaza(); }, 60000); // intervalul curent se mută singur
addEventListener("beforeprint", () => { sePrinteaza = true; aranjeaza(); });
addEventListener("afterprint", () => { sePrinteaza = false; aranjeaza(); });
// pe telefon tabelele se afișează pe rânduri, cu numele coloanei în fața fiecărei valori
function eticheteaza() {
  document.querySelectorAll("table.stack").forEach((t) => {
    const cap = [...t.querySelectorAll("th")].map((h) => h.textContent);
    t.querySelectorAll("tbody tr").forEach((tr) => [...tr.children].forEach((td, i) => { td.dataset.l = cap[i] || ""; }));
  });
}
new MutationObserver(() => { aranjeaza(); eticheteaza(); potriveste(); }).observe(document.getElementById("app"), { childList: true, subtree: true });

// ------------------------------------------------------------------ Excel și printare
// despre = ce conține orarul („seria IEI1”); complet = și butonul cu toate foile (administrator)
const butonMod = () => `${pic(modLista ? "tabel" : "lista")}${modLista ? "Vezi ca tabel" : "Vezi ca listă"}`;
const unelte = (complet = false, link = false) => `<div class="row unelte"><button id="u-mod">${butonMod()}</button><button id="u-aspect">${pic("aspect")}Aspect</button>${complet && !vazut ? `<button id="u-doua">${pic("doua")}Două orare alăturate</button>` : ""}
  <span class="grup"><button id="u-print">${pic("print")}Printează</button><button id="u-xls">${pic("descarca")}Descarcă Excel</button>${complet ? `<button id="u-tot">${pic("descarca")}Excel complet</button>` : ""}${SEM?.inceput && user?.rol !== "admin" ? `<button id="u-ics">${pic("calendar")}Adaugă în calendar</button>` : ""}${link ? `<button id="u-link">${pic("link")}Link și QR</button>` : ""}</span><span id="u-st" class="muted" role="status"></span></div>`;
const titluPrint = (despre) => `<div class="doar-print"><b>${esc(titluOrar(despre))}</b></div>`;
function leagaUnelte(lista, ce, despre, nume, complet = null) {
  $("u-mod").onclick = () => {
    modLista = !modLista; try { localStorage.setItem("afisare", modLista ? "lista" : "tabel"); } catch {}
    $("u-mod").innerHTML = butonMod(); aranjeaza(); potriveste();
  };
  $("u-aspect").onclick = fereastraAspect;
  if ($("u-doua")) $("u-doua").onclick = () => { pornesteDoua(); inchideSertar(false); vAdminOrar(); $("d2-a-id").focus(); };
  $("u-print").onclick = () => {
    const t = document.title; document.title = `Orar ${nume}`; // numele propus la „Salvează ca PDF”
    window.print(); document.title = t;
  };
  const descarca = (id, f) => { if ($(id)) $(id).onclick = async () => {
    const b = $(id), st = $("u-st"); b.disabled = true; st.textContent = "Se pregătește fișierul…";
    try { await f(); st.textContent = "Fișierul a fost descărcat."; } catch (err) { st.textContent = "Nu s-a putut face fișierul: " + err.message; }
    b.disabled = false;
  }; };
  descarca("u-xls", () => excelVedere(lista, ce, despre, nume));
  if (complet) descarca("u-tot", complet);
  if ($("u-ics")) $("u-ics").onclick = () => { descarcaIcs(lista, SEM, nume.replaceAll("_", " ")); $("u-st").textContent = "Fișierul a fost descărcat. Deschide-l ca să adaugi orele în calendar."; };
}

// ------------------------------------------------------------------ săptămâna curentă
function saptamanaHtml() {
  const w = saptamanaCurenta(SEM);
  if (!w) return "";
  const t = w.fel === "curs" ? `Săptămâna ${w.nr}, <b>${w.paritate === "impare" ? "impară" : "pară"}</b>` : w.fel === "vacanta" ? "Săptămână de vacanță"
    : w.fel === "inainte" ? `Semestrul începe luni, ${new Date(SEM.inceput + "T12:00").toLocaleDateString("ro-RO", { day: "numeric", month: "long" })}` : "Semestrul s-a încheiat";
  return `<p class="sapt" id="sapt">${t}</p>`;
}
// clasa care estompează jumătatea casetei care nu se ține săptămâna aceasta
const clasaSapt = () => { const w = saptamanaCurenta(SEM); return w?.fel === "curs" ? ` s-${w.paritate}` : ""; };

// ------------------------------------------------------------------ linkul public și codul QR al unei grupe
const linkGrupa = (cod) => `${ADRESA_PUBLICA}?grupa=${encodeURIComponent(cod)}`;
async function fereastraLink(cod) {
  const { default: qrcode } = await import("./lib/qrcode.js");
  const q = qrcode(0, "M"), url = linkGrupa(cod); q.addData(url); q.make();
  const dlg = document.createElement("dialog");
  dlg.className = "mutare link"; dlg.setAttribute("aria-labelledby", "lk-titlu");
  dlg.innerHTML = `<h2 id="lk-titlu">Orarul ${esc(cod)}</h2><p class="muted">Oricine are linkul vede orarul publicat, fără cont. Nu conține date despre studenți.</p>
    <img id="lk-qr" alt="Cod QR pentru orarul ${esc(cod)}" src="${q.createDataURL(8, 32)}">
    <input id="lk-url" readonly aria-label="Link" value="${esc(url)}">
    <div class="row"><button class="pri" id="lk-copy">Copiază linkul</button><a class="buton" id="lk-img" download="QR_${esc(cod)}.gif" href="${q.createDataURL(16, 64)}">Descarcă QR</a><button id="lk-x">Închide</button></div><p class="muted" id="lk-st" role="status"></p>`;
  document.body.append(dlg);
  dlg.onclose = () => { dlg.remove(); $("u-link")?.focus(); };
  $("lk-x").onclick = () => dlg.close();
  $("lk-copy").onclick = async () => {
    try { await navigator.clipboard.writeText(url); $("lk-st").textContent = "Link copiat."; } catch { $("lk-url").select(); $("lk-st").textContent = "Apasă Cmd+C sau Ctrl+C ca să copiezi."; }
  };
  dlg.showModal();
}
// pagina deschisă din link (?grupa=...), fără autentificare
async function paginaPublica(cod) {
  $("who").innerHTML = `<button id="intra">Intră în cont</button>`;
  $("intra").onclick = () => { location.href = location.pathname; };
  $("app").innerHTML = schelet("Se încarcă orarul…");
  let o;
  try { o = await orarPublic(cod); } catch (err) { $("app").innerHTML = `<h2>Orarul nu s-a putut încărca</h2><p class="muted">${esc(err.message)}</p>`; return; }
  if (!o) { $("app").innerHTML = `<h2>Orarul nu este disponibil</h2><p class="muted">Linkul este greșit sau orarele publice sunt oprite. Dacă ai cont, intră ca să îți vezi orarul.</p>`; return; }
  terminal = o.terminal || false; puneSem(o.semestru); document.title = `Orar ${o.cod}`;
  const ce = { formatie: true, cadru: true }, despre = `${o.fel === "grupa" ? "grupa" : "semigrupa"} ${o.cod}`, l = o.rezultat;
  $("app").innerHTML = `<section id="vz" class="public"><h2>Orarul pentru ${esc(despre)}</h2>${saptamanaHtml()}
    ${l.length ? unelte() + titluPrint(despre) + grila(l, ce) : `<div class="note">Nu există încă ore publicate.</div>`}
    <p class="muted">Apar toate opționalele seriei; mergi doar la cel ales. Disciplinele facultative se văd numai din cont.${o.fel === "grupa" ? " Pentru exportul în calendar, folosește linkul semigrupei." : ""}</p></section>`;
  if (o.fel === "grupa") $("u-ics")?.remove(); // ar amesteca orele ambelor semigrupe
  if (l.length) leagaUnelte(l, ce, despre, o.cod);
}

// ------------------------------------------------------------------ căutarea publică (?cauta) și programul zilei fără cont (?azi)
let publicZi = false;
async function pagPublica(titlu, urmatorul) {
  $("who").innerHTML = `<button id="intra">Intră în cont</button>`;
  $("intra").onclick = () => { location.href = location.pathname; };
  $("app").innerHTML = schelet("Se încarcă orarul…");
  let o;
  try { o = await programPublic(); } catch (err) { $("app").innerHTML = `<h2>Orarul nu s-a putut încărca</h2><p class="muted">${esc(err.message)}</p>`; return; }
  if (!o) { publicZi = false; $("app").innerHTML = `<h2>Pagina nu este disponibilă</h2><p class="muted">Orarul public este oprit. Dacă ai cont, intră ca să îți vezi orarul.</p>`; return; }
  puneSem(o.semestru); ORAR = { rezultat: o.rezultat }; document.title = titlu;
  $("app").innerHTML = `<nav class="row pub-nav" aria-label="Pagini publice"><a href="?cauta"${publicZi ? "" : ' aria-current="page"'}>Caută în orar</a><a href="?azi"${publicZi ? ' aria-current="page"' : ""}>Programul zilei</a></nav><section id="vz" class="public"></section>`;
  urmatorul();
}
const paginaZi = () => { publicZi = true; tab = "zi"; return pagPublica("Programul zilei", vZi); };
const faraSemne = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const paginaCauta = (q) => pagPublica("Caută în orar", () => {
  const R = ORAR.rezultat, nume = (k) => [...new Set(R.map((r) => r[k]))].sort((a, b) => a.localeCompare(b, "ro"));
  $("vz").innerHTML = `<h2>Când și unde se ține o materie?</h2><p class="muted">Scrie numele materiei sau al profesorului. Nu contează diacriticele.</p>
    <input id="c-q" type="search" list="c-l" aria-label="Materie sau profesor" placeholder="de exemplu: fizica" autocomplete="off" value="${esc(q)}">
    <datalist id="c-l">${[...nume("disciplina"), ...nume("cadru")].map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist>
    ${saptamanaHtml()}<p id="c-st" class="muted" role="status"></p><div id="c-rez"></div>`;
  const cauta = () => {
    const v = $("c-q").value.trim(), cuvinte = faraSemne(v).split(/\s+/).filter(Boolean);
    history.replaceState(null, "", v ? `?cauta=${encodeURIComponent(v)}` : "?cauta");
    if (faraSemne(v).length < 2) { $("c-st").textContent = ""; $("c-rez").innerHTML = ""; return; }
    // toate cuvintele trebuie să apară fie în materie, fie în numele cadrului
    const l = R.filter((r) => cuvinte.every((c) => faraSemne(r.disciplina + " " + r.cadru).includes(c))), pe = new Map();
    for (const r of l) (pe.get(r.disciplina) || pe.set(r.disciplina, []).get(r.disciplina)).push(r);
    $("c-st").textContent = l.length ? `${nrAct(l)} găsite`.replace("o activitate găsite", "O activitate găsită") : "Nu am găsit nicio materie și niciun profesor cu acest nume.";
    $("c-rez").innerHTML = [...pe].sort((a, b) => a[0].localeCompare(b[0], "ro")).map(([d, a]) => `<section class="z-int"><h3>${esc(d)}${a[0].facultativ ? " (facultativ)" : ""}</h3>
      <table class="stack"><thead><tr><th>Când</th><th>Tip</th><th>Sala</th><th>Pentru</th><th>Cadru didactic</th></tr></thead><tbody>${a.sort((x, y) => x.interval_id - y.interval_id || x.formatie.localeCompare(y.formatie)).map((r) => `<tr><td><b>${ZILE[r.zi - 1]}, ${ORE[r.slot - 1]}</b>${r.saptamani === "toate" ? "" : ` <span class="tag par">${r.saptamani === "impare" ? "impar" : "par"}</span>`}</td><td>${esc(TIP[r.tip])}</td><td>${esc(r.sala)}</td><td>${esc(r.formatie)}</td><td>${esc(r.cadru)}</td></tr>`).join("")}</tbody></table></section>`).join("");
    document.querySelectorAll("#c-rez .stack").forEach((t) => { const h = [...t.querySelectorAll("th")].map((x) => x.textContent); t.querySelectorAll("tbody tr").forEach((x) => [...x.children].forEach((c, i) => (c.dataset.l = h[i]))); });
  };
  $("c-q").oninput = cauta; cauta(); if (!mq.matches) $("c-q").focus();
});

// ------------------------------------------------------------------ structura anului universitar: administratorul o scrie, ceilalți o citesc
let structNoua = null; // lista în lucru, nesalvată; null = se vede structura salvată
const ziScurta = (t, an) => dinIso(t).toLocaleDateString("ro-RO", { day: "numeric", month: "long", ...(an ? { year: "numeric" } : {}) });
const dePana = (p) => (p.de_la === p.pana_la ? ziLunga(p.de_la) : `${ziScurta(p.de_la)} – ${ziScurta(p.pana_la)}`);
function catTine(p) {
  const z = Math.round((Date.parse(p.pana_la) - Date.parse(p.de_la)) / 86400000) + 1, d1 = dinIso(p.de_la).getDay();
  // săptămâni întregi: începe luni sau în weekendul dinainte și se termină vineri sau în weekend
  if (z >= 5 && [6, 0, 1].includes(d1) && [5, 6, 0].includes(dinIso(p.pana_la).getDay())) { const s = Math.floor((z - ((8 - d1) % 7)) / 7 + 2 / 7); return s === 1 ? "o săptămână" : `${s} săptămâni`; }
  return z === 1 ? "o zi" : `${z}${z % 100 >= 20 ? " de" : ""} zile`;
}
const altaPerioada = (l, azi) => perioadeLa(l.filter((p) => p.fel !== "cursuri"), azi)[0];
// pentru „Acasă”: vacanța, sesiunea sau ziua liberă de azi, altfel cea care urmează
function perioadaAzi(azi) {
  const l = perioade(BRUT, terminal), p = altaPerioada(l, azi);
  if (p) return `${p.denumire}${p.pana_la > azi ? `, până ${ziLunga(p.pana_la)}` : ""}.`;
  const u = l.filter((x) => x.fel !== "cursuri" && x.de_la > azi).sort((a, b) => a.de_la.localeCompare(b.de_la))[0];
  return u && cateZile(u.de_la) <= 30 ? `Urmează: ${u.denumire}, ${dePana(u)}.` : "";
}
const resurseHtml = () => (RESURSE.length ? `<h3 class="sect">Resurse</h3><ul class="resurse">${RESURSE.map((r) => `<li><span><b>${esc(r.titlu)}</b><span class="muted">${esc(r.detalii)}</span></span><span class="row"><a class="buton" href="${esc(r.fisier)}" target="_blank" rel="noopener">Deschide</a><a class="buton" href="${esc(r.fisier)}" download>${pic("descarca")}Descarcă</a></span></li>`).join("")}</ul>` : "");
const toateAleAnului = () => (BRUT?.structura || []).filter((p) => p.an === AN_UNIVERSITAR);

function semestruHtml(n) {
  const toti = user.rol === "admin" || user.rol === "profesor", l = (toti ? toateAleAnului() : perioade(BRUT, terminal)).filter((p) => p.semestru === n), azi = isoLocal(new Date());
  if (!l.length) return "";
  const s = semestrul(BRUT, terminal, n), data = (t) => ziScurta(new Date(t).toISOString().slice(0, 10));
  const acum = perioadeLa(l, azi)[0];
  return `<h3 class="sect">Semestrul ${n}</h3>${s?.cursuri ? `<p class="muted">${s.saptamani === 1 ? "O săptămână" : `${s.saptamani} săptămâni`} de curs, fără săptămânile de vacanță.</p>` : ""}
    <div class="scroll"><table class="stack an-tab"><thead><tr><th>Perioada</th><th>Când</th><th>Cât ține</th><th>Pentru</th></tr></thead><tbody>${l.map((p) => `<tr class="f-${p.fel}${p === acum ? " acum" : ""}"><td><b>${esc(p.denumire)}</b>${p === acum ? ` <span class="tag">acum</span>` : ""}</td><td>${dePana(p)}</td><td>${catTine(p)}</td><td>${PENTRU[p.pentru]}</td></tr>`).join("")}</tbody></table></div>
    ${s?.cursuri ? `<details class="an-sapt"><summary>Săptămânile pare și impare</summary><ol class="sapt-lista">${saptamani(s).map((w) => `<li>${data(w.luni)} – ${data(w.luni + 4 * 86400000)}: ${w.nr ? `săptămâna ${w.nr}, ${w.paritate === "impare" ? "impară" : "pară"}` : "fără cursuri"}</li>`).join("")}</ol></details>` : ""}`;
}
function vAn(mesaj = "") {
  const admin = user.rol === "admin", titlu = `<h2>Structura anului universitar ${AN_UNIVERSITAR.replace("-", "–")}</h2>`;
  if (!BRUT?.structura) { $("vz").innerHTML = `${titlu}<div class="note">${admin ? "Pagina devine activă după ce rulezi în Supabase scriptul 14_structura_anului.sql." : "Structura anului nu este încă publicată."}</div>${resurseHtml()}`; return; }
  if (admin && structNoua) return editorAn(titlu, mesaj);
  const are = toateAleAnului().length;
  $("vz").innerHTML = `${titlu}${are ? `<p class="muted">De aici se află când sunt vacanțe, ce săptămână este pară sau impară și în ce zile se țin ore.</p>` : `<div class="note">${admin ? "Structura nu este completată. O poți scrie de la zero sau poți porni de la exemplul UPB, pe care îl verifici înainte de salvare." : "Structura anului nu este încă publicată."}</div>`}
    ${admin ? `<div class="row"><button class="pri" id="an-mod">${are ? "Modifică" : "Completează manual"}</button>${!are && EXEMPLU_AN.an === AN_UNIVERSITAR && EXEMPLU_AN.perioade.length ? `<button id="an-ex">Pornește de la exemplul UPB</button>` : ""}<span class="muted" id="an-st" role="status">${esc(mesaj)}</span></div>` : ""}
    ${semestruHtml(1)}${semestruHtml(2)}${resurseHtml()}`;
  if (!admin) return;
  const incepe = (l) => { structNoua = l.map((p) => ({ ...p })); vAn(); $("vz").querySelector(".an-rand input,.an-rand select,[data-plus]")?.focus(); };
  $("an-mod").onclick = () => incepe(toateAleAnului());
  if ($("an-ex")) $("an-ex").onclick = () => incepe(EXEMPLU_AN.perioade);
}
function editorAn(titlu, mesaj) {
  const opt = (o, ales) => Object.entries(o).map(([k, v]) => `<option value="${k}"${k === ales ? " selected" : ""}>${v}</option>`).join("");
  const rand = (p, i) => `<div class="an-rand f-${p.fel}" data-i="${i}"><label class="filtru"><span>Fel</span><select data-c="fel">${opt(FELURI_PERIOADA, p.fel)}</select></label>
    <label class="filtru an-nume"><span>Nume</span><input data-c="denumire" maxlength="120" value="${esc(p.denumire)}"></label>
    <label class="filtru"><span>Prima zi</span><input type="date" data-c="de_la" value="${p.de_la || ""}"></label><label class="filtru"><span>Ultima zi</span><input type="date" data-c="pana_la" value="${p.pana_la || ""}"></label>
    <label class="filtru"><span>Pentru</span><select data-c="pentru">${opt(PENTRU, p.pentru)}</select></label><button data-sterge aria-label="Șterge perioada ${esc(p.denumire)}">Șterge</button></div>`;
  const sem = (n) => `<section class="an-sem"><h3 class="sect">Semestrul ${n}</h3>${structNoua.map((p, i) => (p.semestru === n ? rand(p, i) : "")).join("")}<button data-plus="${n}">Adaugă o perioadă</button></section>`;
  $("vz").innerHTML = `${titlu}<p class="muted">Scrie întâi perioadele de cursuri. Vacanțele și zilele libere pot cădea în interiorul lor: în acele zile nu se țin ore, iar o săptămână întreagă liberă nu se numără. Prima săptămână din semestru este impară.</p>
    ${sem(1)}${sem(2)}<div class="an-jos"><div class="row"><button class="pri" id="an-save">Salvează structura</button><button id="an-x">Renunță</button></div><p class="err" id="an-st" role="status">${esc(mesaj)}</p></div>${resurseHtml()}`;
  const reia = (sel) => { vAn(); $("vz").querySelector(sel)?.focus(); };
  document.querySelectorAll(".an-rand").forEach((r) => {
    const p = structNoua[+r.dataset.i], nume = r.querySelector('[data-c="denumire"]');
    r.querySelectorAll("[data-c]").forEach((c) => (c.oninput = () => {
      const k = c.dataset.c, vechi = p.fel; p[k] = c.value; r.classList.remove("gresit"); $("an-st").textContent = "";
      if (k !== "fel") return;
      if (!p.denumire.trim() || p.denumire === FELURI_PERIOADA[vechi]) nume.value = p.denumire = FELURI_PERIOADA[p.fel];
      r.className = `an-rand f-${p.fel}`;
    }));
    r.querySelector("[data-sterge]").onclick = () => { structNoua.splice(+r.dataset.i, 1); reia(`[data-plus="${p.semestru}"]`); };
  });
  document.querySelectorAll("[data-plus]").forEach((b) => (b.onclick = () => {
    const n = +b.dataset.plus, are = structNoua.some((p) => p.semestru === n && p.fel === "cursuri"), fel = are ? "vacanta" : "cursuri";
    structNoua.push({ semestru: n, fel, denumire: FELURI_PERIOADA[fel], de_la: "", pana_la: "", pentru: "toti" });
    reia(`[data-i="${structNoua.length - 1}"] select`);
  }));
  $("an-x").onclick = () => { structNoua = null; vAn("Nu s-a schimbat nimic."); };
  $("an-save").onclick = async () => {
    const g = greseala(structNoua, AN_UNIVERSITAR);
    if (g) { $("an-st").textContent = g.text; const r = $("vz").querySelector(`[data-i="${g.i}"]`); r.classList.add("gresit"); r.querySelector("input").focus(); return; }
    const c = [...$("vz").querySelectorAll("button,input,select")]; c.forEach((x) => (x.disabled = true)); $("an-st").textContent = "Se salvează…";
    try { const nou = await salveazaStructura(structNoua); if (!user) return; structNoua = null; puneSem(nou); if (tab === "an") vAn("Structura a fost salvată."); }
    catch (err) { c.forEach((x) => (x.disabled = false)); if (tab === "an" && $("an-st")) $("an-st").textContent = "Nu s-a salvat: " + err.message; }
  };
}

// ------------------------------------------------------------------ admin: setări
function vSetari(mesaj = "") {
  if (!SEM) { $("vz").innerHTML = `<h2>Setări</h2>${aspectHtml()}<div class="note">Pagina devine activă după ce rulezi în Supabase scriptul 08_semestru_si_link_public.sql.</div>`; leagaAspect($("vz")); return; }
  const camp = (id, et, val, tip = "date", plus = "") => `<label class="filtru"><span>${et}</span><input type="${tip}" id="${id}" value="${val ?? ""}" ${plus}></label>`;
  const data = (t) => new Date(t).toLocaleDateString("ro-RO", { day: "numeric", month: "long", timeZone: "UTC" });
  const l = SEM.inceput ? saptamani(SEM) : [];
  $("vz").innerHTML = `<h2>Setări</h2>
    ${SEM.cursuri ? `<h3 class="sect">Semestrul</h3><p>Semestrul ${SEMESTRU} are ${SEM.saptamani} săptămâni de curs și începe ${ziLunga(SEM.inceput)}. Datele vin din structura anului universitar.</p><button id="e-an">Deschide structura anului</button>` : `<h3 class="sect">Semestrul</h3><p class="muted">Din aceste date se află dacă săptămâna este pară sau impară și se face exportul în calendar.${BRUT?.structura ? " Dacă completezi fila Structura anului, se folosesc datele de acolo." : ""} Prima săptămână este impară. O săptămână întreagă de vacanță nu se numără.</p>
    <div class="row filtre">${camp("e-inceput", "Prima zi (luni)", SEM.inceput)}${camp("e-nr", "Săptămâni de curs", SEM.saptamani, "number", 'min="1" max="30"')}${camp("e-v1", "Vacanță, prima zi", SEM.vacanta_de_la)}${camp("e-v2", "Vacanță, ultima zi", SEM.vacanta_pana_la)}
      <button class="pri" id="e-save">Salvează semestrul</button></div><p id="e-st" class="muted" role="status">${esc(mesaj)}</p>
    ${l.length ? `<details><summary>Vezi săptămânile</summary><ol class="sapt-lista">${l.map((w) => `<li>${data(w.luni)} – ${data(w.luni + 4 * 86400000)}: ${w.nr ? `săptămâna ${w.nr}, ${w.paritate === "impare" ? "impară" : "pară"}` : "vacanță"}</li>`).join("")}</ol></details>` : ""}`}
    <h3 class="sect">Aspectul orarului</h3><p class="muted">Se ține minte doar în acest browser. Profesorii și studenții au aceleași comutatoare la butonul „Aspect” din orarul lor.</p>${aspectHtml()}
    <h3 class="sect">Linkuri publice pe grupă</h3><p class="muted">Când sunt pornite, oricine are linkul unei grupe îi vede orarul publicat, cu disciplinele, sălile și numele cadrelor, fără cont. Nu se văd studenți, preferințe sau motivele modificărilor.</p>
    <div class="note"><b id="e-stare">${SEM.link_public ? "Pornite." : "Oprite."}</b> ${SEM.link_public ? "Găsești linkul și codul QR în Orar, după ce alegi o grupă sau o semigrupă." : "Linkurile nu arată nimic."}
      <div class="row"><button id="e-link"${SEM.link_public ? "" : ' class="pri"'}>${SEM.link_public ? "Oprește linkurile" : "Pornește linkurile"}</button><span id="e-st2" class="muted" role="status"></span></div></div>
    <h3 class="sect">Căutare publică și ecranul din hol</h3><p class="muted">Când sunt pornite, oricine poate căuta fără cont o materie sau un profesor și poate vedea programul zilei: tot orarul publicat, cu săli și numele cadrelor. Nu se văd studenți sau preferințe.</p>
    ${SEM.cautare_publica === undefined ? `<div class="note" id="e-stare3">Devine activă după ce rulezi în Supabase scriptul 10_cautare_publica.sql.</div>` : `<div class="note"><b id="e-stare3">${SEM.cautare_publica ? "Pornite." : "Oprite."}</b> ${SEM.cautare_publica ? `<a href="?cauta" target="_blank">Deschide căutarea</a> · <a href="?azi" target="_blank">Deschide programul zilei</a>` : "Paginile nu arată nimic."}
      <div class="row"><button id="e-cauta"${SEM.cautare_publica ? "" : ' class="pri"'}>${SEM.cautare_publica ? "Oprește căutarea" : "Pornește căutarea"}</button><span id="e-st3" class="muted" role="status"></span></div></div>`}`;
  leagaAspect($("vz"));
  const pune = async (f, st, text) => {
    const b = [$("e-save"), $("e-link"), $("e-cauta")].filter(Boolean); b.forEach((x) => (x.disabled = true)); $(st).textContent = "Se salvează…";
    try { const nou = await f(); if (!user) return; puneSem(nou); if (tab === "set") vSetari(text); }
    catch (err) { b.forEach((x) => (x.disabled = false)); if ($(st)) $(st).textContent = "Nu s-a salvat: " + err.message; }
  };
  if ($("e-an")) $("e-an").onclick = () => mergiLa("an");
  if ($("e-save")) $("e-save").onclick = () => {
    const [i, v1, v2] = ["e-inceput", "e-v1", "e-v2"].map((k) => $(k).value || null), nr = +$("e-nr").value;
    const gresit = i && new Date(i + "T12:00").getDay() !== 1 ? "Prima zi trebuie să fie o zi de luni." : !(nr >= 1 && nr <= 30) ? "Scrie între 1 și 30 de săptămâni."
      : !v1 !== !v2 || (v1 && v1 > v2) ? "Vacanța are nevoie de prima și ultima zi, în ordine." : "";
    if (gresit) { $("e-st").textContent = gresit; return; }
    pune(() => seteazaSemestrul({ inceput: i, saptamani: nr, vacanta_de_la: v1, vacanta_pana_la: v2 }), "e-st", "Semestrul a fost salvat.");
  };
  $("e-link").onclick = () => pune(() => seteazaLinkPublic(!SEM.link_public), "e-st2", "");
  if ($("e-cauta")) $("e-cauta").onclick = () => pune(() => seteazaCautarePublica(!SEM.cautare_publica), "e-st3", "");
}

// ------------------------------------------------------------------ admin: orar
// Un filtru gol înseamnă „toate”.
let filtru = { fel: "formatie", serie: "1", grupa: "", semigrupa: "", cadru: "", disciplina: "", cladire: "", sala: "" };
const select = (id, eticheta, toate, optiuni, ales) => `<label class="filtru"><span>${eticheta}</span><select id="${id}">
  <option value="">${toate}</option>${optiuni.map(([k, v]) => `<option value="${esc(k)}"${String(k) === String(ales) ? " selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
const nrAct = (l) => (l.length === 1 ? "o activitate" : `${l.length} activități`);
const materii = (lista) => [...new Map(lista.map((r) => [r.disciplina_cod, `${r.disciplina} (${r.disciplina_cod})`]))].sort((a, b) => a[1].localeCompare(b[1], "ro"));

// ---- două orare una lângă alta: { a: { fel, id }, b: { fel, id } } sau null
let doua = null;
const FELURI = { cadru: ["Cadru didactic", () => [...D.cadre_didactice].sort((a, b) => a.nume.localeCompare(b.nume, "ro")).map((c) => [c.id, `${c.nume} ${c.prenume}`])],
  sala: ["Sală", () => D.sali.filter((s) => s.activa).map((s) => [s.cod, `${s.cod} (${s.tip}, ${s.capacitate} loc.)`])], grupa: ["Grupă", () => D.grupe.map((g) => [g.id, g.cod])], semigrupa: ["Semigrupă", () => D.semigrupe.map((g) => [g.id, g.cod])] };
function pornesteDoua() {
  const f = filtru, fel = f.fel === "cadru" ? "cadru" : f.fel === "sala" ? "sala" : f.semigrupa ? "semigrupa" : "grupa", l = FELURI[fel][1]().map((x) => String(x[0]));
  const id = l.includes(String(f[fel])) ? String(f[fel]) : fel === "grupa" ? l.find((x) => String(ix.grupa.get(+x).serie_id) === f.serie) || l[0] : l[0];
  doua = { a: { fel, id }, b: { fel, id: l[(l.indexOf(id) + 1) % l.length] } };
}
function listaPanou({ fel, id }, R) {
  if (fel === "cadru") return R.filter((r) => r.cadru_id === +id);
  if (fel === "sala") return R.filter((r) => r.sala === id);
  const sg = new Set(fel === "semigrupa" ? [+id] : D.semigrupe.filter((s) => s.grupa_id === +id).map((s) => s.id));
  return R.filter((r) => r.semigrupe.some((u) => sg.has(u)));
}
function vDoua() {
  const O = ultim || ORAR, R = O.rezultat.filter((r) => r.zi), alarma = AFIS.alarme && activitatiIncarcate(O.rezultat, D), toate = new Map();
  const panou = (k) => {
    const p = doua[k], l = listaPanou(p, R); l.forEach((r) => toate.set(r.activitate_id, r));
    const pref = p.fel === "cadru" && Object.fromEntries(D.preferinte_cadre.filter((x) => x.cadru_id === +p.id).map((x) => [x.interval_id, x.culoare]));
    return `<section class="panou" data-p="${k}"><div class="row filtre"><label class="filtru"><span>Arată</span><select id="d2-${k}-fel">${Object.entries(FELURI).map(([v, [t]]) => `<option value="${v}"${v === p.fel ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="filtru"><span>${FELURI[p.fel][0]}</span><select id="d2-${k}-id">${FELURI[p.fel][1]().map(([v, t]) => `<option value="${esc(v)}"${String(v) === p.id ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label></div>
      ${grila(l, { formatie: p.fel !== "semigrupa", cadru: p.fel !== "cadru", stare: true, muta: !seGenereaza, lantSala: p.fel === "sala", alarma, pref })}</section>`;
  };
  $("vz").innerHTML = `${seGenereaza ? `<div class="note">Se generează un orar nou. Mutările manuale sunt oprite până se termină.</div>` : ciornaHtml()}
    <div class="row"><button id="d2-x">Înapoi la un singur orar</button></div>
    <p class="muted">Apasă pe o oră: în ambele orare apar locurile în care se poate muta. În orarul unei săli, mutarea se face în acea sală. La un cadru didactic, fundalul arată preferințele lui.</p>
    <div class="doua">${panou("a")}${panou("b")}</div>`;
  GRILA = toate;
  legaCiorna(vAdminOrar);
  $("d2-x").onclick = () => { doua = null; inchideSertar(false); vAdminOrar(); $("u-doua")?.focus(); };
  for (const k of ["a", "b"]) {
    $(`d2-${k}-fel`).onchange = (e) => { const fel = e.target.value; doua[k] = { fel, id: String(FELURI[fel][1]()[0][0]) }; vAdminOrar(); $(`d2-${k}-fel`).focus(); };
    $(`d2-${k}-id`).onchange = (e) => { doua[k].id = e.target.value; vAdminOrar(); $(`d2-${k}-id`).focus(); };
  }
  if ($("sertar")) sertar(+$("sertar").dataset.id);
}
// pune „Mută aici” în intervalele libere pentru ora aleasă
function marcheaza(O, x) {
  document.querySelectorAll(".aici,.aici-nu").forEach((b) => b.remove());
  if (!doua || !x) return;
  const L = locuri(O.rezultat, D, x.activitate_id, x.saptamani);
  document.querySelectorAll(".panou").forEach((el) => {
    const p = doua[el.dataset.p], sala = p.fel === "sala" ? p.id : null;
    el.querySelectorAll(".slot").forEach((slot) => {
      const l = L[(+slot.dataset.gc - 2) * 6 + (+slot.dataset.gr - 2)];
      if (!l || l.probleme.length) return;
      const s = sala || (l.sali.find((q) => q.cod === x.sala) || l.sali[0]).cod;
      if (!l.sali.some((q) => q.cod === s) || (l.interval_id === x.interval_id && s === x.sala)) return;
      const nou = muta(O, D, x.activitate_id, { interval_id: l.interval_id, saptamani: x.saptamani, sala: s }), rau = compromisuri(O, nou, l), b = document.createElement("button");
      b.className = `aici${rau ? " comp" : ""}`; b.textContent = l.interval_id === x.interval_id ? "Doar altă sală" : "Mută aici"; b.title = `${ZILE[Math.floor((l.interval_id - 1) / 6)]} ${ORE[(l.interval_id - 1) % 6]}, sala ${s}${rau ? ": " + rau : ""}`; b.setAttribute("aria-label", `${b.textContent}: ${b.title}`);
      b.onclick = () => aplicaMutarea(nou, x.activitate_id);
      slot.append(b);
    });
    if (!el.querySelector(".aici")) el.querySelector(".row").insertAdjacentHTML("afterend", `<p class="muted aici-nu">${sala ? `Sala ${esc(sala)} nu este potrivită sau liberă pentru ora aleasă.` : "Nu există alt loc liber pentru ora aleasă."}</p>`);
  });
}
function aplicaMutarea(nou, id) {
  if (sePublica || seGenereaza) return;
  pasi.push(ultim); refa = []; ultim = nou; cuZbor(vAdminOrar);
  sertar(id, "Mutat în ciornă. Cmd+Z sau Ctrl+Z anulează."); $("d-x")?.focus();
}

function vAdminOrar() {
  if (doua && !vazut) return vDoua();
  const f = filtru, O = vazut?.orar || ultim || ORAR, R = O.rezultat.filter((r) => r.zi), neplasate = O.rezultat.filter((r) => !r.zi);
  let campuri, lista, ce;
  if (f.fel === "formatie") {
    const grupe = D.grupe.filter((g) => !f.serie || g.serie_id === +f.serie);
    const idGrupe = new Set(grupe.map((g) => g.id));
    const sgr = D.semigrupe.filter((s) => (f.grupa ? s.grupa_id === +f.grupa : idGrupe.has(s.grupa_id)));
    campuri = select("f-serie", "Serie", "Toate seriile", D.serii.map((s) => [s.id, s.cod]), f.serie)
      + select("f-grupa", "Grupă", "Toate grupele", grupe.map((g) => [g.id, g.cod]), f.grupa)
      + select("f-semigrupa", "Semigrupă", "Toate semigrupele", sgr.map((s) => [s.id, s.cod]), f.semigrupa);
    const alese = new Set(f.semigrupa ? [+f.semigrupa] : sgr.map((s) => s.id));
    lista = !f.serie && !f.grupa && !f.semigrupa ? R : R.filter((r) => r.semigrupe.some((u) => alese.has(u)));
    ce = { formatie: !f.semigrupa, cadru: true };
  } else if (f.fel === "cadru") {
    const ale = f.cadru ? R.filter((r) => r.cadru_id === +f.cadru) : R;
    campuri = select("f-cadru", "Cadru didactic", "Toate cadrele", [...D.cadre_didactice].sort((a, b) => a.nume.localeCompare(b.nume, "ro")).map((c) => [c.id, `${c.nume} ${c.prenume}`]), f.cadru)
      + select("f-disciplina", "Materie", "Toate materiile", materii(ale), f.disciplina);
    lista = f.disciplina ? ale.filter((r) => r.disciplina_cod === f.disciplina) : ale;
    ce = { formatie: true, cadru: !f.cadru };
  } else {
    const inCorp = D.sali.filter((s) => !f.cladire || s.cladire_id === +f.cladire), coduri = new Set(inCorp.map((s) => s.cod));
    campuri = select("f-cladire", "Clădire", "Toate clădirile", D.cladiri.map((c) => [c.id, c.nume]), f.cladire)
      + select("f-sala", "Sală", "Toate sălile", inCorp.map((s) => [s.cod, `${s.cod} (${s.tip}, ${s.capacitate} loc.)${s.activa ? "" : " – inactivă"}`]), f.sala);
    lista = f.sala ? R.filter((r) => r.sala === f.sala) : f.cladire ? R.filter((r) => coduri.has(r.sala)) : R;
    ce = { formatie: true, cadru: true };
  }
  const cod = (l, id, k = "cod") => l.find((x) => String(x.id) === String(id))?.[k];
  const cadruAles = f.cadru && ix.cadru.get(+f.cadru), materie = f.disciplina && R.find((r) => r.disciplina_cod === f.disciplina)?.disciplina;
  const codLink = SEM?.link_public && !vazut && !ultim && f.fel === "formatie" && (f.semigrupa ? cod(D.semigrupe, f.semigrupa) : f.grupa && cod(D.grupe, f.grupa));
  const starea = vazut ? ", versiune arhivată" : ultim ? ", ciornă nepublicată" : "";
  const [despre, nume] = f.fel === "formatie" ? (f.semigrupa ? ["semigrupa " + cod(D.semigrupe, f.semigrupa), cod(D.semigrupe, f.semigrupa)] : f.grupa ? ["grupa " + cod(D.grupe, f.grupa), cod(D.grupe, f.grupa)]
      : f.serie ? ["seria " + cod(D.serii, f.serie), cod(D.serii, f.serie)] : ["toate seriile", "toate_seriile"])
    : f.fel === "sala" ? (f.sala ? ["sala " + f.sala, "sala_" + f.sala] : f.cladire ? [cod(D.cladiri, f.cladire, "nume"), "cladirea_" + cod(D.cladiri, f.cladire)] : ["toate sălile", "toate_salile"])
    : cadruAles || materie ? [[cadruAles && numeCadru(cadruAles), materie].filter(Boolean).join(", "), [cadruAles && `${cadruAles.nume} ${cadruAles.prenume}`, f.disciplina].filter(Boolean).join(" ")] : ["toate cadrele didactice", "toate_cadrele"];
  $("vz").innerHTML = `${seGenereaza ? `<div class="note">Se generează un orar nou. Mutările manuale sunt oprite până se termină.</div>` : vazut ? vazutHtml() : ciornaHtml()}<div class="row filtre">
      <label class="filtru"><span>Arată orarul pe</span><select id="f-fel">${[["formatie", "Serie / grupă / semigrupă"], ["cadru", "Cadru didactic / materie"], ["sala", "Clădire / sală"]].map(([k, v]) => `<option value="${k}"${k === f.fel ? " selected" : ""}>${v}</option>`).join("")}</select></label>
      ${campuri}
    </div>
    ${saptamanaHtml()}
    ${lista.length ? unelte(true, !!codLink) + titluPrint(despre + starea) : ""}
    <p class="muted">${lista.length === R.length ? "Orarul integral: " : ""}${nrAct(lista)} · generat ${esc(O.generat_la)}. ${vazut ? "" : "Apasă pe o oră pentru detalii și mutare."}</p>
    ${neplasate.length ? `<div class="note"><b>Neplasate:</b> ${neplasate.map((r) => `<button ${vazut ? "disabled" : `data-act="${r.activitate_id}"`}>${esc(r.disciplina)} (${esc(r.tip)}) – ${esc(r.formatie)}</button>`).join(" ")}</div>` : ""}
    ${lista.length ? grila(lista, { ...ce, stare: true, muta: !seGenereaza && !vazut, lantSala: f.fel === "sala", alarma: AFIS.alarme && activitatiIncarcate(O.rezultat, D),
      pref: AFIS.preferinte && f.fel === "cadru" && f.cadru && Object.fromEntries(D.preferinte_cadre.filter((p) => p.cadru_id === +f.cadru).map((p) => [p.interval_id, p.culoare])) }) : `<div class="note">Nicio activitate pentru filtrele alese.</div>`}`;
  const la = (id, fn) => { if ($(id)) $(id).onchange = (e) => { fn(e.target.value); vAdminOrar(); $(id)?.focus(); }; };
  if (vazut) legaVazut(); else legaCiorna(vAdminOrar);
  if (lista.length) leagaUnelte(lista, ce, despre + starea, nume, () => excelComplet(O, D, "orarul complet" + starea, AFIS.anterior));
  if ($("u-link")) $("u-link").onclick = () => fereastraLink(codLink);
  document.querySelectorAll("#vz button[data-act]").forEach((el) => (el.onclick = () => fereastraMutare(+el.dataset.act))); // cele neplasate nu au loc în grilă
  if ($("sertar")) sertar(+$("sertar").dataset.id); // după filtrare sau mutare, panoul arată starea nouă
  la("f-fel", (v) => { f.fel = v; });
  la("f-serie", (v) => { f.serie = v; f.grupa = f.semigrupa = ""; });
  la("f-grupa", (v) => { f.grupa = v; f.semigrupa = ""; if (v) f.serie = String(ix.grupa.get(+v).serie_id); });
  la("f-semigrupa", (v) => { f.semigrupa = v; if (v) { const g = ix.sg.get(+v).grupa_id; f.grupa = String(g); f.serie = String(ix.grupa.get(g).serie_id); } });
  la("f-cadru", (v) => { f.cadru = v; if (v && f.disciplina && !R.some((r) => r.cadru_id === +v && r.disciplina_cod === f.disciplina)) f.disciplina = ""; });
  la("f-disciplina", (v) => { f.disciplina = v; });
  la("f-cladire", (v) => { f.cladire = v; if (v && f.sala && D.sali.find((s) => s.cod === f.sala).cladire_id !== +v) f.sala = ""; });
  la("f-sala", (v) => { f.sala = v; });
}

// ------------------------------------------------------------------ admin: ciornă și mutare manuală
// „ultim” este orarul în lucru (generat sau modificat manual), nepublicat încă; „pasi” ține variantele dinaintea fiecărei mutări, iar „refa” pe cele anulate.
let pasi = [], refa = [], sePublica = false, seGenereaza = false;
const manuale = (o) => /, modificat manual /.test(o?.generat_la || "");
addEventListener("beforeunload", (e) => { if (ultim || structNoua) e.preventDefault(); });

function ciornaHtml() {
  const inainte = refa.length ? `<button id="c-refa"${sePublica ? " disabled" : ""}>Refă mutarea anulată</button>` : "";
  if (!ultim) return inainte ? `<div class="note ciorna">Mutarea a fost anulată. Vezi orarul publicat. <div class="row">${inainte}</div></div>` : "";
  const p = ultim.statistici.probleme_obligatorii.length;
  return `<div class="note ciorna"><b>Ciornă nepublicată.</b> Profesorii și studenții văd încă orarul publicat.
    ${pasi.length ? `${pasi.length === 1 ? "O mutare manuală" : `${pasi.length} mutări manuale`} în această ciornă.` : ""}${p ? ` <b>Reguli obligatorii încălcate: ${p}.</b>` : ""}
    <div class="row"><button class="pri" id="c-pub"${sePublica ? " disabled" : ""}>Publică</button>${pasi.length ? `<button id="c-inapoi"${sePublica ? " disabled" : ""}>Anulează ultima mutare</button>` : ""}${inainte}
    <button id="c-renunta"${sePublica ? " disabled" : ""}>Renunță la ciornă</button><span id="c-st" class="muted" role="status"></span></div></div>`;
}
async function publicaCiorna() {
  if (sePublica || !ultim) return null;
  const nou = ultim; sePublica = true;
  try {
    await publicaOrar(nou);
    if (user) { ORAR = nou; ultim = null; pasi = []; refa = []; }
    return "";
  } catch (err) { return err.message; } finally { sePublica = false; }
}
const anuleaza = () => { if (!pasi.length || sePublica || seGenereaza) return false; refa.push(ultim); ultim = pasi.pop(); return true; };
const refaMutarea = () => { if (!refa.length || sePublica || seGenereaza) return false; pasi.push(ultim); ultim = refa.pop(); return true; };
// Ctrl+Z / Cmd+Z anulează, cu Shift (sau Ctrl+Y) reface; doar în fila Orar, fără o fereastră deschisă
addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || user?.rol !== "admin" || tab !== "orar" || vazut || document.querySelector("dialog[open]") || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase(), f = k === "y" || (k === "z" && e.shiftKey) ? refaMutarea : k === "z" ? anuleaza : null;
  if (f?.()) { e.preventDefault(); cuZbor(vAdminOrar); }
});
function legaCiorna(redeseneaza) {
  if ($("c-refa")) $("c-refa").onclick = () => { if (refaMutarea()) cuZbor(redeseneaza); };
  if (!$("c-pub")) return;
  const fila = tab;
  $("c-pub").onclick = async () => {
    document.querySelectorAll(".ciorna button").forEach((b) => (b.disabled = true)); $("c-st").textContent = "Se publică…";
    const eroare = await publicaCiorna();
    if (!user || tab !== fila) return;
    redeseneaza();
    if (eroare) $("c-st").textContent = "Nu s-a publicat: " + eroare;
    else $("vz").insertAdjacentHTML("afterbegin", `<p class="ok" role="status">Publicat. Profesorii și studenții văd acum acest orar.</p>`);
  };
  if ($("c-inapoi")) $("c-inapoi").onclick = () => { if (anuleaza()) cuZbor(redeseneaza); };
  $("c-renunta").onclick = () => { ultim = null; pasi = []; refa = []; redeseneaza(); };
}

const undeEste = (r) => (r.zi ? `${ZILE[r.zi - 1]} ${ORE[r.slot - 1]}, sala ${r.sala}${r.saptamani !== "toate" ? ", săpt. " + r.saptamani : ""}` : "neplasată");
function fereastraMutare(id) {
  if (sePublica || seGenereaza) return;
  const O = ultim || ORAR, x = O.rezultat.find((r) => r.activitate_id === id), bis = esteBisaptamanala(D, id);
  let sapt = bis ? x.saptamani || "impare" : "toate", ales = null, sala = null;
  const dlg = document.createElement("dialog");
  dlg.className = "mutare"; dlg.setAttribute("aria-labelledby", "mt-titlu");
  $("vz").append(dlg);
  dlg.onclose = () => { dlg.remove(); document.querySelector(`#vz [data-act="${id}"]`)?.focus(); };
  const dejaCalculate = {}; // pe săptămâni: ce s-ar înrăutăți în fiecare interval liber
  const compromis = (L) => (dejaCalculate[sapt] ||= L.map((l) => {
    if (l.probleme.length || l.interval_id === x.interval_id) return "";
    const sala = (l.sali.find((q) => q.cod === x.sala) || l.sali[0]).cod;
    return compromisuri(O, muta(O, D, id, { interval_id: l.interval_id, saptamani: sapt, sala }), l);
  }));
  const deseneazaDlg = () => {
    const L = locuri(O.rezultat, D, id, sapt), C = compromis(L), sus = dlg.scrollTop;
    const loc = ales && L[ales - 1], proba = loc && !loc.probleme.length;
    if (proba && !loc.sali.some((s) => s.cod === sala)) sala = (loc.sali.find((s) => s.cod === x.sala) || loc.sali[0]).cod;
    let h = `<div class="week mt"><div class="h blank"></div>`;
    for (let z = 0; z < 5; z++) h += `<div class="h" style="grid-column:${z + 2};grid-row:1">${ZILE[z]}</div>`;
    for (let s = 0; s < 6; s++) h += `<div class="t" style="grid-column:1;grid-row:${s + 2}">${ORE[s]}</div>`;
    for (let z = 0; z < 5; z++) for (let s = 0; s < 6; s++) {
      const l = L[z * 6 + s], liber = !l.probleme.length, aici = x.interval_id === l.interval_id;
      const txt = (aici ? "<b>Aici este acum</b><br>" : "") + (liber ? `Liber · ${l.sali.length} ${l.sali.length === 1 ? "sală" : "săli"}${l.culoare === "verde" ? "<br>Preferat de cadru" : ""}${C[l.interval_id - 1] ? `<br>${C[l.interval_id - 1]}` : ""}` : esc(l.probleme[0]) + (l.probleme.length > 1 ? ` <span title="${esc(l.probleme.slice(1).join("; "))}">+${l.probleme.length - 1}</span>` : ""));
      h += `<div class="slot ${liber ? "liber" : "ocupat"}${C[l.interval_id - 1] ? " compromis" : ""}${ales === l.interval_id ? " ales" : ""}" data-t="${l.interval_id}" style="grid-column:${z + 2};grid-row:${s + 2}" ${liber ? `role="button" tabindex="0" aria-pressed="${ales === l.interval_id}"` : ""}><span class="tm">${ORE[s]}</span><span>${txt}</span></div>`;
    }
    h += "</div>";
    let jos = `<p class="muted">Alege un interval liber.</p>`, nou = null;
    if (proba) {
      const acelasi = x.interval_id === ales && x.saptamani === sapt && x.sala === sala;
      nou = acelasi ? null : muta(O, D, id, { interval_id: ales, saptamani: sapt, sala });
      const a = O.statistici, b = nou?.statistici, dif = (k, t) => (a[k] === undefined || b[k] === a[k] ? "" : `<li class="${b[k] > a[k] ? "rau" : "bun"}">${!a[k] ? `apar ${t}` : !b[k] ? `dispar toate cazurile de: ${t}` : `${cuCat(b[k], a[k])} mai ${b[k] > a[k] ? "multe" : "puține"} ${t}`}</li>`);
      const plus = nou ? zileIncarcate(nou.rezultat, D).filter((q) => !zileIncarcate(O.rezultat, D).some((w) => w.cine === q.cine && w.zi === q.zi)) : [];
      const efect = nou && plus.map((q) => `<li class="rau">zi prea încărcată: ${esc(q.cine)}, ${ZILE[q.zi - 1].toLowerCase()}, ${q.ore} ore</li>`).join("") + dif("ferestre_semigrupe", "pauze goale între ore, pentru studenți") + dif("schimbari_cladire", "drumuri între clădiri, pentru studenți") + dif("zile_8_ore", "zile de cel puțin 8 ore, pentru studenți") + dif("zile_cu_o_activitate", "zile în care studenții vin pentru o singură oră") + dif("portocalii", "ore nedorite de profesori") + dif("verzi", "ore preferate de profesori").replace(/class="(rau|bun)"/, (m, c) => `class="${c === "rau" ? "bun" : "rau"}"`);
      jos = `<div class="row filtre"><label class="filtru"><span>Sală</span><select id="mt-sala">${loc.sali.map((s) => `<option${s.cod === sala ? " selected" : ""} value="${esc(s.cod)}">${esc(s.cod)} (${s.capacitate} locuri)</option>`).join("")}</select></label>
        <button class="pri" id="mt-ok" ${nou ? "" : "disabled"}>Mută ${ZILE[Math.floor((ales - 1) / 6)]} ${ORE[(ales - 1) % 6]}</button></div>
        ${nou ? (efect ? `<ul class="efect">${efect}</ul>` : `<p class="muted">Pentru studenți și profesori, orarul rămâne la fel de bun.</p>`) : `<p class="muted">Este locul actual. Alege altă sală sau alt interval.</p>`}`;
    }
    dlg.innerHTML = `<div class="row mt-sus"><h2 id="mt-titlu">${esc(x.disciplina)} (${esc(TIP[x.tip])})</h2><button id="mt-x" aria-label="Închide">Închide</button></div>
      <p class="muted">${esc(x.formatie)} · ${esc(x.cadru)} · ${x.nr_studenti} studenți<br>Acum: ${esc(undeEste(x))}</p>
      ${bis ? `<div class="pal" role="group" aria-label="Săptămâni">${["impare", "pare"].map((k) => `<button data-s="${k}" aria-pressed="${sapt === k}">săptămâni ${k}</button>`).join("")}</div>` : ""}
      <p class="muted legenda"><span class="sw k-liber"></span> liber &nbsp; <span class="sw k-comp"></span> liber, cu un compromis &nbsp; <span class="sw k-ocup"></span> nu se poate</p>
      ${h}<div class="mt-jos">${jos}</div>`;
    dlg.scrollTop = sus;
    $("mt-x").onclick = () => dlg.close();
    dlg.querySelectorAll("[data-s]").forEach((b) => (b.onclick = () => { sapt = b.dataset.s; deseneazaDlg(); dlg.querySelector(`[data-s="${sapt}"]`).focus(); }));
    dlg.querySelectorAll(".liber").forEach((el) => {
      el.onclick = () => { ales = +el.dataset.t; deseneazaDlg(); dlg.querySelector(`[data-t="${ales}"]`).focus({ preventScroll: true }); dlg.querySelector(".mt-jos").scrollIntoView({ block: "nearest" }); };
      el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); } };
    });
    if ($("mt-sala")) $("mt-sala").onchange = (e) => { sala = e.target.value; deseneazaDlg(); $("mt-sala").focus(); };
    if ($("mt-ok")) $("mt-ok").onclick = () => { if (!nou) return; pasi.push(ultim); refa = []; ultim = nou; dlg.close(); cuZbor(vAdminOrar); };
  };
  deseneazaDlg();
  dlg.showModal();
}

// ------------------------------------------------------------------ admin: avertismente pentru zile prea încărcate
function alerteHtml(R) {
  const l = zileIncarcate(R, D);
  const cat = `peste ${LIMITE.ore_studenti} ore într-o zi pentru studenți, peste ${LIMITE.ore_cadre} pentru un cadru sau ${LIMITE.la_rand} intervale la rând fără pauză`;
  return `<h3 class="sect">Zile prea încărcate</h3>${!l.length ? `<p class="ok" id="alerte">Nicio zi cu ${cat}.</p>` : `<p class="muted">Apar zilele cu ${cat}. Sunt doar avertismente: orarul se poate publica.</p>
    <ul class="alerte" id="alerte">${l.map((x) => `<li><b>${esc(x.cine)}</b>, ${ZILE[x.zi - 1].toLowerCase()}: ${x.ore} ore${x.la_rand >= LIMITE.la_rand ? `, ${x.la_rand} intervale la rând` : ""}${x.saptamani === "toate" ? "" : ` (săpt. ${x.saptamani})`}</li>`).join("")}</ul>`}`;
}

// ------------------------------------------------------------------ admin: generare
let ultim = null;
let zilePline = false; try { zilePline = localStorage.getItem("zile-pline") === "1"; } catch {}
// cerc de progres pentru „99,4%” sau „200/200”; pentru numere simple nu apare
function inel(v) {
  const m = /^([\d,]+)%$/.exec(v), f = /^(\d+)\/(\d+)$/.exec(v), p = m ? parseFloat(m[1].replace(",", ".")) : f ? (100 * f[1]) / (f[2] || 1) : null;
  return p === null ? "" : `<div class="inel" style="--p:${p}" aria-hidden="true"></div>`;
}
function cifre(O, scurt = false) {
  return `<div class="stats">${cifreSimple(O).filter((c) => (AFIS.anterior || c.cheie !== "pastrate") && (!scurt || ["pastrate", "reguli", "pauze", ...(AFIS.anterior ? [] : ["cladire"])].includes(c.cheie))).map((c) => `<div class="stat ${c.bun === undefined || (!AFIS.anterior && c.cheie !== "reguli" && c.cheie !== "loc") ? "" : c.bun ? "bun" : "rau"}">${c.cheie === "pastrate" ? inel(c.v) : ""}<div class="v">${c.v}</div><div class="k">${c.text}</div>${c.fata && AFIS.anterior ? `<div class="d muted">${c.fata}</div>` : ""}</div>`).join("")}</div>`;
}
function statsHtml(O) {
  const s = O.statistici;
  return `${comutAnterior()}${cifre(O)}${!AFIS.anterior ? "" : `
  <h3>Față de orarul de anul trecut</h3>
  <div class="bars">${Object.entries(s.pe_stare).sort((x, y) => y[1] - x[1]).map(([k, v]) =>
    `<div class="br"><span>${esc(STARE[k] || k)}</span><span class="f" style="width:${(100 * v) / s.activitati}%"></span><span>${procent(v, s.activitati)}</span></div>`).join("")}</div>`}`;
}
// orele blocate, cu deblocare, și cele pe care generatorul nu le-a putut respecta
function blocateHtml(O) {
  const nume = (id) => { const r = O?.rezultat.find((q) => q.activitate_id === id); return r ? `${r.disciplina} (${r.tip}) – ${r.formatie}` : `activitatea ${id}`; };
  const rele = O?.blocate_nerespectate || [];
  return `${rele.length ? `<div class="note" id="g-rele"><b>Ore blocate care nu au putut rămâne pe loc:</b><br>${rele.map((x) => `${esc(x.eticheta)}: ${esc(x.de_ce)}`).join("<br>")}</div>` : ""}
    ${BLOCATE?.length ? `<details id="g-blocate"><summary>${LACAT} ${BLOCATE.length === 1 ? "O oră blocată rămâne" : `${BLOCATE.length} ore blocate rămân`} pe loc la generare</summary>
      <ul>${BLOCATE.map((b) => `<li>${esc(nume(b.activitate_id))}: ${esc(locBlocat(b))} <button data-debloc="${b.activitate_id}"${seGenereaza ? " disabled" : ""}>Deblochează</button></li>`).join("")}</ul></details>` : ""}`;
}
function vGenerare() {
  const cur = ultim || ORAR;
  const curHtml = !cur ? `<p class="muted">Încă nu există un orar publicat. Apasă „Generează”.</p>` : statsHtml(cur) +
    (cur.statistici.probleme_obligatorii.length ? `<div class="note"><b>De rezolvat:</b><br>${cur.statistici.probleme_obligatorii.map(esc).join("<br>")}</div>` : `<p class="ok">Toate regulile obligatorii sunt respectate.</p>`) + (AFIS.alarme ? alerteHtml(cur.rezultat) : "");
  $("vz").innerHTML = `<h2>Generează orarul</h2>
    <p class="muted">Generatorul pornește de la orarul de anul trecut, păstrează tot ce se poate și mută doar ce nu mai merge. Folosește preferințele salvate acum de cadre și evită zilele prea încărcate.</p>
    ${manuale(cur) ? `<div class="note">Orarul are mutări manuale. O generare nouă pornește din nou de la orarul de anul trecut și păstrează doar orele blocate cu lacăt.</div>` : ""}
    ${blocateHtml(cur)}
    <div class="aspect"><label><input type="checkbox" role="switch" id="g-pline"${zilePline ? " checked" : ""}${seGenereaza ? " disabled" : ""}><span><b>Evită și zilele de 8 ore</b><br><span class="muted">Zilele grele se împart pe mai multe zile. În schimb, studenții pot avea mai puține zile libere și se mută câteva ore în plus. Se aplică la următoarea generare.</span></span></label></div>
    <div class="row"><button class="pri" id="g-run"${sePublica || seGenereaza ? " disabled" : ""}>${seGenereaza ? `<span class="spin"></span> Se generează…` : "Generează din nou"}</button>
      <button id="g-pub" ${ultim && !sePublica && !seGenereaza ? "" : "disabled"}>Publică acest orar</button>
      <span id="g-st" class="muted" role="status">${ultim ? "Ciornă încă nepublicată." : ORAR ? `Orarul publicat: generat ${esc(ORAR.generat_la)}.` : ""}</span></div>
    ${curHtml}`;
  document.querySelectorAll("[data-debloc]").forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    let m = "Ora a fost deblocată."; try { BLOCATE = await deblocheazaOra(+b.dataset.debloc); } catch (err) { m = "Nu s-a salvat: " + err.message; }
    if (!user || tab !== "gen" || seGenereaza) return;
    vGenerare(); $("g-st").textContent = m; if ($("g-blocate")) $("g-blocate").open = true;
  }));
  leagaAspect($("vz"), () => { vGenerare(); $("vz").querySelector("[data-aspect]")?.focus({ preventScroll: true }); });
  $("g-pline").onchange = (e) => { zilePline = e.target.checked; try { localStorage.setItem("zile-pline", zilePline ? "1" : "0"); } catch {} };
  $("g-run").onclick = async () => {
    const b = $("g-run"), st = $("g-st"); b.disabled = $("g-pub").disabled = $("g-pline").disabled = true; b.innerHTML = `<span class="spin"></span> Se generează…`;
    seGenereaza = true;
    const gata = (text) => { seGenereaza = false; if (tab !== "gen" || !$("g-run")) return; st.textContent = text; b.disabled = $("g-pline").disabled = false; b.textContent = "Generează din nou"; $("g-pub") && ($("g-pub").disabled = !ultim); };
    try {
      const r = await incarca(); // preferințele pot fi salvate între timp de pe alte calculatoare
      if (!r.cont) throw new Error("Sesiunea a expirat. Ieși și intră din nou în cont.");
      D = r.date; PREF_LA = r.prefActualizate; TERMEN = r.termen; puneSem(r.semestru); BLOCATE = r.blocate; indexeaza();
    } catch (err) { return gata(err.message); }
    const w = new Worker(`worker.js?v=${window.VERSIUNE}`, { type: "module" });
    w.onmessage = (e) => { w.terminate(); seGenereaza = false; if (!user) return; ultim = e.data; pasi = []; refa = []; if (tab === "gen") vGenerare(); else if (tab === "acasa") vAcasa(); else if (tab === "orar" && !vazut) vAdminOrar(); };
    w.onerror = (e) => { w.terminate(); gata("Eroare la generare: " + e.message); };
    w.postMessage({ ...D, blocate: BLOCATE || [], evita_zile_pline: zilePline });
  };
  $("g-pub").onclick = async () => {
    $("g-pub").disabled = $("g-run").disabled = true; $("g-st").textContent = "Se publică…";
    const eroare = await publicaCiorna();
    if (!user || tab !== "gen") return;
    vGenerare();
    $("g-st").textContent = eroare ? "Nu s-a publicat: " + eroare : "Publicat. Profesorii și studenții văd acum acest orar.";
  };
}

// ------------------------------------------------------------------ admin: modificări
function vModificari() {
  const O = ultim || ORAR, l = O.rezultat.filter((r) => r.stare !== "neschimbată");
  const f = (a) => (a ? `${ZILE[a.zi - 1]} ${ORE[a.slot - 1]}, ${a.sala}${a.saptamani !== "toate" ? ", săpt. " + a.saptamani : ""}` : "—");
  $("vz").innerHTML = `<h2>Ce s-a schimbat față de anul trecut</h2><p class="muted">${procent(l.length, O.rezultat.length)} din ore (${l.length} din ${O.rezultat.length})${ultim ? ", în ciorna nepublicată" : ""}.</p>
    <div class="scroll"><table class="stack"><thead><tr><th>Schimbare</th><th>Activitate</th><th>Cadru</th><th>Anul trecut</th><th>Acum</th><th>De ce</th></tr></thead><tbody>
    ${l.map((r) => `<tr><td>${esc(STARE[r.stare] || r.stare)}</td><td>${esc(r.disciplina)} (${esc(r.tip)}) – ${esc(r.formatie)}</td><td>${esc(r.cadru)}</td><td>${esc(f(r.anterior))}</td><td>${esc(f(r.zi ? r : null))}</td><td>${esc(r.motiv)}</td></tr>`).join("")}
    </tbody></table></div>`;
}

// ------------------------------------------------------------------ acasă: ce contează acum, pentru fiecare rol
const mergiLa = (t) => { tab = t; deseneaza(); scrollTo(0, 0); };
const cateZile = (t) => Math.round((dinIso(t) - dinIso(isoLocal(new Date()))) / 86400000);
const pesteZile = (n) => (n === 0 ? "azi" : n === 1 ? "mâine" : `peste ${n}${n % 100 >= 20 || n % 100 === 0 ? " de" : ""} zile`);
const ziLunga = (t) => dinIso(t).toLocaleDateString("ro-RO", { weekday: "long", day: "numeric", month: "long" });
const cateOre = (n) => (n === 1 ? "o oră" : `${n}${n % 100 >= 20 || (n && n % 100 === 0) ? " de" : ""} ore`);
const mare = (s) => s[0].toUpperCase() + s.slice(1);
// Prima zi, de azi înainte, în care se mai ține ceva din listă: { t, ore }. Azi nu se mai pun la socoteală orele terminate.
function ziuaUrmatoare(lista) {
  const acum = new Date();
  for (let i = 0; i < 400; i++) {
    const d = new Date(acum.getFullYear(), acum.getMonth(), acum.getDate() + i, 12), z = d.getDay(), t = isoLocal(d);
    if (z < 1 || z > 5 || liberaLa(t)) continue;
    const par = paritateLa(t); if (!par) continue;
    const ore = lista.filter((r) => r.zi === z && (par === "toate" || r.saptamani === "toate" || r.saptamani === par) && (i || 8 + 2 * r.slot > acum.getHours())).sort((a, b) => a.slot - b.slot || a.sala.localeCompare(b.sala));
    if (ore.length) return { t, ore, par };
  }
  return null;
}
const semSapt = (r, par) => (par === "toate" && r.saptamani !== "toate" ? ` <span class="tag par">${r.saptamani === "impare" ? "impar" : "par"}</span>` : "");
function antetAcasa(extra = "") {
  const w = saptamanaCurenta(SEM), azi = isoLocal(new Date());
  const sem = !w ? "" : w.fel === "curs" ? `Săptămâna ${w.nr} din ${SEM.saptamani}, ${w.paritate === "impare" ? "impară" : "pară"}.` : w.fel === "vacanta" ? "Săptămână de vacanță."
    : w.fel === "inainte" ? `Semestrul începe ${ziLunga(SEM.inceput)}, ${pesteZile(cateZile(SEM.inceput))}.` : "Semestrul s-a încheiat.";
  return `<h2>${mare(ziLunga(azi))}</h2>${sem || extra ? `<p class="muted" id="a-sem">${[esc(perioadaAzi(azi)), sem, extra].filter(Boolean).join(" ")}</p>` : ""}`;
}

function vAcasa() {
  if (user.rol === "admin") return vAcasaAdmin();
  const prof = user.rol === "profesor", l = ORAR ? oreleMele() : [], u = ziuaUrmatoare(l), w = saptamanaCurenta(SEM);
  const loc = (r) => [prof ? r.formatie : r.cadru, D.cladiri?.find((c) => c.id === D.sali.find((s) => s.cod === r.sala)?.cladire_id)?.nume || r.cladire].filter(Boolean).map(esc).join("<br>");
  let urmeaza;
  if (!ORAR) urmeaza = `<section class="urmeaza"><h3>Orarul nu este încă publicat</h3><p>Va apărea aici imediat ce îl publică administratorul.</p></section>`;
  else if (!u) urmeaza = `<section class="urmeaza"><h3>${l.length ? "Nu mai sunt ore în acest semestru" : "Nu ai ore în orarul publicat"}</h3></section>`;
  else {
    const n = cateZile(u.t), prima = u.ore[0], acum = !n && new Date().getHours() >= 6 + 2 * prima.slot, odata = u.ore.filter((r) => r.slot === prima.slot);
    const cand = acum ? `Acum, până la ora ${8 + 2 * prima.slot}` : `${n === 0 ? "Urmează azi" : n === 1 ? "Urmează mâine" : w?.fel === "inainte" ? `Prima oră din semestru, ${ziLunga(u.t)}` : `Urmează ${ziLunga(u.t)}`}, ${ORE[prima.slot - 1]}`;
    const rest = u.ore.filter((r) => r.slot !== prima.slot);
    urmeaza = `<section class="urmeaza"><p class="cand">${cand}</p>${odata.map((r) => `<div class="ora1"><h3>${esc(r.disciplina)}</h3><p>${TIP[r.tip]}${semSapt(r, u.par)}<br>${loc(r)}</p><b class="sala"><span>sala</span> ${esc(r.sala)}</b></div>`).join("")}
      ${rest.length ? `<ul class="rest" aria-label="Restul zilei">${rest.map((r) => `<li><span>${ORE[r.slot - 1]}</span><b>${esc(r.disciplina)} (${r.tip})${semSapt(r, u.par)}</b><span>sala ${esc(r.sala)}</span></li>`).join("")}</ul>` : `<p class="rest">${n === 0 ? "Apoi nu mai ai ore azi." : odata.length > 1 ? "Altceva nu mai ai în acea zi." : "Este singura oră din acea zi."}</p>`}</section>`;
  }
  const medie = l.reduce((s, r) => s + (r.saptamani === "toate" ? 2 : 1), 0);
  // în fiecare interval: sus săptămânile impare, jos cele pare, ca în orar
  const cel = (z, s, p) => { const r = l.find((q) => q.zi === z && q.slot === s && (q.saptamani === "toate" || q.saptamani === p)); return `<i class="${r ? "plin " + r.tip : ""}"></i>`; };
  const zile = ZILE.map((nume, i) => {
    const o = l.filter((r) => r.zi === i + 1), s = o.map((r) => r.slot);
    return `<li><b>${nume}</b><span class="banda" aria-hidden="true">${ORE.map((_, k) => `<span>${cel(i + 1, k + 1, "impare")}${cel(i + 1, k + 1, "pare")}</span>`).join("")}</span><span class="cat">${o.length ? `${ORE[Math.min(...s) - 1].split("–")[0]}–${ORE[Math.max(...s) - 1].split("–")[1]}` : "liber"}</span></li>`;
  }).join("");
  const sapt = ORAR && l.length ? `<section><div class="cap"><h3>Săptămâna pe scurt</h3><button data-mergi="orarmeu">Vezi orarul</button></div>
    <ul class="zile">${zile}</ul><p class="muted mic-leg">${nrAct(l)}, ${cateOre(medie)} pe săptămână, în medie.${l.some((r) => r.saptamani !== "toate") ? " Jumătatea de sus arată săptămânile impare, cea de jos pe cele pare." : ""}</p></section>` : "";
  $("vz").innerHTML = `${antetAcasa()}<div class="acasa-2">${urmeaza}<div class="col">${prof ? prefAcasa() : ""}${sapt}</div></div>`;
  legaAcasa();
}
function prefAcasa() {
  const m = Object.values(prefDe(user.id)), n = (c) => m.filter((x) => x === c).length, inchis = TERMEN && !TERMEN.deschis;
  const nr = [["verde", "Prefer"], ["portocaliu", "Mai degrabă nu"], ["rosu", "Indisponibil"]].map(([c, t]) => `<span><span class="sw ${c}"></span>${t}: <b>${n(c)}</b></span>`).join("");
  return `<section id="a-pref"><div class="cap"><h3>Preferințele mele</h3><button data-mergi="mypref">${inchis ? "Vezi" : m.length ? "Modifică" : "Completează"}</button></div>
    ${m.length ? `<div class="culori">${nr}</div>` : `<p>Nu ai marcat încă niciun interval.</p>`}
    ${TERMEN?.termen ? `<p class="muted">${inchis ? "Termenul a trecut" : "Termen-limită"}: ${esc(termenText(TERMEN.termen))}.</p>` : ""}${ciorna?.mod ? `<p class="lipsa">Ai modificări nesalvate.</p>` : ""}</section>`;
}
function legaAcasa() {
  document.querySelectorAll("[data-mergi]").forEach((b) => (b.onclick = () => { if (b.dataset.lipsa) doarLipsa = true; if (b.dataset.zi) ziAleasa = b.dataset.zi; if (b.dataset.mergi === "orar") { vazut = null; doua = null; } mergiLa(b.dataset.mergi); }));
}

// [număr, text, fila care se deschide, atribute] – doar ce cere o acțiune, în ordinea importanței
function deRezolvat(publicatLa) {
  const out = [], are = new Set(D.preferinte_cadre.map((p) => p.cadru_id)), cate = (n, unu, multe) => (n === 1 ? unu : multe);
  if (!ORAR && !ultim) out.push(["!", "Nu există încă un orar publicat", "gen"]);
  if (ultim) out.push(["!", "Ai o ciornă nepublicată", "orar"]);
  if (ORAR) {
    const rele = ORAR.statistici.probleme_obligatorii.length;
    if (rele) out.push([rele, cate(rele, "regulă obligatorie încălcată", "reguli obligatorii încălcate"), "gen"]);
    const rosii = new Set(D.preferinte_cadre.filter((p) => p.culoare === "rosu").map((p) => p.cadru_id + "/" + p.interval_id));
    const peRosu = ORAR.rezultat.filter((r) => r.zi && rosii.has(r.cadru_id + "/" + r.interval_id)).length;
    if (peRosu) out.push([peRosu, cate(peRosu, "oră publicată într-un interval indisponibil", "ore publicate în intervale indisponibile"), "gen"]);
    const nepl = ORAR.rezultat.filter((r) => !r.zi).length;
    if (nepl) out.push([nepl, cate(nepl, "activitate fără loc în orar", "activități fără loc în orar"), "gen"]);
  }
  if (ORAR) {
    const puse = new Set(ORAR.rezultat.map((r) => r.activitate_id)), noi = D.activitati.filter((a) => !puse.has(a.id)).length;
    if (noi) out.push([noi, cate(noi, "activitate nouă, care nu este încă în orar", "activități noi, care nu sunt încă în orar"), "gen"]);
  }
  const lipsa = D.cadre_didactice.filter((c) => !PREF_LA[c.id] && !are.has(c.id)).length;
  if (lipsa) out.push([lipsa, cate(lipsa, "cadru didactic nu și-a completat preferințele", "cadre didactice nu și-au completat preferințele"), "pref", ' data-lipsa="1"']);
  const dupa = publicatLa ? Object.values(PREF_LA).filter((p) => p.iso > publicatLa).length : 0;
  if (dupa) out.push([dupa, cate(dupa, "cadru didactic și-a schimbat preferințele după publicare", "cadre didactice și-au schimbat preferințele după publicare"), "pref"]);
  if (!SEM?.inceput) out.push(["!", "Lipsesc datele semestrului", BRUT?.structura ? "an" : "set"]);
  if (ORAR && AFIS.alarme) { const n = zileIncarcate(ORAR.rezultat, D).length; if (n) out.push([n, cate(n, "zi prea încărcată", "zile prea încărcate"), "gen"]); }
  return out;
}
const rezolvatHtml = (l) => (l.length ? `<ul class="lucruri">${l.map(([n, t, f, x = ""]) => `<li><button data-mergi="${f}"${x}><b>${n}</b><span>${t}</span>${pic("jos")}</button></li>`).join("")}</ul>` : `<p class="ok">Totul este în regulă. Nu ai nimic de rezolvat.</p>`);

async function vAcasaAdmin() {
  const R = ORAR ? ORAR.rezultat.filter((r) => r.zi) : [], u = ziuaUrmatoare(R), sali = D.sali.filter((s) => s.activa !== 0 && s.activa !== false).length;
  let program = "";
  if (u) {
    const n = cateZile(u.t), z = dinIso(u.t).getDay(), toata = R.filter((r) => r.zi === z && (u.par === "toate" || r.saptamani === "toate" || r.saptamani === u.par));
    const pe = ORE.map((_, i) => new Set(toata.filter((r) => r.slot === i + 1).map((r) => r.sala)).size), slotAcum = n ? 0 : Math.floor((new Date().getHours() - 8) / 2) + 1;
    program = `<section id="a-zi"><div class="cap"><h3>${n === 0 ? "Astăzi" : n === 1 ? "Mâine" : `Următoarea zi cu ore: ${ziLunga(u.t)}`}</h3><button data-mergi="zi" data-zi="${u.t}">Vezi programul</button></div>
      <p class="muted">${nrAct(toata)}. Cât la sută din săli sunt ocupate:</p>
      <div class="ocup">${ORE.map((o, i) => `<div${i + 1 === slotAcum ? ' class="acum"' : ""}><span>${o}</span><span class="pista"><i style="width:${Math.min(100, (100 * pe[i]) / sali)}%"></i></span><b>${Math.round((100 * pe[i]) / sali)}%</b></div>`).join("")}</div></section>`;
  }
  const termen = TERMEN?.termen ? (TERMEN.deschis ? `Preferințele se pot completa până ${termenText(TERMEN.termen)}.` : "Termenul pentru preferințe a trecut.") : "";
  $("vz").innerHTML = `${antetAcasa(esc(termen))}
    <div class="acasa-2"><section id="a-rez"><div class="cap"><h3>De rezolvat</h3></div><div id="a-lista">${rezolvatHtml(deRezolvat())}</div></section>${program}</div>
    ${ORAR ? `<div class="cap"><h3>Orarul publicat</h3><button data-mergi="gen">Vezi toate cifrele</button></div><p class="muted" id="a-pub"></p>${comutAnterior()}${cifre(ORAR, true)}` : ""}
    <section id="a-jur" hidden><div class="cap"><h3>Ultimele modificări</h3><button data-mergi="jur">Vezi jurnalul</button></div><ul class="ultimele"></ul></section>`;
  legaAcasa(); leagaAspect($("vz"), () => { vAcasaAdmin(); $("vz").querySelector("[data-aspect]")?.focus({ preventScroll: true }); });
  const loc = $("a-jur"), cere = (p) => p.catch(() => null); // fără internet, restul paginii rămâne bun
  const [v, j] = await Promise.all([cere(versiuni()), cere(citesteJurnalul(null, null))]);
  if (!loc.isConnected) return;
  const p = v?.find((x) => x.stare === "publicat");
  if (p) { if ($("a-pub")) $("a-pub").textContent = `Publicat ultima dată: ${dataOra(p.publicat_la)}.`; $("a-lista").innerHTML = rezolvatHtml(deRezolvat(p.publicat_la)); legaAcasa(); }
  if (j?.length) { loc.hidden = false; loc.querySelector("ul").innerHTML = j.slice(0, 5).map((x) => `<li><span class="muted">${esc(dataOra(x.la))}</span><span><b>${esc(FEL_JURNAL[x.actiune] || x.actiune)}</b> ${esc(x.descriere)}</span><span class="muted">${esc(x.autor)}</span></li>`).join(""); }
}
// pagina deschisă se împrospătează singură când se schimbă ora
let oraAcasa = new Date().getHours();
setInterval(() => { const h = new Date().getHours(); if (h === oraAcasa) return; oraAcasa = h; if (user && tab === "acasa" && !document.querySelector("dialog[open]")) vAcasa(); }, 30000);

// ------------------------------------------------------------------ admin: programul unei zile, și pentru ecranul din hol
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dinIso = (t) => new Date(t + "T12:00");
let ziAleasa = null; // null = azi
// Ce săptămână este la data aleasă: "impare" | "pare" | "toate" (semestrul nu e completat) | null (nu se țin ore)
const paritateLa = (t) => { const w = saptamanaCurenta(SEM, dinIso(t)); return !w ? "toate" : w.fel === "curs" ? w.paritate : null; };
const liberaLa = (t) => eLibera(SEM, t) && !["inainte", "dupa"].includes(saptamanaCurenta(SEM, dinIso(t)).fel);
const numeLiber = (t) => perioadeLa(SEM.libere || [], t)[0]?.denumire || "Vacanță";
function vZi() {
  const acum = new Date(), t = ziAleasa || isoLocal(acum), d = dinIso(t), z = d.getDay(), par = paritateLa(t), w = saptamanaCurenta(SEM, d);
  const seTin = z >= 1 && z <= 5 && par && !liberaLa(t), l = seTin && ORAR ? ORAR.rezultat.filter((r) => r.zi === z && (par === "toate" || r.saptamani === "toate" || r.saptamani === par)) : [];
  const slotAcum = t === isoLocal(acum) ? Math.floor((acum.getHours() - 8) / 2) + 1 : 0;
  const titlu = d.toLocaleDateString("ro-RO", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const motiv = !seTin ? (z === 0 || z === 6 ? "În weekend nu sunt ore." : liberaLa(t) || w?.fel === "vacanta" ? `${numeLiber(t)}: nu se țin ore.` : w?.fel === "inainte" ? "Semestrul nu a început." : "Semestrul s-a încheiat.") : "Nu sunt ore în această zi.";
  const corp = `<h2>${titlu[0].toUpperCase() + titlu.slice(1)}</h2>${w?.fel === "curs" ? `<p class="muted">Săptămâna ${w.nr}, ${w.paritate === "impare" ? "impară" : "pară"}</p>` : ""}
    ${l.length ? ORE.map((o, i) => [o, l.filter((r) => r.slot === i + 1).sort((a, b) => a.sala.localeCompare(b.sala)), i + 1]).filter((x) => x[1].length).map(([o, a, sl]) => `<section class="z-int${sl === slotAcum ? " acum" : ""}${slotAcum && sl < slotAcum ? " trecut" : ""}"><h3>${o}${sl === slotAcum ? " · acum" : ""}</h3>
      <table class="stack"><thead><tr><th>Sala</th><th>Disciplina</th><th>Formația</th><th>Cadru didactic</th></tr></thead><tbody>${a.map((r) => `<tr><td><b>${esc(r.sala)}</b></td><td>${esc(r.disciplina)} (${esc(r.tip)})${par === "toate" && r.saptamani !== "toate" ? ` <span class="tag par">${r.saptamani === "impare" ? "impar" : "par"}</span>` : ""}</td><td>${esc(r.formatie)}</td><td>${esc(r.cadru)}</td></tr>`).join("")}</tbody></table></section>`).join("") : `<div class="note">${esc(motiv)}</div>`}`;
  $("vz").innerHTML = `<div class="row filtre z-sus"><label class="filtru"><span>Data</span><input type="date" id="z-data" value="${t}"></label><button id="z-inainte" aria-label="Ziua dinainte">‹</button><button id="z-dupa" aria-label="Ziua următoare">›</button><button id="z-azi">Azi</button><button id="z-print">Printează</button></div>
    ${SEM?.inceput || publicZi ? "" : `<div class="note">Completează datele semestrului în ${BRUT?.structura ? "Structura anului" : "Setări"} ca să apară doar orele din săptămâna pară sau impară.</div>`}<div id="z-ecran">${corp}</div>`;
  const mergi = (x) => { ziAleasa = x; vZi(); };
  $("z-data").onchange = (e) => mergi(e.target.value || null);
  const pas = (n) => { const x = dinIso(t); do x.setDate(x.getDate() + n); while (x.getDay() === 0 || x.getDay() === 6); mergi(isoLocal(x)); };
  $("z-inainte").onclick = () => pas(-1); $("z-dupa").onclick = () => pas(1); $("z-azi").onclick = () => mergi(null);
  $("z-print").onclick = () => window.print();
}
// pe ecranul din hol pagina rămâne deschisă: orarul publicat se recitește la 10 minute, iar intervalul curent se mută singur
let citit = 0;
setInterval(async () => {
  if (tab !== "zi" || !publicZi || ziAleasa) return;
  if (++citit % 10 === 0) {
    try {
      const x = await programPublic();
      if (!x) return paginaZi(); // între timp a fost oprit
      ORAR = { rezultat: x.rezultat }; puneSem(x.semestru);
    } catch { /* fără internet: rămâne ce era */ }
  }
  vZi();
}, 60000);

// ------------------------------------------------------------------ admin: săli libere și încărcare
// treptele hărții: [sub cât la sută, clasa]; procentul scris în celulă spune același lucru fără culoare
const TREPTE = [[20, "h1"], [40, "h2"], [60, "h3"], [80, "h4"], [101, "h5"]];
const hartaHtml = (h, titlu, id) => `<div><h3>${titlu}</h3><table class="harta" id="h-${id}"><thead><tr><th></th>${ZILE.map((z) => `<th>${z.slice(0, 2)}</th>`).join("")}</tr></thead><tbody>${ORE.map((o, s) => `<tr><th>${o}</th>${ZILE.map((_, z) => { const c = h[z * 6 + s]; return `<td class="${TREPTE.find(([p]) => c.procent < p)[1]}" title="${ZILE[z]} ${o}: ${nr(c.ocupate)} din ${c.total}">${c.procent}%</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
let avarie = null; // { sala, data }
function avarieHtml(O) {
  avarie ||= { sala: "", data: isoLocal(new Date()) };
  const d = dinIso(avarie.data), z = d.getDay(), par = paritateLa(avarie.data), lucru = z >= 1 && z <= 5 && par && !liberaLa(avarie.data);
  const l = avarie.sala && lucru ? saliInlocuitoare(O.rezultat, D, avarie.sala, z, par) : [];
  return `<h2 class="sect">O sală nu poate fi folosită</h2><p class="muted">Alege sala și ziua. Vezi orele afectate și sălile potrivite, libere atunci (tip, locuri și dotări).</p>
    <div class="row filtre">${select("a-sala", "Sala", "Alege sala", D.sali.map((s) => [s.cod, s.cod]), avarie.sala)}<label class="filtru"><span>Data</span><input type="date" id="a-data" value="${avarie.data}"></label>${l.length ? `<button id="a-copy">Copiază lista</button>` : ""}<span id="a-st" class="muted" role="status"></span></div>
    ${!avarie.sala ? "" : !l.length ? `<div class="note" id="a-gol">${lucru ? `Nicio oră afectată în sala ${esc(avarie.sala)}.` : "În ziua aleasă nu se țin ore."}</div>`
      : `<div class="scroll"><table class="stack" id="a-tab"><thead><tr><th>Interval</th><th>Activitate</th><th>Formația</th><th>Cadru</th><th>Studenți</th><th>Săli libere potrivite</th></tr></thead><tbody>${l.map(({ r, libere }) => `<tr><td>${ORE[r.slot - 1]}${par === "toate" && r.saptamani !== "toate" ? ` (${r.saptamani})` : ""}</td><td>${esc(r.disciplina)} (${esc(r.tip)})</td><td>${esc(r.formatie)}</td><td>${esc(r.cadru)}</td><td>${r.nr_studenti}</td><td>${libere.length ? libere.slice(0, 4).map((s) => `<b>${esc(s.cod)}</b> (${s.capacitate} loc.)`).join(", ") + (libere.length > 4 ? ` +${libere.length - 4}` : "") : `<span class="lipsa">niciuna</span>`}</td></tr>`).join("")}</tbody></table></div>
      <p class="muted">Este doar o listă de sugestii; orarul nu se schimbă.</p>`}`;
}
function legaAvarie(O) {
  const redes = (id) => { const y = scrollY; vSali(); scrollTo(0, y); $(id).focus({ preventScroll: true }); };
  $("a-sala").onchange = (e) => { avarie.sala = e.target.value; redes("a-sala"); };
  $("a-data").onchange = (e) => { if (e.target.value) { avarie.data = e.target.value; redes("a-data"); } };
  if ($("a-copy")) $("a-copy").onclick = async () => {
    const d = dinIso(avarie.data), l = saliInlocuitoare(O.rezultat, D, avarie.sala, d.getDay(), paritateLa(avarie.data));
    const text = `Sala ${avarie.sala} nu poate fi folosită ${d.toLocaleDateString("ro-RO", { weekday: "long", day: "numeric", month: "long" })}.\n` + l.map(({ r, libere }) => `${ORE[r.slot - 1]}: ${r.disciplina} (${r.tip}), ${r.formatie}, ${r.cadru} → ${libere.length ? "sala " + libere[0].cod : "fără sală potrivită liberă"}`).join("\n");
    try { await navigator.clipboard.writeText(text); $("a-st").textContent = "Lista a fost copiată."; } catch { $("a-st").textContent = "Browserul nu a permis copierea."; }
  };
}
let cauta = null;
function vSali() {
  const O = ultim || ORAR, acum = new Date(), zi = acum.getDay(), sl = Math.floor((acum.getHours() - 8) / 2);
  cauta ||= { zi: String(zi >= 1 && zi <= 5 ? zi : 1), slot: String(sl >= 0 && sl < 6 ? sl + 1 : 1), sapt: "", locuri: "", tip: "", dotare: "", cladire: "" };
  const c = cauta, l = saliLibere(O.rezultat, D, { interval_id: (+c.zi - 1) * 6 + +c.slot, saptamani: c.sapt || "toate", locuri: +c.locuri || 0, tip: c.tip, dotare: c.dotare, cladire: c.cladire });
  const obligatoriu = (id, et, opt, ales) => select(id, et, "", opt, ales).replace('<option value=""></option>', "");
  const corp = (id) => D.cladiri.find((x) => x.id === id).nume;
  $("vz").innerHTML = `<h2>Caută o sală liberă</h2><p class="muted">După ${ultim ? "ciorna nepublicată" : "orarul publicat"}. Sălile inactive nu apar.</p>
    <div class="row filtre">${obligatoriu("s-zi", "Ziua", ZILE.map((z, i) => [i + 1, z]), c.zi)}${obligatoriu("s-slot", "Interval", ORE.map((o, i) => [i + 1, o]), c.slot)}
      ${select("s-sapt", "Săptămâni", "Toate săptămânile", [["impare", "doar impare"], ["pare", "doar pare"]], c.sapt)}
      <label class="filtru"><span>Locuri, cel puțin</span><input id="s-locuri" type="number" min="0" inputmode="numeric" value="${esc(c.locuri)}"></label>
      ${select("s-tip", "Tip", "Orice tip", [...new Set(D.sali.map((s) => s.tip))].sort().map((t) => [t, t]), c.tip)}
      ${select("s-dotare", "Dotare", "Orice dotare", dotariPosibile(D).map((t) => [t, t.replaceAll("_", " ")]), c.dotare)}
      ${select("s-cladire", "Clădire", "Toate clădirile", D.cladiri.map((x) => [x.id, x.nume]), c.cladire)}</div>
    <p id="s-nr" role="status"><b>${l.length === 1 ? "O sală liberă" : l.length ? `${l.length} săli libere` : "Nicio sală liberă"}</b> ${ZILE[c.zi - 1]}, ${ORE[c.slot - 1]}.</p>
    ${l.length ? `<div class="scroll"><table class="stack" id="s-lib"><thead><tr><th>Sala</th><th>Locuri</th><th>Tip</th><th>Dotări</th><th>Clădire</th></tr></thead><tbody>${l.map((s) => `<tr><td><b>${esc(s.cod)}</b></td><td>${s.capacitate}</td><td>${esc(s.tip)}</td><td>${esc((s.dotari || "–").replaceAll(",", ", ").replaceAll("_", " "))}</td><td>${esc(corp(s.cladire_id))}</td></tr>`).join("")}</tbody></table></div>` : ""}
    ${avarieHtml(O)}
    <h2 class="sect">Orele de vârf</h2><p class="muted">Cât la sută din sălile active și din cadrele didactice sunt ocupate în fiecare interval, în medie pe săptămână.</p>
    <div class="harti">${[["sali", "Săli"], ["cadre", "Cadre didactice"]].map(([k, t]) => hartaHtml(harta(O.rezultat, D, k), t, k)).join("")}</div>
    <p class="legenda">${TREPTE.map(([p, c], i) => `<span class="hc ${c}"></span>${i ? `${TREPTE[i - 1][0]}–${p}%` : `sub ${p}%`}`).join(" &nbsp; ").replace("80–101%", "peste 80%")}</p>
    <h2 class="sect">Cât sunt ocupate sălile</h2><p class="muted">Din cele 60 de ore pe săptămână (luni–vineri, 08–20). O activitate o dată la două săptămâni contează pe jumătate.</p>
    <div class="bars" id="s-ocup">${incarcareSali(O.rezultat, D).map((x) => `<div class="br"><span>${esc(x.sala.cod)}${x.sala.activa ? "" : " (inactivă)"} · ${nr(x.ore)} h</span><span class="f" style="width:${x.procent}%"></span><span>${x.procent}%</span></div>`).join("")}</div>
    <h2 class="sect">Orele pe zile ale cadrelor</h2><p class="muted">Media orelor pe săptămână.</p>
    <div class="scroll"><table class="stack" id="s-cadre"><thead><tr><th>Cadru didactic</th>${ZILE.map((z) => `<th>${z}</th>`).join("")}<th>Total</th></tr></thead><tbody>
    ${incarcareCadre(O.rezultat, D).map((x) => `<tr><td>${esc(numeCadru(x.cadru))}</td>${x.zile.map((h) => `<td>${h || "–"}</td>`).join("")}<td><b>${x.total}</b></td></tr>`).join("")}</tbody></table></div>`;
  legaAvarie(O);
  for (const k of ["zi", "slot", "sapt", "locuri", "tip", "dotare", "cladire"]) $("s-" + k).onchange = (e) => { c[k] = e.target.value; const y = scrollY; vSali(); scrollTo(0, y); $("s-" + k).focus({ preventScroll: true }); };
}

// ------------------------------------------------------------------ admin: istoricul versiunilor
let vazut = null; // versiunea veche deschisă în fila Orar: { v, orar }
const dataOra = (iso) => (iso ? new Date(iso).toLocaleString("ro-RO", { dateStyle: "medium", timeStyle: "short" }) : "—");
const vazutHtml = () => `<div class="note ciorna"><b>Vezi o versiune arhivată</b>, publicată ultima dată ${esc(dataOra(vazut.v.publicat_la))}. Nu este orarul actual.
  <div class="row"><button class="pri" id="v-pub">Revino la această versiune</button><button id="v-inchide">Înapoi la orarul actual</button><span id="v-st" class="muted" role="status"></span></div></div>`;
function legaVazut() {
  $("v-inchide").onclick = () => { vazut = null; vAdminOrar(); };
  $("v-pub").onclick = async () => {
    const eroare = await revino(vazut.v.id, $("v-st"));
    if (!user || eroare === null || tab !== "orar") return;
    if (eroare) { $("v-st").textContent = "Nu s-a publicat: " + eroare; return; }
    vAdminOrar();
    $("vz").insertAdjacentHTML("afterbegin", `<p class="ok" role="status">Publicat. Profesorii și studenții văd acum această versiune.</p>`);
  };
}
// Publică din nou o versiune arhivată. Întoarce "" dacă a reușit, mesajul erorii sau null dacă se publică deja altceva.
async function revino(id, st) {
  if (sePublica) return null;
  sePublica = true;
  const butoane = [...document.querySelectorAll("#vz button")].filter((b) => !b.disabled);
  butoane.forEach((b) => (b.disabled = true)); st.textContent = "Se publică…";
  try {
    await republica(id);
    const orar = await versiune(id);
    if (user) { ORAR = orar; vazut = null; refa = []; }
    return "";
  } catch (err) { butoane.forEach((b) => (b.disabled = false)); return err.message; } finally { sePublica = false; }
}

async function vIstoric(mesaj = "") {
  $("vz").innerHTML = `<h2>Istoricul versiunilor</h2><p class="muted">Se încarcă…</p>`;
  const vz = $("vz");
  let l;
  try { l = await versiuni(); } catch (err) { if (vz.isConnected) vz.innerHTML = `<h2>Istoricul versiunilor</h2><div class="note">${esc(err.message)}</div>`; return; }
  if (!vz.isConnected || tab !== "ist") return;
  const st = (v, k, n) => (v.statistici && v.statistici_anterior ? fataDe(v.statistici[k], v.statistici_anterior[k], n) : "—");
  const schimbate = (v) => (v.statistici?.pe_stare ? `${procent(v.statistici.activitati - (v.statistici.pe_stare["neschimbată"] || 0), v.statistici.activitati)} din ore` : "—");
  vz.innerHTML = `<h2>Istoricul versiunilor</h2>
    <p class="muted">Fiecare publicare păstrează o versiune. Poți deschide una veche, o poți compara cu orarul actual sau poți reveni la ea.</p>
    <p id="i-st" class="${mesaj ? "ok" : "muted"}" role="status">${esc(mesaj)}</p>
    ${l.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Publicată</th><th>Cum a fost făcută</th>${AFIS.anterior ? "<th>Schimbate față de anul trecut</th><th>Pauze goale între ore</th><th>Drumuri între clădiri</th>" : ""}<th></th></tr></thead><tbody>
    ${l.map((v) => `<tr data-v="${v.id}"><td>${esc(dataOra(v.publicat_la))}${v.stare === "publicat" ? ` <span class="tag nou">actuală</span>` : ""}</td><td>generat ${esc(v.generat_la)}</td>${AFIS.anterior ? `<td>${schimbate(v)}</td><td>${st(v, "ferestre_semigrupe")}</td><td>${st(v, "schimbari_cladire", "niciunul")}</td>` : ""}
      <td>${v.stare === "publicat" ? "" : `<div class="row"><button data-i="vezi">Deschide</button><button data-i="comp">Compară</button><button data-i="rev">Revino la ea</button></div>`}</td></tr>`).join("")}</tbody></table></div>`
      : `<div class="note">Încă nu există nicio versiune publicată.</div>`}<div id="i-comp"></div>`;
  vz.querySelectorAll("[data-i]").forEach((b) => (b.onclick = async () => {
    const v = l.find((q) => q.id === +b.closest("tr").dataset.v), s = $("i-st");
    s.className = "muted";
    if (b.dataset.i === "rev") {
      const eroare = await revino(v.id, s);
      if (eroare === null || !user || tab !== "ist") return;
      if (eroare) s.textContent = "Nu s-a publicat: " + eroare;
      else vIstoric("Publicat. Profesorii și studenții văd acum versiunea aleasă.");
      return;
    }
    s.textContent = "Se încarcă versiunea…";
    try {
      const orar = await versiune(v.id);
      if (!user || !vz.isConnected || tab !== "ist") return;
      s.textContent = "";
      if (b.dataset.i === "vezi") { vazut = { v, orar }; tab = "orar"; return deseneaza(); }
      $("i-comp").innerHTML = comparatie(orar, v);
      $("i-comp").scrollIntoView({ behavior: "smooth", block: "nearest" });
    } catch (err) { if (vz.isConnected) s.textContent = err.message; }
  }));
}
function comparatie(vechi, v) {
  const acum = new Map((ORAR?.rezultat || []).map((r) => [r.activitate_id, r]));
  const loc = (r) => (r ? undeEste(r) : "nu există");
  const dif = vechi.rezultat.filter((r) => loc(r) !== loc(acum.get(r.activitate_id)));
  return `<h3>Versiunea din ${esc(dataOra(v.publicat_la))} față de orarul actual</h3>${dif.length ? `<p class="muted">${dif.length === 1 ? "O activitate diferă" : `${dif.length} activități diferă`}.</p>
    <div class="scroll"><table class="stack"><thead><tr><th>Activitate</th><th>Cadru</th><th>În versiunea veche</th><th>Acum</th></tr></thead><tbody>
    ${dif.map((r) => `<tr><td>${esc(r.disciplina)} (${esc(r.tip)}) – ${esc(r.formatie)}</td><td>${esc(r.cadru)}</td><td>${esc(loc(r))}</td><td>${esc(loc(acum.get(r.activitate_id)))}</td></tr>`).join("")}</tbody></table></div>`
    : `<p class="muted">Sunt identice: aceleași ore și aceleași săli.</p>`}`;
}

// ------------------------------------------------------------------ admin: datele orarului (pagina este în gestiune.js)
function vDate(mesaj = "") {
  return paginaDate({ D, semestru: SEMESTRU, esc, unde: $("vz"), nomenclatoare, folosiri: folosiriRand, salveaza: salveazaRand, sterge: stergeRand,
    ciorna: () => !!ultim, ocupat: () => sePublica || seGenereaza,
    dupa: async (text) => {
      if (!user) return;
      let plus = "";
      ultim = vazut = doua = avarie = cauta = null; pasi = []; refa = []; // făcute cu datele vechi
      try {
        const r = await incarca();
        if (!user) return;
        if (!r.cont) throw new Error("Sesiunea a expirat. Ieși și intră din nou în cont.");
        D = r.date; ORAR = r.orar; PREF_LA = r.prefActualizate; TERMEN = r.termen; puneSem(r.semestru); BLOCATE = r.blocate; indexeaza(); curataFiltrul();
      } catch (err) { plus = `<div class="note">Datele sunt salvate, dar pagina nu s-a putut reîncărca: ${esc(err.message)} Reîncarcă pagina.</div>`; }
      if (tab === "date") await vDate(text + plus);
    } }, mesaj);
}
// după o ștergere, filtrele din Orar nu pot rămâne pe ceva care nu mai există
function curataFiltrul() {
  const are = (l, id) => !id || l.some((x) => x.id === +id), f = filtru;
  if (!are(D.serii, f.serie) || !are(D.grupe, f.grupa) || !are(D.semigrupe, f.semigrupa)) { f.serie = String(D.serii[0]?.id ?? ""); f.grupa = f.semigrupa = ""; }
  if (!are(D.cadre_didactice, f.cadru)) f.cadru = "";
  if (f.disciplina && !ix.disc.has(f.disciplina)) f.disciplina = "";
  if (!are(D.cladiri, f.cladire)) f.cladire = "";
  if (f.sala && !D.sali.some((x) => x.cod === f.sala)) f.sala = "";
}

// ------------------------------------------------------------------ admin: jurnalul (scris de baza de date, aici doar se citește)
const FEL_JURNAL = { publicare: "Publicare", revenire: "Revenire", blocare: "Blocare", deblocare: "Deblocare", preferinte: "Preferințe", setare: "Setare", date: "Date", stergere: "Ștergere" };
const FILTRE_JURNAL = [["", "Toate"], ["publicare,revenire,stergere", "Orar publicat"], ["blocare,deblocare", "Ore blocate"], ["preferinte", "Preferințe"], ["setare", "Setări"], ["date", "Date"]];
let filtruJurnal = "";
async function vJurnal() {
  $("vz").innerHTML = `<h2>Jurnalul de modificări</h2>
    <p class="muted">Cine a schimbat ceva, când și ce anume. Îl scrie baza de date și nu poate fi modificat din aplicație. Mutările din ciornă apar când publici orarul.</p>
    <div class="row filtre"><label class="filtru"><span>Arată</span><select id="j-fel">${FILTRE_JURNAL.map(([k, v]) => `<option value="${k}"${k === filtruJurnal ? " selected" : ""}>${v}</option>`).join("")}</select></label></div>
    <p class="muted" id="j-st" role="status">Se încarcă…</p>
    <div class="scroll"><table class="stack" id="j-tab" hidden><thead><tr><th>Când</th><th>Cine</th><th>Acțiune</th><th>Ce s-a schimbat</th></tr></thead><tbody></tbody></table></div>
    <button id="j-mai" hidden>Arată mai vechi</button>`;
  const vz = $("j-tab"), fel = filtruJurnal; let ultimul = null;
  $("j-fel").onchange = (e) => { filtruJurnal = e.target.value; vJurnal(); $("j-fel").focus(); };
  const adauga = async () => {
    $("j-mai").disabled = true;
    let l;
    try { l = await citesteJurnalul(ultimul, fel || null); } catch (err) { if (vz.isConnected) { $("j-st").textContent = err.message; $("j-mai").disabled = false; } return; }
    if (!vz.isConnected) return;
    if (!l) { $("j-st").textContent = "Jurnalul nu este încă pornit: rulează în Supabase scriptul 12_ore_blocate_si_jurnal.sql."; return; }
    vz.tBodies[0].insertAdjacentHTML("beforeend", l.map((x) => `<tr><td>${esc(dataOra(x.la))}</td><td>${esc(x.autor)}</td><td>${esc(FEL_JURNAL[x.actiune] || x.actiune)}</td><td>${esc(x.descriere)}${x.ore.length ? `<details><summary>${x.actiune === "date" ? "Vezi ce s-a schimbat" : x.ore.length === 1 ? x.actiune === "setare" ? "Vezi perioada schimbată" : "Vezi ora schimbată" : x.actiune === "setare" ? "Vezi perioadele schimbate" : "Vezi orele schimbate"}</summary><ul>${x.ore.map((o) => `<li><b>${esc(o.activitate)}</b><br>${esc(o.inainte)} → ${esc(o.dupa)}</li>`).join("")}</ul></details>` : ""}</td></tr>`).join(""));
    if (l.length) ultimul = l[l.length - 1].id;
    vz.hidden = !vz.tBodies[0].rows.length; $("j-st").textContent = vz.hidden ? "Nicio modificare notată încă." : "";
    $("j-mai").hidden = l.length < PAGINA_JURNAL; $("j-mai").disabled = false;
  };
  $("j-mai").onclick = adauga;
  await adauga();
}

// ------------------------------------------------------------------ admin: preferințe
const termenText = (iso) => new Date(iso).toLocaleString("ro-RO", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
// valoarea pentru <input type="datetime-local">, în ora calculatorului
const pentruCamp = (iso) => { const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
let doarLipsa = false;
function termenHtml() {
  if (!TERMEN) return `<div class="note">Termenul-limită nu este încă activ: rulează în Supabase scriptul 06_termen_preferinte.sql.</div>`;
  const stare = !TERMEN.termen ? "Calendarul este deschis, fără termen." : TERMEN.deschis
    ? `<b>Deschis</b> până ${esc(termenText(TERMEN.termen))}.` : `<b>Închis</b> din ${esc(termenText(TERMEN.termen))}. Profesorii își văd preferințele, dar nu le mai pot schimba.`;
  return `<div class="note termen"><div id="t-stare">${stare}</div>
    <div class="row"><label class="filtru"><span>Termen-limită pentru profesori</span><input type="datetime-local" id="t-data" value="${TERMEN.termen ? pentruCamp(TERMEN.termen) : ""}"></label>
      <button class="pri" id="t-save">Salvează termenul</button>${TERMEN.termen ? `<button id="t-fara">Fără termen</button>` : ""}<span id="t-st" class="muted" role="status"></span></div></div>`;
}
function vPrefAdmin(mesaj = "") {
  const cnt = (id, c) => D.preferinte_cadre.filter((p) => p.cadru_id === id && p.culoare === c).length;
  const cadre = [...D.cadre_didactice].sort((a, b) => a.nume.localeCompare(b.nume, "ro"));
  const are = new Set(D.preferinte_cadre.map((p) => p.cadru_id)), lipsa = cadre.filter((c) => !PREF_LA[c.id] && !are.has(c.id));
  if (!lipsa.length) doarLipsa = false;
  $("vz").innerHTML = `<h2>Preferințele cadrelor didactice</h2>
    ${termenHtml()}
    <p class="muted">Câte intervale a colorat fiecare. Roșu = indisponibil (generatorul nu pune ore acolo).</p>
    <div class="row"><span><b>${cadre.length - lipsa.length} din ${cadre.length}</b> au completat.</span>${lipsa.length ? `<button id="p-lipsa" aria-pressed="${doarLipsa}">${doarLipsa ? "Arată toate cadrele" : `Arată doar cine n-a completat (${lipsa.length})`}</button>` : ""}</div>
    <div class="scroll"><table class="stack"><thead><tr><th>Cadru didactic</th><th>Verde</th><th>Portocaliu</th><th>Roșu</th><th>Actualizat</th><th></th></tr></thead><tbody>
    ${(doarLipsa ? lipsa : cadre).map((c) => `<tr><td>${esc(numeCadru(c))}</td><td>${cnt(c.id, "verde")}</td><td>${cnt(c.id, "portocaliu")}</td><td>${cnt(c.id, "rosu")}</td><td>${PREF_LA[c.id] ? esc(PREF_LA[c.id].la) : are.has(c.id) ? "date inițiale" : `<b class="lipsa">n-a completat</b>`}</td>
      <td><button data-vezi="${c.id}">Vezi calendarul</button></td></tr>`).join("")}</tbody></table></div><div id="p-cal"></div>`;
  document.querySelectorAll("[data-vezi]").forEach((b) => (b.onclick = () => {
    const c = ix.cadru.get(+b.dataset.vezi);
    $("p-cal").innerHTML = `<h3 style="margin-top:24px">${esc(numeCadru(c))}</h3>${calendarPref(c.id, false)}`;
    $("p-cal").scrollIntoView({ behavior: "smooth" });
  }));
  if ($("p-lipsa")) $("p-lipsa").onclick = () => { doarLipsa = !doarLipsa; vPrefAdmin(); $("p-lipsa").focus(); };
  if (!TERMEN) return;
  $("t-st").textContent = mesaj;
  const pune = async (iso, text) => {
    const butoane = [$("t-save"), $("t-fara")].filter(Boolean); butoane.forEach((b) => (b.disabled = true)); $("t-st").textContent = "Se salvează…";
    try {
      const nou = await seteazaTermen(iso);
      if (!user) return;
      TERMEN = nou;
      if (tab === "pref") vPrefAdmin(text);
    } catch (err) { butoane.forEach((b) => (b.disabled = false)); if ($("t-st")) $("t-st").textContent = "Nu s-a salvat: " + err.message; }
  };
  $("t-save").onclick = () => {
    const v = $("t-data").value;
    if (!v) { $("t-st").textContent = "Alege data și ora."; $("t-data").focus(); return; }
    pune(new Date(v).toISOString(), "Termen salvat.");
  };
  if ($("t-fara")) $("t-fara").onclick = () => pune(null, "Termenul a fost scos.");
}

// ------------------------------------------------------------------ profesor: preferințe
function calendarPref(cadruId, editabil, stare) {
  const m = stare || prefDe(cadruId);
  let h = `<div class="week${editabil ? " edit" : ""}"><div class="h blank"></div>`;
  for (let z = 0; z < 5; z++) h += `<div class="h" style="grid-column:${z + 2};grid-row:1">${ZILE[z]}</div>`;
  for (let s = 0; s < 6; s++) h += `<div class="t" style="grid-column:1;grid-row:${s + 2}">${ORE[s]}</div>`;
  for (let z = 0; z < 5; z++) for (let s = 0; s < 6; s++) {
    const t = z * 6 + s + 1, c = m[t] || "";
    h += `<div class="slot ${c}" data-i="${t}" style="grid-column:${z + 2};grid-row:${s + 2}" ${editabil ? `tabindex="0" role="button" aria-label="${ZILE[z]} ${ORE[s]}: ${CUL[c]}"` : ""}><span class="tm">${ORE[s]}</span>${CUL[c]}</div>`;
  }
  return h + "</div>";
}
const prefDe = (id) => Object.fromEntries(D.preferinte_cadre.filter((p) => p.cadru_id === id).map((p) => [p.interval_id, p.culoare]));
let pensula = "verde", ciorna = null, sablonDeschis = false;
const ORAR_SABLON = [["toată ziua", 0, 5], ["doar dimineața, 08–14", 0, 2], ["doar după-amiaza, 14–20", 3, 5]];
const sablon = { zile: new Set([0, 1, 2, 3, 4]), ore: 0 };
function vPrefProf() {
  if (!ciorna || ciorna.id !== user.id) ciorna = { id: user.id, m: prefDe(user.id), mod: false,
    obs: Object.fromEntries(D.preferinte_cadre.filter((p) => p.cadru_id === user.id).map((p) => [p.interval_id, p])) };
  const n = (c) => Object.values(ciorna.m).filter((x) => x === c).length;
  const numar = `${n("verde")} verzi · ${n("portocaliu")} portocalii · ${n("rosu")} roșii.`;
  if (TERMEN && !TERMEN.deschis) {
    $("vz").innerHTML = `<h2>Preferințele tale</h2>
      <div class="note" role="status"><b>Termenul a trecut</b> (${esc(termenText(TERMEN.termen))}). Îți poți vedea preferințele, dar nu le mai poți schimba. Dacă a apărut ceva important, scrie administratorului orarului.</div>
      ${calendarPref(user.id, false, prefDe(user.id))}
      <p class="muted">${numar} ${PREF_LA[user.id] ? "Ultima salvare: " + esc(PREF_LA[user.id].la) : "Nu ai salvat nimic din aplicație."}</p>`;
    return;
  }
  $("vz").innerHTML = `<h2>Când îți convine să predai?</h2>
    ${TERMEN?.termen ? `<div class="note"><b>Termen-limită:</b> ${esc(termenText(TERMEN.termen))}. După aceea calendarul se blochează.</div>` : ""}
    <details class="sablon" id="sb"${sablonDeschis ? " open" : ""}><summary>Predai doar în anumite zile sau ore? Folosește un șablon</summary>
      <div class="row">${ZILE.map((z, i) => `<label class="bifa"><input type="checkbox" data-zi="${i}"${sablon.zile.has(i) ? " checked" : ""}> ${z}</label>`).join("")}</div>
      <div class="row filtre"><label class="filtru"><span>Interval</span><select id="sb-ore">${ORAR_SABLON.map(([et], i) => `<option value="${i}"${i === sablon.ore ? " selected" : ""}>${et}</option>`).join("")}</select></label><button id="sb-ok">Aplică șablonul</button></div>
      <p class="muted" id="sb-st" role="status">Restul intervalelor devin roșii (indisponibil). Apoi corectează excepțiile și salvează.</p></details>
    <p class="muted">Alege o culoare, apoi apasă pe intervale (sau trage peste ele). Intervalele necolorate sunt neutre.</p>
    <div class="pal" role="group" aria-label="Culoare">${[["verde", "Prefer"], ["portocaliu", "Mai degrabă nu"], ["rosu", "Indisponibil"], ["", "Neutru (șterge)"]].map(([k, v]) =>
      `<button data-p="${k}" aria-pressed="${pensula === k}"><span class="sw ${k}"></span>${v}</button>`).join("")}</div>
    ${calendarPref(user.id, true, ciorna.m)}
    <div class="note">${numar}
      Roșu înseamnă că nu poți deloc (de exemplu, predai la altă instituție); folosește-l doar unde chiar e nevoie, ca orarul să poată fi construit.</div>
    <div class="row"><button class="pri" id="p-save" ${ciorna.mod ? "" : "disabled"}>Salvează preferințele</button>
      <button id="p-undo" ${ciorna.mod ? "" : "disabled"}>Renunță la modificări</button><span id="p-st" class="muted" role="status">${PREF_LA[user.id] ? "Ultima salvare: " + esc(PREF_LA[user.id].la) : ""}</span></div>`;
  document.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => { pensula = b.dataset.p; vPrefProf(); }));
  $("sb").ontoggle = () => { sablonDeschis = $("sb").open; };
  document.querySelectorAll("[data-zi]").forEach((c) => (c.onchange = () => { sablon.zile[c.checked ? "add" : "delete"](+c.dataset.zi); }));
  $("sb-ore").onchange = (e) => { sablon.ore = +e.target.value; };
  $("sb-ok").onclick = () => {
    if (!sablon.zile.size) { $("sb-st").textContent = "Bifează cel puțin o zi."; return; }
    const [, de, pana] = ORAR_SABLON[sablon.ore];
    for (let t = 1; t <= 30; t++) {
      const permis = sablon.zile.has(Math.floor((t - 1) / 6)) && (t - 1) % 6 >= de && (t - 1) % 6 <= pana;
      if (!permis) ciorna.m[t] = "rosu"; else if (ciorna.m[t] === "rosu") delete ciorna.m[t]; // verdele și portocaliul din zilele alese rămân
    }
    ciorna.mod = true; vPrefProf(); $("sb-st").textContent = "Șablon aplicat. Verifică calendarul și apasă „Salvează preferințele”.";
  };
  let jos = false;
  const aplica = (el) => {
    const i = +el.dataset.i;
    if ((ciorna.m[i] || "") === pensula) return;
    if (pensula) ciorna.m[i] = pensula; else delete ciorna.m[i];
    ciorna.mod = true;
    el.className = `slot ${pensula}`; el.lastChild.textContent = CUL[pensula];
    $("p-save").disabled = $("p-undo").disabled = false;
  };
  document.querySelectorAll(".edit .slot").forEach((el) => {
    el.onpointerdown = (e) => { jos = true; el.releasePointerCapture?.(e.pointerId); aplica(el); };
    el.onpointerenter = () => jos && aplica(el);
    el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); aplica(el); } };
  });
  addEventListener("pointerup", () => { if (jos) { jos = false; vPrefProf(); } }, { once: true });
  $("p-save").onclick = async () => {
    const lista = Object.entries(ciorna.m).map(([i, c]) => ({ cadru_id: user.id, interval_id: +i, culoare: c, observatie: ciorna.obs[i]?.culoare === c ? ciorna.obs[i].observatie : null }));
    $("p-save").disabled = $("p-undo").disabled = true; $("p-st").textContent = "Se salvează…";
    const trimisa = ciorna, inainte = JSON.stringify(ciorna.m);
    try {
      const la = await salveazaPreferinte(lista);
      if (!user || ciorna !== trimisa) return;
      D.preferinte_cadre = lista;
      PREF_LA[user.id] = { la };
      ciorna.mod = JSON.stringify(ciorna.m) !== inainte; // a mai colorat ceva cât timp se salva
      if (tab !== "mypref") return;
      vPrefProf();
      $("p-st").textContent = "Salvat. Administratorul le va folosi la următoarea generare.";
    } catch (err) {
      const t = await starePreferinte().catch(() => null); // termenul a trecut cât timp pagina era deschisă?
      if (!user) return;
      if (t && !t.deschis) { TERMEN = t; ciorna = null; if (tab === "mypref") vPrefProf(); return; }
      if (!$("p-save")) return;
      $("p-save").disabled = $("p-undo").disabled = false;
      $("p-st").textContent = "Nu s-a salvat: " + err.message;
    }
  };
  $("p-undo").onclick = () => { ciorna = null; vPrefProf(); };
}

// ------------------------------------------------------------------ profesor / student: orarul meu
function oreleMele() {
  const R = ORAR.rezultat.filter((r) => r.zi);
  if (user.rol === "profesor") return R.filter((r) => r.cadru_id === user.id);
  const s = ix.stud.get(user.id), ins = ix.inscr.get(s.id) || new Set();
  return R.filter((r) => r.semigrupe.includes(s.semigrupa_id) && (r.formatie_tip !== "inscrisi" || ins.has(ix.disc.get(r.disciplina_cod).id)));
}
function vOrarMeu() {
  if (user.rol === "profesor") {
    const ale = oreleMele(), m = materii(ale);
    const arata = (cod) => {
      const l = cod ? ale.filter((r) => r.disciplina_cod === cod) : ale;
      const c = ix.cadru.get(user.id), cel = [numeCadru(c), cod && l[0].disciplina].filter(Boolean).join(", ");
      const ore = l.reduce((s, r) => s + (r.saptamani === "toate" ? 2 : 1), 0);
      $("vz").innerHTML = `<h2>Orarul meu</h2>${m.length > 1 ? `<div class="row filtre">${select("m-disciplina", "Materie", "Toate materiile", m, cod)}</div>` : ""}
        <p class="muted">${nrAct(l)} · ${ore} ore pe săptămână, în medie.</p>${saptamanaHtml()}${l.length ? unelte() + titluPrint(cel) : ""}${grila(l, { formatie: true, cadru: false })}`;
      if (l.length) leagaUnelte(l, { formatie: true, cadru: false }, cel, ["", c.nume, c.prenume, cod].filter(Boolean).join(" "));
      if ($("m-disciplina")) $("m-disciplina").onchange = (e) => { arata(e.target.value); $("m-disciplina").focus(); };
    };
    arata("");
    return;
  }
  const s = ix.stud.get(user.id), ins = ix.inscr.get(s.id) || new Set();
  const l = oreleMele();
  const extra = D.discipline.filter((d) => ins.has(d.id)), cine = `${s.prenume} ${s.nume}, semigrupa ${ix.sg.get(s.semigrupa_id).cod}`;
  $("vz").innerHTML = `<h2>Orarul meu</h2>
    <p class="muted">Semigrupa ${esc(ix.sg.get(s.semigrupa_id).cod)}${extra.length ? " · " + extra.map((d) => `${esc(d.nume)} (${d.tip === "optionala" ? "opțional" : "facultativ"})`).join(", ") : ""}</p>
    ${saptamanaHtml()}${l.length ? unelte(false, SEM?.link_public) + titluPrint(cine) : ""}${grila(l, { formatie: false, cadru: true })}`;
  if (l.length) leagaUnelte(l, { formatie: false, cadru: true }, cine, `${s.nume} ${s.prenume}`);
  if ($("u-link")) $("u-link").onclick = () => fereastraLink(ix.sg.get(s.semigrupa_id).cod);
}

// ------------------------------------------------------------------ pornire
window.PORNITA = true;
document.fonts?.ready.then(() => { semnFila(false); potriveste(); }); // măsurile depind de literele încărcate
try {
  const par = new URLSearchParams(location.search), cod = par.get("grupa"), resetare = await resetareInCurs();
  if (resetare?.gresit) paginaUitat("", "Linkul a expirat sau a fost deja folosit. Cere altul.");
  else if (resetare) paginaParolaNoua(resetare.email);
  else if (cod) await paginaPublica(cod); else if (par.has("cauta")) await paginaCauta(par.get("cauta")); else if (par.has("azi")) await paginaZi(); else if (await esteConectat()) await porneste(); else if (codInCurs()) paginaCod(codInCurs()); else login();
} catch (e) { login(e.message); }
