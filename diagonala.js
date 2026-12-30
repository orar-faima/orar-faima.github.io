// Săptămâni impare și pare: caseta e împărțită pe diagonală, impar în stânga sus, par în dreapta jos.

// Perechile care împart o casetă: una impară și una pară cu aceiași studenți, același cadru sau aceeași sală.
// Întoarce casetele în ordinea primită: { r } (în fiecare săptămână) sau { sus, jos } (una dintre ele poate lipsi).
export function casete(lista) {
  const pereche = new Map(), aceeasi = [
    (a, b) => a.semigrupe.some((s) => b.semigrupe.includes(s)),
    (a, b) => a.cadru_id === b.cadru_id,
    (a, b) => a.sala === b.sala,
  ];
  const impare = lista.filter((r) => r.saptamani === "impare"), pare = lista.filter((r) => r.saptamani === "pare");
  for (const f of aceeasi) for (const a of impare) {
    if (pereche.has(a)) continue;
    const b = pare.find((x) => !pereche.has(x) && f(a, x));
    if (b) { pereche.set(a, b); pereche.set(b, a); }
  }
  const puse = new Set(), out = [];
  for (const r of lista) {
    if (puse.has(r)) continue;
    const p = pereche.get(r); puse.add(r); if (p) puse.add(p);
    out.push(r.saptamani === "toate" ? { r } : r.saptamani === "impare" ? { sus: r, jos: p } : { sus: p, jos: r });
  }
  return out;
}

// „IEI1-1a · Asist. Voicu A. · sala A303”, fără să se rupă rândul între „sala” și număr sau înaintea inițialei
export const detalii = (r, ce) => [ce.formatie && r.formatie, ce.cadru && r.cadru.replace(/ (\S+)$/, "\u00a0$1"), `sala\u00a0${r.sala}`].filter(Boolean).join("\u00a0· ");

// Așază textul într-un triunghi lat de W caractere și înalt de 2n rânduri; null dacă nu încape.
function aseaza(paragrafe, W, n, jos, start, mic) {
  const loc = (i) => W * (jos ? (n + i) / (2 * n) : 1 - (i + 1) / (2 * n)) - 1;
  const out = Array(n).fill(""); let i = start;
  for (const [k, p] of paragrafe.entries()) {
    let rand = ""; const f = k ? mic : 1; // detaliile sunt scrise mai mic decât disciplina
    for (const c of p.split(" ")) {
      while (i < n && (rand ? rand + " " + c : c).length * f > loc(i)) { out[i++] = rand; rand = ""; }
      if (i >= n) return null;
      rand = rand ? rand + " " + c : c;
    }
    out[i++] = rand;
  }
  return out;
}
// Cel mai mic n pentru care încap ambele jumătăți; textul de jos stă cât mai jos.
export function triunghiuri(sus, jos, W, mic = 1) {
  for (let n = 2; n <= 40; n++) {
    const a = aseaza(sus, W, n, false, 0, mic); if (!a) continue;
    for (let s = n - 1; s >= 0; s--) { const b = aseaza(jos, W, n, true, s, mic); if (b) return { n, sus: a, jos: b }; }
  }
  return { n: sus.length + jos.length, sus, jos };
}
