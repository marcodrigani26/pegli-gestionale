import { stato, db, app, esc, $, $$, oggiISO, mezzanotte, piuGiorni, data, dataBreve, ora, quando, euro, mese, durata, iniziali, proprietario, toast, errore, q, IC, ic, badgeSituazione, badgeStato, tabellaAccessi, scaricaCSV, dialogo } from "./base.js";
import { paginaOggi } from "./oggi.js";
import { paginaIscritti, paginaFormIscritto } from "./iscritti.js";
import { paginaIscritto } from "./scheda.js";
import { paginaAccessi } from "./accessi.js";
import { paginaStatistiche } from "./statistiche.js";
import { paginaImpostazioni } from "./impostazioni.js";
import { paginaApp } from "./appiscritti.js";
import { paginaPrenotazioni } from "./prenotazioni.js";

/* ------------------------------------------------------------ tema chiaro / scuro (scelto da chi usa questo dispositivo) */
const TEMA_KEY = "pfc-gestionale-tema";
const temaOra = () => { try { return localStorage.getItem(TEMA_KEY) === "scuro" ? "scuro" : "chiaro"; } catch (e) { return "chiaro"; } };
function applicaTema(t) {
  if (t === "scuro") document.documentElement.dataset.tema = "scuro"; else delete document.documentElement.dataset.tema;
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === "scuro" ? "#0A0908" : "#F6F3EE";
  $$("[data-tema-btn]").forEach((b) => { b.innerHTML = t === "scuro" ? `${ic("sole")}<span>Tema chiaro</span>` : `${ic("luna")}<span>Tema scuro</span>`; b.setAttribute("aria-label", t === "scuro" ? "Passa al tema chiaro" : "Passa al tema scuro"); });
}
applicaTema(temaOra());
document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-tema-btn]")) return;
  const t = temaOra() === "scuro" ? "chiaro" : "scuro";
  try { localStorage.setItem(TEMA_KEY, t); } catch (x) {}
  applicaTema(t);
});

/* ------------------------------------------------------------ accesso */
// chi è collegato viene ricordato per questa scheda del browser: il gestionale si apre subito
// e intanto si ricontrolla l'account in sottofondo.
const IO_KEY = "pfc-gestionale-io";
const ioSalvato = () => { try { return JSON.parse(sessionStorage.getItem(IO_KEY) || "null"); } catch (e) { return null; } };
const salvaIo = (io) => { try { io ? sessionStorage.setItem(IO_KEY, JSON.stringify(io)) : sessionStorage.removeItem(IO_KEY); } catch (e) {} };

async function avvio() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) { salvaIo(null); return mostraLogin(); }
  const prima = ioSalvato();
  const controlla = q(db.rpc("io")).then((r) => (r && r[0]) || null, () => null);
  if (prima && prima.auth === session.user.id) {
    stato.io = prima; parti();
    const io = await controlla;
    if (!io) { salvaIo(null); return mostraLogin("Questo account non è abilitato al gestionale. Chiedi al proprietario di aggiungerti."); }
    if (io.ruolo !== prima.ruolo) { stato.io = { ...io, auth: session.user.id }; salvaIo(stato.io); instrada(); }
    return;
  }
  const io = await controlla;
  if (!io) return mostraLogin("Questo account non è abilitato al gestionale. Chiedi al proprietario di aggiungerti.");
  stato.io = { ...io, auth: session.user.id }; salvaIo(stato.io);
  parti();
}
function parti() {
  if (!avvio.pronto) { addEventListener("hashchange", instrada); avvio.pronto = true; }
  instrada();
}

// Si entra solo con la password. Due accessi:
// - proprietario ("Reception Pegli"): vede tutto;
// - staff ("Staff Pegli"): tutto tranne incassi e rinnovi mensili/annuali.
const EMAIL_PALESTRA = "reception@pegli-gestionale.app";
const EMAIL_STAFF = "staff@pegli-gestionale.app";

function mostraLogin(msg = "") {
  clearInterval(stato.timer);
  app.innerHTML = `<div class="login"><form class="card form" id="f-login">
    <div class="marchio"><span class="barre"><i></i><i></i><i></i></span><span>Pegli Fitness Club<small>Gestionale staff</small></span></div>
    ${msg ? `<p class="nota">${esc(msg)}</p>` : ""}
    <input type="hidden" name="username" autocomplete="username" value="${EMAIL_PALESTRA}">
    <label class="campo">Password<input type="password" name="password" autocomplete="current-password" required autofocus></label>
    <p class="errore" id="login-err" hidden></p>
    <button class="btn" type="submit">Entra</button>
    ${msg ? '<button class="btn vuoto" type="button" id="esci">Esci da questo account</button>' : ""}
  </form></div>`;
  const f = $("#f-login");
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#login-err"); err.hidden = true;
    const b = $("button[type=submit]", f); b.disabled = true;
    let { error } = await db.auth.signInWithPassword({ email: EMAIL_PALESTRA, password: f.password.value });
    if (error && !/rate|many/i.test(error.message)) ({ error } = await db.auth.signInWithPassword({ email: EMAIL_STAFF, password: f.password.value }));
    b.disabled = false;
    if (error) { err.textContent = /rate|many/i.test(error.message) ? "Troppi tentativi: aspetta qualche minuto." : "Password non corretta."; err.hidden = false; f.password.select(); return; }
    avvio();
  });
  $("#esci")?.addEventListener("click", async () => { await db.auth.signOut(); mostraLogin(); });
}

db.auth.onAuthStateChange((evento) => {
  if (evento === "PASSWORD_RECOVERY") nuovaPassword();
  if (evento === "SIGNED_OUT") { stato.io = null; salvaIo(null); copie.clear(); mostraLogin(); }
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
// [indirizzo, icona, nome, solo proprietario, gruppo]
// Lo staff vede Oggi (chi è dentro, prova gratuita), Prenotazioni (vede e prenota i corsi) e Iscritti (nuovo iscritto, scheda, vendita o rinnovo).
const VOCI = [
  ["#/", "oggi", "Oggi", false, "Ogni giorno"],
  ["#/iscritti", "iscritti", "Iscritti", false, "Ogni giorno"],
  ["#/prenotazioni", "cal", "Prenotazioni", false, "Ogni giorno"],
  ["#/accessi", "accessi", "Accessi", true, "Ogni giorno"],
  ["#/app", "app", "App iscritti", true, "Gestione"],
  ["#/statistiche", "stat", "Statistiche", true, "Gestione"],
  ["#/impostazioni", "imp", "Impostazioni", true, "Gestione"],
];

function guscio(contenuto, attivo) {
  return `<div class="shell">
    <aside class="side">
      <div class="marchio"><span class="barre"><i></i><i></i><i></i></span><span>Pegli<small>Gestionale</small></span></div>
      <form class="ricerca-side" id="ricerca-side" role="search">${ic("cerca")}<input name="q" type="search" placeholder="Cerca iscritto…" aria-label="Cerca un iscritto" autocomplete="off"></form>
      <nav class="nav">${VOCI.filter((v) => !v[3] || proprietario()).map(([h, i, t, , g], n, tutte) =>
        `${!n || tutte[n - 1][4] !== g ? `<span class="nav-gruppo">${g}</span>` : ""}<a href="${h}"${attivo === h ? ' aria-current="page"' : ""}>${ic(i)}<span>${t}</span></a>`).join("")}<a href="#" class="solo-tel" data-logout>${ic("esci")}<span>Esci</span></a></nav>
      <div class="chi"><span class="avatar">${esc((stato.io.nome || "?").split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase())}</span>
        <div><b>${esc(stato.io.nome)}</b><span class="ruolo">${proprietario() ? "Proprietario" : "Staff"}</span> · <a href="#" data-logout>Esci</a></div></div>
    </aside>
    <main class="main"><div class="barra-alta"><button type="button" class="tema-btn" data-tema-btn></button></div>
      <div id="main">${contenuto}</div></main></div>`;
}

// ultima versione di ogni pagina già vista: al ritorno compare subito, poi si aggiorna coi dati nuovi
const copie = new Map();
let giro = 0;
async function instrada() {
  clearInterval(stato.timer);
  const mio = ++giro;
  const h = (location.hash || "#/").split("?")[0];
  const [, sez, id, extra] = h.split("/");
  const pagine = {
    "": [paginaOggi, "#/"],
    iscritti: [id === "nuovo" ? () => paginaFormIscritto() : id ? (extra === "modifica" ? () => paginaFormIscritto(id) : () => paginaIscritto(id)) : paginaIscritti, "#/iscritti"],
    accessi: [paginaAccessi, "#/accessi"],
    prenotazioni: [paginaPrenotazioni, "#/prenotazioni"],
    app: [paginaApp, "#/app"],
    statistiche: [paginaStatistiche, "#/statistiche"],
    impostazioni: [paginaImpostazioni, "#/impostazioni"],
    "nuova-password": [null],
  };
  if (sez === "nuova-password") return nuovaPassword();
  // staff: solo Oggi, Prenotazioni, elenco iscritti, nuovo iscritto e scheda (niente modifica dei dati)
  if (!proprietario() && ((sez && !["iscritti", "prenotazioni"].includes(sez)) || extra === "modifica")) { location.replace("#/"); return; }
  const [fn, voce] = pagine[sez || ""] || pagine[""];
  const chiave = location.hash || "#/";
  const copia = copie.get(chiave);
  app.innerHTML = guscio(copia || '<div class="caricamento" style="min-height:50vh"><span class="barre"><i></i><i></i><i></i></span></div>', voce);
  if (copia) $("#main").classList.add("in-aggiornamento");
  $$("[data-logout]").forEach((l) => l.addEventListener("click", async (e) => { e.preventDefault(); await db.auth.signOut(); }));
  applicaTema(temaOra());
  $("#ricerca-side").addEventListener("submit", (e) => { e.preventDefault(); cercaIscritto(e.target.q.value); e.target.reset(); });
  window.scrollTo(0, 0);
  try {
    await fn();
    if (mio !== giro) return;
    const m = $("#main");
    if (m) { m.classList.remove("in-aggiornamento"); copie.set(chiave, m.innerHTML); }
  } catch (e) {
    errore(e);
    $("#main").innerHTML = `<div class="card"><h2>Non riesco a caricare i dati</h2><p class="muted">${esc(e.message || e)}</p></div>`;
  }
}

/* ricerca veloce: porta all'elenco iscritti già filtrato */
export function cercaIscritto(t) {
  const v = String(t || "").trim();
  location.hash = "#/iscritti" + (v ? "?q=" + encodeURIComponent(v) : "");
}
window.cercaIscritto = cercaIscritto;

avvio().catch((e) => { errore(e); mostraLogin(); });
