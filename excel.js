// Fișierele Excel, făcute direct în browser (biblioteca ExcelJS se încarcă doar la prima descărcare).
import { casete, detalii, triunghiuri } from "./diagonala.js";
import { AN_UNIVERSITAR, SEMESTRU, DATE_SIMULATE } from "./config.js";

const ZILE = ["Luni", "Marți", "Miercuri", "Joi", "Vineri"];
const ORE = ["08:00–09:50", "10:00–11:50", "12:00–13:50", "14:00–15:50", "16:00–17:50", "18:00–19:50"];
const CUL_TIP = { C: "F3DDE5", S: "FDF1BF", L: "E2EFE6", P: "E8E4F4" };
const CUL_STARE = { "neschimbată": "FFFFFF", "altă sală": "FFF2CC", "altă săptămână (pare/impare)": "FFF2CC", "mutată (altă zi/oră)": "F8CBAD", "nouă": "C6EFCE", "neplasată": "FF9999" };
const CUL_PREF = { verde: "C6EFCE", portocaliu: "FCE4D6", rosu: "FF9999" };
const linie = { style: "thin", color: { argb: "FF999999" } }, CHENAR = { top: linie, left: linie, bottom: linie, right: linie };
const MIJLOC = { wrapText: true, vertical: "middle", horizontal: "center" };
const plin = (c) => ({ type: "pattern", pattern: "solid", fgColor: { argb: "FF" + c } });
export const titluOrar = (despre) => `Orar FAIMA, sem. ${SEMESTRU}, ${AN_UNIVERSITAR} – ${despre}${DATE_SIMULATE ? " (date simulate)" : ""}`;

const LEGENDA = "Celula tăiată pe diagonală: sus săptămânile impare, jos săptămânile pare.";

let incarcata = null;
function biblioteca() {
  return (incarcata ||= new Promise((ok, nu) => {
    const s = document.createElement("script");
    s.src = "lib/exceljs.min.js"; s.onload = () => ok(window.ExcelJS);
    s.onerror = () => { incarcata = null; s.remove(); nu(new Error("Nu s-a putut încărca partea de Excel. Verificați conexiunea la internet.")); };
    document.head.append(s);
  }));
}
async function descarca(wb, nume) {
  const url = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url; a.download = nume.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w-]+/g, "_").replace(/_+$/, "") + ".xlsx";
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const pagina = (ws, repeta) => { ws.pageSetup = { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: repeta, margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 } }; };
// înălțimea unui rând după text (aproximativ 13 puncte pe linie); Excel nu acceptă mai mult de 409
const inaltime = (text, latime) => Math.min(409, 13 * text.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / latime)), 0) + 6);
// Celulă tăiată pe diagonală: săptămânile impare sus, cele pare jos. Întoarce înălțimea necesară și funcția care
// așază textul după ce se știe înălțimea finală a rândului (o celulă vecină poate fi mai înaltă).
function diagonala(c, sus, jos, latime, marime) {
  const W = Math.round(latime * 1.08 * 10 / marime), t = triunghiuri(sus, jos, Math.round(W * 0.88)), rand = marime * 1.32;
  c.font = { size: marime };
  c.border = { ...CHENAR, diagonal: { up: true, down: false, style: "thin", color: { argb: "FF666666" } } };
  const h = Math.min(409, 2 * t.n * rand + 4);
  return [h, (H) => {
    if (!sus.length || !jos.length) {
      c.value = (sus.length ? t.sus : t.jos).filter(Boolean).join("\n");
      c.alignment = { wrapText: true, vertical: sus.length ? "top" : "bottom", horizontal: sus.length ? "left" : "right" };
      return;
    }
    // Excel nu poate alinia separat cele două jumătăți, așa că textul de jos e împins spre dreapta cu spații
    const gol = Array(Math.max(0, Math.floor((H - h) / rand))).fill("");
    c.value = [...t.sus, ...gol, ...t.jos.map((l) => l && "\u00a0".repeat(Math.max(0, Math.floor((W - 1 - l.length) * 2))) + l)].join("\n");
    c.alignment = { wrapText: true, vertical: "top", horizontal: "left" };
  }];
}
const ordonate = (l) => [...l].sort((a, b) => a.zi - b.zi || a.slot - b.slot || a.formatie.localeCompare(b.formatie));

function antet(ws, rand, valori) {
  valori.forEach((v, i) => { const c = ws.getCell(rand, i + 1); c.value = v; c.font = { bold: true, color: { argb: "FFFFFFFF" } }; c.fill = plin("701C35"); c.alignment = MIJLOC; c.border = CHENAR; });
}
function tabel(wb, nume, coloane, randuri) {
  const ws = wb.addWorksheet(nume);
  antet(ws, 1, coloane.map((c) => c[0]));
  coloane.forEach((c, i) => { ws.getColumn(i + 1).width = c[1]; });
  randuri.forEach((r) => { ws.addRow(r).eachCell({ includeEmpty: true }, (c) => { c.border = CHENAR; c.alignment = { wrapText: true, vertical: "middle" }; }); });
  ws.views = [{ state: "frozen", ySplit: 1 }];
  if (randuri.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: randuri.length + 1, column: coloane.length } };
  pagina(ws, "1:1");
  return ws;
}
const foaieLista = (wb, l) => tabel(wb, "Lista", [["Ziua", 11], ["Interval", 14], ["Disciplina", 36], ["Tip", 6], ["Formația", 22], ["Cadru didactic", 24], ["Sala", 9], ["Săptămâni", 12]],
  ordonate(l).map((r) => [ZILE[r.zi - 1], ORE[r.slot - 1], r.disciplina, r.tip, r.formatie, r.cadru, r.sala, r.saptamani]));

// ------------------------------------------------------------------ ce se vede pe ecran: o săptămână, zilele pe coloane
export async function excelVedere(lista, ce, despre, nume) {
  const X = await biblioteca(), wb = new X.Workbook(), ws = wb.addWorksheet("Orar");
  ws.mergeCells(1, 1, 1, 6); ws.getCell(1, 1).value = titluOrar(despre); ws.getCell(1, 1).font = { bold: true, size: 13 };
  antet(ws, 2, ["Interval", ...ZILE]);
  ws.getColumn(1).width = 13; for (let z = 0; z < 5; z++) ws.getColumn(z + 2).width = 30;
  const l = ordonate(lista);
  let rand = 3;
  for (let s = 1; s <= 6; s++) {
    const pe = ZILE.map((_, z) => casete(l.filter((r) => r.zi === z + 1 && r.slot === s)));
    const n = Math.max(1, ...pe.map((x) => x.length)); // fiecare casetă în celula ei
    for (let i = 0; i < n; i++) {
      let h = n === 1 ? 32 : 0; const deAsezat = [];
      pe.forEach((x, z) => {
        const c = ws.getCell(rand + i, z + 2), k = x[i], r = k?.r;
        c.border = { left: linie, right: linie, ...(i === 0 ? { top: linie } : {}), ...(i === n - 1 ? { bottom: linie } : {}) };
        if (!k) return;
        if (!r) {
          const f = (r) => (r ? [`${r.disciplina} (${r.tip})`, detalii(r, ce)] : []), tip = [k.sus, k.jos].filter(Boolean).map((r) => r.tip);
          const [hd, pune] = diagonala(c, f(k.sus), f(k.jos), 30, 9); h = Math.max(h, hd); deAsezat.push(pune);
          if (tip.every((t) => t === tip[0])) c.fill = plin(CUL_TIP[tip[0]]);
          return;
        }
        const sus = `${r.disciplina} (${r.tip})`, jos = detalii(r, ce);
        c.value = { richText: [{ text: sus, font: { bold: true, size: 10 } }, { text: "\n" + jos, font: { size: 9 } }] };
        c.alignment = MIJLOC; c.fill = plin(CUL_TIP[r.tip]); c.border = CHENAR;
        h = Math.max(h, inaltime(sus + "\n" + jos, 28));
      });
      ws.getRow(rand + i).height = h; deAsezat.forEach((f) => f(h));
    }
    if (n > 1) ws.mergeCells(rand, 1, rand + n - 1, 1);
    const c = ws.getCell(rand, 1); c.value = ORE[s - 1]; c.font = { bold: true }; c.alignment = MIJLOC; c.border = CHENAR;
    rand += n;
  }
  if (l.some((r) => r.saptamani !== "toate")) { ws.getCell(rand, 1).value = LEGENDA; ws.getCell(rand, 1).font = { italic: true, size: 9 }; }
  ws.views = [{ state: "frozen", xSplit: 1, ySplit: 2 }];
  pagina(ws, "1:2");
  foaieLista(wb, l);
  await descarca(wb, "Orar_" + nume);
}

// ------------------------------------------------------------------ orarul complet (administrator)
export async function excelComplet(orar, D, despre) {
  const X = await biblioteca(), wb = new X.Workbook(), R = orar.rezultat.filter((r) => r.zi), st = orar.statistici, sa = orar.statistici_anterior;
  const titlu = titluOrar(despre);
  // rezumat
  let ws = wb.addWorksheet("Rezumat");
  ws.getCell(1, 1).value = titlu; ws.getCell(1, 1).font = { bold: true, size: 13 };
  antet(ws, 3, ["Indicator", "Orarul de anul trecut, cu datele de acum", "Orarul nou"]);
  for (const [n, f] of [["Activități plasate", (x) => x.plasate], ["Reguli obligatorii încălcate", (x) => x.probleme_obligatorii.length], ["Ferestre la studenți", (x) => x.ferestre_semigrupe],
    ["Schimbări de clădire într-o zi", (x) => x.schimbari_cladire], ["Zile cu o singură activitate", (x) => x.zile_cu_o_activitate], ["Ore în intervale portocalii", (x) => x.portocalii], ["Ore în intervale verzi", (x) => x.verzi]])
    ws.addRow([n, sa ? f(sa) : "", f(st)]);
  ws.addRow([]); ws.addRow(["Față de anul trecut", "Nr. activități"]).font = { bold: true };
  for (const [k, v] of Object.entries(st.pe_stare)) { const r = ws.addRow([k, v]); if (CUL_STARE[k]) r.getCell(1).fill = plin(CUL_STARE[k]); }
  ws.addRow([]); ws.addRow([LEGENDA]); ws.addRow(["Culorile de mai sus sunt folosite în foile pe serii. În foaia Profesori, fundalul arată preferința cadrului: verde, portocaliu sau roșu."]);
  if (st.probleme_obligatorii.length) { ws.addRow([]); ws.addRow(["De rezolvat"]).font = { bold: true }; st.probleme_obligatorii.forEach((p) => ws.addRow([p])); }
  [40, 42, 14].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  pagina(ws);

  // câte o foaie pe serie: zile și intervale pe rânduri, semigrupe pe coloane
  for (const serie of D.serii) {
    ws = wb.addWorksheet(serie.cod);
    const grupe = D.grupe.filter((g) => g.serie_id === serie.id), col = [];
    ws.getCell(1, 1).value = `${titlu} – seria ${serie.cod}`; ws.getCell(1, 1).font = { bold: true, size: 12 };
    antet(ws, 2, ["Ziua", "Interval"]); antet(ws, 3, ["", ""]);
    for (const g of grupe) {
      const sg = D.semigrupe.filter((s) => s.grupa_id === g.id), c0 = 3 + col.length;
      sg.forEach((s, i) => { for (const [rd, v] of [[2, i ? "" : `Grupa ${g.cod}${g.noua ? " (nouă)" : ""}`], [3, s.cod]]) { const c = ws.getCell(rd, c0 + i); c.value = v; c.font = { bold: true, color: { argb: "FFFFFFFF" } }; c.fill = plin("701C35"); c.alignment = MIJLOC; c.border = CHENAR; } col.push(s.id); });
      if (sg.length > 1) ws.mergeCells(2, c0, 2, c0 + sg.length - 1);
    }
    ws.mergeCells(2, 1, 3, 1); ws.mergeCells(2, 2, 3, 2);
    for (let z = 1; z <= 5; z++) {
      for (let s = 1; s <= 6; s++) {
        const rd = 4 + (z - 1) * 6 + s - 1, deAsezat = []; let h = 24;
        ws.getCell(rd, 2).value = ORE[s - 1]; ws.getCell(rd, 2).alignment = MIJLOC; ws.getCell(rd, 2).border = CHENAR;
        for (let c = 0; c < col.length; c++) ws.getCell(rd, 3 + c).border = CHENAR;
        const blocuri = [];
        for (const r of R.filter((r) => r.zi === z && r.slot === s && !r.facultativ)) {
          const p = r.semigrupe.map((u) => col.indexOf(u)).filter((i) => i >= 0);
          if (p.length) blocuri.push({ a: Math.min(...p), b: Math.max(...p), r: [r] });
        }
        blocuri.sort((p, q) => p.a - q.a);
        const unite = []; // activitățile care împart aceleași coloane (pare/impare, opționale în paralel) stau în aceeași celulă
        for (const b of blocuri) { const u = unite.at(-1); if (u && b.a <= u.b) { u.b = Math.max(u.b, b.b); u.r.push(...b.r); } else unite.push(b); }
        for (const u of unite) {
          const mare = u.r.some((r) => r.semigrupe.length !== u.b - u.a + 1);
          const linii = (r) => [`${r.disciplina} (${r.tip})`, (mare || r.formatie_tip === "inscrisi") && r.formatie, r.cadru, r.sala].filter(Boolean);
          const c = ws.getCell(rd, 3 + u.a), lat = 24 * (u.b - u.a + 1);
          if (u.b > u.a) ws.mergeCells(rd, 3 + u.a, rd, 3 + u.b);
          if (u.r.every((r) => r.saptamani !== "toate")) {
            const parte = (k) => u.r.filter((r) => r.saptamani === k).flatMap(linii);
            const [hd, pune] = diagonala(c, parte("impare"), parte("pare"), lat, 10); h = Math.max(h, hd); deAsezat.push(pune);
          } else {
            const text = u.r.map((r) => linii(r).join("\n") + (r.saptamani !== "toate" ? `, săpt. ${r.saptamani}` : "")).join("\n—\n");
            c.value = text; c.alignment = MIJLOC; c.font = { size: 10 }; h = Math.max(h, inaltime(text, lat - 2));
          }
          const stare = ["mutată (altă zi/oră)", "nouă", "altă sală", "altă săptămână (pare/impare)"].find((k) => u.r.some((r) => r.stare === k));
          if (stare) c.fill = plin(CUL_STARE[stare]);
        }
        ws.getRow(rd).height = h; deAsezat.forEach((f) => f(h));
      }
      const rz = 4 + (z - 1) * 6; ws.mergeCells(rz, 1, rz + 5, 1);
      const c = ws.getCell(rz, 1); c.value = ZILE[z - 1]; c.font = { bold: true }; c.alignment = { ...MIJLOC, textRotation: 90 }; c.border = CHENAR;
    }
    ws.getColumn(1).width = 6; ws.getColumn(2).width = 14; col.forEach((_, i) => { ws.getColumn(3 + i).width = 24; });
    ws.views = [{ state: "frozen", xSplit: 2, ySplit: 3 }]; pagina(ws, "1:3");
  }

  const F = ordonate(R.filter((r) => r.facultativ));
  if (F.length) tabel(wb, "Facultative", [["Disciplina", 36], ["Tip", 6], ["Cadru didactic", 24], ["Ziua", 11], ["Interval", 14], ["Sala", 9], ["Săptămâni", 12], ["Studenți înscriși", 12]],
    F.map((r) => [r.disciplina, r.tip, r.cadru, ZILE[r.zi - 1], ORE[r.slot - 1], r.sala, r.saptamani, r.nr_studenti]));

  // profesori și săli: un rând pentru fiecare, cele 30 de intervale pe coloane
  const mare = (nume, randuri, cheie, fundal) => {
    const f = wb.addWorksheet(nume); f.getColumn(1).width = 30;
    antet(f, 1, [nume, ...Array.from({ length: 30 }, (_, i) => (i % 6 ? "" : ZILE[i / 6]))]); antet(f, 2, ["", ...Array.from({ length: 30 }, (_, i) => ORE[i % 6].slice(0, 5))]);
    f.mergeCells(1, 1, 2, 1); for (let z = 0; z < 5; z++) f.mergeCells(1, 2 + z * 6, 1, 7 + z * 6);
    randuri.forEach(([k, et], i) => {
      let h = 30; const deAsezat = [], c0 = f.getCell(3 + i, 1); c0.value = et; c0.font = { bold: true }; c0.border = CHENAR; c0.alignment = { wrapText: true, vertical: "middle" };
      for (let t = 1; t <= 30; t++) {
        const c = f.getCell(3 + i, 1 + t), l = R.filter((r) => cheie(r) === k && r.interval_id === t), cul = fundal(k, t);
        c.border = CHENAR; c.alignment = MIJLOC; c.font = { size: 9 };
        if (l.length && l.every((r) => r.saptamani !== "toate")) {
          const parte = (k) => l.filter((r) => r.saptamani === k).flatMap((r) => [`${r.disciplina} (${r.tip})`, `${r.formatie}, ${nume === "Săli" ? r.cadru : r.sala}`]);
          const [hd, pune] = diagonala(c, parte("impare"), parte("pare"), 18, 9); h = Math.max(h, hd); deAsezat.push(pune);
        } else if (l.length) { c.value = l.map((r) => `${r.disciplina} (${r.tip})\n${r.formatie}, ${nume === "Săli" ? r.cadru : r.sala}${r.saptamani !== "toate" ? `, săpt. ${r.saptamani}` : ""}`).join("\n"); h = Math.max(h, inaltime(c.value, 17)); }
        if (cul) c.fill = plin(cul);
      }
      f.getRow(3 + i).height = h; deAsezat.forEach((p) => p(h));
    });
    for (let t = 1; t <= 30; t++) f.getColumn(1 + t).width = 18;
    f.views = [{ state: "frozen", xSplit: 1, ySplit: 2 }]; pagina(f, "1:2");
  };
  const pref = new Map(D.preferinte_cadre.map((p) => [`${p.cadru_id}|${p.interval_id}`, p.culoare]));
  mare("Profesori", [...D.cadre_didactice].sort((a, b) => a.nume.localeCompare(b.nume, "ro")).map((c) => [c.id, `${c.grad} ${c.nume} ${c.prenume}`]), (r) => r.cadru_id, (k, t) => CUL_PREF[pref.get(`${k}|${t}`)]);
  const activa = new Map(D.sali.map((s) => [s.cod, s.activa]));
  mare("Săli", D.sali.map((s) => [s.cod, `${s.cod} (${s.tip}, ${s.capacitate} loc.)${s.activa ? "" : " – inactivă"}`]), (r) => r.sala, (k) => (activa.get(k) ? null : "D9D9D9"));

  const loc = (a) => (a?.zi ? `${ZILE[a.zi - 1]} ${ORE[a.slot - 1]}, ${a.sala}${a.saptamani !== "toate" ? `, săpt. ${a.saptamani}` : ""}` : "—");
  const M = orar.rezultat.filter((r) => r.stare !== "neschimbată");
  ws = tabel(wb, "Modificări", [["Schimbare", 26], ["Disciplina", 34], ["Tip", 6], ["Formația", 22], ["Cadru didactic", 24], ["Anul trecut", 34], ["Acum", 34], ["De ce", 60]],
    M.map((r) => [r.stare, r.disciplina, r.tip, r.formatie, r.cadru, loc(r.anterior), r.zi ? loc(r) : "NEPLASATĂ", r.motiv || ""]));
  M.forEach((r, i) => { ws.getCell(i + 2, 1).fill = plin(CUL_STARE[r.stare] || "FFFFFF"); });
  foaieLista(wb, R);
  await descarca(wb, "Orar_FAIMA_complet");
}
