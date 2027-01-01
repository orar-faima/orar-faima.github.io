// Desenul animat de pe pagina de intrare: un orar fără text, care se aranjează singur, ca în generator.
// C curs, S seminar, L laborator, P proiect. Toate așezările au aceleași 16 căsuțe.
const ASEZARI = [
  ["CSL..", "SCSLC", "L.CSS", "PL.C.", "..L..", "....."],
  [".CSL.", "SCLC.", "LSCS.", "LPSL.", ".C...", "....."],
  ["....C", "C.L.S", "SLC.L", "LSP.C", "S.LCS", "....."],
];
const LIN = "cubic-bezier(.4,0,.15,1)", SARE = "cubic-bezier(.25,1.35,.4,1)";
const locuri = (a) => a.flatMap((rand, r) => [...rand].map((t, c) => ({ t, c, r }))).filter((x) => x.t !== ".");
const unde = (x) => `grid-column:${x.c + 1};grid-row:${x.r + 2}`;

export const desen = (zile) => `<div class="foaie" aria-hidden="true">${zile.map((z, i) => `<em style="grid-column:${i + 1};grid-row:1">${z.slice(0, 2)}</em>`).join("")}
  ${Array.from({ length: 30 }, (_, k) => `<u style="${unde({ c: k % 5, r: Math.floor(k / 5) })}"></u>`).join("")}${locuri(ASEZARI[0]).map((x) => `<i class="${x.t}" style="${unde(x)}"></i>`).join("")}</div>`;

export function anima(foaie) {
  if (!foaie || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const goale = [...foaie.querySelectorAll("u")], cutii = [...foaie.querySelectorAll("i")], poz = new Map(cutii.map((b, k) => [b, { ...locuri(ASEZARI[0])[k] }]));
  const stai = (ms) => new Promise((ok) => setTimeout(ok, ms)), alege = (l) => l[Math.floor(Math.random() * l.length)];
  const celula = (c, r) => goale[r * 5 + c], laLoc = (c, r) => cutii.find((b) => poz.get(b).c === c && poz.get(b).r === r);
  const libere = () => goale.map((_, k) => ({ c: k % 5, r: Math.floor(k / 5) })).filter((x) => !laLoc(x.c, x.r));
  const ocupate = new Set(); // căsuțele aflate în mișcare
  // animațiile se opresc cât timp se completează formularul sau fila nu se vede
  const liniste = async () => { while (foaie.isConnected && (document.hidden || document.querySelector("#l-zona form")?.contains(document.activeElement))) await stai(300); return foaie.isConnected; };

  // mută căsuța în celula dată; de la locul vechi până la cel nou merge pe un arc
  function muta(b, c, r, { ms = 650, intarziere = 0, arc = 18, ease = LIN } = {}) {
    const p = poz.get(b), a = celula(p.c, p.r), z = celula(c, r), dx = a.offsetLeft - z.offsetLeft, dy = a.offsetTop - z.offsetTop;
    Object.assign(p, { c, r }); b.style.gridColumn = c + 1; b.style.gridRow = r + 2; b.style.zIndex = 2; ocupate.add(b);
    const m = b.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx / 2}px,${dy / 2 - arc}px) scale(1.07)`, boxShadow: "0 14px 24px #2a0a1566", offset: 0.5 }, { transform: "none" }], { duration: ms, delay: intarziere, easing: ease, fill: "backwards" });
    return m.finished.catch(() => {}).then(() => { b.style.zIndex = ""; ocupate.delete(b); });
  }
  const inel = (el, culoare = "#fff") => el.animate([{ boxShadow: `0 0 0 0 ${culoare}` }, { boxShadow: `0 0 0 4px ${culoare}`, offset: 0.3 }, { boxShadow: `0 0 0 14px ${culoare === "#fff" ? "#ffffff00" : "#f2c81100"}` }], { duration: 800, easing: "ease-out" }).finished.catch(() => {});

  // 1. căsuțele vin împrăștiate și își găsesc locul
  const aduna = () => Promise.all(cutii.map((b, k) => b.animate([
    { opacity: 0, transform: `translate(${Math.random() * 340 - 60}px,${Math.random() * 520 - 260}px) rotate(${Math.random() * 140 - 70}deg) scale(.6)` },
    { opacity: 1, transform: `translate(${Math.random() * 60 - 20}px,${Math.random() * 60 - 30}px) rotate(${Math.random() * 24 - 12}deg)`, offset: 0.55 },
    { opacity: 1, transform: "none" }], { duration: 1100, delay: k * 45, easing: LIN, fill: "backwards" }).finished.catch(() => {})));

  // 2. două ore cad în același loc, se ciocnesc, iar una își găsește un interval liber
  async function suprapunere() {
    const b = alege(cutii), t = alege(cutii.filter((x) => x.className !== b.className && Math.abs(poz.get(x).c - poz.get(b).c) + Math.abs(poz.get(x).r - poz.get(b).r) > 1)), p = { ...poz.get(t) };
    const lib = alege(libere()), a = celula(poz.get(b).c, poz.get(b).r), z = celula(p.c, p.r), dx = z.offsetLeft - a.offsetLeft, dy = z.offsetTop - a.offsetTop;
    ocupate.add(b); ocupate.add(t); b.style.zIndex = 3;
    const peste = `translate(${dx + 9}px,${dy - 9}px)`;
    await b.animate([{ transform: "none" }, { transform: peste }], { duration: 650, easing: LIN, fill: "forwards" }).finished.catch(() => {});
    const tremura = (baza) => [0, -5, 5, -4, 4, 0].map((x) => ({ transform: `${baza} translateX(${x}px)`, boxShadow: "0 0 0 3px #701C35,0 0 0 5px #fff" }));
    await Promise.all([b.animate(tremura(peste), 420).finished, t.animate(tremura(""), 420).finished]).catch(() => {});
    const q = celula(lib.c, lib.r); inel(q, "#F2C811"); await stai(260);
    b.getAnimations().forEach((x) => x.cancel());
    Object.assign(poz.get(b), lib); b.style.gridColumn = lib.c + 1; b.style.gridRow = lib.r + 2;
    await b.animate([{ transform: `translate(${z.offsetLeft - q.offsetLeft + 9}px,${z.offsetTop - q.offsetTop - 9}px)` }, { transform: "none" }], { duration: 700, easing: SARE }).finished.catch(() => {});
    b.style.zIndex = ""; ocupate.delete(b); ocupate.delete(t); await inel(b);
  }

  // 3. tot orarul se rearanjează, ca un val, de luni până vineri
  async function val(asezare) {
    const tinte = locuri(asezare), ramase = new Set(cutii), cine = [];
    for (const x of tinte) { // fiecare loc ia căsuța de același fel cea mai apropiată
      const b = [...ramase].filter((q) => q.className === x.t).sort((m, n) => Math.hypot(poz.get(m).c - x.c, poz.get(m).r - x.r) - Math.hypot(poz.get(n).c - x.c, poz.get(n).r - x.r))[0];
      ramase.delete(b); cine.push([b, x]);
    }
    await Promise.all(cine.map(([b, x]) => poz.get(b).c === x.c && poz.get(b).r === x.r
      ? b.animate([{ transform: "none" }, { transform: "scale(.9)" }, { transform: "none" }], { duration: 420, delay: x.c * 90 + x.r * 35 }).finished.catch(() => {})
      : muta(b, x.c, x.r, { ms: 800, intarziere: x.c * 90 + x.r * 35, arc: 26 })));
  }

  // la apăsare, căsuța sare într-un loc liber, iar vecinele tresar
  let ocupat = true;
  foaie.onclick = async (e) => {
    const b = e.target.closest("i"); if (!b || ocupat || ocupate.has(b)) return;
    const lib = alege(libere()); await muta(b, lib.c, lib.r, { arc: 40, ease: SARE }); inel(b);
    for (const n of cutii) { const p = poz.get(n); if (n !== b && !ocupate.has(n) && Math.abs(p.c - lib.c) + Math.abs(p.r - lib.r) === 1) n.animate([{ transform: "none" }, { transform: `translate(${(p.c - lib.c) * 5}px,${(p.r - lib.r) * 5}px)` }, { transform: "none" }], { duration: 320, easing: "ease-out" }); }
  };
  (async () => {
    await aduna();
    for (let k = 1; ; k++) {
      for (const pas of [suprapunere, () => val(ASEZARI[k % ASEZARI.length])]) {
        ocupat = false; await stai(1100); if (!(await liniste())) return;
        ocupat = true; while (ocupate.size) await stai(50);
        await pas();
      }
    }
  })();
}
