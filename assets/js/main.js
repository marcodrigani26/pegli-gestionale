import { stato, db, app, esc, $, $$, oggiISO, mezzanotte, piuGiorni, data, dataBreve, ora, quando, euro, mese, durata, iniziali, proprietario, toast, errore, q, IC, ic, badgeSituazione, badgeStato, tabellaAccessi, scaricaCSV, dialogo } from "./base.js";
import { paginaOggi } from "./oggi.js";
import { paginaIscritti, paginaFormIscritto } from "./iscritti.js";
import { paginaIscritto } from "./scheda.js";
import { paginaAccessi } from "./accessi.js";
import { paginaStatistiche } from "./statistiche.js";
import { paginaImpostazioni } from "./impostazioni.js";
import { paginaApp } from "./appiscritti.js";

/* ------------------------------------------------------------ accesso */
async function avvio() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return mostraLogin();
  try {
    const righe = await q(db.rpc("io"));
    stato.io = righe && righe[0];
  } catch (e) { stato.io = null; }
  if (!stato.io) return mostraLogin("Questo account non è abilitato al gestionale. Chiedi al proprietario di aggiungerti.");
  if (!avvio.pronto) { addEventListener("hashchange", instrada); avvio.pronto = true; }
  instrada();
}

// Si entra solo con la password della palestra: l'account è unico ("Reception Pegli").
const EMAIL_PALESTRA = "reception@pegli-gestionale.app";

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
    const { error } = await db.auth.signInWithPassword({ email: EMAIL_PALESTRA, password: f.password.value });
    b.disabled = false;
    if (error) { err.textContent = /rate|many/i.test(error.message) ? "Troppi tentativi: aspetta qualche minuto." : "Password non corretta."; err.hidden = false; f.password.select(); return; }
    avvio();
  });
  $("#esci")?.addEventListener("click", async () => { await db.auth.signOut(); mostraLogin(); });
}

db.auth.onAuthStateChange((evento) => {
  if (evento === "PASSWORD_RECOVERY") nuovaPassword();
  if (evento === "SIGNED_OUT") { stato.io = null; mostraLogin(); }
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
  ["#/app", "app", "App iscritti"],
  ["#/statistiche", "stat", "Statistiche", true],
  ["#/impostazioni", "imp", "Impostazioni", true],
];

function guscio(contenuto, attivo) {
  return `<div class="shell">
    <aside class="side">
      <div class="marchio"><span class="barre"><i></i><i></i><i></i></span><span>Pegli<small>Gestionale</small></span></div>
      <nav class="nav">${VOCI.filter((v) => !v[3] || proprietario()).map(([h, i, t]) =>
        `<a href="${h}"${attivo === h ? ' aria-current="page"' : ""}>${ic(i)}<span>${t}</span></a>`).join("")}<a href="#" class="solo-tel" data-logout>${ic("esci")}<span>Esci</span></a></nav>
      <div class="chi"><b>${esc(stato.io.nome)}</b><span class="muted">${esc(stato.io.ruolo)}</span><br>
        <a href="#" data-logout class="muted small">Esci</a></div>
    </aside>
    <main class="main" id="main">${contenuto}</main></div>`;
}

async function instrada() {
  clearInterval(stato.timer);
  const h = location.hash || "#/";
  const [, sez, id, extra] = h.split("/");
  const pagine = {
    "": [paginaOggi, "#/"],
    iscritti: [id === "nuovo" ? () => paginaFormIscritto() : id ? (extra === "modifica" ? () => paginaFormIscritto(id) : () => paginaIscritto(id)) : paginaIscritti, "#/iscritti"],
    accessi: [paginaAccessi, "#/accessi"],
    app: [paginaApp, "#/app"],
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

avvio().catch((e) => { errore(e); mostraLogin(); });
