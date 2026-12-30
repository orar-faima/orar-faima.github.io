import { casete, detalii, triunghiuri } from "./diagonala.js";
import { esteConectat, autentifica, iesire, incarca, salveazaPreferinte, publicaOrar, versiuni, versiune, republica, starePreferinte, seteazaTermen, schimbaParola, seteazaSemestrul, seteazaLinkPublic, orarPublic } from "./date.js";
import { excelVedere, excelComplet, titluOrar } from "./excel.js";
import { saptamanaCurenta, saptamani, descarcaIcs } from "./calendar.js";
import { ADRESA_PUBLICA } from "./config.js";
import { saliLibere, incarcareSali, incarcareCadre, dotariPosibile } from "./sali.js";
import { locuri, muta, esteBisaptamanala } from "./mutare.js";

const ZILE = ["Luni", "Marți", "Miercuri", "Joi", "Vineri"];
const ORE = ["08–10", "10–12", "12–14", "14–16", "16–18", "18–20"];
const TIP = { C: "Curs", S: "Seminar", L: "Laborator", P: "Proiect" };
const CUL = { verde: "Prefer", portocaliu: "Mai degrabă nu", rosu: "Indisponibil", "": "Neutru" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (id) => document.getElementById(id);

let D, ORAR, PREF_LA, TERMEN = null, SEM = null, user = null, tab = null;
const ix = {};

// Datele se citesc abia după autentificare: baza trimite fiecăruia doar ce are voie să vadă.
async function porneste() {
  $("app").innerHTML = `<p class="muted">Se încarcă datele…</p>`;
  const r = await incarca();
  if (!r.cont) {
    await iesire();
    return login("Contul nu este înregistrat în aplicația de orar. Scrieți administratorului.");
  }
  D = r.date; PREF_LA = r.prefActualizate; TERMEN = r.termen; SEM = r.semestru;
  ORAR = r.orar;
  const c = r.cont;
  indexeaza();
  user = c.rol === "admin" ? { rol: "admin" } : c.rol === "profesor" ? { rol: "profesor", id: c.cadru_id }
    : { rol: "student", id: D.studenti[0].nr_matricol };
  ultim = vazut = null; pasi = []; refa = []; ciorna = null; tab = null;
  document.body.classList.remove("acasa");
  deseneaza();
}
async function iesi() {
  await iesire();
  D = ORAR = TERMEN = SEM = user = tab = ultim = vazut = ciorna = null; pasi = []; refa = [];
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
  who.innerHTML = `<span>${esc(nume)}</span><button id="parola">Schimbă parola</button><button id="iesire">Ieșire</button>`;
  $("parola").onclick = fereastraParola;
  $("iesire").onclick = iesi;
  const tabs = user.rol === "admin" ? [["orar", "Orar"], ["gen", "Generare"], ["pref", "Preferințe cadre"], ["mod", "Modificări"], ["sali", "Săli și încărcare"], ["ist", "Istoric"], ["set", "Setări"]]
    : user.rol === "profesor" ? [["mypref", "Preferințele mele"], ["orarmeu", "Orarul meu"]] : [["orarmeu", "Orarul meu"]];
  if (!tabs.some((t) => t[0] === tab)) tab = tabs[0][0];
  $("app").innerHTML = `<div class="tabs" role="tablist">${tabs.map(([k, v]) => `<button role="tab" data-t="${k}" aria-selected="${k === tab}">${v}</button>`).join("")}</div><section id="vz"></section>`;
  document.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => { tab = b.dataset.t; deseneaza(); }));
  if (!ORAR && !((ultim || vazut || tab === "ist") && user.rol === "admin") && tab !== "gen" && tab !== "set" && tab !== "pref" && tab !== "mypref") {
    $("vz").innerHTML = `<h2>Orarul nu este încă publicat</h2><p class="muted">Va apărea aici imediat ce îl publică administratorul.</p>`;
    return;
  }
  ({ orar: vAdminOrar, gen: vGenerare, pref: vPrefAdmin, mod: vModificari, sali: vSali, ist: vIstoric, set: vSetari, mypref: vPrefProf, orarmeu: vOrarMeu })[tab]();
}

// ------------------------------------------------------------------ tema: întâi cea a dispozitivului, apoi ce alege utilizatorul
function tema() {
  const b = $("tema"), inchisa = () => (document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light")) === "dark";
  const scrie = () => { b.textContent = inchisa() ? "Mod luminos" : "Mod întunecat"; };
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
    er.textContent = !v ? "Scrieți parola actuală." : n.length < 8 ? "Parola nouă trebuie să aibă cel puțin 8 caractere." : n !== r2 ? "Cele două parole noi nu sunt la fel." : n === v ? "Parola nouă trebuie să fie diferită de cea veche." : "";
    if (er.textContent) return;
    b.disabled = true;
    try {
      await schimbaParola(v, n);
      if (dlg.isConnected) { $("pw-f").innerHTML = `<h2 id="pw-titlu">Parola a fost schimbată</h2><p>De acum intrați cu parola nouă.</p><button type="button" class="pri" id="pw-x">Închide</button>`; $("pw-x").onclick = () => dlg.close(); $("pw-x").focus(); }
    } catch (err) { er.textContent = err.message; b.disabled = false; }
  };
  dlg.showModal();
}

// o săptămână de exemplu, doar decorativă (înainte de autentificare nu se citește nimic din bază)
const EXEMPLU = ["CSL..", "SC.LC", "L.CSS", "PL.C.", "..L..", "....."];
function miniGrila() {
  return ZILE.map((z) => `<em>${z.slice(0, 2)}</em>`).join("") + EXEMPLU.flatMap((rand) => [...rand]).map((t) => `<i class="${t === "." ? "" : t}"></i>`).join("");
}

function login(eroare = "") {
  $("who").innerHTML = "";
  document.body.classList.add("acasa");
  const exemple = [
    ["Administrator", "admin.orar@example.com"],
    ["Profesor", "sorin.oprea@prof.example.com"],
    ["Student", "miruna.vlad1001@stud.example.com"],
  ];
  $("app").innerHTML = `
  <section class="hero"><div class="wrap hero-in">
    <div class="hero-txt">
      <h1>Orarul facultății, <span>într-un singur loc</span></h1>
      <p>Intrați cu emailul instituțional. Aplicația vă recunoaște și vă deschide pagina potrivită.</p>
      <ul class="roluri">
        <li><b>Studenți</b> își văd orarul grupei, cu opționalele alese.</li>
        <li><b>Cadre didactice</b> își marchează intervalele în calendar și își văd orele.</li>
        <li><b>Administratorul</b> generează, verifică și publică orarul.</li>
      </ul>
      <div class="mini" aria-hidden="true">${miniGrila()}</div>
    </div>
    <form class="card" id="f-login" novalidate>
      <h2>Intrare în cont</h2>
      <label for="l-email">Email</label>
      <input id="l-email" type="email" autocomplete="username" placeholder="emailul instituțional" required>
      <label for="l-parola">Parolă</label>
      <input id="l-parola" type="password" autocomplete="current-password" required>
      <button class="pri" type="submit">Intră</button>
      <p class="err" id="l-err" role="alert">${esc(eroare)}</p>
      <a href="#" id="l-uitat" class="mic">Am uitat parola</a>
    </form>
  </div></section>
  <section class="wrap pasi">
    <h2>Cum se face orarul</h2>
    <ol>
      <li><b>Cadrele didactice își colorează disponibilitatea</b><span>verde = prefer, portocaliu = mai degrabă nu, roșu = indisponibil</span></li>
      <li><b>Generatorul pornește de la orarul de anul trecut</b><span>păstrează ce merge și mută doar ce trebuie, cu cât mai puține ferestre</span></li>
      <li><b>Administratorul verifică și publică</b><span>fiecare își vede imediat orarul, de pe calculator sau telefon</span></li>
    </ol>
  </section>
  <section class="wrap test">
    <h3>Conturi de test</h3>
    <p class="muted">Apăsați pe un cont ca să-i completați emailul. Parola este cea aleasă la crearea contului.</p>
    <div class="row">${exemple.map(([r, e]) => `<button type="button" class="ex" data-e="${esc(e)}"><b>${r}</b> ${esc(e)}</button>`).join("")}</div>
  </section>`;
  document.querySelectorAll(".ex").forEach((b) => (b.onclick = () => { $("l-email").value = b.dataset.e; $("l-parola").focus(); }));
  $("l-uitat").onclick = (e) => { e.preventDefault(); $("l-err").textContent = "Scrieți administratorului orarului, care vă poate da o parolă nouă."; };
  $("f-login").onsubmit = async (e) => {
    e.preventDefault();
    const b = e.submitter || document.querySelector("#f-login button[type=submit]");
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
  const tags = [];
  if (r.saptamani !== "toate") tags.push(`<span class="tag par">${r.saptamani === "impare" ? "impar" : "par"}</span>`);
  if (ce.stare) {
    if (r.stare === "nouă") tags.push(`<span class="tag nou">nou</span>`);
    else if (r.stare.startsWith("mutată")) tags.push(`<span class="tag mut" title="era ${esc(ZILE[r.anterior.zi - 1] + " " + ORE[r.anterior.slot - 1])}">mutat</span>`);
    else if (r.stare === "altă sală") tags.push(`<span class="tag sala" title="era ${esc(r.anterior.sala)}">altă sală</span>`);
  }
  return `<div class="act ${esc(r.tip)}${ce.muta ? " mutabil" : ""}" title="${esc(TIP[r.tip])}${r.saptamani !== "toate" ? `, săptămâni ${r.saptamani}` : ""}${ce.muta ? " – apăsați ca să mutați" : ""}"${ce.muta ? ` data-act="${r.activitate_id}" tabindex="0" role="button"` : ""}><b>${esc(r.disciplina)}</b> (${esc(r.tip)})${tags.join("")}<div class="m">${esc(detalii(r, ce))}</div></div>`;
}
// caseta împărțită pe diagonală: săptămânile impare sus, cele pare jos; n = rânduri de text în fiecare jumătate, pe hârtie
function diaHtml({ sus, jos }, ce, n) {
  const j = (r, cls) => (r ? actHtml(r, ce).replace('class="act ', `class="act ${cls} `).replace("><b>", "><i></i><b>") : `<div class="${cls}"></div>`);
  const cul = (r) => (r ? `var(--${r.tip.toLowerCase()})` : "transparent");
  return `<div class="dia" style="--a:${cul(sus)};--b:${cul(jos)};--n:${n}">${j(sus, "sus")}${j(jos, "jos")}</div>`;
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
  for (const r of lista) if (r.zi) (pe.get(r.interval_id) || pe.set(r.interval_id, []).get(r.interval_id)).push(r);
  for (const [t, l] of pe) pe.set(t, casete(l.sort((a, b) => a.formatie.localeCompare(b.formatie))));
  const { cls, n } = pentruHartie(pe, ce);
  let h = `<div class="week ${cls}${clasaSapt()}"><div class="h blank"></div>`;
  // pe ecran lat: coloane = zile; pe telefon: CSS pune zilele una sub alta
  const cel = (z, s) => {
    const l = pe.get(z * 6 + s + 1) || [];
    return `<div class="slot${l.length ? "" : " gol"}" style="grid-column:${z + 2};grid-row:${s + 2}"><span class="tm">${ORE[s]}</span>${l.map((c) => (c.r ? actHtml(c.r, ce) : diaHtml(c, ce, n.get(c)))).join("")}</div>`;
  };
  for (let z = 0; z < 5; z++) h += `<div class="h" style="grid-column:${z + 2};grid-row:1">${ZILE[z]}</div>`;
  for (let s = 0; s < 6; s++) h += `<div class="t" style="grid-column:1;grid-row:${s + 2}">${ORE[s]}</div>`;
  for (let z = 0; z < 5; z++) for (let s = 0; s < 6; s++) h += cel(z, s);
  const legenda = lista.some((r) => r.zi && r.saptamani !== "toate") ? `<p class="legenda">Caseta tăiată pe diagonală: sus săptămânile impare, jos săptămânile pare.</p>` : "";
  return h + "</div>" + legenda;
}
// pe telefon grid-ul are o singură coloană: așezăm zilele în ordine (antet zi, apoi cele 6 intervale)
const mq = matchMedia("(max-width:760px)");
let sePrinteaza = false; // pe hârtie orarul are mereu zilele pe coloane
function aranjeaza() {
  document.querySelectorAll(".week").forEach((w) => {
    w.querySelectorAll(".h:not(.blank),.slot").forEach((el) => {
      if (!el.dataset.gc) { el.dataset.gc = el.style.gridColumn; el.dataset.gr = el.style.gridRow; }
      if (mq.matches && !sePrinteaza) {
        const z = +el.dataset.gc - 2, r = +el.dataset.gr - 1;
        el.style.gridColumn = "1"; el.style.gridRow = String(z * 7 + r + 1);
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
addEventListener("resize", () => { if (innerWidth !== lat && !sePrinteaza) { lat = innerWidth; potriveste(); } });
mq.addEventListener("change", aranjeaza);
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
const unelte = (complet = false, link = false) => `<div class="row unelte"><button id="u-print">Printează</button><button id="u-xls">Descarcă Excel</button>${complet ? `<button id="u-tot">Excel complet</button>` : ""}${SEM?.inceput && user?.rol !== "admin" ? `<button id="u-ics">Adaugă în calendar</button>` : ""}${link ? `<button id="u-link">Link și QR</button>` : ""}<span id="u-st" class="muted" role="status"></span></div>`;
const titluPrint = (despre) => `<div class="doar-print"><b>${esc(titluOrar(despre))}</b></div>`;
function leagaUnelte(lista, ce, despre, nume, complet = null) {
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
  if ($("u-ics")) $("u-ics").onclick = () => { descarcaIcs(lista, SEM, nume.replaceAll("_", " ")); $("u-st").textContent = "Fișierul a fost descărcat. Deschideți-l ca să adăugați orele în calendar."; };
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
    try { await navigator.clipboard.writeText(url); $("lk-st").textContent = "Link copiat."; } catch { $("lk-url").select(); $("lk-st").textContent = "Apăsați Cmd+C sau Ctrl+C ca să copiați."; }
  };
  dlg.showModal();
}
// pagina deschisă din link (?grupa=...), fără autentificare
async function paginaPublica(cod) {
  $("who").innerHTML = `<button id="intra">Intră în cont</button>`;
  $("intra").onclick = () => { location.href = location.pathname; };
  $("app").innerHTML = `<p class="muted">Se încarcă orarul…</p>`;
  let o;
  try { o = await orarPublic(cod); } catch (err) { $("app").innerHTML = `<h2>Orarul nu s-a putut încărca</h2><p class="muted">${esc(err.message)}</p>`; return; }
  if (!o) { $("app").innerHTML = `<h2>Orarul nu este disponibil</h2><p class="muted">Linkul este greșit sau orarele publice sunt oprite. Dacă aveți cont, intrați ca să vă vedeți orarul.</p>`; return; }
  SEM = o.semestru; document.title = `Orar ${o.cod}`;
  const ce = { formatie: true, cadru: true }, despre = `${o.fel === "grupa" ? "grupa" : "semigrupa"} ${o.cod}`, l = o.rezultat;
  $("app").innerHTML = `<section id="vz" class="public"><h2>Orarul pentru ${esc(despre)}</h2>${saptamanaHtml()}
    ${l.length ? unelte() + titluPrint(despre) + grila(l, ce) : `<div class="note">Nu există încă ore publicate.</div>`}
    <p class="muted">Apar toate opționalele seriei; mergeți doar la cel ales. Disciplinele facultative se văd numai din cont.${o.fel === "grupa" ? " Pentru exportul în calendar, folosiți linkul semigrupei." : ""}</p></section>`;
  if (o.fel === "grupa") $("u-ics")?.remove(); // ar amesteca orele ambelor semigrupe
  if (l.length) leagaUnelte(l, ce, despre, o.cod);
}

// ------------------------------------------------------------------ admin: setări
function vSetari(mesaj = "") {
  if (!SEM) { $("vz").innerHTML = `<h2>Setări</h2><div class="note">Pagina devine activă după ce rulați în Supabase scriptul 08_semestru_si_link_public.sql.</div>`; return; }
  const camp = (id, et, val, tip = "date", plus = "") => `<label class="filtru"><span>${et}</span><input type="${tip}" id="${id}" value="${val ?? ""}" ${plus}></label>`;
  const data = (t) => new Date(t).toLocaleDateString("ro-RO", { day: "numeric", month: "long", timeZone: "UTC" });
  const l = SEM.inceput ? saptamani(SEM) : [];
  $("vz").innerHTML = `<h2>Setări</h2>
    <h3 class="sect">Semestrul</h3><p class="muted">Din aceste date se află dacă săptămâna este pară sau impară și se face exportul în calendar. Prima săptămână este impară. O săptămână întreagă de vacanță nu se numără.</p>
    <div class="row filtre">${camp("e-inceput", "Prima zi (luni)", SEM.inceput)}${camp("e-nr", "Săptămâni de curs", SEM.saptamani, "number", 'min="1" max="30"')}${camp("e-v1", "Vacanță, prima zi", SEM.vacanta_de_la)}${camp("e-v2", "Vacanță, ultima zi", SEM.vacanta_pana_la)}
      <button class="pri" id="e-save">Salvează semestrul</button></div><p id="e-st" class="muted" role="status">${esc(mesaj)}</p>
    ${l.length ? `<details><summary>Vezi săptămânile</summary><ol class="sapt-lista">${l.map((w) => `<li>${data(w.luni)} – ${data(w.luni + 4 * 86400000)}: ${w.nr ? `săptămâna ${w.nr}, ${w.paritate === "impare" ? "impară" : "pară"}` : "vacanță"}</li>`).join("")}</ol></details>` : ""}
    <h3 class="sect">Linkuri publice pe grupă</h3><p class="muted">Când sunt pornite, oricine are linkul unei grupe îi vede orarul publicat, cu disciplinele, sălile și numele cadrelor, fără cont. Nu se văd studenți, preferințe sau motivele modificărilor.</p>
    <div class="note"><b id="e-stare">${SEM.link_public ? "Pornite." : "Oprite."}</b> ${SEM.link_public ? "Găsiți linkul și codul QR în Orar, după ce alegeți o grupă sau o semigrupă." : "Linkurile nu arată nimic."}
      <div class="row"><button id="e-link"${SEM.link_public ? "" : ' class="pri"'}>${SEM.link_public ? "Oprește linkurile" : "Pornește linkurile"}</button><span id="e-st2" class="muted" role="status"></span></div></div>`;
  const pune = async (f, st, text) => {
    const b = [$("e-save"), $("e-link")]; b.forEach((x) => (x.disabled = true)); $(st).textContent = "Se salvează…";
    try { const nou = await f(); if (!user) return; SEM = nou; if (tab === "set") vSetari(text); }
    catch (err) { b.forEach((x) => (x.disabled = false)); if ($(st)) $(st).textContent = "Nu s-a salvat: " + err.message; }
  };
  $("e-save").onclick = () => {
    const [i, v1, v2] = ["e-inceput", "e-v1", "e-v2"].map((k) => $(k).value || null), nr = +$("e-nr").value;
    const gresit = i && new Date(i + "T12:00").getDay() !== 1 ? "Prima zi trebuie să fie o zi de luni." : !(nr >= 1 && nr <= 30) ? "Scrieți între 1 și 30 de săptămâni."
      : !v1 !== !v2 || (v1 && v1 > v2) ? "Vacanța are nevoie de prima și ultima zi, în ordine." : "";
    if (gresit) { $("e-st").textContent = gresit; return; }
    pune(() => seteazaSemestrul({ inceput: i, saptamani: nr, vacanta_de_la: v1, vacanta_pana_la: v2 }), "e-st", "Semestrul a fost salvat.");
  };
  $("e-link").onclick = () => pune(() => seteazaLinkPublic(!SEM.link_public), "e-st2", "");
}

// ------------------------------------------------------------------ admin: orar
// Un filtru gol înseamnă „toate”.
let filtru = { fel: "formatie", serie: "1", grupa: "", semigrupa: "", cadru: "", disciplina: "", cladire: "", sala: "" };
const select = (id, eticheta, toate, optiuni, ales) => `<label class="filtru"><span>${eticheta}</span><select id="${id}">
  <option value="">${toate}</option>${optiuni.map(([k, v]) => `<option value="${esc(k)}"${String(k) === String(ales) ? " selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
const nrAct = (l) => (l.length === 1 ? "o activitate" : `${l.length} activități`);
const materii = (lista) => [...new Map(lista.map((r) => [r.disciplina_cod, `${r.disciplina} (${r.disciplina_cod})`]))].sort((a, b) => a[1].localeCompare(b[1], "ro"));

function vAdminOrar() {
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
    <p class="muted">${lista.length === R.length ? "Orarul integral: " : ""}${nrAct(lista)} · generat ${esc(O.generat_la)} · etichetele arată ce s-a schimbat față de anul trecut. ${vazut ? "" : "Apăsați pe o activitate ca s-o mutați."}</p>
    ${neplasate.length ? `<div class="note"><b>Neplasate:</b> ${neplasate.map((r) => `<button ${vazut ? "disabled" : `data-act="${r.activitate_id}"`}>${esc(r.disciplina)} (${esc(r.tip)}) – ${esc(r.formatie)}</button>`).join(" ")}</div>` : ""}
    ${lista.length ? grila(lista, { ...ce, stare: true, muta: !seGenereaza && !vazut }) : `<div class="note">Nicio activitate pentru filtrele alese.</div>`}`;
  const la = (id, fn) => { if ($(id)) $(id).onchange = (e) => { fn(e.target.value); vAdminOrar(); $(id)?.focus(); }; };
  if (vazut) legaVazut(); else legaCiorna(vAdminOrar);
  if (lista.length) leagaUnelte(lista, ce, despre + starea, nume, () => excelComplet(O, D, "orarul complet" + starea));
  if ($("u-link")) $("u-link").onclick = () => fereastraLink(codLink);
  document.querySelectorAll("#vz [data-act]").forEach((el) => {
    el.onclick = () => fereastraMutare(+el.dataset.act);
    if (el.tagName !== "BUTTON") el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); } };
  });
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
addEventListener("beforeunload", (e) => { if (ultim) e.preventDefault(); });

function ciornaHtml() {
  const inainte = refa.length ? `<button id="c-refa"${sePublica ? " disabled" : ""}>Refă mutarea anulată</button>` : "";
  if (!ultim) return inainte ? `<div class="note ciorna">Mutarea a fost anulată. Vedeți orarul publicat. <div class="row">${inainte}</div></div>` : "";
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
  if (f?.()) { e.preventDefault(); vAdminOrar(); }
});
function legaCiorna(redeseneaza) {
  if ($("c-refa")) $("c-refa").onclick = () => { if (refaMutarea()) redeseneaza(); };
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
  if ($("c-inapoi")) $("c-inapoi").onclick = () => { if (anuleaza()) redeseneaza(); };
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
  const compromisuri = {}; // pe săptămâni: ce s-ar înrăutăți în fiecare interval liber
  const compromis = (L) => (compromisuri[sapt] ||= L.map((l) => {
    if (l.probleme.length || l.interval_id === x.interval_id) return "";
    const s = (l.sali.find((q) => q.cod === x.sala) || l.sali[0]).cod, a = O.statistici, b = muta(O, D, id, { interval_id: l.interval_id, saptamani: sapt, sala: s }).statistici;
    return [l.culoare === "portocaliu" && "portocaliu pentru cadru", b.ferestre_semigrupe > a.ferestre_semigrupe && "mai multe ferestre", b.schimbari_cladire > a.schimbari_cladire && "mai multe schimbări de clădire"].filter(Boolean).join(", ");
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
    let jos = `<p class="muted">Alegeți un interval liber.</p>`, nou = null;
    if (proba) {
      const acelasi = x.interval_id === ales && x.saptamani === sapt && x.sala === sala;
      nou = acelasi ? null : muta(O, D, id, { interval_id: ales, saptamani: sapt, sala });
      const a = O.statistici, b = nou?.statistici, dif = (k, t) => (b[k] !== a[k] ? `<li class="${b[k] > a[k] ? "rau" : "bun"}">${t}: ${a[k]} → ${b[k]}</li>` : "");
      const efect = nou && dif("ferestre_semigrupe", "ferestre la studenți") + dif("schimbari_cladire", "schimbări de clădire într-o zi") + dif("zile_cu_o_activitate", "zile cu o singură activitate") + dif("portocalii", "ore în intervale portocalii") + dif("verzi", "ore în intervale verzi").replace(/class="(rau|bun)"/, (m, c) => `class="${c === "rau" ? "bun" : "rau"}"`);
      jos = `<div class="row filtre"><label class="filtru"><span>Sală</span><select id="mt-sala">${loc.sali.map((s) => `<option${s.cod === sala ? " selected" : ""} value="${esc(s.cod)}">${esc(s.cod)} (${s.capacitate} locuri)</option>`).join("")}</select></label>
        <button class="pri" id="mt-ok" ${nou ? "" : "disabled"}>Mută ${ZILE[Math.floor((ales - 1) / 6)]} ${ORE[(ales - 1) % 6]}</button></div>
        ${nou ? (efect ? `<ul class="efect">${efect}</ul>` : `<p class="muted">Indicatorii orarului rămân la fel.</p>`) : `<p class="muted">Este locul actual. Alegeți altă sală sau alt interval.</p>`}`;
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
    if ($("mt-ok")) $("mt-ok").onclick = () => { if (!nou) return; pasi.push(ultim); refa = []; ultim = nou; dlg.close(); vAdminOrar(); };
  };
  deseneazaDlg();
  dlg.showModal();
}

// ------------------------------------------------------------------ admin: generare
let ultim = null;
function statsHtml(s, a) {
  const rand = (k, v, ant, bun) => `<div class="stat ${bun === undefined ? "" : bun ? "bun" : "rau"}"><div class="v">${v}</div><div class="k">${k}</div>${ant !== undefined ? `<div class="d muted">an trecut: ${ant}</div>` : ""}</div>`;
  const pr = s.probleme_obligatorii.length;
  // activitățile noi nu au cu ce fi comparate
  const vechi = s.activitati - (s.pe_stare["nouă"] || 0), mutate = (s.pe_stare["mutată (altă zi/oră)"] || 0) + (s.pe_stare["neplasată"] || 0);
  return `<div class="stats">
    ${rand("au rămas în aceeași zi, la aceeași oră", vechi ? `${Math.floor((1000 * (vechi - mutate)) / vechi) / 10}%`.replace(".", ",") : "–")}
    ${rand("activități plasate", `${s.plasate}/${s.activitati}`, `${a.plasate}/${a.activitati}`, s.plasate === s.activitati)}
    ${rand("reguli obligatorii încălcate", pr, a.probleme_obligatorii.length, pr === 0)}
    ${rand("ferestre la studenți", s.ferestre_semigrupe, a.ferestre_semigrupe, s.ferestre_semigrupe <= a.ferestre_semigrupe)}
    ${rand("schimbări de clădire într-o zi", s.schimbari_cladire, a.schimbari_cladire, s.schimbari_cladire <= a.schimbari_cladire)}
    ${rand("ore în intervale portocalii", s.portocalii, a.portocalii, s.portocalii <= a.portocalii)}
    ${rand("ore în intervale verzi", s.verzi, a.verzi)}
  </div>
  <h3>Față de orarul de anul trecut</h3>
  <div class="bars">${Object.entries(s.pe_stare).sort((x, y) => y[1] - x[1]).map(([k, v]) =>
    `<div class="br"><span>${esc(k)}</span><span class="f" style="width:${(100 * v) / s.activitati}%"></span><span>${v}</span></div>`).join("")}</div>`;
}
function vGenerare() {
  const cur = ultim || ORAR;
  const curHtml = !cur ? `<p class="muted">Încă nu există un orar publicat. Apăsați „Generează”.</p>` : statsHtml(cur.statistici, cur.statistici_anterior) +
    (cur.statistici.probleme_obligatorii.length ? `<div class="note"><b>De rezolvat:</b><br>${cur.statistici.probleme_obligatorii.map(esc).join("<br>")}</div>` : `<p class="ok">Toate regulile obligatorii sunt respectate.</p>`);
  $("vz").innerHTML = `<h2>Generează orarul</h2>
    <p class="muted">Generatorul pornește de la orarul de anul trecut, păstrează tot ce se poate și mută doar ce nu mai merge. Folosește preferințele salvate acum de cadre.</p>
    ${manuale(cur) ? `<div class="note">Orarul are mutări manuale. O generare nouă pornește din nou de la orarul de anul trecut și nu le păstrează.</div>` : ""}
    <div class="row"><button class="pri" id="g-run"${sePublica || seGenereaza ? " disabled" : ""}>${seGenereaza ? `<span class="spin"></span> Se generează…` : "Generează din nou"}</button>
      <button id="g-pub" ${ultim && !sePublica && !seGenereaza ? "" : "disabled"}>Publică acest orar</button>
      <span id="g-st" class="muted" role="status">${ultim ? "Ciornă încă nepublicată." : ORAR ? `Orarul publicat: generat ${esc(ORAR.generat_la)}.` : ""}</span></div>
    ${curHtml}`;
  $("g-run").onclick = async () => {
    const b = $("g-run"), st = $("g-st"); b.disabled = $("g-pub").disabled = true; b.innerHTML = `<span class="spin"></span> Se generează…`;
    seGenereaza = true;
    const gata = (text) => { seGenereaza = false; if (tab !== "gen" || !$("g-run")) return; st.textContent = text; b.disabled = false; b.textContent = "Generează din nou"; $("g-pub") && ($("g-pub").disabled = !ultim); };
    try {
      const r = await incarca(); // preferințele pot fi salvate între timp de pe alte calculatoare
      if (!r.cont) throw new Error("Sesiunea a expirat. Ieșiți și intrați din nou în cont.");
      D = r.date; PREF_LA = r.prefActualizate; TERMEN = r.termen; SEM = r.semestru; indexeaza();
    } catch (err) { return gata(err.message); }
    const w = new Worker("worker.js", { type: "module" });
    w.onmessage = (e) => { w.terminate(); seGenereaza = false; if (!user) return; ultim = e.data; pasi = []; refa = []; if (tab === "gen") vGenerare(); else if (tab === "orar" && !vazut) vAdminOrar(); };
    w.onerror = (e) => { w.terminate(); gata("Eroare la generare: " + e.message); };
    w.postMessage(D);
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
  $("vz").innerHTML = `<h2>Ce s-a schimbat față de anul trecut</h2><p class="muted">${l.length} din ${O.rezultat.length} activități${ultim ? ", în ciorna nepublicată" : ""}.</p>
    <div class="scroll"><table class="stack"><thead><tr><th>Schimbare</th><th>Activitate</th><th>Cadru</th><th>Anul trecut</th><th>Acum</th><th>De ce</th></tr></thead><tbody>
    ${l.map((r) => `<tr><td>${esc(r.stare)}</td><td>${esc(r.disciplina)} (${esc(r.tip)}) – ${esc(r.formatie)}</td><td>${esc(r.cadru)}</td><td>${esc(f(r.anterior))}</td><td>${esc(f(r.zi ? r : null))}</td><td>${esc(r.motiv)}</td></tr>`).join("")}
    </tbody></table></div>`;
}

// ------------------------------------------------------------------ admin: săli libere și încărcare
let cauta = null;
function vSali() {
  const O = ultim || ORAR, acum = new Date(), zi = acum.getDay(), sl = Math.floor((acum.getHours() - 8) / 2);
  cauta ||= { zi: String(zi >= 1 && zi <= 5 ? zi : 1), slot: String(sl >= 0 && sl < 6 ? sl + 1 : 1), sapt: "", locuri: "", tip: "", dotare: "", cladire: "" };
  const c = cauta, l = saliLibere(O.rezultat, D, { interval_id: (+c.zi - 1) * 6 + +c.slot, saptamani: c.sapt || "toate", locuri: +c.locuri || 0, tip: c.tip, dotare: c.dotare, cladire: c.cladire });
  const obligatoriu = (id, et, opt, ales) => select(id, et, "", opt, ales).replace('<option value=""></option>', "");
  const corp = (id) => D.cladiri.find((x) => x.id === id).nume, nr = (x) => String(x).replace(".", ",");
  $("vz").innerHTML = `<h2>Caută o sală liberă</h2><p class="muted">După ${ultim ? "ciorna nepublicată" : "orarul publicat"}. Sălile inactive nu apar.</p>
    <div class="row filtre">${obligatoriu("s-zi", "Ziua", ZILE.map((z, i) => [i + 1, z]), c.zi)}${obligatoriu("s-slot", "Interval", ORE.map((o, i) => [i + 1, o]), c.slot)}
      ${select("s-sapt", "Săptămâni", "Toate săptămânile", [["impare", "doar impare"], ["pare", "doar pare"]], c.sapt)}
      <label class="filtru"><span>Locuri, cel puțin</span><input id="s-locuri" type="number" min="0" inputmode="numeric" value="${esc(c.locuri)}"></label>
      ${select("s-tip", "Tip", "Orice tip", [...new Set(D.sali.map((s) => s.tip))].sort().map((t) => [t, t]), c.tip)}
      ${select("s-dotare", "Dotare", "Orice dotare", dotariPosibile(D).map((t) => [t, t.replaceAll("_", " ")]), c.dotare)}
      ${select("s-cladire", "Clădire", "Toate clădirile", D.cladiri.map((x) => [x.id, x.nume]), c.cladire)}</div>
    <p id="s-nr" role="status"><b>${l.length === 1 ? "O sală liberă" : l.length ? `${l.length} săli libere` : "Nicio sală liberă"}</b> ${ZILE[c.zi - 1]}, ${ORE[c.slot - 1]}.</p>
    ${l.length ? `<div class="scroll"><table class="stack" id="s-lib"><thead><tr><th>Sala</th><th>Locuri</th><th>Tip</th><th>Dotări</th><th>Clădire</th></tr></thead><tbody>${l.map((s) => `<tr><td><b>${esc(s.cod)}</b></td><td>${s.capacitate}</td><td>${esc(s.tip)}</td><td>${esc((s.dotari || "–").replaceAll(",", ", ").replaceAll("_", " "))}</td><td>${esc(corp(s.cladire_id))}</td></tr>`).join("")}</tbody></table></div>` : ""}
    <h2 class="sect">Cât sunt ocupate sălile</h2><p class="muted">Din cele 60 de ore pe săptămână (luni–vineri, 08–20). O activitate o dată la două săptămâni contează pe jumătate.</p>
    <div class="bars" id="s-ocup">${incarcareSali(O.rezultat, D).map((x) => `<div class="br"><span>${esc(x.sala.cod)}${x.sala.activa ? "" : " (inactivă)"} · ${nr(x.ore)} h</span><span class="f" style="width:${x.procent}%"></span><span>${x.procent}%</span></div>`).join("")}</div>
    <h2 class="sect">Orele pe zile ale cadrelor</h2><p class="muted">Media orelor pe săptămână.</p>
    <div class="scroll"><table class="stack" id="s-cadre"><thead><tr><th>Cadru didactic</th>${ZILE.map((z) => `<th>${z}</th>`).join("")}<th>Total</th></tr></thead><tbody>
    ${incarcareCadre(O.rezultat, D).map((x) => `<tr><td>${esc(numeCadru(x.cadru))}</td>${x.zile.map((h) => `<td>${h || "–"}</td>`).join("")}<td><b>${x.total}</b></td></tr>`).join("")}</tbody></table></div>`;
  for (const k of ["zi", "slot", "sapt", "locuri", "tip", "dotare", "cladire"]) $("s-" + k).onchange = (e) => { c[k] = e.target.value; const y = scrollY; vSali(); scrollTo(0, y); $("s-" + k).focus({ preventScroll: true }); };
}

// ------------------------------------------------------------------ admin: istoricul versiunilor
let vazut = null; // versiunea veche deschisă în fila Orar: { v, orar }
const dataOra = (iso) => (iso ? new Date(iso).toLocaleString("ro-RO", { dateStyle: "medium", timeStyle: "short" }) : "—");
const vazutHtml = () => `<div class="note ciorna"><b>Vedeți o versiune arhivată</b>, publicată ultima dată ${esc(dataOra(vazut.v.publicat_la))}. Nu este orarul actual.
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
  const st = (v, k) => v.statistici?.[k] ?? "—";
  const schimbate = (v) => (v.statistici?.pe_stare ? v.statistici.activitati - (v.statistici.pe_stare["neschimbată"] || 0) : "—");
  vz.innerHTML = `<h2>Istoricul versiunilor</h2>
    <p class="muted">Fiecare publicare păstrează o versiune. Puteți deschide una veche, o puteți compara cu orarul actual sau puteți reveni la ea.</p>
    <p id="i-st" class="${mesaj ? "ok" : "muted"}" role="status">${esc(mesaj)}</p>
    ${l.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Publicată</th><th>Cum a fost făcută</th><th>Diferite de anul trecut</th><th>Ferestre</th><th>Schimbări de clădire</th><th></th></tr></thead><tbody>
    ${l.map((v) => `<tr data-v="${v.id}"><td>${esc(dataOra(v.publicat_la))}${v.stare === "publicat" ? ` <span class="tag nou">actuală</span>` : ""}</td><td>generat ${esc(v.generat_la)}</td><td>${schimbate(v)}</td><td>${st(v, "ferestre_semigrupe")}</td><td>${st(v, "schimbari_cladire")}</td>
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

// ------------------------------------------------------------------ admin: preferințe
const termenText = (iso) => new Date(iso).toLocaleString("ro-RO", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
// valoarea pentru <input type="datetime-local">, în ora calculatorului
const pentruCamp = (iso) => { const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
let doarLipsa = false;
function termenHtml() {
  if (!TERMEN) return `<div class="note">Termenul-limită nu este încă activ: rulați în Supabase scriptul 06_termen_preferinte.sql.</div>`;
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
    if (!v) { $("t-st").textContent = "Alegeți data și ora."; $("t-data").focus(); return; }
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
let pensula = "verde", ciorna = null;
function vPrefProf() {
  if (!ciorna || ciorna.id !== user.id) ciorna = { id: user.id, m: prefDe(user.id), mod: false,
    obs: Object.fromEntries(D.preferinte_cadre.filter((p) => p.cadru_id === user.id).map((p) => [p.interval_id, p])) };
  const n = (c) => Object.values(ciorna.m).filter((x) => x === c).length;
  const numar = `${n("verde")} verzi · ${n("portocaliu")} portocalii · ${n("rosu")} roșii.`;
  if (TERMEN && !TERMEN.deschis) {
    $("vz").innerHTML = `<h2>Preferințele dumneavoastră</h2>
      <div class="note" role="status"><b>Termenul a trecut</b> (${esc(termenText(TERMEN.termen))}). Vă puteți vedea preferințele, dar nu le mai puteți schimba. Dacă a apărut ceva important, scrieți administratorului orarului.</div>
      ${calendarPref(user.id, false, prefDe(user.id))}
      <p class="muted">${numar} ${PREF_LA[user.id] ? "Ultima salvare: " + esc(PREF_LA[user.id].la) : "Nu ați salvat nimic din aplicație."}</p>`;
    return;
  }
  $("vz").innerHTML = `<h2>Când vă convine să predați?</h2>
    ${TERMEN?.termen ? `<div class="note"><b>Termen-limită:</b> ${esc(termenText(TERMEN.termen))}. După aceea calendarul se blochează.</div>` : ""}
    <p class="muted">Alegeți o culoare, apoi apăsați pe intervale (sau trageți peste ele). Intervalele necolorate sunt neutre.</p>
    <div class="pal" role="group" aria-label="Culoare">${[["verde", "Prefer"], ["portocaliu", "Mai degrabă nu"], ["rosu", "Indisponibil"], ["", "Neutru (șterge)"]].map(([k, v]) =>
      `<button data-p="${k}" aria-pressed="${pensula === k}"><span class="sw ${k}"></span>${v}</button>`).join("")}</div>
    ${calendarPref(user.id, true, ciorna.m)}
    <div class="note">${numar}
      Roșu înseamnă că nu puteți deloc (de exemplu, predați la altă instituție); folosiți-l doar unde chiar e nevoie, ca orarul să poată fi construit.</div>
    <div class="row"><button class="pri" id="p-save" ${ciorna.mod ? "" : "disabled"}>Salvează preferințele</button>
      <button id="p-undo" ${ciorna.mod ? "" : "disabled"}>Renunță la modificări</button><span id="p-st" class="muted" role="status">${PREF_LA[user.id] ? "Ultima salvare: " + esc(PREF_LA[user.id].la) : ""}</span></div>`;
  document.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => { pensula = b.dataset.p; vPrefProf(); }));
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
function vOrarMeu() {
  const R = ORAR.rezultat.filter((r) => r.zi);
  if (user.rol === "profesor") {
    const ale = R.filter((r) => r.cadru_id === user.id), m = materii(ale);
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
  const l = R.filter((r) => r.semigrupe.includes(s.semigrupa_id) && (r.formatie_tip !== "inscrisi" || ins.has(ix.disc.get(r.disciplina_cod).id)));
  const extra = D.discipline.filter((d) => ins.has(d.id)), cine = `${s.prenume} ${s.nume}, semigrupa ${ix.sg.get(s.semigrupa_id).cod}`;
  $("vz").innerHTML = `<h2>Orarul meu</h2>
    <p class="muted">Semigrupa ${esc(ix.sg.get(s.semigrupa_id).cod)}${extra.length ? " · " + extra.map((d) => `${esc(d.nume)} (${d.tip === "optionala" ? "opțional" : "facultativ"})`).join(", ") : ""}</p>
    ${saptamanaHtml()}${l.length ? unelte(false, SEM?.link_public) + titluPrint(cine) : ""}${grila(l, { formatie: false, cadru: true })}`;
  if (l.length) leagaUnelte(l, { formatie: false, cadru: true }, cine, `${s.nume} ${s.prenume}`);
  if ($("u-link")) $("u-link").onclick = () => fereastraLink(ix.sg.get(s.semigrupa_id).cod);
}

// ------------------------------------------------------------------ pornire
try {
  const cod = new URLSearchParams(location.search).get("grupa");
  if (cod) await paginaPublica(cod); else if (await esteConectat()) await porneste(); else login();
} catch (e) { login(e.message); }
