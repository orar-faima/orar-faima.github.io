// Calitatea orarului spusă pe înțelesul tuturor: procente și comparații cu anul trecut, în loc de numere brute.
const virgula = (x) => String(x).replace(".", ",");
const deN = (n) => (n >= 20 && (n % 100 === 0 || n % 100 >= 20) ? " de" : "");

// Partea din total, rotunjită în jos: 100% apare doar când chiar este tot.
export function procent(x, total, zecimale = 0) {
  if (!total) return "–";
  const p = (100 * x) / total, k = 10 ** zecimale;
  return x > 0 && p < 1 / k ? "sub 1%" : `${virgula(Math.floor(p * k + 1e-9) / k)}%`;
}
// Cu cât s-a schimbat: „cu 20%” sau, când e cel puțin dublu, „de 3 ori”
export function cuCat(v, ant) {
  if (v >= 2 * ant) return `de ${virgula(Math.round((10 * v) / ant) / 10)} ori`;
  return `cu ${Math.max(1, Math.round((100 * Math.abs(v - ant)) / ant))}%`;
}
export function fataDe(v, ant, niciuna = "niciuna") {
  if (v === ant) return "la fel ca anul trecut";
  if (!ant) return `anul trecut nu era ${niciuna}`;
  if (!v) return `${niciuna}, deși anul trecut existau`;
  return `${cuCat(v, ant)} mai ${v > ant ? "multe" : "puține"} decât anul trecut`;
}

// Zilele de cursuri ale fiecărei semigrupe, separat pentru săptămânile impare și pare, fără facultative (ca în generator).
export function zileStudenti(rezultat) {
  const pe = new Map();
  for (const r of rezultat) if (r.zi && !r.facultativ) for (const u of r.semigrupe) for (const p of ["impare", "pare"]) if (r.saptamani === "toate" || r.saptamani === p) {
    const k = `${u}|${r.zi}|${p}`; (pe.get(k) || pe.set(k, []).get(k)).push(r);
  }
  let faraPauze = 0, oCladire = 0, usoare = 0;
  for (const l of pe.values()) {
    const s = new Set(l.map((r) => r.slot));
    if (Math.max(...s) - Math.min(...s) + 1 === s.size) faraPauze++;
    if (s.size <= 3) usoare++;
    if (new Set(l.map((r) => r.cladire)).size === 1) oCladire++;
  }
  return { zile: pe.size, faraPauze, oCladire, usoare };
}

export const STARE = { "neschimbată": "la fel ca anul trecut", "altă sală": "aceeași oră, altă sală", "mutată (altă zi/oră)": "altă zi sau altă oră", "altă săptămână (pare/impare)": "aceeași oră, alte săptămâni", "nouă": "ore noi, nu erau anul trecut", "neplasată": "fără loc în orar" };

// [{ cheie, v, text, fata, bun }] – v este cifra mare, text continuă propoziția, fata compară cu anul trecut
export function cifreSimple(O) {
  const s = O.statistici, a = O.statistici_anterior, z = zileStudenti(O.rezultat), pr = s.probleme_obligatorii.length, prA = a.probleme_obligatorii.length;
  // activitățile noi nu au cu ce fi comparate
  const vechi = s.activitati - (s.pe_stare["nouă"] || 0), mutate = (s.pe_stare["mutată (altă zi/oră)"] || 0) + (s.pe_stare["neplasată"] || 0);
  return [
    { cheie: "pastrate", v: procent(vechi - mutate, vechi, 1), text: "din ore au rămas în aceeași zi și la aceeași oră ca anul trecut" },
    { cheie: "reguli", v: pr ? String(pr) : "Toate", text: pr ? (pr === 1 ? "problemă de reparat la regulile obligatorii" : "probleme de reparat la regulile obligatorii") : "regulile obligatorii sunt respectate", bun: !pr,
      fata: prA ? `cu orarul de anul trecut ar fi fost ${prA === 1 ? "o problemă" : `${prA}${deN(prA)} probleme`}` : "" },
    { cheie: "pauze", v: procent(z.faraPauze, z.zile), text: "din zilele studenților sunt fără pauze goale între ore", bun: s.ferestre_semigrupe <= a.ferestre_semigrupe, fata: `Pauze goale: ${fataDe(s.ferestre_semigrupe, a.ferestre_semigrupe)}` },
    { cheie: "zile", v: procent(z.usoare, z.zile), text: "din zilele studenților au cel mult 6 ore", bun: s.zile_8_ore === undefined || a.zile_8_ore === undefined ? undefined : s.zile_8_ore <= a.zile_8_ore,
      fata: s.zile_8_ore === undefined || a.zile_8_ore === undefined ? "" : `Zile de 8 ore sau mai mult: ${fataDe(s.zile_8_ore, a.zile_8_ore)}` },
    // când toate orele au loc, o spun deja regulile obligatorii
    ...(s.plasate === s.activitati ? [] : [{ cheie: "loc", v: procent(s.plasate, s.activitati), text: "din ore au loc în orar", bun: s.plasate === s.activitati, fata: a.plasate < a.activitati ? `cu orarul de anul trecut: ${procent(a.plasate, a.activitati)}` : "" }]),
    { cheie: "cladire", v: procent(z.oCladire, z.zile), text: "din zile studenții stau într-o singură clădire", bun: s.schimbari_cladire <= a.schimbari_cladire, fata: `Drumuri între clădiri: ${fataDe(s.schimbari_cladire, a.schimbari_cladire, "niciunul")}` },
    { cheie: "nedorite", v: procent(s.activitati - s.portocalii, s.activitati), text: "din ore ocolesc intervalele nedorite de profesori", bun: s.portocalii <= a.portocalii, fata: `Ore nedorite: ${fataDe(s.portocalii, a.portocalii)}` },
    { cheie: "preferate", v: procent(s.verzi, s.activitati), text: "din ore sunt chiar când preferă profesorii", fata: `Ore preferate: ${fataDe(s.verzi, a.verzi)}` },
  ];
}
