// Structura anului universitar: felurile de perioade, verificarea lor, exemplul UPB și documentele din „Resurse”.
export const FELURI_PERIOADA = { cursuri: "Cursuri", vacanta: "Vacanță", liber: "Zi liberă", sesiune: "Sesiune de examene", restante: "Restanțe", practica: "Practică", finalizare: "Examen de diplomă sau disertație", altele: "Altceva" };
export const PENTRU = { toti: "Toți anii", neterminali: "Fără anii terminali", terminali: "Doar anii terminali", licenta_terminal: "Licență, anul terminal", master_terminal: "Master, anul terminal" };
// n = anii neterminali, l = anul terminal la licență, m = anul terminal la master
const CINE = { toti: "nlm", neterminali: "n", terminali: "lm", licenta_terminal: "l", master_terminal: "m" };
// terminal = false, "licenta" sau "master"
export const priveste = (p, terminal) => CINE[p.pentru].includes(terminal ? terminal[0] : "n");

// Întoarce prima greșeală, scrisă pentru administrator: { i: poziția în listă, text }, sau null
export function greseala(lista, an) {
  const [a1, a2] = an.split("-"), min = `${a1}-08-01`, max = `${a2}-12-31`, nume = (p) => `„${p.denumire.trim() || FELURI_PERIOADA[p.fel]}”`;
  for (const [i, p] of lista.entries()) {
    if (!p.denumire.trim()) return { i, text: "Scrieți un nume pentru fiecare perioadă." };
    if (!p.de_la || !p.pana_la) return { i, text: `Completați prima și ultima zi pentru ${nume(p)}.` };
    if (p.de_la > p.pana_la) return { i, text: `La ${nume(p)}, ultima zi este înaintea primei zile.` };
    if (p.de_la < min || p.pana_la > max) return { i, text: `${nume(p)} nu este în anul universitar ${an}.` };
  }
  for (const [i, p] of lista.entries()) {
    const q = p.fel === "cursuri" && lista.slice(0, i).find((x) => x.fel === "cursuri" && x.de_la <= p.pana_la && p.de_la <= x.pana_la && [...CINE[x.pentru]].some((c) => CINE[p.pentru].includes(c)));
    if (q) return { i, text: `Perioadele de cursuri ${nume(q)} și ${nume(p)} se suprapun.` };
  }
  return null;
}

// Din PDF-ul UPB aflat în resurse/. Zilele libere din vacanța de iarnă (25 decembrie, 1, 6 și 7 ianuarie) nu sunt scrise separat.
const p = (semestru, fel, denumire, de_la, pana_la, pentru) => ({ semestru, fel, denumire, de_la, pana_la, pentru });
export const EXEMPLU = { an: "2026-2027", perioade: [
  p(1, "cursuri", "Proces didactic", "2026-09-28", "2026-12-18", "toti"),
  p(1, "liber", "Sfântul Andrei", "2026-11-30", "2026-11-30", "toti"),
  p(1, "liber", "Ziua Națională", "2026-12-01", "2026-12-01", "toti"),
  p(1, "vacanta", "Vacanța de iarnă", "2026-12-19", "2027-01-10", "toti"),
  p(1, "cursuri", "Proces didactic", "2027-01-11", "2027-01-22", "toti"),
  p(1, "sesiune", "Sesiunea de examene", "2027-01-23", "2027-02-12", "toti"),
  p(1, "vacanta", "Vacanța intersemestrială", "2027-02-13", "2027-02-28", "toti"),
  p(2, "cursuri", "Proces didactic", "2027-03-01", "2027-06-04", "toti"),
  p(2, "liber", "Vinerea Mare", "2027-04-30", "2027-04-30", "toti"),
  p(2, "liber", "Zile libere de Paște", "2027-05-03", "2027-05-04", "toti"),
  p(2, "liber", "Ziua Copilului", "2027-06-01", "2027-06-01", "toti"),
  p(2, "sesiune", "Sesiunea de examene", "2027-06-05", "2027-06-25", "neterminali"),
  p(2, "restante", "Sesiunea de examene (restanțe)", "2027-06-05", "2027-06-18", "terminali"),
  p(2, "practica", "Practică și definitivarea proiectului de diplomă", "2027-06-19", "2027-07-04", "licenta_terminal"),
  p(2, "practica", "Definitivarea disertației", "2027-06-19", "2027-06-27", "master_terminal"),
  p(2, "liber", "Rusalii", "2027-06-21", "2027-06-21", "toti"),
  p(2, "finalizare", "Sesiunea examenului de disertație", "2027-06-28", "2027-07-02", "master_terminal"),
  p(2, "finalizare", "Sesiunea examenului de diplomă", "2027-07-05", "2027-07-09", "licenta_terminal"),
  p(2, "restante", "Sesiunea de reprogramare a verificărilor finale", "2027-08-25", "2027-09-07", "toti"),
  p(2, "altele", "Înscriere la examenele de diplomă și disertație", "2027-08-26", "2027-09-07", "terminali"),
  p(2, "finalizare", "Examenele de diplomă și disertație, sesiunea din toamnă", "2027-09-10", "2027-09-13", "terminali"),
] };
export const RESURSE = [
  { titlu: "Structura anului universitar 2026–2027", detalii: "Documentul oficial UPB, Centrul Universitar București (PDF)", fisier: "resurse/Structura-an-universitar-2026-2027-Bucuresti.pdf" },
];
