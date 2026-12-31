// Săptămânile semestrului (impară/pară) și exportul .ics pentru Google Calendar, Apple Calendar și Outlook.
// Semestru: { inceput: "2027-02-22" (luni), saptamani: 14, vacanta_de_la, vacanta_pana_la }, sau, când există structura anului,
// { inceput, sfarsit, saptamani, cursuri: [perioade], libere: [perioade] }, calculat de semestrul().
// Săptămâna 1 este impară. O săptămână fără nicio zi de curs de luni până vineri nu se numără.
import { AN_UNIVERSITAR, SEMESTRU } from "./config.js";
import { priveste } from "./structura.js";

const ZI = 86400000;
const zi = (iso) => Date.parse(iso + "T00:00:00Z"); // zilele se socotesc în UTC, ca schimbarea orei să nu încurce
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const cuprinde = (p, t) => t >= zi(p.de_la) && t <= zi(p.pana_la);
const inVacanta = (s, t) => s.cursuri ? !s.cursuri.some((p) => cuprinde(p, t)) || s.libere.some((p) => cuprinde(p, t))
  : !!s.vacanta_de_la && t >= zi(s.vacanta_de_la) && t <= zi(s.vacanta_pana_la);

// Perioadele anului universitar curent care privesc utilizatorul; terminal = "licenta" sau "master" pentru anul în care se dă examenul final, altfel false
export const perioade = (brut, terminal = false) => (brut?.structura || []).filter((p) => p.an === AN_UNIVERSITAR && priveste(p, terminal));

// Datele semestrului: din structura anului, dacă are cursuri în semestrul cerut, altfel cele puse înainte în Setări
export function semestrul(brut, terminal = false, nr = SEMESTRU) {
  const l = perioade(brut, terminal), cursuri = l.filter((p) => p.fel === "cursuri" && p.semestru === nr);
  if (!cursuri.length) return nr === SEMESTRU ? brut : null;
  const prima = zi(cursuri.map((p) => p.de_la).sort()[0]), z = new Date(prima).getUTCDay();
  const s = { ...brut, inceput: iso(prima + (z === 6 ? 2 : z === 0 ? 1 : 1 - z) * ZI), sfarsit: cursuri.map((p) => p.pana_la).sort().at(-1),
    vacanta_de_la: null, vacanta_pana_la: null, cursuri, libere: l.filter((p) => p.fel === "vacanta" || p.fel === "liber") };
  s.saptamani = saptamani(s).filter((w) => w.nr).length;
  return s;
}
// true dacă ziua („2027-05-03”) cade în vacanță sau este liberă, în timpul semestrului
export const eLibera = (s, t) => !!s?.inceput && inVacanta(s, zi(t));
// perioadele în care cade ziua, cele mai scurte întâi (o zi liberă înaintea semestrului care o conține)
export const perioadeLa = (l, t) => l.filter((p) => cuprinde(p, zi(t))).sort((a, b) => zi(a.pana_la) - zi(a.de_la) - zi(b.pana_la) + zi(b.de_la));

// [{ luni, nr, paritate }]; nr lipsește la săptămânile de vacanță
export function saptamani(s) {
  const out = [];
  for (let t = zi(s.inceput), nr = 0; s.sfarsit ? t <= zi(s.sfarsit) : nr < s.saptamani; t += 7 * ZI) {
    const libera = [0, 1, 2, 3, 4].every((d) => inVacanta(s, t + d * ZI));
    out.push(libera ? { luni: t } : { luni: t, nr: ++nr, paritate: nr % 2 ? "impare" : "pare" });
  }
  return out;
}

// Săptămâna în care cade data (implicit azi): { fel: "curs" | "vacanta" | "inainte" | "dupa", nr, paritate }
export function saptamanaCurenta(s, azi = new Date()) {
  if (!s?.inceput) return null;
  const t = Date.UTC(azi.getFullYear(), azi.getMonth(), azi.getDate()), l = saptamani(s);
  if (t < l[0].luni) return { fel: "inainte" };
  const w = l.find((x) => t >= x.luni && t < x.luni + 7 * ZI);
  return !w ? { fel: "dupa" } : w.nr ? { fel: "curs", nr: w.nr, paritate: w.paritate } : { fel: "vacanta" };
}

// zilele în care se ține efectiv o activitate
export const zileActivitate = (s, r) => saptamani(s).filter((w) => w.nr && (r.saptamani === "toate" || r.saptamani === w.paritate))
  .map((w) => w.luni + (r.zi - 1) * ZI).filter((t) => !inVacanta(s, t));

// Zilele, grupate în serii cu pas constant (7 sau 14 zile), ca în calendar să apară evenimente care se repetă, nu zeci de evenimente separate.
function serii(zile, pas) {
  const out = [];
  for (const t of zile) { const u = out.at(-1); if (u && t === u.start + u.n * pas) u.n++; else out.push({ start: t, n: 1 }); }
  return out;
}
const scapa = (x) => String(x).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
// standardul cere rânduri de cel mult 75 de octeți; continuarea începe cu un spațiu
function rand(linie) {
  const enc = new TextEncoder(), out = []; let cur = "", n = 0;
  for (const c of linie) { const k = enc.encode(c).length; if (n + k > 74) { out.push(cur); cur = " "; n = 1; } cur += c; n += k; }
  return [...out, cur].join("\r\n");
}
const TIP = { C: "Curs", S: "Seminar", L: "Laborator", P: "Proiect" };
const FUS = ["BEGIN:VTIMEZONE", "TZID:Europe/Bucharest",
  "BEGIN:DAYLIGHT", "DTSTART:19700329T030000", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0300", "TZNAME:EEST", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
  "BEGIN:STANDARD", "DTSTART:19701025T040000", "TZOFFSETFROM:+0300", "TZOFFSETTO:+0200", "TZNAME:EET", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD", "END:VTIMEZONE"];

export function ics(lista, s, nume, acum = new Date()) {
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Orar FAIMA//RO", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${scapa("Orar FAIMA – " + nume)}`, "X-WR-TIMEZONE:Europe/Bucharest", ...FUS];
  const stamp = acum.toISOString().replace(/[-:]|\.\d+/g, "");
  for (const r of lista) {
    const pas = r.saptamani === "toate" ? 7 : 14, h = 6 + 2 * r.slot, hh = (x) => String(x).padStart(2, "0");
    serii(zileActivitate(s, r), pas * ZI).forEach((x, i) => {
      const d = iso(x.start).replaceAll("-", "");
      L.push("BEGIN:VEVENT", `UID:${AN_UNIVERSITAR}-${SEMESTRU}-${r.activitate_id}-${i}@orar-faima`, `DTSTAMP:${stamp}`,
        `DTSTART;TZID=Europe/Bucharest:${d}T${hh(h)}0000`, `DTEND;TZID=Europe/Bucharest:${d}T${hh(h + 1)}5000`);
      if (x.n > 1) L.push(`RRULE:FREQ=WEEKLY${pas === 14 ? ";INTERVAL=2" : ""};COUNT=${x.n}`);
      L.push(`SUMMARY:${scapa(`${r.disciplina} (${TIP[r.tip] || r.tip})`)}`, `LOCATION:${scapa(`Sala ${r.sala}, corp ${r.cladire}`)}`,
        `DESCRIPTION:${scapa(`${r.formatie}\n${r.cadru}${r.saptamani === "toate" ? "" : `\nSăptămâni ${r.saptamani}`}`)}`, "END:VEVENT");
    });
  }
  L.push("END:VCALENDAR");
  return L.map(rand).join("\r\n") + "\r\n";
}
export function descarcaIcs(lista, s, nume) {
  const url = URL.createObjectURL(new Blob([ics(lista, s, nume)], { type: "text/calendar;charset=utf-8" })), a = document.createElement("a");
  a.href = url; a.download = ("Orar_" + nume).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w-]+/g, "_").replace(/_+$/, "") + ".ics";
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}
