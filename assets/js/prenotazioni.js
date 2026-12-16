import { stato, db, esc, $, $$, oggiISO, piuGiorni, data, iniziali, proprietario, toast, errore, q, ic, dialogo } from "./base.js";

/* ------------------------------------------------------------ PRENOTAZIONI CORSI
   Usato dalla pagina Prenotazioni e dal riquadro di Oggi. Colore Mare = sala corsi. */
const hm = (t) => (t || "").slice(0, 5);
const giornoSett = (g) => ((new Date(g + "T12:00").getDay() + 6) % 7) + 1;   // 1 = lunedì
// lezioni con l'elenco dei nomi aperto (resta aperto quando la pagina si aggiorna)
const aperte = () => { try { return new Set(JSON.parse(sessionStorage.getItem("pfc-lez-aperte") || "[]")); } catch { return new Set(); } };
function apriChiudi(li) {
  const k = li.dataset.lez, set = aperte();
  const on = li.classList.toggle("aperta");
  on ? set.add(k) : set.delete(k);
  sessionStorage.setItem("pfc-lez-aperte", JSON.stringify([...set]));
  const b = li.querySelector("[data-apri]"); if (b) b.setAttribute("aria-expanded", on);
}
// clic sul numero (o sul titolo della lezione) = mostra o nasconde i nomi
function gestisciApri(e) {
  if (e.target.closest("a,[data-prenota],[data-togli]")) return false;
  const t = e.target.closest("[data-apri],.lez-testa"); if (!t) return false;
  const li = t.closest(".lezione"); if (!li || !li.querySelector(".persone li:not(.aggiungi)")) return false;
  apriChiudi(li); return true;
}
const ADESSO = () => new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });

// lezioni del giorno g con i prenotati; con gestisci=true compaiono "Prenota" e "togli"
function htmlLezioni({ g, oggi, orario, posti, pren, gestisci = false, soloPrenotati = false }) {
  const delGiorno = pren.filter((p) => p.data === g);
  const lezioni = orario.filter((o) => o.giorno === giornoSett(g)).map((o) => ({ ...o }));
  delGiorno.forEach((p) => { if (!lezioni.some((l) => l.corso === p.corso && hm(l.ora) === hm(p.ora))) lezioni.push({ corso: p.corso, ora: p.ora, fine: null }); });
  lezioni.sort((a, b) => a.ora.localeCompare(b.ora) || a.corso.localeCompare(b.corso));
  // pagina Oggi: solo i corsi con qualcuno prenotato
  if (soloPrenotati) {
    const conGente = lezioni.filter((l) => delGiorno.some((p) => p.corso === l.corso && hm(p.ora) === hm(l.ora)));
    lezioni.splice(0, lezioni.length, ...conGente);
    if (!lezioni.length) return { riassunto: "", html: `<div class="pren-vuoto">${ic("cal")}<p>Nessuno è prenotato ai corsi di oggi.</p></div>` };
  }
  const maxPosti = Object.fromEntries((posti || []).map((x) => [x.corso, x.posti]));
  const adesso = g === oggi ? ADESSO() : null;
  const finita = (l) => adesso && hm(l.fine || l.ora) <= adesso;
  const prossima = adesso ? lezioni.find((l) => !finita(l)) : null;
  const riassunto = lezioni.length ? `${lezioni.length} ${lezioni.length === 1 ? "corso" : "corsi"} · ${delGiorno.length} ${delGiorno.length === 1 ? "prenotato" : "prenotati"}` : "";
  if (!lezioni.length) return { riassunto, html: `<div class="pren-vuoto">${ic("orologio")}<p>Nessun corso in programma ${g === oggi ? "oggi" : "questo giorno"}.</p></div>` };
  return { riassunto, html: `<ol class="lezioni">${lezioni.map((l) => {
    const chi = delGiorno.filter((p) => p.corso === l.corso && hm(p.ora) === hm(l.ora))
      .sort((x, y) => `${x.iscritti?.cognome} ${x.iscritti?.nome}`.localeCompare(`${y.iscritti?.cognome} ${y.iscritti?.nome}`, "it"));
    const max = maxPosti[l.corso];
    const pieno = max && chi.length >= max;
    const st = finita(l) ? "finita" : prossima && hm(l.ora) === hm(prossima.ora) ? "prossima" : "";
    const prenotabile = gestisci && st !== "finita" && !pieno && l.fine;   // solo lezioni in orario, non finite, con posti
    const chiave = `${g}|${l.corso}|${hm(l.ora)}`;
    const aperta = chi.length && aperte().has(chiave);
    return `<li class="lezione ${st}${aperta ? " aperta" : ""}" data-lez="${esc(chiave)}">
      <div class="lez-ora"><b>${hm(l.ora)}</b>${l.fine ? `<span>${hm(l.fine)}</span>` : ""}</div>
      <div class="lez-corpo">
        <div class="lez-testa"><h3>${esc(l.corso)}</h3>
          ${st === "prossima" ? '<span class="badge att">prossima</span>' : st === "finita" ? '<span class="badge neutro">finita</span>' : ""}
          ${chi.length ? `<button type="button" class="lez-conta apri${pieno ? " pieno" : ""}" data-apri aria-expanded="${!!aperta}" title="Mostra o nascondi i nomi">${chi.length}${max ? `<small>/${max}</small>` : ""} <small>${pieno ? "completo" : chi.length === 1 ? "prenotato" : "prenotati"}</small><svg class="freccia" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>`
            : `<span class="lez-conta">0${max ? `<small>/${max}</small>` : ""} <small>prenotati</small></span>`}
</div>
        ${max ? `<div class="lez-barra${pieno ? " pieno" : ""}"><i style="width:${Math.min(100, Math.round((chi.length / max) * 100))}%"></i></div>` : ""}
        ${chi.length || prenotabile ? `<ul class="persone">${chi.map((p) => { const n = p.iscritti || {};
          return `<li><a class="persona" href="#/iscritti/${p.iscritto_id}"><span class="mini-av">${esc(iniziali(n.nome, n.cognome).toUpperCase())}</span><span class="nome-pren">${esc(n.nome ? `${n.cognome} ${n.nome}` : "Iscritto")}</span></a>${n.telefono ? `<a class="tel-btn" href="tel:${esc(n.telefono)}" title="Chiama ${esc(n.telefono)}" aria-label="Chiama ${esc(n.nome || "")}">${ic("tel")}</a>` : ""}${gestisci && st !== "finita" && p.id ? `<button type="button" class="tel-btn togli-btn" data-togli="${p.id}" title="Togli la prenotazione" aria-label="Togli la prenotazione di ${esc(n.nome || "")}">${ic("x")}</button>` : ""}</li>`; }).join("")}${prenotabile ? `<li class="aggiungi"><button type="button" data-prenota="${esc(l.corso)}|${hm(l.ora)}">${ic("piu")} Prenota${chi.length ? "" : " qualcuno"}</button></li>` : ""}</ul>`
          : '<p class="lez-vuota">Ancora nessuna prenotazione</p>'}
      </div></li>`;
  }).join("")}</ol>` };
}

// striscia dei giorni (7 a partire da "da")
function htmlGiorni(da, oggi, scelto, pren) {
  return Array.from({ length: 7 }, (_, i) => {
    const g = piuGiorni(da, i); const n = pren.filter((p) => p.data === g).length; const d = new Date(g + "T12:00");
    return `<button type="button" class="giorno-pren${g === scelto ? " att" : ""}" data-giorno="${g}" role="tab" aria-selected="${g === scelto}"><small>${g === oggi ? "Oggi" : d.toLocaleDateString("it-IT", { weekday: "short" })}</small><b>${d.getDate()}</b><i class="${n ? "" : "zero"}">${n}</i></button>`;
  }).join("");
}

const SETTIMANE = 4;   // si prenota fino a 4 settimane avanti (il database accetta 30 giorni)

async function paginaPrenotazioni() {
  const oggi = oggiISO();
  let sett = Math.min(SETTIMANE - 1, Math.max(0, +(sessionStorage.getItem("pfc-pren-sett") || 0)));
  let scelto = sessionStorage.getItem("pfc-pren-giorno");
  const [orario, posti] = await Promise.all([
    q(db.from("orario_corsi").select("corso,giorno,ora,fine").order("ora")),
    q(db.from("posti_corsi").select("corso,posti")),
  ]);
  let pren = [];
  const carica = async () => {
    const da = piuGiorni(oggi, sett * 7);
    pren = await q(db.from("prenotazioni").select("id,corso,data,ora,iscritto_id,iscritti(nome,cognome,telefono)").gte("data", da).lte("data", piuGiorni(da, 6)).order("ora"));
  };
  await carica();

  $("#main").innerHTML = `
    <div class="testa"><div><h1>Prenotazioni</h1><p class="muted">Chi è prenotato ai corsi. Si può prenotare chi ha un abbonamento valido per quel corso.</p></div></div>
    <div class="card pren-card">
      <div class="pren-testa">
        <div class="sett-nav"><button type="button" class="btn piccolo vuoto" data-sett="-1" aria-label="Settimana prima">‹</button><b id="sett-titolo"></b><button type="button" class="btn piccolo vuoto" data-sett="1" aria-label="Settimana dopo">›</button></div>
        <span id="pren-riassunto" class="muted small"></span></div>
      <div class="giorni-pren" id="giorni-pren" role="tablist" aria-label="Giorno"></div>
      <div id="lezioni-pren"></div></div>`;

  const disegna = () => {
    const da = piuGiorni(oggi, sett * 7);
    if (!scelto || scelto < da || scelto > piuGiorni(da, 6)) scelto = da;
    sessionStorage.setItem("pfc-pren-sett", sett); sessionStorage.setItem("pfc-pren-giorno", scelto);
    $("#sett-titolo").textContent = sett === 0 ? "Questa settimana" : `${data(da).slice(0, 5)} – ${data(piuGiorni(da, 6)).slice(0, 5)}`;
    $("[data-sett='-1']").disabled = sett === 0; $("[data-sett='1']").disabled = sett === SETTIMANE - 1;
    $("#giorni-pren").innerHTML = htmlGiorni(da, oggi, scelto, pren);
    const r = htmlLezioni({ g: scelto, oggi, orario, posti, pren, gestisci: true });
    $("#pren-riassunto").textContent = r.riassunto;
    $("#lezioni-pren").innerHTML = r.html;
  };
  const aggiorna = async () => { await carica(); disegna(); };
  disegna();

  $("#main").onclick = async (e) => {
    if (gestisciApri(e)) return;
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.giorno) { scelto = b.dataset.giorno; disegna(); }
    else if (b.dataset.sett) { sett += +b.dataset.sett; scelto = null; b.disabled = true; try { await aggiorna(); } catch (err) { errore(err); } }
    else if (b.dataset.togli) {
      if (!confirm("Togliere questa prenotazione?")) return;
      b.disabled = true;
      try { await q(db.rpc("staff_disdici", { p_id: +b.dataset.togli })); toast("Prenotazione tolta."); await aggiorna(); } catch (err) { b.disabled = false; errore(err); }
    } else if (b.dataset.prenota) {
      const [corso, oraL] = b.dataset.prenota.split("|");
      apriPrenota(corso, scelto, oraL, aggiorna).catch(errore);
    }
  };
}

// finestra: cerca tra chi ha l'abbonamento valido per quel corso e prenota
async function apriPrenota(corso, g, oraL, dopo) {
  const lista = await q(db.rpc("staff_prenotabili", { p_corso: corso, p_data: g, p_ora: oraL }));
  const giorno = new Date(g + "T12:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  const d = dialogo(`<form class="form pren-dialogo"><h2>Prenota ${esc(corso)}</h2>
    <p class="muted small">${esc(giorno)}, ore ${esc(oraL)} · ${lista.length} ${lista.length === 1 ? "persona può" : "persone possono"} prenotarsi</p>
    ${lista.length ? `<label class="cerca">${ic("cerca")}<input name="cerca" type="search" placeholder="Cerca per nome o cognome" autocomplete="off" aria-label="Cerca"></label>
    <ul class="prenotabili">${lista.map((p) => `<li data-testo="${esc(`${p.nome} ${p.cognome} ${p.cognome} ${p.nome}`.toLowerCase())}">
      <span class="mini-av">${esc(iniziali(p.nome, p.cognome).toUpperCase())}</span>
      <span class="chi-pren"><b>${esc(p.nome)} ${esc(p.cognome)}</b><small>${esc(p.abbonamento || "")}</small></span>
      ${p.gia_prenotato ? '<span class="badge ok">già prenotato</span>' : `<button type="button" class="btn piccolo" data-scegli="${p.id}">Prenota</button>`}</li>`).join("")}</ul>
    <p class="muted small" id="nessuno" hidden>Nessuno con questo nome tra chi ha l'abbonamento valido.</p>`
    : '<p class="pren-vuoto">Nessun iscritto ha un abbonamento valido per questo corso in quel giorno. Per prenotare qualcuno, prima vendi o rinnova l\'abbonamento dalla sua scheda.</p>'}
    <div class="azioni"><button type="button" class="btn vuoto" data-chiudi>Chiudi</button></div></form>`, async () => {});
  const cerca = $("input[name=cerca]", d);
  cerca?.addEventListener("input", () => {
    const t = cerca.value.trim().toLowerCase(); let n = 0;
    $$(".prenotabili li", d).forEach((li) => { const ok = !t || li.dataset.testo.includes(t); li.hidden = !ok; n += ok; });
    $("#nessuno", d).hidden = n > 0;
  });
  cerca?.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
  cerca?.focus();
  $$("[data-scegli]", d).forEach((b) => b.addEventListener("click", async () => {
    b.disabled = true;
    try {
      await q(db.rpc("staff_prenota", { p_iscritto: b.dataset.scegli, p_corso: corso, p_data: g, p_ora: oraL }));
      b.replaceWith(Object.assign(document.createElement("span"), { className: "badge ok", textContent: "prenotato" }));
      toast("Prenotazione fatta.");
      await dopo();
    } catch (err) { b.disabled = false; errore(err); }
  }));
}

export { paginaPrenotazioni, htmlLezioni, htmlGiorni, gestisciApri };
