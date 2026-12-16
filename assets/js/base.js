/* Pegli Fitness Club · gestionale staff
   Pagina unica: legge e scrive il database Supabase (schema "palestra").
   La chiave qui sotto è quella pubblica: i dati sono protetti dalle regole
   del database, che fanno vedere tutto solo a proprietario e staff. */
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm";

const SUPABASE_URL = "https://hgkoxppcybxjetpqnlyr.supabase.co";
const SUPABASE_KEY = "sb_publishable_zHYBdl25wsNhmPmKJW6nsQ_WfMfMFys";
const db = createClient(SUPABASE_URL, SUPABASE_KEY, { db: { schema: "palestra" } });

const app = document.getElementById("app");
export const stato = { io: null, timer: null };   // utente collegato e aggiornamento automatico di Oggi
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
const proprietario = () => stato.io && stato.io.ruolo === "proprietario";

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
  app: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  chiave: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
  sole: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  luna: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
  orologio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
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

function scaricaCSV(nome, righe, colonne) {
  const cella = (v) => { const s = v == null ? "" : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const testo = "\ufeff" + [colonne.map((c) => c[1]).join(";"), ...righe.map((r) => colonne.map((c) => cella(r[c[0]])).join(";"))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([testo], { type: "text/csv;charset=utf-8" }));
  a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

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

export { db, app, esc, $, $$, oggiISO, mezzanotte, piuGiorni, data, dataBreve, ora, quando, euro, mese, durata, iniziali, proprietario, toast, errore, q, IC, ic, badgeSituazione, badgeStato, tabellaAccessi, scaricaCSV, dialogo };
