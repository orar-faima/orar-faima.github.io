// Generatorul de orar FAIMA.
// Pornește de la orarul anterior, păstrează tot ce se mai poate păstra și mută doar ce trebuie,
// apoi îmbunătățește orarul pentru studenți (ferestre, clădiri, zile compacte) fără a strica restricțiile.
// Fără dependențe: rulează la fel în Node și în browser (aplicația web va apela aceeași funcție).

export const PONDERI_IMPLICITE = {
  mutare: 100,          // activitate mutată în altă zi/oră față de anul trecut
  schimbare_saptamani: 20, // pare <-> impare
  schimbare_sala: 10,   // aceeași oră, altă sală
  portocaliu: 120,      // cadrul preferă să evite intervalul; peste „mutare”, ca ora să se mute dacă există un loc mai bun
  verde: -5,            // cadrul preferă intervalul (bonus)
  fereastra: 15,        // un interval gol între ore, pentru o semigrupă
  schimbare_cladire: 40,// mutare între clădiri în aceeași zi
  zi_cu_o_activitate: 8,// drum la facultate pentru o singură activitate
  peste_4_pe_zi: 30,    // fiecare activitate peste 4 (8 ore) într-o zi
  zi_incarcata: 150,    // zi prea încărcată pentru o semigrupă (vezi LIMITE); peste „mutare”, ca o oră să plece din ea dacă are unde
  zi_incarcata_cadru: 150, // la fel, pentru un cadru didactic
  zi_plina: 0,          // zi de 8 ore pentru o semigrupă; contează doar cu opțiunea evita_zile_pline
  zi_plina_cadru: 0,    // la fel, pentru un cadru didactic
  slot_seara: 6,        // 18:00-20:00
  slot_dimineata: 2,    // 08:00-10:00
  fereastra_cadru: 3,   // interval gol între orele unui cadru didactic
  sala_prea_mare: 0.02, // per loc liber, ca să rămână sălile mari pentru serii mari
};

// Opțiunea „evita_zile_pline”: împarte și zilele de 8 ore, dar fără să umple orarul de ferestre sau de zile cu o singură oră.
export const PONDERI_ZILE_PLINE = { zi_plina: 30, zi_plina_cadru: 30, fereastra: 40, zi_cu_o_activitate: 20 };

// Când este o zi prea încărcată: peste atâtea ore sau de la atâtea intervale legate. Aceleași limite dau și avertismentele din aplicație.
export const LIMITE = { la_rand: 5, ore_studenti: 10, ore_cadre: 8 };

const ZILE = ["Luni", "Marți", "Miercuri", "Joi", "Vineri"];
const ORE = ["08:00", "10:00", "12:00", "14:00", "16:00", "18:00"];
const NS = 6, NT = 30;
const MASCA = { toate: 3, impare: 1, pare: 2 };
const SAPT = { 3: "toate", 1: "impare", 2: "pare" };

function rng(seed) { // mulberry32, ca rezultatul să fie identic la fiecare rulare
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lista = (s) => (s || "").split(",").map((x) => x.trim()).filter(Boolean);

export function genereaza(date, optiuni = {}) {
  const W = { ...PONDERI_IMPLICITE, ...(optiuni.evita_zile_pline ? PONDERI_ZILE_PLINE : {}), ...(optiuni.ponderi || {}) };
  const rand = rng(optiuni.seed ?? 2026);
  const iteratii = optiuni.iteratii ?? 30000;

  // ------------------------------------------------------------------ pregătirea datelor
  const byId = (arr) => new Map(arr.map((x) => [x.id, x]));
  const disc = byId(date.discipline), serii = byId(date.serii), grupe = byId(date.grupe);
  const sgr = byId(date.semigrupe), cadre = byId(date.cadre_didactice), cladiri = byId(date.cladiri);
  const sgDeSerie = new Map(), sgDeGrupa = new Map();
  for (const s of date.semigrupe) {
    const g = grupe.get(s.grupa_id);
    (sgDeGrupa.get(g.id) || sgDeGrupa.set(g.id, []).get(g.id)).push(s.id);
    (sgDeSerie.get(g.serie_id) || sgDeSerie.set(g.serie_id, []).get(g.serie_id)).push(s.id);
  }
  const sgStudent = new Map(date.studenti.map((s) => [s.id, s.semigrupa_id]));
  const inscrisi = new Map();
  for (const r of date.inscrieri_optionale) {
    (inscrisi.get(r.disciplina_id) || inscrisi.set(r.disciplina_id, new Set()).get(r.disciplina_id)).add(sgStudent.get(r.student_id));
  }

  const sali = date.sali.map((r) => ({ ...r, cladire: cladiri.get(r.cladire_id)?.cod, dot: new Set(lista(r.dotari)) }));
  const salaById = new Map(sali.map((r) => [r.id, r])), salaByCod = new Map(sali.map((r) => [r.cod, r]));

  const pref = new Map(); // cadru -> culoare pe cele 30 de intervale
  for (const p of date.preferinte_cadre) {
    if (!pref.has(p.cadru_id)) pref.set(p.cadru_id, new Array(NT).fill(null));
    pref.get(p.cadru_id)[p.interval_id - 1] = p.culoare;
  }
  const culoare = (c, t) => pref.get(c)?.[t] || null;

  const acts = date.activitati.map((a) => {
    const d = disc.get(a.disciplina_id);
    let units;
    if (a.formatie_tip === "serie") units = sgDeSerie.get(a.serie_id);
    else if (a.formatie_tip === "grupa") units = sgDeGrupa.get(a.grupa_id);
    else if (a.formatie_tip === "semigrupa") units = [a.semigrupa_id];
    else if (d.tip === "optionala") units = sgDeSerie.get(a.serie_id); // tot anul alege din pachet, în paralel
    else units = [...(inscrisi.get(d.id) || [])];
    const form = a.formatie_tip === "serie" ? serii.get(a.serie_id).cod
      : a.formatie_tip === "grupa" ? grupe.get(a.grupa_id).cod
      : a.formatie_tip === "semigrupa" ? sgr.get(a.semigrupa_id).cod : `${d.cod} (înscriși)`;
    const dotari = lista(a.dotari_necesare);
    const potrivite = sali.filter((r) => r.tip === a.tip_sala && r.capacitate >= a.nr_studenti && dotari.every((x) => r.dot.has(x)));
    return {
      id: a.id, a, d, units, form, cadru: a.cadru_id, pachet: d.pachet_optional || null,
      facultativ: d.tip === "facultativa",
      masti: a.frecventa === "bisaptamanal" ? [1, 2] : [3],
      sali: potrivite.filter((r) => r.activa).sort((x, y) => x.capacitate - y.capacitate),
      saliToate: potrivite, prev: null, eticheta: `${d.nume} ${a.tip} – ${form}`,
    };
  });
  const act = new Map(acts.map((x) => [x.id, x]));

  for (const p of date.orar_anterior) {
    const x = act.get(p.activitate_id);
    if (!x) continue;
    x.prev = { t: (p.zi - 1) * NS + (p.slot - 1), mask: MASCA[p.saptamani], sala: salaByCod.get(p.sala_cod)?.id, cadru: p.cadru_cod };
  }

  // ------------------------------------------------------------------ starea orarului
  const loc = new Map();             // activitate -> {t, mask, sala}
  const occU = new Map(), occC = new Map(), occR = new Map(); // cheie -> [id activitate]
  const push = (m, k, v) => (m.get(k) || m.set(k, []).get(k)).push(v);
  const pull = (m, k, v) => { const l = m.get(k); l.splice(l.indexOf(v), 1); };

  function pune(x, pl) {
    loc.set(x.id, pl);
    for (const u of x.units) push(occU, u * NT + pl.t, x.id);
    push(occC, x.cadru * NT + pl.t, x.id);
    push(occR, pl.sala * NT + pl.t, x.id);
  }
  function scoate(x) {
    const pl = loc.get(x.id); if (!pl) return null;
    loc.delete(x.id);
    for (const u of x.units) pull(occU, u * NT + pl.t, x.id);
    pull(occC, x.cadru * NT + pl.t, x.id);
    pull(occR, pl.sala * NT + pl.t, x.id);
    return pl;
  }

  // activitățile cu care x s-ar suprapune la (t, mask, sala)
  function conflicte(x, t, mask, sala) {
    const out = new Set();
    for (const u of x.units) for (const id of occU.get(u * NT + t) || []) {
      const y = act.get(id);
      if (id !== x.id && loc.get(id).mask & mask && !(x.pachet && x.pachet === y.pachet)) out.add(id);
    }
    for (const id of occC.get(x.cadru * NT + t) || []) if (id !== x.id && loc.get(id).mask & mask) out.add(id);
    for (const id of occR.get(sala * NT + t) || []) if (id !== x.id && loc.get(id).mask & mask) out.add(id);
    return out;
  }
  const salaLibera = (x, t, mask, sala) => !(occR.get(sala * NT + t) || []).some((id) => id !== x.id && loc.get(id).mask & mask);
  const liberFaraSala = (x, t, mask) => {
    for (const u of x.units) for (const id of occU.get(u * NT + t) || [])
      if (id !== x.id && loc.get(id).mask & mask && !(x.pachet && x.pachet === act.get(id).pachet)) return false;
    for (const id of occC.get(x.cadru * NT + t) || []) if (id !== x.id && loc.get(id).mask & mask) return false;
    return true;
  };

  // ------------------------------------------------------------------ costuri
  function costActivitate(x, pl) {
    let c = 0;
    if (x.prev) {
      if (pl.t !== x.prev.t) c += W.mutare;
      else { if (pl.mask !== x.prev.mask) c += W.schimbare_saptamani; if (pl.sala !== x.prev.sala) c += W.schimbare_sala; }
    }
    const col = culoare(x.cadru, pl.t);
    if (col === "portocaliu") c += W.portocaliu; else if (col === "verde") c += W.verde;
    const s = pl.t % NS;
    if (s === 5) c += W.slot_seara; else if (s === 0) c += W.slot_dimineata;
    c += (salaById.get(pl.sala).capacitate - x.a.nr_studenti) * W.sala_prea_mare;
    return c;
  }
  // indicatorii unei zile pentru o listă de intervale ocupate (pe paritate)
  function ziInfo(getIds, zi, cuCladiri, maxOre) {
    const r = { ferestre: 0, cladiri: 0, unice: 0, peste: 0, incarcata: 0, plina: 0 };
    for (const p of [1, 2]) {
      let prim = -1, ultim = -1, n = 0, cl = null, laRand = 0, maxRand = 0;
      for (let s = 0; s < NS; s++) {
        const ids = getIds(zi * NS + s).filter((id) => loc.get(id).mask & p);
        if (!ids.length) { laRand = 0; continue; }
        if (prim < 0) prim = s; ultim = s; n++; maxRand = Math.max(maxRand, ++laRand);
        if (cuCladiri) {
          const c = salaById.get(loc.get(ids[0]).sala).cladire;
          if (cl && c !== cl) r.cladiri += 0.5; cl = c;
        }
      }
      if (n) { r.ferestre += (ultim - prim + 1 - n) / 2; if (n === 1) r.unice += 0.5; if (n > 4) r.peste += (n - 4) / 2; }
      if (n * 2 > maxOre || maxRand >= LIMITE.la_rand) r.incarcata += 0.5; else if (n >= 4) r.plina += 0.5;
    }
    return r;
  }
  const idsUnit = (u) => (t) => (occU.get(u * NT + t) || []).filter((id) => !act.get(id).facultativ);
  const idsCadru = (c) => (t) => occC.get(c * NT + t) || [];
  function costUnitZi(u, zi) {
    const r = ziInfo(idsUnit(u), zi, true, LIMITE.ore_studenti);
    return r.ferestre * W.fereastra + r.cladiri * W.schimbare_cladire + r.unice * W.zi_cu_o_activitate + r.peste * W.peste_4_pe_zi
      + r.incarcata * W.zi_incarcata + r.plina * W.zi_plina;
  }
  const costCadruZi = (c, zi) => {
    const r = ziInfo(idsCadru(c), zi, false, LIMITE.ore_cadre);
    return r.ferestre * W.fereastra_cadru + r.incarcata * W.zi_incarcata_cadru + r.plina * W.zi_plina_cadru;
  };
  // cât de încărcată este ziua pentru cei de la activitatea x (pentru motivul unei mutări)
  function ziGrea(x, zi) {
    const grea = (r) => r.incarcata + (optiuni.evita_zile_pline ? r.plina : 0);
    let g = grea(ziInfo(idsCadru(x.cadru), zi, false, LIMITE.ore_cadre));
    if (!x.facultativ) for (const u of x.units) g += grea(ziInfo(idsUnit(u), zi, true, LIMITE.ore_studenti));
    return g;
  }
  function costZile(x, zile) {
    let c = 0;
    for (const zi of zile) {
      if (!x.facultativ) for (const u of x.units) c += costUnitZi(u, zi);
      c += costCadruZi(x.cadru, zi);
    }
    return c;
  }

  // variante de plasare pentru x (fără să-l mute): {t, mask, sala, cost}
  function variante(x, cuOcupate = false) {
    const out = [];
    for (let t = 0; t < NT; t++) {
      if (culoare(x.cadru, t) === "rosu") continue;
      for (const mask of x.masti) {
        if (!cuOcupate && !liberFaraSala(x, t, mask)) continue;
        // per clădire: sala de anul trecut dacă e liberă, altfel cea mai mică sală potrivită liberă
        if (cuOcupate) { for (const r of x.sali) out.push({ t, mask, sala: r.id }); continue; }
        const alese = new Map();
        for (const r of x.sali) {
          if (!salaLibera(x, t, mask, r.id)) continue;
          if (!alese.has(r.cladire) || (x.prev && r.id === x.prev.sala)) alese.set(r.cladire, r);
        }
        for (const r of alese.values()) out.push({ t, mask, sala: r.id });
      }
    }
    return out;
  }
  // cel mai bun loc liber pentru x (x este scos din orar)
  function celMaiBun(x, exclude = null) {
    let best = null;
    for (const v of variante(x)) {
      if (exclude && v.t === exclude.t && v.mask === exclude.mask && v.sala === exclude.sala) continue;
      const zi = Math.floor(v.t / NS);
      const inainte = costZile(x, [zi]);
      pune(x, v); const dupa = costZile(x, [zi]); scoate(x);
      const c = dupa - inainte + costActivitate(x, v) + rand() * 1e-6;
      if (!best || c < best.cost) best = { ...v, cost: c };
    }
    return best;
  }

  // varianta „orarul de anul trecut, neschimbat, cu datele de acum” (pentru comparație)
  if (optiuni.doar_anterior) {
    for (const x of acts) if (x.prev && x.prev.sala) pune(x, { t: x.prev.t, mask: x.prev.mask, sala: x.prev.sala });
    return { rezultat: construiesteRezultat(new Map()), statistici: null };
  }

  // ------------------------------------------------------------------ 0. orele blocate de administrator: rămân exact unde au fost puse
  // optiuni.blocate = [{ activitate_id, interval_id, saptamani, sala }]; una care ar încălca o regulă obligatorie este ignorată și raportată
  const motiv = new Map();
  const nume = (id) => act.get(id).eticheta;
  const fixe = new Set(), nerespectate = [];
  for (const b of optiuni.blocate || []) {
    const x = act.get(b.activitate_id); if (!x) continue;
    const t = b.interval_id - 1, mask = MASCA[b.saptamani], s = salaByCod.get(b.sala);
    const cu = s ? [...conflicte(x, t, mask, s.id)].map(nume) : [];
    const de_ce = culoare(x.cadru, t) === "rosu" ? `${cadre.get(x.cadru).nume} a marcat ROȘU acest interval`
      : !s || !x.sali.some((r) => r.id === s.id) ? `sala ${b.sala} nu mai este disponibilă sau potrivită`
      : !x.masti.includes(mask) ? "frecvența activității s-a schimbat"
      : cu.length ? `se suprapune cu altă oră blocată: ${cu.join("; ")}` : "";
    if (de_ce) { nerespectate.push({ activitate_id: x.id, eticheta: x.eticheta, de_ce }); continue; }
    pune(x, { t, mask, sala: s.id }); fixe.add(x.id);
    motiv.set(x.id, x.prev ? "blocată aici de administrator" : "activitate nouă, blocată aici de administrator");
  }

  // ------------------------------------------------------------------ 1. păstrăm orarul anterior
  const faraSala = [];
  const ordine = [...acts].sort((x, y) => y.units.length - x.units.length || y.a.nr_studenti - x.a.nr_studenti);
  for (const x of ordine) {
    if (fixe.has(x.id)) continue;
    if (!x.prev) { motiv.set(x.id, x.a.formatie_tip === "grupa" && grupe.get(x.a.grupa_id)?.noua ? "activitate nouă (grupă nouă)" : "activitate nouă"); continue; }
    const { t, mask } = x.prev;
    if (culoare(x.cadru, t) === "rosu") { motiv.set(x.id, `${cadre.get(x.cadru).nume} a marcat ROȘU ${ZILE[Math.floor(t / NS)]} ${ORE[t % NS]}`); continue; }
    const cadruPrev = x.prev.cadru !== cadre.get(x.cadru).cod;
    if (!liberFaraSala(x, t, mask)) {
      const cu = [...conflicte(x, t, mask, -1)].map(nume).join("; ");
      motiv.set(x.id, cadruPrev ? `cadru nou (${cadre.get(x.cadru).nume}), ocupat la ora veche: ${cu}` : `suprapunere la ora veche cu: ${cu}`);
      continue;
    }
    const salaVeche = salaById.get(x.prev.sala);
    if (salaVeche && x.sali.some((r) => r.id === salaVeche.id) && salaLibera(x, t, mask, salaVeche.id)) {
      pune(x, { t, mask, sala: salaVeche.id });
      if (cadruPrev) motiv.set(x.id, `cadru nou (${cadre.get(x.cadru).nume}), ora rămâne aceeași`);
    } else faraSala.push(x);
  }
  // abia după ce toți și-au păstrat sălile, căutăm săli noi pentru cei rămași fără (ca să nu-i deranjăm pe alții)
  for (const x of faraSala) {
    const { t, mask } = x.prev;
    if (!liberFaraSala(x, t, mask)) { motiv.set(x.id, `suprapunere la ora veche cu: ${[...conflicte(x, t, mask, -1)].map(nume).join("; ")}`); continue; }
    const salaVeche = salaById.get(x.prev.sala);
    let sala = null, motivSala = null;
    {
      motivSala = !salaVeche ? "sala veche nu mai există"
        : !salaVeche.activa ? `sala ${salaVeche.cod} este indisponibilă${salaVeche.observatii ? " (" + salaVeche.observatii + ")" : ""}`
        : salaVeche.capacitate < x.a.nr_studenti ? `sala ${salaVeche.cod} are ${salaVeche.capacitate} locuri, formația are ${x.a.nr_studenti}`
        : `sala ${salaVeche.cod} nu mai este potrivită sau liberă`;
      let best = null;
      for (const r of x.sali.filter((r) => salaLibera(x, t, mask, r.id))) {
        const v = { t, mask, sala: r.id }, zi = Math.floor(t / NS);
        pune(x, v); const c = costZile(x, [zi]) + costActivitate(x, v) + (r.cladire !== salaVeche?.cladire) * 5; scoate(x);
        if (!best || c < best.c) best = { c, id: r.id };
      }
      if (best) sala = best.id;
      else {
        // nicio sală liberă: încercăm un schimb – cine ține o sală potrivită la aceeași oră trece într-o altă sală liberă
        const cl0 = salaVeche?.cladire;
        for (const r of [...x.sali].sort((p, q) => (p.cladire !== cl0) - (q.cladire !== cl0))) {
          const ocupanti = (occR.get(r.id * NT + t) || []).filter((id) => loc.get(id).mask & mask);
          const mutari = [];
          for (const id of ocupanti) {
            if (fixe.has(id)) { mutari.length = 0; mutari.push(null); break; }
            const y = act.get(id), py = loc.get(id);
            const cly = salaById.get(py.sala).cladire;
            const alt = [...y.sali].sort((p, q) => (p.cladire !== cly) - (q.cladire !== cly)).find((q) => q.id !== r.id && salaLibera(y, py.t, py.mask, q.id) && !mutari.some((m) => m.sala === q.id));
            if (!alt) { mutari.length = 0; mutari.push(null); break; }
            mutari.push({ y, sala: alt.id });
          }
          if (mutari[0] === null) continue;
          for (const m of mutari) {
            const py = scoate(m.y); pune(m.y, { ...py, sala: m.sala });
            if (!motiv.has(m.y.id)) motiv.set(m.y.id, `și-a cedat sala ${r.cod} pentru ${x.eticheta}`);
          }
          sala = r.id; break;
        }
      }
    }
    if (sala === null) { motiv.set(x.id, motivSala + "; nicio altă sală liberă la aceeași oră"); continue; }
    pune(x, { t, mask, sala });
    motiv.set(x.id, motivSala);
  }

  // ------------------------------------------------------------------ 2. plasăm ce a rămas (cu eliberare de loc dacă e nevoie)
  const coada = acts.filter((x) => !loc.has(x.id)).sort((x, y) => y.units.length - x.units.length);
  const ultimEvacuator = new Map();
  let evacuari = 0;
  while (coada.length && evacuari < 5000) {
    const x = coada.shift();
    const b = celMaiBun(x);
    if (b) { pune(x, b); continue; }
    // niciun loc liber: alegem locul care deranjează cel mai puțin și mutăm activitățile din calea lui
    let best = null;
    for (const v of variante(x, true)) {
      const cf = [...conflicte(x, v.t, v.mask, v.sala)];
      if (cf.some((id) => fixe.has(id) || ultimEvacuator.get(x.id) === id)) continue;
      const c = cf.length * 1000 + cf.reduce((s, id) => s + act.get(id).units.length, 0) + rand() * 50;
      if (!best || c < best.c) best = { v, cf, c };
    }
    if (!best) { motiv.set(x.id, (motiv.get(x.id) || "") + " | NU S-A PUTUT PLASA"); continue; }
    for (const id of best.cf) {
      scoate(act.get(id)); coada.push(act.get(id)); ultimEvacuator.set(id, x.id); evacuari++;
      if (!motiv.has(id)) motiv.set(id, `eliberat loc pentru ${x.eticheta}`);
    }
    pune(x, best.v);
  }
  for (const x of coada) motiv.set(x.id, (motiv.get(x.id) || "") + " | NU S-A PUTUT PLASA");

  // ------------------------------------------------------------------ 3. îmbunătățire pentru studenți (mută doar dacă merită)
  let mutariOpt = 0;
  const plasate = acts.filter((x) => loc.has(x.id) && !fixe.has(x.id));
  for (let i = 0; i < iteratii && plasate.length; i++) {
    const x = plasate[Math.floor(rand() * plasate.length)];
    const vechi = loc.get(x.id);
    const ziV = Math.floor(vechi.t / NS);
    const costCu = costZile(x, [ziV]) + costActivitate(x, vechi);
    scoate(x);
    const costFara = costZile(x, [ziV]);
    const b = celMaiBun(x, vechi);
    const deltaScoatere = costFara - costCu;
    if (b && deltaScoatere + b.cost < -1e-3) {
      const faraX = ziGrea(x, ziV); pune(x, vechi); const descarca = ziGrea(x, ziV) > faraX; scoate(x);
      pune(x, b); mutariOpt++;
      if (!motiv.has(x.id) && x.prev && b.t !== x.prev.t) motiv.set(x.id, culoare(x.cadru, x.prev.t) === "portocaliu" && culoare(x.cadru, b.t) !== "portocaliu"
        ? `${cadre.get(x.cadru).nume} preferă să evite ${ZILE[Math.floor(x.prev.t / NS)]} ${ORE[x.prev.t % NS]} (portocaliu)`
        : descarca && Math.floor(b.t / NS) !== ziV ? `mutat ca ${ZILE[ziV].toLowerCase()} să nu fie o zi prea încărcată`
        : "mutat ca să scadă ferestrele / drumurile între clădiri");
    } else pune(x, vechi);
  }
  for (const x of acts) { // dacă o activitate a ajuns înapoi la ora și sala veche, nu mai are motiv de schimbare
    const pl = loc.get(x.id);
    if (pl && x.prev && pl.t === x.prev.t && pl.mask === x.prev.mask && pl.sala === x.prev.sala && !/cadru nou/.test(motiv.get(x.id) || "")) motiv.delete(x.id);
  }

  // ------------------------------------------------------------------ rezultat + verificări
  const rezultat = construiesteRezultat(motiv);
  return { rezultat, statistici: { ...verifica(rezultat, date), mutari_optimizare: mutariOpt }, blocate_nerespectate: nerespectate, ponderi: W };

  function construiesteRezultat(motiv) { return acts.map((x) => {
    const pl = loc.get(x.id);
    let stare = "neplasată";
    if (pl) {
      if (!x.prev) stare = "nouă";
      else if (pl.t !== x.prev.t) stare = "mutată (altă zi/oră)";
      else if (pl.mask !== x.prev.mask) stare = "altă săptămână (pare/impare)";
      else if (pl.sala !== x.prev.sala) stare = "altă sală";
      else stare = "neschimbată";
    }
    return {
      activitate_id: x.id, disciplina: x.d.nume, disciplina_cod: x.d.cod, tip: x.a.tip, formatie: x.form,
      formatie_tip: x.a.formatie_tip, cadru_id: x.cadru, cadru: `${cadre.get(x.cadru).grad} ${cadre.get(x.cadru).nume} ${cadre.get(x.cadru).prenume[0]}.`,
      zi: pl ? Math.floor(pl.t / NS) + 1 : null, slot: pl ? (pl.t % NS) + 1 : null,
      interval_id: pl ? pl.t + 1 : null, saptamani: pl ? SAPT[pl.mask] : null,
      sala: pl ? salaById.get(pl.sala).cod : null, cladire: pl ? salaById.get(pl.sala).cladire : null,
      nr_studenti: x.a.nr_studenti, culoare_cadru: pl ? culoare(x.cadru, pl.t) || "neutru" : null,
      semigrupe: x.units, pachet: x.pachet, facultativ: x.facultativ,
      stare, motiv: stare === "neschimbată" ? "" : (motiv.get(x.id) || ""),
      anterior: x.prev ? { zi: Math.floor(x.prev.t / NS) + 1, slot: (x.prev.t % NS) + 1, saptamani: SAPT[x.prev.mask], sala: salaById.get(x.prev.sala)?.cod } : null,
    };
  }); }
}

// Verificare independentă (refolosită și pentru orarul anterior sau pentru un orar modificat manual).
export function verifica(rez, date) {
  const sali = new Map(date.sali.map((r) => [r.cod, r]));
  const act = new Map(date.activitati.map((a) => [a.id, a]));
  const pref = new Map(date.preferinte_cadre.map((p) => [`${p.cadru_id}|${p.interval_id}`, p.culoare]));
  const disc = new Map(date.discipline.map((d) => [d.id, d]));
  const probleme = [];
  const ocup = new Map();
  const add = (k, r) => (ocup.get(k) || ocup.set(k, []).get(k)).push(r);
  const masca = (s) => MASCA[s];
  for (const r of rez) {
    if (r.zi == null) { probleme.push(`NEPLASATĂ: ${r.disciplina} ${r.tip} ${r.formatie}`); continue; }
    const a = act.get(r.activitate_id), s = sali.get(r.sala);
    if (!s.activa) probleme.push(`Sală indisponibilă ${s.cod}: ${r.disciplina} ${r.formatie}`);
    if (s.capacitate < a.nr_studenti) probleme.push(`Sală prea mică ${s.cod} (${s.capacitate} < ${a.nr_studenti}): ${r.disciplina} ${r.formatie}`);
    if (s.tip !== a.tip_sala) probleme.push(`Tip sală greșit ${s.cod}: ${r.disciplina} ${r.formatie}`);
    for (const d of lista(a.dotari_necesare)) if (!lista(s.dotari).includes(d)) probleme.push(`Lipsă dotare ${d} în ${s.cod}: ${r.disciplina} ${r.formatie}`);
    if (pref.get(`${r.cadru_id}|${r.interval_id}`) === "rosu") probleme.push(`Interval ROȘU pentru ${r.cadru}: ${r.disciplina} ${r.formatie}`);
    for (const u of r.semigrupe) add(`u|${u}|${r.interval_id}`, r);
    add(`c|${r.cadru_id}|${r.interval_id}`, r);
    add(`r|${r.sala}|${r.interval_id}`, r);
  }
  for (const [k, l] of ocup) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i], b = l[j];
    if (!(masca(a.saptamani) & masca(b.saptamani))) continue;
    if (k[0] === "u" && a.pachet && a.pachet === b.pachet) continue;
    probleme.push(`Suprapunere (${{ u: "semigrupă", c: "cadru", r: "sală" }[k[0]]}): ${a.disciplina} ${a.formatie} / ${b.disciplina} ${b.formatie}, ${ZILE[a.zi - 1]} ${ORE[a.slot - 1]}`);
  }
  // indicatori pentru studenți, pe semigrupă și zi (fără facultative)
  const pe = new Map();
  for (const r of rez) if (r.zi != null && !r.facultativ) for (const u of r.semigrupe) {
    for (const p of [1, 2]) if (masca(r.saptamani) & p) (pe.get(`${u}|${r.zi}|${p}`) || pe.set(`${u}|${r.zi}|${p}`, []).get(`${u}|${r.zi}|${p}`)).push(r);
  }
  let ferestre = 0, schimbari = 0, zileUnice = 0, zile8 = 0;
  for (const l of pe.values()) {
    const sl = [...new Set(l.map((r) => r.slot))].sort((a, b) => a - b);
    ferestre += (sl[sl.length - 1] - sl[0] + 1 - sl.length) / 2;
    if (sl.length === 1) zileUnice += 0.5;
    if (sl.length >= 4) zile8 += 0.5;
    const ord = [...l].sort((a, b) => a.slot - b.slot);
    for (let i = 1; i < ord.length; i++) if (ord[i].slot !== ord[i - 1].slot && ord[i].cladire !== ord[i - 1].cladire) schimbari += 0.5;
  }
  const nr = (f) => rez.filter(f).length;
  return {
    activitati: rez.length,
    plasate: nr((r) => r.zi != null),
    probleme_obligatorii: probleme,
    ferestre_semigrupe: ferestre,
    schimbari_cladire: schimbari,
    zile_cu_o_activitate: zileUnice,
    zile_8_ore: zile8, // semigrupă × zi cu cel puțin 8 ore
    portocalii: nr((r) => r.culoare_cadru === "portocaliu"),
    verzi: nr((r) => r.culoare_cadru === "verde"),
    pe_stare: Object.fromEntries([...new Set(rez.map((r) => r.stare))].map((s) => [s, nr((r) => r.stare === s)])),
  };
}
