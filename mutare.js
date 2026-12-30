// Mutarea manuală a unei activități: ce locuri sunt libere, ce regulă s-ar încălca în celelalte și cum arată orarul după mutare.
// Aceleași reguli obligatorii ca în generator; baza de date le mai verifică o dată la publicare.
import { verifica } from "./generator.js";

const MASCA = { toate: 3, impare: 1, pare: 2 };
const lista = (s) => (s || "").split(",").map((x) => x.trim()).filter(Boolean);
export const esteBisaptamanala = (date, id) => date.activitati.find((a) => a.id === id).frecventa === "bisaptamanal";

// Pentru fiecare dintre cele 30 de intervale: { interval_id, probleme: [text], sali: [săli potrivite și libere], culoare }
export function locuri(rezultat, date, id, saptamani) {
  const x = rezultat.find((r) => r.activitate_id === id), a = date.activitati.find((b) => b.id === id);
  const m = MASCA[saptamani], dotari = lista(a.dotari_necesare), unitati = new Set(x.semigrupe);
  const potrivite = date.sali.filter((s) => s.activa && s.tip === a.tip_sala && s.capacitate >= a.nr_studenti && dotari.every((d) => lista(s.dotari).includes(d)))
    .sort((p, q) => p.capacitate - q.capacitate || p.cod.localeCompare(q.cod));
  const culori = new Map(date.preferinte_cadre.filter((p) => p.cadru_id === x.cadru_id).map((p) => [p.interval_id, p.culoare]));
  const pe = new Map();
  for (const r of rezultat) if (r.zi && r.activitate_id !== id && MASCA[r.saptamani] & m) (pe.get(r.interval_id) || pe.set(r.interval_id, []).get(r.interval_id)).push(r);
  return Array.from({ length: 30 }, (_, i) => {
    const t = i + 1, altele = pe.get(t) || [], probleme = [], culoare = culori.get(t) || null;
    if (culoare === "rosu") probleme.push("interval roșu pentru cadru");
    for (const r of altele) {
      if (r.cadru_id === x.cadru_id) probleme.push(`cadrul are ${r.disciplina} (${r.tip}), ${r.formatie}`);
      else if (!(x.pachet && x.pachet === r.pachet) && r.semigrupe.some((u) => unitati.has(u))) probleme.push(`studenții au ${r.disciplina} (${r.tip}), ${r.formatie}`);
    }
    const ocupate = new Set(altele.map((r) => r.sala)), sali = potrivite.filter((s) => !ocupate.has(s.cod));
    if (!sali.length) probleme.push(potrivite.length ? "nicio sală potrivită liberă" : "nu există sală potrivită");
    return { interval_id: t, probleme, sali, culoare };
  });
}

// Orarul după mutare (nu modifică orarul primit).
export function muta(orar, date, id, { interval_id, saptamani, sala }) {
  const s = date.sali.find((r) => r.cod === sala), cl = date.cladiri.find((c) => c.id === s.cladire_id).cod;
  const rezultat = orar.rezultat.map((r) => {
    if (r.activitate_id !== id) return r;
    const zi = Math.floor((interval_id - 1) / 6) + 1, slot = ((interval_id - 1) % 6) + 1, v = r.anterior;
    const stare = !v ? "nouă" : v.zi !== zi || v.slot !== slot ? "mutată (altă zi/oră)"
      : v.saptamani !== saptamani ? "altă săptămână (pare/impare)" : v.sala !== sala ? "altă sală" : "neschimbată";
    return { ...r, zi, slot, interval_id, saptamani, sala, cladire: cl, stare, motiv: stare === "neschimbată" ? "" : "mutată manual de administrator",
      culoare_cadru: date.preferinte_cadre.find((p) => p.cadru_id === r.cadru_id && p.interval_id === interval_id)?.culoare || "neutru" };
  });
  const generat = String(orar.generat_la).split(", modificat manual")[0];
  return { ...orar, generat_la: `${generat}, modificat manual ${new Date().toLocaleString("ro-RO")}`, rezultat, statistici: { ...orar.statistici, ...verifica(rezultat, date) } };
}
