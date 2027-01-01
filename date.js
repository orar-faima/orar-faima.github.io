// Stratul de date: singurul fișier care vorbește cu Supabase (conturi, citiri, salvări).
import { ADRESA_PUBLICA, SUPABASE_URL, SUPABASE_CHEIE_PUBLICA, AN_UNIVERSITAR, SEMESTRU } from "./config.js";

// Linkul din emailul de resetare aduce înapoi în aplicație cu #…&type=recovery sau, dacă e expirat ori folosit, cu #error=…
// Se citește înainte de createClient, care golește adresa.
const DIN_LINK = new URLSearchParams(location.hash.slice(1));
const SEMN = "parola-noua"; // ține pagina de parolă nouă și după o reîncărcare
const semn = (v) => { try { v ? sessionStorage.setItem(SEMN, "1") : sessionStorage.removeItem(SEMN); } catch {} };
const areSemn = () => { try { return !!sessionStorage.getItem(SEMN); } catch { return false; } };

const sb = SUPABASE_CHEIE_PUBLICA ? window.supabase.createClient(SUPABASE_URL, SUPABASE_CHEIE_PUBLICA) : null;

const BAZA = [
  ["Completați", "Completează"], ["Nu aveți dreptul să modificați", "Nu ai dreptul să modifici"], ["Mutați sau ștergeți", "Mută sau șterge"], ["Adăugați", "Adaugă"],
  ["Verificați", "Verifică"], ["Rulați", "Rulează"], ["Reîncărcați", "Reîncarcă"], ["Scrieți", "Scrie"], ["Alegeți", "Alege"],
];
// mesaje pe înțelesul utilizatorului; cele scrise de noi în bază (în română) trec neschimbate
function mesaj(e) {
  const m = e?.message || String(e);
  if (/invalid login credentials/i.test(m)) return "Emailul sau parola nu sunt corecte.";
  if (/email not confirmed/i.test(m)) return "Contul nu este încă confirmat. Scrie administratorului.";
  if (/rate limit|too many/i.test(m)) return "Prea multe încercări. Așteaptă câteva minute.";
  if (/failed to fetch|networkerror|load failed/i.test(m)) return "Nu se poate ajunge la baza de date. Verifică conexiunea la internet.";
  if (/different from the old|same_password/i.test(m)) return "Parola nouă trebuie să fie diferită de cea veche.";
  if (/weak|password should/i.test(m)) return "Parola nouă este prea simplă. Folosește cel puțin 8 caractere, cu litere și cifre.";
  if (/jwt|refresh token/i.test(m)) return "Sesiunea a expirat. Ieși și intră din nou în cont.";
  // mesajele scrise în funcțiile din bază sunt la plural de politețe; aplicația vorbește la singular
  for (const [v, n] of BAZA) if (m.includes(v)) return m.replaceAll(v, n);
  return m;
}
async function apel(functie, argumente) {
  const { data, error } = await sb.rpc(functie, argumente);
  if (error) throw new Error(mesaj(error));
  return data;
}

export async function esteConectat() {
  if (!sb) return false;
  const { data } = await sb.auth.getSession();
  return !!data.session;
}

// ---- intrarea cu un cod primit pe email
// Emailul la care s-a trimis codul se ține minte o oră: pe telefon, pagina se poate reîncărca după ce omul deschide emailul.
const COD = "cod-trimis", MINUT = 60e3;
export function codInCurs() {
  try { const c = JSON.parse(sessionStorage.getItem(COD)); return c && Date.now() - c.la < 60 * MINUT ? c : null; } catch { return null; }
}
export function uitaCodul() { try { sessionStorage.removeItem(COD); } catch {} }
const FARA_EMAIL = "Conturile de test nu au adrese de email reale. Intră cu parola lor.";
const esteContDeTest = (email) => /[@.]example\.(com|org|net)$/i.test(email.trim());
export async function cereCod(email) {
  email = email.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Introdu adresa de email a contului.");
  if (esteContDeTest(email)) throw new Error(FARA_EMAIL);
  if (!sb) throw new Error("Aplicația nu este încă legată la baza de date.");
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  // un email fără cont primește același răspuns, ca nimeni să nu afle cine este înscris; la „security purposes” codul abia trimis e încă bun
  if (error && !/signups not allowed|security purposes/i.test(error.message)) {
    if (error.status === 429 || /rate limit/i.test(error.message)) throw new Error("S-au cerut prea multe coduri. Folosește ultimul cod primit sau încearcă din nou mai târziu.");
    if (/fetch|network|load failed/i.test(error.message)) throw new Error(mesaj(error));
    throw new Error("Emailul nu a putut fi trimis. Scrie administratorului orarului.");
  }
  const c = { email, la: Date.now() };
  try { sessionStorage.setItem(COD, JSON.stringify(c)); } catch {}
  return c;
}
export async function intraCuCod(email, cod) {
  cod = cod.replace(/\s/g, "");
  if (!/^\d{6,10}$/.test(cod)) throw new Error("Introdu codul din email, doar cifre.");
  const { error } = await sb.auth.verifyOtp({ email, token: cod, type: "email" });
  if (error) throw new Error(/expired|invalid|otp/i.test(error.message) ? "Codul nu este corect sau a expirat." : mesaj(error));
  uitaCodul();
}
// Contul are o parolă aleasă de om? Semnul „are_parola” stă pe cont, în Supabase Auth; cine a intrat cu parola o are sigur.
// Întoarce { email } dacă s-a intrat cu un cod și parola trebuie aleasă, altfel null.
export async function trebuieParola() {
  const { data } = await sb.auth.getSession(), u = data.session?.user;
  if (!u || u.user_metadata?.are_parola) return null;
  let cu = true;
  try {
    const t = JSON.parse(atob(data.session.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    cu = !t.amr || t.amr.some((x) => x.method === "password");
  } catch {}
  if (!cu) return { email: u.email };
  sb.auth.updateUser({ data: { are_parola: true } }).catch(() => {}); // conturile cu parolă dinainte de acest semn
  return null;
}
export async function autentifica(email, parola) {
  if (!sb) return { eroare: "Aplicația nu este încă legată la baza de date (lipsește cheia publică din config.js)." };
  if (!email.trim() || !parola) return { eroare: "Introdu emailul și parola." };
  const { error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: parola });
  return error ? { eroare: mesaj(error) } : {};
}

// ---- „Am uitat parola”
// null = nu se vine dintr-un link de resetare; { email } = se poate pune parola nouă; { gresit } = link expirat sau folosit
export async function resetareInCurs() {
  const gresit = DIN_LINK.has("error") || DIN_LINK.has("error_code"), nou = DIN_LINK.get("type") === "recovery";
  if (!sb || (!gresit && !nou && !areSemn())) return null;
  const { data } = await sb.auth.getSession(); // așteaptă și citirea linkului de către Supabase
  if (gresit || nou) history.replaceState(null, "", location.pathname);
  if (gresit || !data.session) { semn(false); return gresit || nou ? { gresit: true } : null; }
  semn(true);
  return { email: data.session.user.email };
}
export async function cereResetare(email) {
  email = email.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Introdu adresa de email a contului.");
  if (esteContDeTest(email)) throw new Error(FARA_EMAIL);
  if (!sb) throw new Error("Aplicația nu este încă legată la baza de date.");
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: ADRESA_PUBLICA });
  if (!error) return email;
  if (/security purposes/i.test(error.message)) throw new Error("Tocmai s-a trimis un email. Așteaptă un minut și încearcă din nou.");
  if (error.status === 429 || /rate limit/i.test(error.message)) throw new Error("S-au cerut prea multe emailuri. Caută emailul primit deja sau încearcă din nou peste o oră.");
  if (/fetch|network|load failed/i.test(error.message)) throw new Error(mesaj(error));
  throw new Error("Emailul nu a putut fi trimis. Scrie administratorului orarului, care îți poate da o parolă nouă.");
}
export async function puneParolaNoua(noua) {
  const { error } = await sb.auth.updateUser({ password: noua, data: { are_parola: true } });
  if (error) throw new Error(/session|jwt|refresh token/i.test(error.message) ? "Sesiunea a expirat. Cere un cod sau un link nou." : mesaj(error));
  semn(false);
  try { await sb.auth.signOut({ scope: "others" }); } catch {} // cine era intrat cu parola veche pe alt dispozitiv este scos
}
export async function renuntaLaResetare() { semn(false); await iesire(); }

// Parola veche se verifică printr-o autentificare nouă, ca nimeni să nu o poată schimba de pe un calculator lăsat deschis.
export async function schimbaParola(veche, noua) {
  const { data } = await sb.auth.getSession();
  if (!data.session) throw new Error("Sesiunea a expirat. Ieși și intră din nou în cont.");
  const v = await sb.auth.signInWithPassword({ email: data.session.user.email, password: veche });
  if (v.error) throw new Error(/invalid login credentials/i.test(v.error.message) ? "Parola actuală nu este corectă." : mesaj(v.error));
  const { error } = await sb.auth.updateUser({ password: noua, current_password: veche });
  if (error) throw new Error(mesaj(error));
}

// scope local: ieșirea de aici nu închide sesiunile de pe alte dispozitive
// Turul ghidat pornește singur o singură dată pentru fiecare cont, pe orice calculator; semnul stă pe cont, în Supabase Auth.
export async function turVazutPeCont() {
  const { data } = await sb.auth.getSession();
  return !!data.session?.user?.user_metadata?.tur_vazut;
}
export async function noteazaTurul() { try { await sb.auth.updateUser({ data: { tur_vazut: true } }); } catch {} }

export async function iesire() { await sb.auth.signOut({ scope: "local" }); }

// Termenul pentru preferințe: { termen, deschis, trimise }. null = scriptul 06 nu a fost încă rulat în bază; totul merge ca fără termen.
export async function starePreferinte() {
  return apelOptional("stare_preferinte");
}
// null dacă funcția nu există încă în bază (scriptul ei nu a fost rulat)
async function apelOptional(functie, argumente) {
  const { data, error } = await sb.rpc(functie, argumente);
  if (!error) return data;
  if (error.code === "PGRST202" || error.code === "42883") return null;
  throw new Error(mesaj(error));
}

// ---------------------------------------------------------------- datele semestrului și linkul public (scriptul 08)
export const seteazaSemestrul = (s) => apel("seteaza_semestrul", { p_inceput: s.inceput, p_saptamani: s.saptamani, p_vacanta_de_la: s.vacanta_de_la, p_vacanta_pana_la: s.vacanta_pana_la });
// structura anului universitar (scriptul 14): înlocuiește toate perioadele unui an; întoarce setările, ca setari_semestru
export const salveazaStructura = (perioade) => apel("salveaza_structura", { p_an: AN_UNIVERSITAR, p_perioade: perioade });
export const seteazaLinkPublic = (pornit) => apel("seteaza_link_public", { p_pornit: pornit });
// orarul publicat al unei grupe sau semigrupe, fără cont; null = linkurile sunt oprite sau codul nu există
export const orarPublic = (cod) => apelOptional("orar_public", { p_cod: cod });
// tot orarul publicat, fără cont, pentru căutare și ecranul din hol (scriptul 10); null = oprit
export const programPublic = () => (sb ? apelOptional("program_public") : Promise.resolve(null));
export const seteazaCautarePublica = (pornit) => apel("seteaza_cautare_publica", { p_pornit: pornit });

// ---------------------------------------------------------------- lacătul și jurnalul (scriptul 12); doar administratorul
// [{ activitate_id, interval_id, sala, saptamani }]; null = scriptul 12 nu a fost încă rulat în bază
export const oreBlocate = () => apelOptional("ore_blocate_lista");
export const blocheazaOra = (r) => apel("blocheaza_ora", { p_activitate: r.activitate_id, p_interval: r.interval_id, p_sala: r.sala, p_saptamani: r.saptamani });
export const deblocheazaOra = (id) => apel("deblocheaza_ora", { p_activitate: id });
export const PAGINA_JURNAL = 50;
export const citesteJurnalul = (inainte, actiuni) => apelOptional("citeste_jurnalul", { p_inainte: inainte, p_actiuni: actiuni, p_limita: PAGINA_JURNAL });

// iso sau null (fără termen); doar administratorul
export async function seteazaTermen(iso) { return apel("seteaza_termen_preferinte", { p_termen: iso }); }

// Tot ce are voie să vadă utilizatorul curent. Întoarce { cont, date, orar, prefActualizate, termen }.
export async function incarca() {
  const [r, termen, semestru, blocate] = await Promise.all([apel("incarca_date"), starePreferinte(), apelOptional("setari_semestru"), oreBlocate()]);
  const prefActualizate = {};
  for (const p of r.date.preferinte_cadre) {
    if (p.actualizat_la && !(prefActualizate[p.cadru_id]?.iso >= p.actualizat_la))
      prefActualizate[p.cadru_id] = { iso: p.actualizat_la, la: new Date(p.actualizat_la).toLocaleString("ro-RO") };
  }
  for (const [id, iso] of Object.entries(termen?.trimise || {})) prefActualizate[id] = { iso, la: new Date(iso).toLocaleString("ro-RO") };
  return { ...r, prefActualizate, termen, semestru, blocate };
}

// înlocuiește tot calendarul profesorului conectat; întoarce data salvării
export async function salveazaPreferinte(lista) {
  const la = await apel("salveaza_preferinte", { p_lista: lista.map(({ interval_id, culoare, observatie }) => ({ interval_id, culoare, observatie })) });
  return new Date(la).toLocaleString("ro-RO");
}

// salvează orarul ca versiune nouă, apoi îl publică (baza reverifică regulile obligatorii)
export async function publicaOrar(orar) {
  const id = await apel("salveaza_versiune", { p_orar: orar, p_an_universitar: AN_UNIVERSITAR, p_semestru: SEMESTRU });
  try { await apel("publica_versiune", { p_versiune: id }); }
  catch (e) { // refuzat: nu lăsăm în bază o versiune pe care n-o mai folosește nimeni
    await sb.from("versiuni_orar").delete().eq("id", id).eq("stare", "ciorna");
    throw e;
  }
}

// ---------------------------------------------------------------- istoricul (doar administratorul are acces la aceste tabele)
const verifica = ({ data, error }) => { if (error) throw new Error(mesaj(error)); return data; };

export async function versiuni() {
  return verifica(await sb.from("versiuni_orar").select("id,stare,generat_la,publicat_la,statistici,statistici_anterior")
    .eq("an_universitar", AN_UNIVERSITAR).eq("semestru", SEMESTRU).in("stare", ["publicat", "arhivat"]).order("publicat_la", { ascending: false }));
}
// o versiune întreagă, în același format ca orarul publicat
export async function versiune(id) {
  const [v, rezultat] = await Promise.all([
    sb.from("versiuni_orar").select("id,generat_la,statistici,statistici_anterior").eq("id", id).single().then(verifica),
    sb.from("v_orar").select("*").eq("versiune_id", id).order("activitate_id").then(verifica),
  ]);
  return { versiune_id: v.id, generat_la: v.generat_la, statistici: v.statistici, statistici_anterior: v.statistici_anterior, rezultat };
}
// baza verifică din nou regulile obligatorii, cu datele și preferințele de acum
export async function republica(id) { await apel("publica_versiune", { p_versiune: id }); }

// ---------------------------------------------------------------- gestionarea datelor (scriptul 17); doar administratorul
// listele care nu vin cu incarca_date; pornit = false cât timp scriptul 17 nu a fost rulat, iar datele se pot doar vedea
export async function nomenclatoare() {
  const [dotari, departamente, proba] = await Promise.all([sb.from("dotari").select("id,cod").then(verifica), sb.from("departamente").select("id,cod,nume").then(verifica),
    apelOptional("folosiri_rand", { p_tabel: "dotari", p_id: 0 })]);
  return { dotari, departamente, pornit: !!proba };
}
export const folosiriRand = (tabel, id) => apel("folosiri_rand", { p_tabel: tabel, p_id: id });
export const salveazaRand = (tabel, id, date) => apel("salveaza_rand", { p_tabel: tabel, p_id: id, p_date: date }); // id null = rând nou
export const stergeRand = (tabel, id) => apel("sterge_rand", { p_tabel: tabel, p_id: id });
