// Rulează generatorul în fundal, ca pagina să nu se blocheze.
// aceeași versiune ca pagina (?v=…), ca browserul să nu folosească un generator vechi
const generator = import("./generator.js" + self.location.search);

self.onmessage = async (e) => {
  const { genereaza, verifica } = await generator;
  const { blocate = [], evita_zile_pline = false, ...date } = e.data;
  const anterior = verifica(genereaza(date, { doar_anterior: true }).rezultat, date);
  const r = genereaza(date, { blocate, evita_zile_pline });
  self.postMessage({ generat_la: new Date().toLocaleString("ro-RO"), statistici: r.statistici, statistici_anterior: anterior, rezultat: r.rezultat, blocate_nerespectate: r.blocate_nerespectate });
};
