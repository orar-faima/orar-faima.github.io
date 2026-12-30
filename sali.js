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

// ---------------------------------------------------------------- zile prea încărcate (doar avertismente, nu blochează nimic)
export const LIMITE = { la_rand: 5, ore_studenti: 10, ore_cadre: 8 }; // intervale legate; ore pe zi peste care apare avertismentul
// Întoarce [{ cine, zi, ore, la_rand, saptamani }]; facultativele nu se pun la socoteala semigrupei.
export function zileIncarcate(rezultat, date) {
  const out = [];
  const verifica = (cine, l, maxOre, cheie) => {
    for (let zi = 1; zi <= 5; zi++) {
      const masoara = (sapt) => {
        const ocupat = new Set(l.filter((r) => r.zi === zi && (r.saptamani === "toate" || r.saptamani === sapt)).map((r) => r.slot));
        let rand = 0, max = 0;
        for (let s = 1; s <= 6; s++) { rand = ocupat.has(s) ? rand + 1 : 0; max = Math.max(max, rand); }
        return { ore: ocupat.size * 2, la_rand: max, rau: ocupat.size * 2 > maxOre || max >= LIMITE.la_rand };
      };
      const i = masoara("impare"), p = masoara("pare"), x = i.rau && (!p.rau || i.ore >= p.ore) ? i : p;
      if (x.rau) out.push({ cine, ...cheie, zi, ore: x.ore, la_rand: x.la_rand, saptamani: i.rau && p.rau ? "toate" : i.rau ? "impare" : "pare" });
    }
  };
  const R = rezultat.filter((r) => r.zi);
  for (const s of date.semigrupe) verifica(`Semigrupa ${s.cod}`, R.filter((r) => !r.facultativ && r.semigrupe.includes(s.id)), LIMITE.ore_studenti, { semigrupa_id: s.id });
  for (const c of date.cadre_didactice) verifica(`${c.grad} ${c.prenume} ${c.nume}`, R.filter((r) => r.cadru_id === c.id), LIMITE.ore_cadre, { cadru_id: c.id });
  return out;
}

// activitățile care cad într-o zi prea încărcată (pentru semnul din grilă)
export function activitatiIncarcate(rezultat, date) {
  const out = new Set();
  for (const x of zileIncarcate(rezultat, date)) for (const r of rezultat)
    if (r.zi === x.zi && (x.saptamani === "toate" || r.saptamani === "toate" || r.saptamani === x.saptamani) && (x.cadru_id ? r.cadru_id === x.cadru_id : !r.facultativ && r.semigrupe.includes(x.semigrupa_id))) out.add(r.activitate_id);
  return out;
}

// ---------------------------------------------------------------- orele de vârf: 30 de intervale, cât la sută din săli (active) sau din cadre sunt ocupate, în medie pe săptămână
export function harta(rezultat, date, ce) {
  const total = ce === "sali" ? date.sali.filter((s) => s.activa).length : date.cadre_didactice.length;
  return Array.from({ length: 30 }, (_, i) => {
    const n = (sapt) => new Set(rezultat.filter((r) => r.zi && r.interval_id === i + 1 && (r.saptamani === "toate" || r.saptamani === sapt)).map((r) => (ce === "sali" ? r.sala : r.cadru_id))).size;
    const ocupate = (n("impare") + n("pare")) / 2;
    return { interval_id: i + 1, ocupate, total, procent: Math.round((100 * ocupate) / total) };
  });
}

// ---------------------------------------------------------------- o sală care nu poate fi folosită într-o zi
// Pentru fiecare activitate din sală: sălile potrivite (tip, locuri, dotări) și libere atunci. saptamani: "impare" | "pare" | "toate" (nu se știe).
export function saliInlocuitoare(rezultat, date, sala, zi, saptamani) {
  const seTine = (r) => saptamani === "toate" || r.saptamani === "toate" || r.saptamani === saptamani;
  return rezultat.filter((r) => r.zi === zi && r.sala === sala && seTine(r)).sort((a, b) => a.slot - b.slot).map((r) => {
    const a = date.activitati.find((x) => x.id === r.activitate_id), dotari = lista(a.dotari_necesare);
    const libere = saliLibere(rezultat, date, { interval_id: r.interval_id, saptamani: saptamani === "toate" ? r.saptamani : saptamani, locuri: a.nr_studenti, tip: a.tip_sala })
      .filter((s) => s.cod !== sala && dotari.every((d) => lista(s.dotari).includes(d)));
    return { r, libere };
  });
}
