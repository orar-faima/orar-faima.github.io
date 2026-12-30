// Rulează generatorul în fundal, ca pagina să nu se blocheze.
import { genereaza, verifica } from "./generator.js";

self.onmessage = (e) => {
  const date = e.data;
  const anterior = verifica(genereaza(date, { doar_anterior: true }).rezultat, date);
  const r = genereaza(date);
  self.postMessage({ generat_la: new Date().toLocaleString("ro-RO"), statistici: r.statistici, statistici_anterior: anterior, rezultat: r.rezultat });
};
