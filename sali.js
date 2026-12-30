// Săli libere și încărcarea sălilor și a cadrelor, calculate din orarul afișat.
const lista = (s) => (s || "").split(",").map((x) => x.trim()).filter(Boolean);
const ore = (r) => (r.saptamani === "toate" ? 2 : 1); // în medie pe săptămână

export const dotariPosibile = (date) => [...new Set(date.sali.flatMap((s) => lista(s.dotari)))].sort((a, b) => a.localeCompare(b, "ro"));

// Sălile active, libere în intervalul ales. saptamani: "toate" | "impare" | "pare" (când e nevoie de sală).
export function saliLibere(rezultat, date, { interval_id, saptamani, locuri = 0, tip = "", dotare = "", cladire = "" }) {
  const ocupata = new Set(rezultat.filter((r) => r.interval_id === interval_id && r.zi && (saptamani === "toate" || r.saptamani === "toate" || r.saptamani === saptamani)).map((r) => r.sala));
  return date.sali.filter((s) => s.activa && !ocupata.has(s.cod) && s.capacitate >= locuri && (!tip || s.tip === tip) && (!dotare || lista(s.dotari).includes(dotare)) && (!cladire || s.cladire_id === +cladire))
    .sort((a, b) => a.capacitate - b.capacitate || a.cod.localeCompare(b.cod));
}

// ore = media pe săptămână; procent din cele 60 de ore posibile (5 zile x 12 ore)
export function incarcareSali(rezultat, date) {
  const t = new Map();
  for (const r of rezultat) if (r.zi) t.set(r.sala, (t.get(r.sala) || 0) + ore(r));
  return date.sali.map((s) => ({ sala: s, ore: t.get(s.cod) || 0, procent: Math.round((100 * (t.get(s.cod) || 0)) / 60) })).sort((a, b) => b.ore - a.ore || a.sala.cod.localeCompare(b.sala.cod));
}
export function incarcareCadre(rezultat, date) {
  return date.cadre_didactice.map((c) => {
    const zile = [0, 0, 0, 0, 0];
    for (const r of rezultat) if (r.zi && r.cadru_id === c.id) zile[r.zi - 1] += ore(r);
    return { cadru: c, zile, total: zile.reduce((a, b) => a + b, 0) };
  }).sort((a, b) => a.cadru.nume.localeCompare(b.cadru.nume, "ro"));
}
