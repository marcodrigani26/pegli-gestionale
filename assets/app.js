/* Pegli Fitness Club · gestionale staff
   Pagina unica: legge e scrive il database Supabase (schema "palestra").
   La chiave qui sotto è quella pubblica: i dati sono protetti dalle regole
   del database, che fanno vedere tutto solo a proprietario e staff. */
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm";

const SUPABASE_URL = "https://hgkoxppcybxjetpqnlyr.supabase.co";
const SUPABASE_KEY = "sb_publishable_zHYBdl25wsNhmPmKJW6nsQ_WfMfMFys";
const db = createClient(SUPABASE_URL, SUPABASE_KEY, { db: { schema: "palestra" } });

const app = document.getElementById("app");
let io = null;            // { id, nome, email, ruolo }
let timer = null;         // aggiornamento automatico della pagina Oggi

/* ------------------------------------------------------------ attrezzi */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const oggiISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const mezzanotte = (iso) => new Date(iso + "T00:00:00").toISOString();
const piuGiorni = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const data = (iso) => (iso ? new Date(String(iso).length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" }) : "—");
const dataBreve = (iso) => (iso ? new Date(String(iso).length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("it-IT", { day: "numeric", month: "short" }) : "—");
const ora = (iso) => (iso ? new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) : "—");
const quando = (iso) => (iso ? new Date(iso).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const euro = (n) => (n == null ? "—" : Number(n).toLocaleString("it-IT", { style: "currency", currency: "EUR" }));
const mese = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("it-IT", { month: "short", year: "2-digit" });
const durata = (iv) => { if (!iv) return "—"; const m = String(iv).match(/(\d+):(\d+)/); return m ? `${+m[1] ? +m[1] + " h " : ""}${+m[2]} min` : iv; };
const iniziali = (n, c) => ((n || "")[0] || "") + ((c || "")[0] || "");
const proprietario = () => io && io.ruolo === "proprietario";

function toast(msg, ko = false) {
  const t = $("#toast");
  t.textContent = msg; t.className = "on" + (ko ? " ko" : "");
  clearTimeout(t._h); t._h = setTimeout(() => (t.className = ""), 3500);
}
function errore(e) {
  console.error(e);
  const m = (e && (e.message || e.error_description)) || "Qualcosa non ha funzionato.";
  toast(m.includes("JWT") ? "Sessione scaduta: accedi di nuovo." : m, true);
}
async function q(promessa) {
  const { data: d, error } = await promessa;
  if (error) throw error;
  return d;
}

const IC = {
  oggi: '<path d="M3 12l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  iscritti: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17.5" cy="9" r="2.4"/><path d="M16.5 14.6c2.7.2 4.5 2.1 4.5 4.9"/>',
  accessi: '<path d="M4 21V4h11v17"/><path d="M15 21h5"/><path d="M11 12h.01"/>',
  stat: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  imp: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  cerca: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  piu: '<path d="M12 5v14M5 12h14"/>',
  esci: '<path d="M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M15 8l4 4-4 4M19 12H9"/>',
};
const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

function badgeSituazione(s) {
  if (!s) return "";
  const cls = s === "in regola" ? "ok" : /scadut|senza|cessato|esaurito/.test(s) ? "ko" : "att";
  return `<span class="badge ${cls}">${esc(s)}</span>`;
}
function badgeStato(s) {
  const map = { attivo: "ok", valido: "ok", in_scadenza: "att", futuro: "neutro", scaduto: "ko", esaurito: "ko", annullato: "ko", sospeso: "att", senza_scadenza: "neutro" };
  return `<span class="badge ${map[s] || "neutro"}">${esc(String(s || "").replace("_", " "))}</span>`;
}

/* ------------------------------------------------------------ accesso */
async function avvio() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return mostraLogin();
  try {
    const righe = await q(db.rpc("io"));
    io = righe && righe[0];
  } catch (e) { io = null; }
  if (!io) return mostraLogin("Questo account non è abilitato al gestionale. Chiedi al proprietario di aggiungerti.");
  addEventListener("hashchange", instrada);
  instrada();
}

function mostraLogin(msg = "") {
  clearInterval(timer);
  app.innerHTML = `<div class="login"><form class="card form" id="f-login">
    <div class="marchio"><span class="barre"><i></i><i></i><i></i></span><span>Pegli Fitness Club<small>Gestionale staff</small></span></div>
    ${msg ? `<p class="nota">${esc(msg)}</p>` : ""}
    <label class="campo">Email<input type="email" name="email" autocomplete="username" required></label>
    <label class="campo">Password<input type="password" name="password" autocomplete="current-password" required></label>
    <p class="errore" id="login-err" hidden></p>
    <button class="btn" type="submit">Entra</button>
    <button class="btn vuoto" type="button" id="dimenticata">Password dimenticata</button>
    ${msg ? '<button class="btn vuoto" type="button" id="esci">Esci da questo account</button>' : ""}
  </form></div>`;
  const f = $("#f-login");
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#login-err"); err.hidden = true;
    const { error } = await db.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
    if (error) { err.textContent = "Email o password non corretti."; err.hidden = false; return; }
    avvio();
  });
  $("#dimenticata").addEventListener("click", async () => {
    const email = f.email.value.trim();
    if (!email) { toast("Scrivi prima la tua email.", true); return; }
    const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/#/nuova-password" });
    error ? errore(error) : toast("Ti abbiamo mandato un'email per scegliere una nuova password.");
  });
  $("#esci")?.addEventListener("click", async () => { await db.auth.signOut(); mostraLogin(); });
}

db.auth.onAuthStateChange((evento) => {
  if (evento === "PASSWORD_RECOVERY") nuovaPassword();
  if (evento === "SIGNED_OUT") { io = null; mostraLogin(); }
});

function nuovaPassword() {
  app.innerHTML = `<div class="login"><form class="card form" id="f-np">
    <div class="marchio"><span class="barre"><i></i><i></i><i></i></span><span>Nuova password</span></div>
    <label class="campo">Nuova password <small>almeno 10 caratteri</small><input type="password" name="p" minlength="10" autocomplete="new-password" required></label>
    <button class="btn">Salva e entra</button></form></div>`;
  $("#f-np").addEventListener("submit", async (e) => {
    e.preventDefault();
    const { error } = await db.auth.updateUser({ password: e.target.p.value });
    if (error) return errore(error);
    toast("Password aggiornata."); location.hash = "#/"; avvio();
  });
}

/* ------------------------------------------------------------ struttura e percorsi */
const VOCI = [
  ["#/", "oggi", "Oggi"],
  ["#/iscritti", "iscritti", "Iscritti"],
  ["#/accessi", "accessi", "Accessi"],
  ["#/statistiche", "stat", "Statistiche", true],
  ["#/impostazioni", "imp", "Impostazioni", true],
];

function guscio(contenuto, attivo) {
  return `<div class="shell">
    <aside class="side">
      <div class="marchio"><span class="barre"><i></i><i></i><i></i></span><span>Pegli<small>Gestionale</small></span></div>
      <nav class="nav">${VOCI.filter((v) => !v[3] || proprietario()).map(([h, i, t]) =>
        `<a href="${h}"${attivo === h ? ' aria-current="page"' : ""}>${ic(i)}<span>${t}</span></a>`).join("")}<a href="#" class="solo-tel" data-logout>${ic("esci")}<span>Esci</span></a></nav>
      <div class="chi"><b>${esc(io.nome)}</b><span class="muted">${esc(io.ruolo)}</span><br>
        <a href="#" data-logout class="muted small">Esci</a></div>
    </aside>
    <main class="main" id="main">${contenuto}</main></div>`;
}

async function instrada() {
  clearInterval(timer);
  const h = location.hash || "#/";
  const [, sez, id, extra] = h.split("/");
  const pagine = {
    "": [paginaOggi, "#/"],
    iscritti: [id === "nuovo" ? () => paginaFormIscritto() : id ? (extra === "modifica" ? () => paginaFormIscritto(id) : () => paginaIscritto(id)) : paginaIscritti, "#/iscritti"],
    accessi: [paginaAccessi, "#/accessi"],
    statistiche: [paginaStatistiche, "#/statistiche"],
    impostazioni: [paginaImpostazioni, "#/impostazioni"],
    "nuova-password": [null],
  };
  if (sez === "nuova-password") return nuovaPassword();
  const [fn, voce] = pagine[sez || ""] || pagine[""];
  app.innerHTML = guscio('<div class="caricamento" style="min-height:50vh"><span class="barre"><i></i><i></i><i></i></span></div>', voce);
  $$("[data-logout]").forEach((l) => l.addEventListener("click", async (e) => { e.preventDefault(); await db.auth.signOut(); }));
  window.scrollTo(0, 0);
  try { await fn(); } catch (e) {
    errore(e);
    $("#main").innerHTML = `<div class="card"><h2>Non riesco a caricare i dati</h2><p class="muted">${esc(e.message || e)}</p></div>`;
  }
}

/* ------------------------------------------------------------ OGGI */
async function paginaOggi() {
  const oggi = oggiISO();
  const inizioMese = oggi.slice(0, 8) + "01";
  const [presenze, ultimi, scadenze, daSistemare, incassi] = await Promise.all([
    q(db.from("v_presenze").select("iscritto_id,iscritto,entrata,uscita").gte("entrata", mezzanotte(oggi)).order("entrata", { ascending: false })),
    q(db.from("accessi").select("momento,direzione,esito,motivo,iscritto_id,codice_letto,iscritti(nome,cognome)").gte("momento", mezzanotte(oggi)).order("momento", { ascending: false }).limit(12)),
    q(db.from("v_scadenze").select("*").gte("scade_il", oggi).lte("scade_il", piuGiorni(oggi, 7)).order("scade_il")),
    q(db.from("v_iscritti").select("id,nome,cognome,situazione,da_pagare").eq("stato", "attivo").or('situazione.like."da sistemare*",da_pagare.gt.0').limit(30)),
    proprietario() ? q(db.from("pagamenti").select("importo").gte("pagato_il", inizioMese)) : Promise.resolve(null),
  ]);
  const { count: nAttivi } = await db.from("v_iscritti").select("id", { count: "exact", head: true }).in("abbonamento_stato", ["attivo", "in_scadenza"]);
  const dentro = presenze.filter((p) => !p.uscita);
  const totMese = incassi ? incassi.reduce((s, p) => s + Number(p.importo), 0) : null;

  $("#main").innerHTML = `
    <div class="testa"><div><h1>Oggi</h1><p class="muted">${new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}</p></div>
      <div class="azioni"><a class="btn" href="#/iscritti/nuovo">${ic("piu")} Nuovo iscritto</a></div></div>
    <div class="griglia g4" style="margin-bottom:16px">
      <div class="card kpi oro"><b class="num">${dentro.length}</b><span>in palestra adesso</span></div>
      <div class="card kpi"><b class="num">${presenze.length}</b><span>entrate oggi</span></div>
      <div class="card kpi"><b class="num">${nAttivi ?? "—"}</b><span>iscritti con abbonamento valido</span></div>
      ${totMese != null ? `<div class="card kpi"><b class="num">${euro(totMese)}</b><span>incassi del mese</span></div>`
        : `<div class="card kpi"><b class="num">${scadenze.length}</b><span>scadenze nei prossimi 7 giorni</span></div>`}
    </div>
    <div class="griglia g2">
      <div class="card"><h2>Entrata a mano</h2>
        <form id="f-entrata" class="form"><div class="riga">
          <label class="campo">Codice tessera<input name="codice" autocomplete="off" required placeholder="Passa il badge o scrivi il codice"></label></div>
          <div class="azioni"><button class="btn" name="dir" value="entrata">Registra entrata</button><button class="btn vuoto" name="dir" value="uscita">Registra uscita</button></div>
          <p id="esito-entrata" class="small"></p></form></div>
      <div class="card"><h2>In palestra adesso <span class="badge neutro">${dentro.length}</span></h2>
        ${dentro.length ? `<ul class="lista">${dentro.map((p) => `<li><a href="#/iscritti/${p.iscritto_id}">${esc(p.iscritto)}</a><span class="muted small">dalle ${ora(p.entrata)}</span></li>`).join("")}</ul>` : '<p class="muted">Nessuno in sala in questo momento.</p>'}</div>
      <div class="card"><h2>Scadenze nei prossimi 7 giorni</h2>
        ${scadenze.length ? `<ul class="lista">${scadenze.map((s) => `<li><span><a href="#/iscritti/${s.iscritto_id}">${esc(s.iscritto)}</a><br><span class="muted small">${esc(s.dettaglio)}</span></span><span class="badge ${s.giorni_alla_scadenza <= 2 ? "ko" : "att"}">${s.giorni_alla_scadenza === 0 ? "oggi" : dataBreve(s.scade_il)}</span></li>`).join("")}</ul>` : '<p class="muted">Nessuna scadenza questa settimana.</p>'}</div>
      <div class="card"><h2>Da sistemare</h2>
        ${daSistemare.length ? `<ul class="lista">${daSistemare.map((s) => `<li><a href="#/iscritti/${s.id}">${esc(s.nome)} ${esc(s.cognome)}</a><span>${s.situazione.startsWith("da sistemare") ? badgeSituazione(s.situazione) : ""} ${Number(s.da_pagare) > 0 ? `<span class="badge att">da pagare ${euro(s.da_pagare)}</span>` : ""}</span></li>`).join("")}</ul>` : '<p class="muted">Tutto in ordine.</p>'}</div>
      <div class="card" style="grid-column:1/-1"><h2>Ultimi passaggi <a class="btn piccolo vuoto" href="#/accessi">Tutti</a></h2>
        ${ultimi.length ? tabellaAccessi(ultimi) : '<p class="muted">Nessun passaggio oggi.</p>'}</div>
    </div>`;

  const f = $("#f-entrata");
  let dir = "entrata";
  $$("button[name=dir]", f).forEach((b) => b.addEventListener("click", () => (dir = b.value)));
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const r = (await q(db.rpc("passaggio_manuale", { p_codice: f.codice.value.trim(), p_direzione: dir })))[0];
      const out = $("#esito-entrata");
      out.innerHTML = r.apri
        ? `<span class="badge ok">${dir === "entrata" ? "Entrata consentita" : "Uscita registrata"}</span> ${esc(r.iscritto || "")}${r.ingressi_rimasti != null ? ` · ingressi rimasti: ${r.ingressi_rimasti}` : ""}`
        : `<span class="badge ko">Negato</span> ${esc(r.iscritto || "")} · ${esc(r.motivo)}`;
      f.codice.value = "";
      setTimeout(paginaOggi, 1500);
    } catch (err) { errore(err); }
  });
  timer = setInterval(() => { if (location.hash === "" || location.hash === "#/") paginaOggi().catch(() => {}); }, 60000);
}

function tabellaAccessi(righe, conData = false) {
  return `<div class="tab-wrap"><table><thead><tr><th>${conData ? "Quando" : "Ora"}</th><th>Iscritto</th><th>Passaggio</th><th>Esito</th></tr></thead><tbody>
    ${righe.map((a) => {
      const nome = a.iscritti ? `${a.iscritti.nome} ${a.iscritti.cognome}` : a.codice_letto ? `tessera ${a.codice_letto}` : "—";
      return `<tr${a.iscritto_id ? ` class="link" data-href="#/iscritti/${a.iscritto_id}"` : ""}><td class="num">${conData ? quando(a.momento) : ora(a.momento)}</td><td>${esc(nome)}</td><td>${esc(a.direzione)}</td>
        <td>${a.esito === "consentito" ? '<span class="badge ok">ok</span>' : `<span class="badge ko">${esc(a.motivo || "negato")}</span>`}</td></tr>`;
    }).join("")}</tbody></table></div>`;
}
document.addEventListener("click", (e) => {
  const tr = e.target.closest("tr[data-href]");
  if (tr && !e.target.closest("a,button")) location.hash = tr.dataset.href;
});

/* ------------------------------------------------------------ ISCRITTI */
const FILTRI = [
  ["tutti", "Tutti"], ["regola", "In regola"], ["scaduti", "Abbonamento scaduto"], ["sistemare", "Da sistemare"],
  ["pagare", "Da pagare"], ["inattivi", "Non vengono da 14 giorni"], ["cessati", "Sospesi o cessati"],
];
let filtroIscritti = "tutti";
let cercaIscritti = "";

async function paginaIscritti() {
  $("#main").innerHTML = `
    <div class="testa"><div><h1>Iscritti</h1><p class="muted" id="conteggio"></p></div>
      <div class="azioni"><button class="btn vuoto" id="esporta">Esporta CSV</button><a class="btn" href="#/iscritti/nuovo">${ic("piu")} Nuovo iscritto</a></div></div>
    <div class="form" style="margin-bottom:16px">
      <div class="cerca">${ic("cerca")}<input id="cerca" type="search" placeholder="Cerca per nome, cognome, codice fiscale, telefono o email" value="${esc(cercaIscritti)}"></div>
      <div class="filtri">${FILTRI.map(([k, t]) => `<button class="filtro" data-f="${k}" aria-pressed="${k === filtroIscritti}">${t}</button>`).join("")}</div>
    </div>
    <div id="tabella"></div>`;
  let righe = [];
  const carica = async () => {
    let r = db.from("v_iscritti").select("id,nome,cognome,codice_fiscale,telefono,email,stato,situazione,abbonamento,abbonamento_scade_il,abbonamento_stato,ingressi_rimasti,da_pagare,ultimo_accesso,entrate_30_giorni,data_iscrizione").order("cognome").order("nome").limit(1000);
    const t = cercaIscritti.trim().replace(/[,()*]/g, " ");
    if (t) r = r.or(["nome", "cognome", "codice_fiscale", "telefono", "email"].map((c) => `${c}.ilike.*${t}*`).join(","));
    if (filtroIscritti === "regola") r = r.eq("situazione", "in regola");
    if (filtroIscritti === "scaduti") r = r.in("situazione", ["abbonamento scaduto", "abbonamento esaurito", "senza abbonamento"]);
    if (filtroIscritti === "sistemare") r = r.like("situazione", "da sistemare*");
    if (filtroIscritti === "pagare") r = r.gt("da_pagare", 0);
    if (filtroIscritti === "cessati") r = r.neq("stato", "attivo");
    righe = await q(r);
    if (filtroIscritti === "inattivi") {
      const limite = Date.now() - 14 * 864e5;
      righe = righe.filter((x) => ["attivo", "in_scadenza"].includes(x.abbonamento_stato) && (!x.ultimo_accesso || new Date(x.ultimo_accesso) < limite));
    }
    $("#conteggio").textContent = `${righe.length} ${righe.length === 1 ? "iscritto" : "iscritti"}`;
    $("#tabella").innerHTML = righe.length ? `<div class="tab-wrap"><table><thead><tr><th>Nome</th><th>Situazione</th><th class="nascondi-tel">Abbonamento</th><th>Scade</th><th class="nascondi-tel">Ultimo accesso</th><th class="r nascondi-tel">Entrate 30 gg</th></tr></thead><tbody>
      ${righe.map((x) => `<tr class="link" data-href="#/iscritti/${x.id}"><td><b>${esc(x.cognome)} ${esc(x.nome)}</b><br><span class="muted small">${esc(x.telefono || x.email || "")}</span></td>
        <td>${badgeSituazione(x.situazione)}${Number(x.da_pagare) > 0 ? ` <span class="badge att">da pagare ${euro(x.da_pagare)}</span>` : ""}</td>
        <td class="nascondi-tel">${esc(x.abbonamento || "—")}${x.ingressi_rimasti != null ? `<br><span class="muted small">${x.ingressi_rimasti} ingressi rimasti</span>` : ""}</td>
        <td class="num">${dataBreve(x.abbonamento_scade_il)}</td><td class="nascondi-tel num">${x.ultimo_accesso ? quando(x.ultimo_accesso) : "mai"}</td><td class="r num nascondi-tel">${x.entrate_30_giorni}</td></tr>`).join("")}
      </tbody></table></div>` : '<div class="card vuoto-msg">Nessun iscritto trovato.</div>';
  };
  let h;
  $("#cerca").addEventListener("input", (e) => { cercaIscritti = e.target.value; clearTimeout(h); h = setTimeout(() => carica().catch(errore), 250); });
  $$(".filtro").forEach((b) => b.addEventListener("click", () => {
    filtroIscritti = b.dataset.f; $$(".filtro").forEach((x) => x.setAttribute("aria-pressed", x === b)); carica().catch(errore);
  }));
  $("#esporta").addEventListener("click", () => scaricaCSV("iscritti.csv", righe, [
    ["cognome", "Cognome"], ["nome", "Nome"], ["codice_fiscale", "Codice fiscale"], ["telefono", "Telefono"], ["email", "Email"],
    ["situazione", "Situazione"], ["abbonamento", "Abbonamento"], ["abbonamento_scade_il", "Scade il"], ["da_pagare", "Da pagare"],
    ["ultimo_accesso", "Ultimo accesso"], ["entrate_30_giorni", "Entrate 30 giorni"], ["data_iscrizione", "Iscritto dal"]]));
  await carica();
  $("#cerca").focus();
}

function scaricaCSV(nome, righe, colonne) {
  const cella = (v) => { const s = v == null ? "" : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const testo = "﻿" + [colonne.map((c) => c[1]).join(";"), ...righe.map((r) => colonne.map((c) => cella(r[c[0]])).join(";"))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([testo], { type: "text/csv;charset=utf-8" }));
  a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ------------------------------------------------------------ NUOVO / MODIFICA ISCRITTO */
async function paginaFormIscritto(id) {
  const x = id ? await q(db.from("iscritti").select("*").eq("id", id).single()) : {};
  $("#main").innerHTML = `
    <div class="testa"><div><h1>${id ? "Modifica iscritto" : "Nuovo iscritto"}</h1>
      <p class="muted">Il codice fiscale si calcola da solo da nome, cognome, sesso, data e luogo di nascita.</p></div></div>
    <form id="f-isc" class="form card" autocomplete="off">
      <div class="riga">
        <label class="campo">Nome<input name="nome" required value="${esc(x.nome)}"></label>
        <label class="campo">Cognome<input name="cognome" required value="${esc(x.cognome)}"></label>
        <label class="campo">Sesso<select name="sesso"><option value=""></option><option value="M"${x.sesso === "M" ? " selected" : ""}>M</option><option value="F"${x.sesso === "F" ? " selected" : ""}>F</option></select></label>
        <label class="campo">Data di nascita<input type="date" name="data_nascita" value="${esc(x.data_nascita)}"></label>
      </div>
      <div class="riga">
        <label class="campo cerca-luogo" style="position:relative">Luogo di nascita <small>comune o Stato estero</small>
          <input name="luogo_testo" value="${esc(x.luogo_nascita)}" placeholder="Inizia a scrivere: Genova, Francia…">
          <input type="hidden" name="luogo_nascita_codice" value="${esc(x.luogo_nascita_codice)}"><div class="suggerimenti" hidden></div></label>
        <label class="campo">Codice fiscale <small id="cf-info">${x.id ? (x.cf_calcolato ? "calcolato in automatico" : "inserito a mano") : "si calcola da solo, oppure incollalo"}</small>
          <input name="codice_fiscale" maxlength="16" style="text-transform:uppercase" value="${esc(x.codice_fiscale)}"></label>
      </div>
      ${x.cf_coerente === false ? '<p class="nota">Il codice fiscale salvato non corrisponde ai dati anagrafici: controllalo sulla tessera sanitaria.</p>' : ""}
      <div class="riga">
        <label class="campo">Telefono<input name="telefono" type="tel" value="${esc(x.telefono)}"></label>
        <label class="campo">Email<input name="email" type="email" value="${esc(x.email)}"></label>
      </div>
      <div class="riga">
        <label class="campo">Indirizzo<input name="indirizzo" value="${esc(x.indirizzo)}"></label>
        <label class="campo">CAP<input name="cap" value="${esc(x.cap)}"></label>
        <label class="campo">Città<input name="citta" value="${esc(x.citta)}"></label>
        <label class="campo">Provincia<input name="provincia" maxlength="2" style="text-transform:uppercase" value="${esc(x.provincia)}"></label>
      </div>
      <div class="riga">
        <label class="campo">Data di iscrizione<input type="date" name="data_iscrizione" value="${esc(x.data_iscrizione || oggiISO())}"></label>
        ${id ? `<label class="campo">Stato<select name="stato">${["attivo", "sospeso", "cessato"].map((s) => `<option${x.stato === s ? " selected" : ""}>${s}</option>`).join("")}</select></label>` : ""}
      </div>
      <label class="check"><input type="checkbox" name="consenso_privacy"${x.consenso_privacy ? " checked" : ""}> Ha firmato l'informativa privacy</label>
      <label class="check"><input type="checkbox" name="consenso_marketing"${x.consenso_marketing ? " checked" : ""}> Accetta comunicazioni promozionali</label>
      <label class="campo">Note interne<textarea name="note" rows="3">${esc(x.note)}</textarea></label>
      <p class="errore" id="err" hidden></p>
      <div class="azioni"><button class="btn">${id ? "Salva modifiche" : "Crea iscritto"}</button><a class="btn vuoto" href="${id ? "#/iscritti/" + id : "#/iscritti"}">Annulla</a></div>
    </form>`;
  const f = $("#f-isc");
  let cfToccato = false;
  const cfAuto = !id || x.cf_calcolato;

  // ricerca del luogo di nascita
  const box = $(".suggerimenti", f);
  let h;
  f.luogo_testo.addEventListener("input", () => {
    f.luogo_nascita_codice.value = "";
    clearTimeout(h);
    const t = f.luogo_testo.value.trim();
    if (t.length < 2) { box.hidden = true; return; }
    h = setTimeout(async () => {
      const r = await q(db.rpc("cerca_luogo", { q: t }));
      r.sort((a, b) => a.soppresso - b.soppresso || a.nome.length - b.nome.length);
      box.innerHTML = r.length ? r.slice(0, 15).map((l) => `<button type="button" data-c="${esc(l.codice)}" data-n="${esc(l.nome + (l.provincia ? " (" + l.provincia + ")" : ""))}">${esc(l.nome)}${l.provincia ? ` (${esc(l.provincia)})` : l.tipo === "stato" ? " · Stato estero" : ""}${l.soppresso ? ' <span class="muted small">· soppresso</span>' : ""}</button>`).join("") : '<p class="muted small" style="padding:10px">Nessun luogo trovato</p>';
      box.hidden = false;
    }, 200);
  });
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    f.luogo_testo.value = b.dataset.n; f.luogo_nascita_codice.value = b.dataset.c; box.hidden = true; anteprimaCF();
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".cerca-luogo")) box.hidden = true; }, { once: false });

  // anteprima del codice fiscale
  async function anteprimaCF() {
    if (cfToccato || !cfAuto) return;
    const v = { p_cognome: f.cognome.value, p_nome: f.nome.value, p_sesso: f.sesso.value || null, p_data_nascita: f.data_nascita.value || null, p_codice_luogo: f.luogo_nascita_codice.value || null };
    if (!v.p_sesso || !v.p_data_nascita || !v.p_codice_luogo || !v.p_nome || !v.p_cognome) return;
    const cf = await q(db.rpc("calcola_codice_fiscale", v)).catch(() => null);
    if (cf) { f.codice_fiscale.value = cf; $("#cf-info").textContent = "calcolato in automatico"; }
  }
  ["nome", "cognome", "sesso", "data_nascita"].forEach((n) => f[n].addEventListener("change", anteprimaCF));

  // codice fiscale incollato: compila i dati di nascita
  f.codice_fiscale.addEventListener("input", async () => {
    cfToccato = true;
    const cf = f.codice_fiscale.value.trim().toUpperCase();
    if (cf.length !== 16) { $("#cf-info").textContent = "inserito a mano"; return; }
    const valido = await q(db.rpc("codice_fiscale_valido", { cf }));
    if (!valido) { $("#cf-info").textContent = "⚠ codice non valido: controllalo"; return; }
    $("#cf-info").textContent = "codice valido";
    const d = (await q(db.rpc("dati_da_codice_fiscale", { cf })))[0];
    if (!d) return;
    if (!f.sesso.value) f.sesso.value = d.sesso;
    if (!f.data_nascita.value) f.data_nascita.value = d.data_nascita;
    if (!f.luogo_nascita_codice.value) {
      f.luogo_nascita_codice.value = d.luogo_codice;
      const n = await q(db.rpc("nome_luogo", { p_codice: d.luogo_codice, p_data: d.data_nascita }));
      f.luogo_testo.value = n || d.luogo_codice;
    }
  });

  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#err"); err.hidden = true;
    if (f.luogo_testo.value.trim() && !f.luogo_nascita_codice.value) { err.textContent = "Scegli il luogo di nascita dall'elenco che compare mentre scrivi."; err.hidden = false; return; }
    const v = Object.fromEntries(["nome", "cognome", "sesso", "data_nascita", "luogo_nascita_codice", "telefono", "email", "indirizzo", "cap", "citta", "provincia", "data_iscrizione", "note"].map((k) => [k, f[k].value.trim() || null]));
    v.consenso_privacy = f.consenso_privacy.checked;
    v.consenso_marketing = f.consenso_marketing.checked;
    if (f.stato) v.stato = f.stato.value;
    const cf = f.codice_fiscale.value.trim().toUpperCase() || null;
    if (cfToccato || !cfAuto) { v.codice_fiscale = cf; }
    else if (id) { v.cf_calcolato = true; }
    if (v.provincia) v.provincia = v.provincia.toUpperCase();
    try {
      const r = id ? await q(db.from("iscritti").update(v).eq("id", id).select("id").single())
                   : await q(db.from("iscritti").insert(v).select("id").single());
      toast(id ? "Modifiche salvate." : "Iscritto creato.");
      location.hash = "#/iscritti/" + r.id;
    } catch (ex) {
      err.textContent = /duplicate|unique/.test(ex.message) ? "Esiste già un iscritto con questo codice fiscale." : ex.message;
      err.hidden = false;
    }
  });
}

/* ------------------------------------------------------------ SCHEDA ISCRITTO */
async function paginaIscritto(id) {
  const da30 = piuGiorni(oggiISO(), -30);
  const [x, abbs, pags, ctrl, tess, pres, tipiCtrl] = await Promise.all([
    q(db.from("v_iscritti").select("*").eq("id", id).single()),
    q(db.from("v_abbonamenti").select("*").eq("iscritto_id", id).order("data_inizio", { ascending: false })),
    q(db.from("pagamenti").select("*, abbonamenti!inner(iscritto_id, tipi_abbonamento(nome))").eq("abbonamenti.iscritto_id", id).order("pagato_il", { ascending: false })),
    q(db.from("v_controlli").select("*").eq("iscritto_id", id)),
    q(db.from("tessere").select("*").eq("iscritto_id", id).order("consegnata_il", { ascending: false })),
    q(db.rpc("presenze_iscritto", { p_iscritto: id, p_da: da30, p_a: oggiISO() })),
    q(db.from("tipi_controllo").select("*").order("nome")),
  ]);
  const tessera = tess.find((t) => t.attiva);

  $("#main").innerHTML = `
    <div class="testa"><div class="scheda-testa"><span class="avatar">${esc(iniziali(x.nome, x.cognome))}</span>
      <div><h1>${esc(x.nome)} ${esc(x.cognome)}</h1><p>${badgeSituazione(x.situazione)} ${Number(x.da_pagare) > 0 ? `<span class="badge att">da pagare ${euro(x.da_pagare)}</span>` : ""}</p></div></div>
      <div class="azioni"><button class="btn" id="b-abb">${ic("piu")} ${abbs.length ? "Rinnova / nuovo abbonamento" : "Primo abbonamento"}</button>
        <a class="btn vuoto" href="#/iscritti/${id}/modifica">Modifica dati</a></div></div>

    <div class="griglia g2">
      <div class="card" style="grid-column:1/-1"><h2>Dati</h2><div class="dati">
        <div><span>Codice fiscale</span>${esc(x.codice_fiscale || "—")}${x.cf_coerente === false ? ' <span class="badge att">da verificare</span>' : ""}</div>
        <div><span>Nato/a</span>${x.data_nascita ? data(x.data_nascita) : "—"}${x.luogo_nascita ? " · " + esc(x.luogo_nascita) : ""}</div>
        <div><span>Telefono</span>${x.telefono ? `<a href="tel:${esc(x.telefono)}">${esc(x.telefono)}</a>` : "—"}</div>
        <div><span>Email</span>${x.email ? `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : "—"}</div>
        <div><span>Indirizzo</span>${esc([x.indirizzo, x.cap, x.citta, x.provincia].filter(Boolean).join(", ") || "—")}</div>
        <div><span>Iscritto dal</span>${data(x.data_iscrizione)}</div>
        <div><span>Privacy</span>${x.consenso_privacy ? "firmata" : '<span class="badge ko">non firmata</span>'}</div>
        <div><span>Tessera</span>${tessera ? esc(tessera.codice) : '<span class="badge att">nessuna</span>'}</div>
      </div>${x.note ? `<p class="small muted" style="margin-top:12px">${esc(x.note)}</p>` : ""}</div>

      <div class="card" style="grid-column:1/-1"><h2>Abbonamenti</h2>
        ${abbs.length ? `<div class="tab-wrap"><table><thead><tr><th>Tipo</th><th>Dal</th><th>Al</th><th>Stato</th><th class="r">Prezzo</th><th class="r">Da pagare</th><th></th></tr></thead><tbody>
        ${abbs.map((a) => `<tr><td>${esc(a.tipo_nome)}${a.e_rinnovo ? ' <span class="muted small">· rinnovo</span>' : ""}${a.ingressi_totali ? `<br><span class="muted small">${a.ingressi_usati}/${a.ingressi_totali} ingressi usati</span>` : ""}</td>
          <td class="num">${data(a.data_inizio)}</td><td class="num">${data(a.data_fine)}</td><td>${badgeStato(a.stato_calcolato)}</td>
          <td class="r num">${euro(a.prezzo_finale)}${Number(a.sconto) > 0 ? `<br><span class="muted small">sconto ${euro(a.sconto)}</span>` : ""}</td>
          <td class="r num">${Number(a.da_pagare) > 0 ? `<b>${euro(a.da_pagare)}</b>` : "—"}</td>
          <td class="r"><div class="azioni" style="justify-content:flex-end">${Number(a.da_pagare) > 0 ? `<button class="btn piccolo" data-paga="${a.id}" data-resto="${a.da_pagare}">Pagamento</button>` : ""}
            ${a.stato === "valido" ? `<button class="btn piccolo vuoto" data-annulla="${a.id}">Annulla</button>` : ""}</div></td></tr>`).join("")}
        </tbody></table></div>` : '<p class="muted">Nessun abbonamento.</p>'}</div>

      <div class="card"><h2>Controlli <button class="btn piccolo vuoto" id="b-ctrl">${ic("piu")} Aggiungi</button></h2>
        <ul class="lista">${tipiCtrl.map((t) => {
          const c = ctrl.find((k) => k.tipo === t.codice);
          return `<li><span>${esc(t.nome)}${t.obbligatorio_per_entrare ? ' <span class="muted small">· obbligatorio</span>' : ""}<br><span class="muted small">${c ? (c.data_scadenza ? "scade il " + data(c.data_scadenza) : "senza scadenza") : "non consegnato"}</span></span>
            ${c ? badgeStato(c.stato_calcolato) : t.obbligatorio_per_entrare ? '<span class="badge ko">mancante</span>' : '<span class="badge neutro">—</span>'}</li>`;
        }).join("")}</ul></div>

      <div class="card"><h2>Tessera <button class="btn piccolo vuoto" id="b-tess">${tessera ? "Sostituisci" : "Assegna"}</button></h2>
        ${tess.length ? `<ul class="lista">${tess.map((t) => `<li><span><b>${esc(t.codice)}</b> <span class="muted small">${esc(t.tipo)} · dal ${data(t.consegnata_il)}</span>${t.motivo ? `<br><span class="muted small">${esc(t.motivo)}</span>` : ""}</span>
          ${t.attiva ? `<span class="azioni"><span class="badge ok">attiva</span><button class="btn piccolo pericolo" data-blocca="${t.id}">Blocca</button></span>` : '<span class="badge ko">bloccata</span>'}</li>`).join("")}</ul>` : '<p class="muted">Nessuna tessera: senza tessera il tornello non lo riconosce.</p>'}
        ${tessera ? `<div class="azioni" style="margin-top:12px"><button class="btn piccolo" data-passa="entrata">Registra entrata</button><button class="btn piccolo vuoto" data-passa="uscita">Registra uscita</button></div>` : ""}</div>

      <div class="card"><h2>Pagamenti</h2>
        ${pags.length ? `<ul class="lista">${pags.map((p) => `<li><span>${euro(p.importo)} <span class="muted small">· ${esc(p.metodo)}${p.numero_ricevuta ? " · ric. " + esc(p.numero_ricevuta) : ""}</span><br><span class="muted small">${esc(p.abbonamenti?.tipi_abbonamento?.nome || "")}</span></span><span class="muted small num">${data(p.pagato_il)}</span></li>`).join("")}</ul>` : '<p class="muted">Nessun pagamento.</p>'}</div>

      <div class="card"><h2>Presenze ultimi 30 giorni <span class="badge neutro">${pres.length}</span></h2>
        <div class="riga" style="margin-bottom:10px"><label class="campo">Dal<input type="date" id="p-da" value="${da30}"></label><label class="campo">Al<input type="date" id="p-a" value="${oggiISO()}"></label></div>
        <div id="presenze">${listaPresenze(pres)}</div></div>
    </div>`;

  $("#b-abb").addEventListener("click", () => dialogoAbbonamento(x, abbs));
  $("#b-ctrl").addEventListener("click", () => dialogoControllo(id, tipiCtrl));
  $("#b-tess").addEventListener("click", () => dialogoTessera(id, tessera));
  $$("[data-paga]").forEach((b) => b.addEventListener("click", () => dialogoPagamento(b.dataset.paga, b.dataset.resto, () => paginaIscritto(id))));
  $$("[data-annulla]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("Annullare questo abbonamento? Resterà nello storico come annullato.")) return;
    try { await q(db.from("abbonamenti").update({ stato: "annullato" }).eq("id", b.dataset.annulla)); toast("Abbonamento annullato."); paginaIscritto(id); } catch (e) { errore(e); }
  }));
  $$("[data-blocca]").forEach((b) => b.addEventListener("click", async () => {
    const motivo = prompt("Perché la blocchi? (persa, rotta, restituita…)", "persa");
    if (motivo === null) return;
    try { await q(db.from("tessere").update({ attiva: false, disattivata_il: oggiISO(), motivo }).eq("id", b.dataset.blocca)); toast("Tessera bloccata."); paginaIscritto(id); } catch (e) { errore(e); }
  }));
  $$("[data-passa]").forEach((b) => b.addEventListener("click", async () => {
    try {
      const r = (await q(db.rpc("passaggio_manuale", { p_codice: tessera.codice, p_direzione: b.dataset.passa })))[0];
      r.apri ? toast(b.dataset.passa === "entrata" ? "Entrata registrata." : "Uscita registrata.") : toast("Negato: " + r.motivo, true);
      paginaIscritto(id);
    } catch (e) { errore(e); }
  }));
  const aggiornaPresenze = async () => {
    const r = await q(db.rpc("presenze_iscritto", { p_iscritto: id, p_da: $("#p-da").value, p_a: $("#p-a").value }));
    $("#presenze").innerHTML = listaPresenze(r);
  };
  $("#p-da").addEventListener("change", () => aggiornaPresenze().catch(errore));
  $("#p-a").addEventListener("change", () => aggiornaPresenze().catch(errore));
}

function listaPresenze(r) {
  if (!r.length) return '<p class="muted">Nessuna presenza nel periodo.</p>';
  const conDurata = r.filter((p) => p.durata);
  const media = conDurata.length ? Math.round(conDurata.reduce((s, p) => { const m = String(p.durata).match(/(\d+):(\d+)/); return s + (m ? +m[1] * 60 + +m[2] : 0); }, 0) / conDurata.length) : null;
  return `<p class="small muted" style="margin-bottom:8px">${r.length} presenze${media ? ` · permanenza media ${Math.floor(media / 60) ? Math.floor(media / 60) + " h " : ""}${media % 60} min` : ""}</p>
    <ul class="lista">${r.slice().reverse().slice(0, 40).map((p) => `<li><span class="num">${data(p.giorno)}</span><span class="muted small num">${ora(p.entrata)} – ${p.uscita ? ora(p.uscita) : "?"} · ${durata(p.durata)}</span></li>`).join("")}</ul>`;
}

/* ------------------------------------------------------------ DIALOGHI */
function dialogo(html, alSalva) {
  const d = document.createElement("dialog");
  d.innerHTML = html;
  document.body.appendChild(d);
  d.showModal();
  d.addEventListener("close", () => d.remove());
  $$("[data-chiudi]", d).forEach((b) => b.addEventListener("click", () => d.close()));
  const f = $("form", d);
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = $("button[type=submit]", f); b.disabled = true;
    try { await alSalva(f); d.close(); } catch (ex) { errore(ex); b.disabled = false; }
  });
  return d;
}

async function dialogoAbbonamento(x, abbs) {
  const tipi = await q(db.from("tipi_abbonamento").select("*").eq("in_vendita", true).order("nome"));
  if (!tipi.length) { toast(proprietario() ? "Il listino è vuoto: aggiungi i tipi di abbonamento in Impostazioni." : "Il listino è vuoto: chiedi al proprietario di compilarlo.", true); return; }
  const ultimo = abbs.find((a) => a.stato !== "annullato");
  const inizio = ultimo && ultimo.data_fine >= oggiISO() ? piuGiorni(ultimo.data_fine, 1) : oggiISO();
  const d = dialogo(`<form class="form"><h2>${ultimo ? "Rinnovo / nuovo abbonamento" : "Primo abbonamento"}</h2>
    <p class="muted small">${esc(x.nome)} ${esc(x.cognome)}${ultimo ? ` · ultimo abbonamento: ${esc(ultimo.tipo_nome)}, fino al ${data(ultimo.data_fine)}` : ""}</p>
    <label class="campo">Tipo<select name="tipo">${tipi.map((t) => `<option value="${t.id}" data-prezzo="${t.prezzo}"${ultimo && ultimo.tipo_id === t.id ? " selected" : ""}>${esc(t.nome)} · ${euro(t.prezzo)}</option>`).join("")}</select></label>
    <div class="riga"><label class="campo">Inizio<input type="date" name="inizio" value="${inizio}" required></label>
      <label class="campo">Sconto €<input type="number" name="sconto" min="0" step="0.01" value="0"></label></div>
    <p>Totale: <b id="tot"></b></p>
    <h3 style="margin-top:6px">Pagamento adesso</h3>
    <div class="riga"><label class="campo">Importo € <small>0 se paga dopo</small><input type="number" name="importo" min="0" step="0.01"></label>
      <label class="campo">Metodo<select name="metodo"><option>contanti</option><option value="pos">POS</option><option>bonifico</option><option>altro</option></select></label></div>
    <label class="campo">Numero ricevuta<input name="ricevuta"></label>
    <div class="azioni"><button type="button" class="btn vuoto" data-chiudi>Annulla</button><button type="submit" class="btn">Salva</button></div></form>`,
  async (f) => {
    const a = await q(db.from("abbonamenti").insert({ iscritto_id: x.id, tipo_id: +f.tipo.value, data_inizio: f.inizio.value, sconto: +f.sconto.value || 0, venduto_da: io.id }).select("id").single());
    const imp = +f.importo.value;
    if (imp > 0) await q(db.from("pagamenti").insert({ abbonamento_id: a.id, importo: imp, metodo: f.metodo.value, numero_ricevuta: f.ricevuta.value.trim() || null, registrato_da: io.id }));
    toast("Abbonamento salvato.");
    paginaIscritto(x.id);
  });
  const f = $("form", d);
  const calcola = () => {
    const p = +f.tipo.selectedOptions[0].dataset.prezzo - (+f.sconto.value || 0);
    $("#tot", d).textContent = euro(Math.max(p, 0));
    f.importo.value = Math.max(p, 0).toFixed(2);
  };
  f.tipo.addEventListener("change", calcola); f.sconto.addEventListener("input", calcola); calcola();
}

function dialogoPagamento(abbId, resto, dopo) {
  dialogo(`<form class="form"><h2>Registra pagamento</h2>
    <div class="riga"><label class="campo">Importo €<input type="number" name="importo" min="0.01" step="0.01" value="${Number(resto).toFixed(2)}" required></label>
      <label class="campo">Data<input type="date" name="data" value="${oggiISO()}" required></label></div>
    <div class="riga"><label class="campo">Metodo<select name="metodo"><option>contanti</option><option value="pos">POS</option><option>bonifico</option><option>altro</option></select></label>
      <label class="campo">Numero ricevuta<input name="ricevuta"></label></div>
    <div class="azioni"><button type="button" class="btn vuoto" data-chiudi>Annulla</button><button type="submit" class="btn">Salva</button></div></form>`,
  async (f) => {
    await q(db.from("pagamenti").insert({ abbonamento_id: abbId, importo: +f.importo.value, pagato_il: f.data.value, metodo: f.metodo.value, numero_ricevuta: f.ricevuta.value.trim() || null, registrato_da: io.id }));
    toast("Pagamento registrato."); dopo();
  });
}

function dialogoControllo(iscrittoId, tipi) {
  const d = dialogo(`<form class="form"><h2>Aggiungi controllo</h2>
    <label class="campo">Tipo<select name="tipo">${tipi.map((t) => `<option value="${esc(t.codice)}">${esc(t.nome)}</option>`).join("")}</select></label>
    <div class="riga"><label class="campo">Rilasciato il<input type="date" name="rilascio" value="${oggiISO()}"></label>
      <label class="campo">Scade il <small>vuoto se non scade</small><input type="date" name="scadenza" value="${piuGiorni(oggiISO(), 364)}"></label></div>
    <label class="campo">Note<input name="note"></label>
    <div class="azioni"><button type="button" class="btn vuoto" data-chiudi>Annulla</button><button type="submit" class="btn">Salva</button></div></form>`,
  async (f) => {
    await q(db.from("controlli").insert({ iscritto_id: iscrittoId, tipo: f.tipo.value, data_rilascio: f.rilascio.value || null, data_scadenza: f.scadenza.value || null, note: f.note.value.trim() || null }));
    toast("Controllo salvato."); paginaIscritto(iscrittoId);
  });
  const f = $("form", d);
  f.rilascio.addEventListener("change", () => { if (f.rilascio.value) f.scadenza.value = piuGiorni(f.rilascio.value, 364); });
}

function dialogoTessera(iscrittoId, vecchia) {
  dialogo(`<form class="form"><h2>${vecchia ? "Sostituisci tessera" : "Assegna tessera"}</h2>
    ${vecchia ? `<p class="nota">La tessera ${esc(vecchia.codice)} verrà bloccata.</p>` : ""}
    <label class="campo">Codice <small>passa il badge sul lettore o scrivilo</small><input name="codice" required autocomplete="off"></label>
    <label class="campo">Tipo<select name="tipo"><option>badge</option><option>braccialetto</option><option value="qr">QR</option><option>codice</option></select></label>
    ${vecchia ? '<label class="campo">Motivo<input name="motivo" value="persa"></label>' : ""}
    <div class="azioni"><button type="button" class="btn vuoto" data-chiudi>Annulla</button><button type="submit" class="btn">Salva</button></div></form>`,
  async (f) => {
    if (vecchia) await q(db.from("tessere").update({ attiva: false, disattivata_il: oggiISO(), motivo: f.motivo.value || "sostituita" }).eq("id", vecchia.id));
    try {
      await q(db.from("tessere").insert({ iscritto_id: iscrittoId, codice: f.codice.value.trim(), tipo: f.tipo.value }));
    } catch (e) {
      if (/duplicate|unique/.test(e.message)) throw new Error("Questo codice è già assegnato a un'altra tessera attiva.");
      throw e;
    }
    toast("Tessera salvata."); paginaIscritto(iscrittoId);
  });
}

/* ------------------------------------------------------------ ACCESSI */
async function paginaAccessi() {
  const oggi = oggiISO();
  $("#main").innerHTML = `
    <div class="testa"><div><h1>Accessi</h1><p class="muted" id="riassunto"></p></div>
      <div class="azioni"><button class="btn vuoto" id="esporta">Esporta CSV</button></div></div>
    <div class="card form" style="margin-bottom:16px"><div class="riga">
      <label class="campo">Dal<input type="date" id="da" value="${piuGiorni(oggi, -6)}"></label>
      <label class="campo">Al<input type="date" id="a" value="${oggi}"></label>
      <label class="campo">Iscritto<input id="chi" placeholder="Nome o cognome"></label>
      <label class="campo">Esito<select id="esito"><option value="">Tutti</option><option value="consentito">Consentiti</option><option value="negato">Negati</option></select></label>
    </div></div>
    <div id="elenco"></div>`;
  let righe = [];
  const carica = async () => {
    let r = db.from("accessi").select("momento,direzione,esito,motivo,iscritto_id,codice_letto,fonte,iscritti(nome,cognome)")
      .gte("momento", mezzanotte($("#da").value)).lt("momento", mezzanotte(piuGiorni($("#a").value, 1)))
      .order("momento", { ascending: false }).limit(2000);
    if ($("#esito").value) r = r.eq("esito", $("#esito").value);
    const chi = $("#chi").value.trim().replace(/[,()*]/g, " ");
    if (chi) {
      const ids = (await q(db.from("iscritti").select("id").or(`nome.ilike.*${chi}*,cognome.ilike.*${chi}*`).limit(200))).map((x) => x.id);
      r = ids.length ? r.in("iscritto_id", ids) : r.eq("iscritto_id", "00000000-0000-0000-0000-000000000000");
    }
    righe = await q(r);
    const entrate = righe.filter((a) => a.direzione === "entrata" && a.esito === "consentito");
    const persone = new Set(entrate.map((a) => a.iscritto_id)).size;
    const negati = righe.filter((a) => a.esito === "negato").length;
    $("#riassunto").textContent = `${entrate.length} entrate · ${persone} persone diverse · ${negati} negati`;
    $("#elenco").innerHTML = righe.length ? tabellaAccessi(righe, true) + (righe.length === 2000 ? '<p class="muted small" style="margin-top:8px">Mostro i primi 2000: restringi il periodo.</p>' : "") : '<div class="card vuoto-msg">Nessun passaggio nel periodo.</div>';
  };
  let h;
  ["da", "a", "esito"].forEach((i) => $("#" + i).addEventListener("change", () => carica().catch(errore)));
  $("#chi").addEventListener("input", () => { clearTimeout(h); h = setTimeout(() => carica().catch(errore), 300); });
  $("#esporta").addEventListener("click", () => scaricaCSV("accessi.csv", righe.map((a) => ({ ...a, nome: a.iscritti ? a.iscritti.nome + " " + a.iscritti.cognome : "", quando: new Date(a.momento).toLocaleString("it-IT") })),
    [["quando", "Quando"], ["nome", "Iscritto"], ["codice_letto", "Tessera"], ["direzione", "Passaggio"], ["esito", "Esito"], ["motivo", "Motivo"], ["fonte", "Fonte"]]));
  await carica();
}

/* ------------------------------------------------------------ STATISTICHE */
async function paginaStatistiche() {
  if (!proprietario()) { location.hash = "#/"; return; }
  const [mesi, rinnovi, tipi, affl, inattivi] = await Promise.all([
    q(db.from("v_stat_mesi").select("*").order("mese")),
    q(db.from("v_stat_rinnovi").select("*").order("mese_scadenza")),
    q(db.from("v_stat_tipi_attivi").select("*")),
    q(db.from("v_stat_affluenza").select("*")),
    q(db.from("v_inattivi").select("*").limit(50)),
  ]);
  const ult = mesi.slice(-12);
  const corrente = ult[ult.length - 1] || {};
  const tassoTot = (() => { const s = rinnovi.slice(-6); const sc = s.reduce((a, r) => a + r.scaduti, 0); const rn = s.reduce((a, r) => a + r.rinnovati, 0); return sc ? Math.round((100 * rn) / sc) : null; })();
  const maxInc = Math.max(1, ...ult.map((m) => +m.incassi));
  const maxAbb = Math.max(1, ...ult.map((m) => m.primi_abbonamenti + m.rinnovi));
  const maxAff = Math.max(1, ...affl.map((a) => a.entrate));
  const GG = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

  $("#main").innerHTML = `
    <div class="testa"><div><h1>Statistiche</h1><p class="muted">Ultimi 12 mesi</p></div>
      <div class="azioni"><button class="btn vuoto" id="esporta">Esporta riepilogo mensile</button></div></div>
    <div class="griglia g4" style="margin-bottom:16px">
      <div class="card kpi oro"><b class="num">${corrente.iscritti_con_abbonamento ?? "—"}</b><span>iscritti con abbonamento questo mese</span></div>
      <div class="card kpi"><b class="num">${corrente.nuovi_iscritti ?? 0}</b><span>nuovi iscritti questo mese</span></div>
      <div class="card kpi"><b class="num">${tassoTot != null ? tassoTot + "%" : "—"}</b><span>tasso di rinnovo (ultimi 6 mesi)</span></div>
      <div class="card kpi"><b class="num">${euro(corrente.incassi)}</b><span>incassi questo mese</span></div>
    </div>
    <div class="griglia g2">
      <div class="card"><h2>Incassi per mese</h2><div class="barre-graf">${ult.map((m) => `<div class="col" title="${euro(m.incassi)}"><div class="b" style="height:${(m.incassi / maxInc) * 130}px"></div><small>${mese(m.mese)}</small></div>`).join("")}</div></div>
      <div class="card"><h2>Abbonamenti venduti</h2><div class="barre-graf">${ult.map((m) => `<div class="col" title="${m.primi_abbonamenti} nuovi, ${m.rinnovi} rinnovi"><div class="pila" style="height:130px"><div class="b" style="height:${(m.primi_abbonamenti / maxAbb) * 130}px"></div><div class="b r" style="height:${(m.rinnovi / maxAbb) * 130}px"></div></div><small>${mese(m.mese)}</small></div>`).join("")}</div>
        <div class="legenda"><span><i style="background:var(--oro)"></i>nuovi</span><span><i style="background:var(--blu)"></i>rinnovi</span></div></div>
      <div class="card" style="grid-column:1/-1"><h2>Quando viene la gente <span class="muted small">entrate degli ultimi 90 giorni</span></h2>
        <div style="overflow-x:auto"><div class="mappa-calore" style="min-width:640px"><span></span>${Array.from({ length: 16 }, (_, i) => `<span>${i + 7}</span>`).join("")}
        ${GG.map((g, gi) => `<span>${g}</span>${Array.from({ length: 16 }, (_, i) => { const c = affl.find((a) => a.giorno_settimana === gi + 1 && a.ora === i + 7); const v = c ? c.entrate : 0; return `<span class="c" title="${g} ore ${i + 7}: ${v} entrate" style="background:rgba(226,157,62,${v ? 0.15 + (0.85 * v) / maxAff : 0.04})">${v || ""}</span>`; }).join("")}`).join("")}
        </div></div></div>
      <div class="card"><h2>Riepilogo mensile</h2><div class="tab-wrap"><table><thead><tr><th>Mese</th><th class="r">Nuovi iscritti</th><th class="r">Rinnovi</th><th class="r">Ingressi</th><th class="r">Incassi</th></tr></thead><tbody>
        ${ult.slice().reverse().map((m) => `<tr><td>${mese(m.mese)}</td><td class="r num">${m.nuovi_iscritti}</td><td class="r num">${m.rinnovi}</td><td class="r num">${m.ingressi}</td><td class="r num">${euro(m.incassi)}</td></tr>`).join("")}</tbody></table></div></div>
      <div class="card"><h2>Tasso di rinnovo</h2><div class="tab-wrap"><table><thead><tr><th>Scaduti a</th><th class="r">Scaduti</th><th class="r">Rinnovati</th><th class="r">%</th></tr></thead><tbody>
        ${rinnovi.slice(-12).reverse().map((r) => `<tr><td>${mese(r.mese_scadenza)}</td><td class="r num">${r.scaduti}</td><td class="r num">${r.rinnovati}</td><td class="r num">${r.tasso_rinnovo_pct ?? "—"}</td></tr>`).join("") || '<tr><td colspan="4" class="vuoto-msg">Ancora nessuna scadenza.</td></tr>'}</tbody></table></div></div>
      <div class="card"><h2>Abbonamenti attivi per tipo</h2><ul class="lista">${tipi.map((t) => `<li><span>${esc(t.tipo)}</span><span class="num">${t.abbonamenti_attivi} · media ${euro(t.prezzo_medio)}</span></li>`).join("") || '<li class="muted">Nessuno</li>'}</ul></div>
      <div class="card"><h2>Non vengono da almeno 14 giorni <span class="badge att">${inattivi.length}</span></h2><ul class="lista">${inattivi.map((x) => `<li><a href="#/iscritti/${x.id}">${esc(x.nome)} ${esc(x.cognome)}</a><span class="muted small">${x.giorni_di_assenza} giorni${x.telefono ? ` · <a href="tel:${esc(x.telefono)}">${esc(x.telefono)}</a>` : ""}</span></li>`).join("") || '<li class="muted">Nessuno</li>'}</ul></div>
    </div>`;
  $("#esporta").addEventListener("click", () => scaricaCSV("riepilogo-mensile.csv", mesi, [["mese", "Mese"], ["nuovi_iscritti", "Nuovi iscritti"], ["abbonamenti_venduti", "Abbonamenti venduti"], ["primi_abbonamenti", "Primi abbonamenti"], ["rinnovi", "Rinnovi"], ["incassi", "Incassi"], ["ingressi", "Ingressi"], ["iscritti_con_abbonamento", "Iscritti con abbonamento"]]));
}

/* ------------------------------------------------------------ IMPOSTAZIONI */
async function paginaImpostazioni() {
  if (!proprietario()) { location.hash = "#/"; return; }
  const [tipi, ctrl, utenti] = await Promise.all([
    q(db.from("tipi_abbonamento").select("*").order("in_vendita", { ascending: false }).order("nome")),
    q(db.from("tipi_controllo").select("*").order("nome")),
    q(db.from("utenti_admin").select("*").order("nome")),
  ]);
  const durataTesto = (t) => [t.durata_mesi ? `${t.durata_mesi} ${t.durata_mesi === 1 ? "mese" : "mesi"}` : "", t.durata_giorni ? `${t.durata_giorni} giorni` : "", t.ingressi ? `${t.ingressi} ingressi` : ""].filter(Boolean).join(" · ");
  $("#main").innerHTML = `
    <div class="testa"><div><h1>Impostazioni</h1><p class="muted">Solo il proprietario vede questa pagina.</p></div></div>
    <div class="griglia">
      <div class="card"><h2>Listino abbonamenti <button class="btn piccolo" id="n-tipo">${ic("piu")} Nuovo tipo</button></h2>
        ${tipi.length ? `<div class="tab-wrap"><table><thead><tr><th>Nome</th><th>Durata</th><th>Comprende</th><th class="r">Prezzo</th><th>In vendita</th><th></th></tr></thead><tbody>
        ${tipi.map((t) => `<tr><td>${esc(t.nome)}</td><td>${esc(durataTesto(t))}</td><td>${esc(t.comprende.replace("_", " "))}</td><td class="r num">${euro(t.prezzo)}</td><td>${t.in_vendita ? '<span class="badge ok">sì</span>' : '<span class="badge neutro">no</span>'}</td>
          <td class="r"><button class="btn piccolo vuoto" data-tipo="${t.id}">Modifica</button></td></tr>`).join("")}</tbody></table></div>` : '<p class="muted">Il listino è vuoto: aggiungi il primo tipo di abbonamento.</p>'}
        <p class="muted small" style="margin-top:10px">Cambiare un prezzo non tocca gli abbonamenti già venduti. Un tipo che non vendi più si mette "non in vendita" invece di cancellarlo.</p></div>

      <div class="card"><h2>Controlli sugli iscritti</h2>
        <div class="tab-wrap"><table><thead><tr><th>Controllo</th><th>Blocca il tornello se scaduto</th><th>Avviso prima della scadenza</th></tr></thead><tbody>
        ${ctrl.map((c) => `<tr><td>${esc(c.nome)}</td><td><label class="check"><input type="checkbox" data-obb="${esc(c.codice)}"${c.obbligatorio_per_entrare ? " checked" : ""}> sì</label></td>
          <td><input type="number" min="0" max="365" style="max-width:100px" data-pre="${esc(c.codice)}" value="${c.preavviso_giorni}"> giorni</td></tr>`).join("")}</tbody></table></div></div>

      <div class="card"><h2>Staff <button class="btn piccolo" id="n-utente">${ic("piu")} Aggiungi</button></h2>
        <div class="tab-wrap"><table><thead><tr><th>Nome</th><th>Email</th><th>Ruolo</th><th>Stato</th><th></th></tr></thead><tbody>
        ${utenti.map((u) => `<tr><td>${esc(u.nome)}</td><td>${esc(u.email)}</td><td>${esc(u.ruolo)}</td><td>${!u.attivo ? '<span class="badge ko">disattivato</span>' : u.auth_id ? '<span class="badge ok">attivo</span>' : '<span class="badge att">non ha ancora fatto l\'accesso</span>'}</td>
          <td class="r">${u.id !== io.id ? `<button class="btn piccolo vuoto" data-utente="${u.id}" data-attivo="${u.attivo}">${u.attivo ? "Disattiva" : "Riattiva"}</button>` : ""}</td></tr>`).join("")}</tbody></table></div>
        <p class="muted small" style="margin-top:10px">Per far entrare una persona dello staff: aggiungila qui con la sua email, poi crea il suo account in Supabase (Authentication › Users › Add user) con la stessa email. Al primo accesso viene collegata da sola.</p></div>
    </div>`;

  const formTipo = (t = {}) => dialogo(`<form class="form"><h2>${t.id ? "Modifica tipo" : "Nuovo tipo di abbonamento"}</h2>
    <label class="campo">Nome<input name="nome" required value="${esc(t.nome)}" placeholder="es. Mensile sala pesi"></label>
    <div class="riga"><label class="campo">Durata in mesi<input type="number" name="mesi" min="1" value="${t.durata_mesi ?? ""}"></label>
      <label class="campo">oppure in giorni<input type="number" name="giorni" min="1" value="${t.durata_giorni ?? ""}"></label>
      <label class="campo">Numero di ingressi <small>per i carnet</small><input type="number" name="ingressi" min="1" value="${t.ingressi ?? ""}"></label></div>
    <div class="riga"><label class="campo">Prezzo €<input type="number" name="prezzo" min="0" step="0.01" required value="${t.prezzo ?? ""}"></label>
      <label class="campo">Comprende<select name="comprende">${[["completo", "Tutto"], ["sala_pesi", "Sala pesi"], ["corsi", "Corsi"]].map(([v, l]) => `<option value="${v}"${t.comprende === v ? " selected" : ""}>${l}</option>`).join("")}</select></label></div>
    <label class="campo">Descrizione<input name="descrizione" value="${esc(t.descrizione)}"></label>
    <label class="check"><input type="checkbox" name="in_vendita"${t.in_vendita !== false ? " checked" : ""}> In vendita</label>
    <div class="azioni"><button type="button" class="btn vuoto" data-chiudi>Annulla</button><button type="submit" class="btn">Salva</button></div></form>`,
  async (f) => {
    const v = { nome: f.nome.value.trim(), durata_mesi: +f.mesi.value || null, durata_giorni: +f.giorni.value || null, ingressi: +f.ingressi.value || null,
      prezzo: +f.prezzo.value, comprende: f.comprende.value, descrizione: f.descrizione.value.trim() || null, in_vendita: f.in_vendita.checked };
    if (!v.durata_mesi && !v.durata_giorni && !v.ingressi) throw new Error("Indica la durata (mesi o giorni) oppure il numero di ingressi.");
    await q(t.id ? db.from("tipi_abbonamento").update(v).eq("id", t.id) : db.from("tipi_abbonamento").insert(v));
    toast("Listino aggiornato."); paginaImpostazioni();
  });
  $("#n-tipo").addEventListener("click", () => formTipo());
  $$("[data-tipo]").forEach((b) => b.addEventListener("click", () => formTipo(tipi.find((t) => t.id === +b.dataset.tipo))));

  $$("[data-obb]").forEach((c) => c.addEventListener("change", async () => {
    try { await q(db.from("tipi_controllo").update({ obbligatorio_per_entrare: c.checked }).eq("codice", c.dataset.obb)); toast("Salvato."); } catch (e) { errore(e); }
  }));
  $$("[data-pre]").forEach((c) => c.addEventListener("change", async () => {
    try { await q(db.from("tipi_controllo").update({ preavviso_giorni: +c.value || 0 }).eq("codice", c.dataset.pre)); toast("Salvato."); } catch (e) { errore(e); }
  }));

  $("#n-utente").addEventListener("click", () => dialogo(`<form class="form"><h2>Aggiungi persona dello staff</h2>
    <label class="campo">Nome<input name="nome" required></label>
    <label class="campo">Email<input name="email" type="email" required></label>
    <label class="campo">Ruolo<select name="ruolo"><option value="staff">Staff (reception)</option><option value="proprietario">Proprietario (vede statistiche e impostazioni)</option></select></label>
    <div class="azioni"><button type="button" class="btn vuoto" data-chiudi>Annulla</button><button type="submit" class="btn">Aggiungi</button></div></form>`,
  async (f) => {
    await q(db.from("utenti_admin").insert({ nome: f.nome.value.trim(), email: f.email.value.trim().toLowerCase(), ruolo: f.ruolo.value }));
    toast("Aggiunto. Ora crea il suo account in Supabase con la stessa email."); paginaImpostazioni();
  }));
  $$("[data-utente]").forEach((b) => b.addEventListener("click", async () => {
    try { await q(db.from("utenti_admin").update({ attivo: b.dataset.attivo !== "true" }).eq("id", b.dataset.utente)); paginaImpostazioni(); } catch (e) { errore(e); }
  }));
}

avvio().catch((e) => { errore(e); mostraLogin(); });
