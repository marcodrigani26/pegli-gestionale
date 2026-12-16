import { stato, db, app, esc, $, $$, oggiISO, mezzanotte, piuGiorni, data, dataBreve, ora, quando, euro, mese, durata, iniziali, proprietario, toast, errore, q, IC, ic, badgeSituazione, badgeStato, tabellaAccessi, scaricaCSV, dialogo } from "./base.js";

/* ------------------------------------------------------------ OGGI */
const GIORNI_PREN = 7;   // oggi + i 6 giorni successivi
const etichettaGiorno = (g) => new Date(g + "T12:00").toLocaleDateString("it-IT", { weekday: "short", day: "numeric" });
// giorno scelto nel riquadro prenotazioni (resta scelto quando la pagina si aggiorna da sola)
const giornoPren = (oggi) => { const g = sessionStorage.getItem("pfc-giorno-pren"); return g && g >= oggi && g <= piuGiorni(oggi, GIORNI_PREN - 1) ? g : oggi; };
async function paginaOggi() {
  const tutto = proprietario();   // lo staff vede solo chi è dentro e la prova gratuita
  const oggi = oggiISO();
  const inizioMese = oggi.slice(0, 8) + "01";
  // tutte le richieste partono insieme; quelle che lo staff non vede non partono proprio
  const nulla = Promise.resolve(null);
  const [presenze, provaOggi, ultimi, scadenze, daSistemare, incassi, attivi, orario, posti, pren] = await Promise.all([
    q(db.from("v_presenze").select("iscritto_id,iscritto,entrata,uscita").gte("entrata", mezzanotte(oggi)).order("entrata", { ascending: false })),
    q(db.from("iscritti").select("id").eq("prova", true).gte("prova_il", mezzanotte(piuGiorni(oggi, -1)))),
    tutto ? q(db.from("accessi").select("momento,direzione,esito,motivo,iscritto_id,codice_letto,iscritti(nome,cognome)").gte("momento", mezzanotte(oggi)).order("momento", { ascending: false }).limit(12)) : nulla,
    q(db.from("v_scadenze").select("*").gte("scade_il", oggi).lte("scade_il", piuGiorni(oggi, 7)).order("scade_il")),
    tutto ? q(db.from("v_iscritti").select("id,nome,cognome,situazione,da_pagare").eq("stato", "attivo").or('situazione.like."da sistemare*",da_pagare.gt.0').limit(30)) : nulla,
    tutto ? q(db.from("pagamenti").select("importo").gte("pagato_il", inizioMese)) : nulla,
    tutto ? db.from("v_iscritti").select("id", { count: "exact", head: true }).in("abbonamento_stato", ["attivo", "in_scadenza"]) : nulla,
    q(db.from("orario_corsi").select("corso,giorno,ora,fine").order("ora")),
    q(db.from("posti_corsi").select("corso,posti")),
    q(db.from("prenotazioni").select("corso,data,ora,iscritto_id,iscritti(nome,cognome,telefono)").gte("data", oggi).lte("data", piuGiorni(oggi, GIORNI_PREN - 1)).order("ora")),
  ]);
  const nAttivi = attivi ? attivi.count : null;
  const dentro = presenze.filter((p) => !p.uscita);
  const prove = new Set((provaOggi || []).map((r) => r.id));
  const totMese = incassi ? incassi.reduce((s, p) => s + Number(p.importo), 0) : null;

  $("#main").innerHTML = `
    <div class="testa"><div><h1>Oggi</h1><p class="muted">${new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}</p></div>
      <div class="azioni"><a class="btn" href="#/iscritti/nuovo">${ic("piu")} Nuovo iscritto</a></div></div>
    <form class="cerca" id="cerca-oggi" role="search" style="margin-bottom:18px">${ic("cerca")}<input name="q" type="search" placeholder="Cerca un iscritto per nome, cognome, telefono o codice fiscale" aria-label="Cerca un iscritto" autocomplete="off"></form>
    <div class="griglia g4" style="margin-bottom:18px">
      <div class="card kpi oro"><b class="num">${dentro.length}</b><span>in palestra adesso</span></div>
      <div class="card kpi"><b class="num">${presenze.length}</b><span>entrate oggi</span></div>
      ${tutto ? `<div class="card kpi"><b class="num">${nAttivi ?? "—"}</b><span>iscritti con abbonamento valido</span></div>
      ${totMese != null ? `<div class="card kpi"><b class="num">${euro(totMese)}</b><span>incassi del mese</span></div>`
        : `<div class="card kpi"><b class="num">${scadenze.length}</b><span>scadenze nei prossimi 7 giorni</span></div>`}` : ""}
    </div>
    <div class="griglia g2">
      <div class="card"><h2>Prova gratuita</h2>
        <p class="muted small" style="margin-bottom:10px">L'entrata a mano è solo per chi viene a provare. Gli iscritti passano dal tornello.</p>
        <form id="f-entrata" class="form" autocomplete="off"><div class="riga">
          <label class="campo">Nome<input name="nome" required></label>
          <label class="campo">Cognome<input name="cognome" required></label></div>
          <div class="riga">
          <label class="campo">Data di nascita<input name="data_nascita" type="date" required max="${oggi}" min="1900-01-01"></label>
          <label class="campo">Telefono <small>facoltativo</small><input name="telefono" type="tel"></label></div>
          <div class="azioni"><button class="btn">Registra entrata</button></div>
          <p id="esito-entrata" class="small"></p></form></div>
      <div class="card"><h2>In palestra adesso <span class="badge neutro">${dentro.length}</span></h2>
        ${dentro.length ? `<ul class="lista">${dentro.map((p) => `<li><span><a href="#/iscritti/${p.iscritto_id}">${esc(p.iscritto)}</a>${prove.has(p.iscritto_id) ? ' <span class="badge att">prova</span>' : ""}</span><span class="muted small">dalle ${ora(p.entrata)}${prove.has(p.iscritto_id) ? ` <button class="btn piccolo vuoto" data-esci="${p.iscritto_id}">Registra uscita</button>` : ""}</span></li>`).join("")}</ul>` : '<p class="muted">Nessuno in sala in questo momento.</p>'}</div>
      <div class="card pren-card" style="grid-column:1/-1">
        <div class="pren-testa"><h2>Prenotazioni corsi</h2><span id="pren-riassunto" class="muted small"></span></div>
        <div class="giorni-pren" role="tablist" aria-label="Giorno">${Array.from({ length: GIORNI_PREN }, (_, i) => { const g = piuGiorni(oggi, i); const n = pren.filter((p) => p.data === g).length; const d = new Date(g + "T12:00");
          return `<button type="button" class="giorno-pren" data-giorno="${g}" role="tab"><small>${i === 0 ? "Oggi" : i === 1 ? "Domani" : d.toLocaleDateString("it-IT", { weekday: "short" })}</small><b>${d.getDate()}</b>${n ? `<i>${n}</i>` : '<i class="zero">0</i>'}</button>`; }).join("")}</div>
        <div id="lezioni-pren"></div></div>
      ${tutto ? `<div class="card"><h2>Scadenze nei prossimi 7 giorni</h2>
        ${scadenze.length ? `<ul class="lista">${scadenze.map((s) => `<li><span><a href="#/iscritti/${s.iscritto_id}">${esc(s.iscritto)}</a><br><span class="muted small">${esc(s.dettaglio)}</span></span><span class="badge ${s.giorni_alla_scadenza <= 2 ? "ko" : "att"}">${s.giorni_alla_scadenza === 0 ? "oggi" : dataBreve(s.scade_il)}</span></li>`).join("")}</ul>` : '<p class="muted">Nessuna scadenza questa settimana.</p>'}</div>
      <div class="card"><h2>Da sistemare</h2>
        ${daSistemare.length ? `<ul class="lista">${daSistemare.map((s) => `<li><a href="#/iscritti/${s.id}">${esc(s.nome)} ${esc(s.cognome)}</a><span>${s.situazione.startsWith("da sistemare") ? badgeSituazione(s.situazione) : ""} ${Number(s.da_pagare) > 0 ? `<span class="badge att">da pagare ${euro(s.da_pagare)}</span>` : ""}</span></li>`).join("")}</ul>` : '<p class="muted">Tutto in ordine.</p>'}</div>
      <div class="card" style="grid-column:1/-1"><h2>Ultimi passaggi <a class="btn piccolo vuoto" href="#/accessi">Tutti</a></h2>
        ${ultimi.length ? tabellaAccessi(ultimi) : '<p class="muted">Nessun passaggio oggi.</p>'}</div>` : ""}
    </div>`;

  const disegnaPren = () => {
    const g = giornoPren(oggi);
    $$(".giorno-pren").forEach((b) => { const on = b.dataset.giorno === g; b.classList.toggle("att", on); b.setAttribute("aria-selected", on); });
    const dow = ((new Date(g + "T12:00").getDay() + 6) % 7) + 1;
    const delGiorno = pren.filter((p) => p.data === g);
    const hm = (t) => (t || "").slice(0, 5);
    const lezioni = orario.filter((o) => o.giorno === dow).map((o) => ({ ...o }));
    delGiorno.forEach((p) => { if (!lezioni.some((l) => l.corso === p.corso && hm(l.ora) === hm(p.ora))) lezioni.push({ corso: p.corso, ora: p.ora, fine: null }); });
    lezioni.sort((a, b) => a.ora.localeCompare(b.ora));
    const maxPosti = Object.fromEntries((posti || []).map((x) => [x.corso, x.posti]));
    // oggi: le lezioni finite si attenuano e la prossima si evidenzia
    const adesso = g === oggi ? new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }) : null;
    const finita = (l) => adesso && hm(l.fine || l.ora) <= adesso;
    const prossima = adesso ? lezioni.find((l) => !finita(l)) : null;
    $("#pren-riassunto").textContent = lezioni.length ? `${lezioni.length} ${lezioni.length === 1 ? "corso" : "corsi"} · ${delGiorno.length} ${delGiorno.length === 1 ? "prenotato" : "prenotati"}` : "";
    $("#lezioni-pren").innerHTML = lezioni.length ? `<ol class="lezioni">${lezioni.map((l) => {
      const chi = delGiorno.filter((p) => p.corso === l.corso && hm(p.ora) === hm(l.ora));
      const max = maxPosti[l.corso];
      const pieno = max && chi.length >= max;
      const stato = finita(l) ? "finita" : l === prossima ? "prossima" : "";
      return `<li class="lezione ${stato}">
        <div class="lez-ora"><b>${hm(l.ora)}</b>${l.fine ? `<span>${hm(l.fine)}</span>` : ""}</div>
        <div class="lez-corpo">
          <div class="lez-testa"><h3>${esc(l.corso)}</h3>
            ${stato === "prossima" ? '<span class="badge att">prossima</span>' : stato === "finita" ? '<span class="badge neutro">finita</span>' : ""}
            <span class="lez-conta${pieno ? " pieno" : ""}">${chi.length}${max ? `<small>/${max}</small>` : ""} <small>${pieno ? "completo" : chi.length === 1 ? "prenotato" : "prenotati"}</small></span></div>
          ${max ? `<div class="lez-barra${pieno ? " pieno" : ""}"><i style="width:${Math.min(100, Math.round((chi.length / max) * 100))}%"></i></div>` : ""}
          ${chi.length ? `<ul class="persone">${chi.map((p) => { const n = p.iscritti || {};
            return `<li><a class="persona" href="#/iscritti/${p.iscritto_id}"><span class="mini-av">${esc(iniziali(n.nome, n.cognome).toUpperCase())}</span><span>${esc(n.nome ? `${n.nome} ${n.cognome}` : "Iscritto")}</span></a>${n.telefono ? `<a class="tel-btn" href="tel:${esc(n.telefono)}" title="Chiama ${esc(n.telefono)}" aria-label="Chiama ${esc(n.nome || "")}">${ic("tel")}</a>` : ""}</li>`; }).join("")}</ul>`
            : '<p class="lez-vuota">Ancora nessuna prenotazione</p>'}
        </div></li>`;
    }).join("")}</ol>` : `<div class="pren-vuoto">${ic("orologio")}<p>Nessun corso in programma ${g === oggi ? "oggi" : "questo giorno"}.</p></div>`;
  };
  $$(".giorno-pren").forEach((b) => b.classList.toggle("att", b.dataset.giorno === g));
    const dow = ((new Date(g + "T12:00").getDay() + 6) % 7) + 1;
    const delGiorno = pren.filter((p) => p.data === g);
    const lezioni = orario.filter((o) => o.giorno === dow).map((o) => ({ ...o }));
    delGiorno.forEach((p) => { if (!lezioni.some((l) => l.corso === p.corso && l.ora.slice(0, 5) === p.ora.slice(0, 5))) lezioni.push({ corso: p.corso, ora: p.ora, fine: null }); });
    lezioni.sort((a, b) => a.ora.localeCompare(b.ora));
    const maxPosti = Object.fromEntries((posti || []).map((x) => [x.corso, x.posti]));
    $("#lezioni-pren").innerHTML = lezioni.length ? `<div class="lezioni">${lezioni.map((l) => {
      const chi = delGiorno.filter((p) => p.corso === l.corso && p.ora.slice(0, 5) === l.ora.slice(0, 5));
      const max = maxPosti[l.corso];
      return `<div class="lezione"><div class="lez-testa"><span><b>${l.ora.slice(0, 5)}${l.fine ? `–${l.fine.slice(0, 5)}` : ""}</b> ${esc(l.corso)}</span><span class="badge ${max && chi.length >= max ? "ko" : chi.length ? "ok" : "neutro"}">${chi.length}${max ? ` / ${max}` : ""} ${chi.length === 1 ? "prenotato" : "prenotati"}</span></div>
        ${chi.length ? `<ul class="lista">${chi.map((p) => `<li><a href="#/iscritti/${p.iscritto_id}">${esc(p.iscritti ? `${p.iscritti.nome} ${p.iscritti.cognome}` : "Iscritto")}</a>${p.iscritti?.telefono ? `<a class="muted small" href="tel:${esc(p.iscritti.telefono)}">${esc(p.iscritti.telefono)}</a>` : ""}</li>`).join("")}</ul>` : '<p class="muted small">Nessuna prenotazione.</p>'}</div>`;
    }).join("")}</div>` : '<p class="muted">Nessun corso in programma questo giorno.</p>';
  };
  $$(".giorno-pren").forEach((b) => b.addEventListener("click", () => { sessionStorage.setItem("pfc-giorno-pren", b.dataset.giorno); disegnaPren(); }));
  disegnaPren();

  $("#cerca-oggi").addEventListener("submit", (e) => { e.preventDefault(); window.cercaIscritto(e.target.q.value); });
  const f = $("#f-entrata");
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("button", f); btn.disabled = true;
    try {
      const r = (await q(db.rpc("entrata_prova", { p_nome: f.nome.value.trim(), p_cognome: f.cognome.value.trim(), p_data_nascita: f.data_nascita.value, p_telefono: f.telefono.value.trim() || null })))[0];
      const out = $("#esito-entrata");
      if (r.consentito) {
        out.innerHTML = `<span class="badge ok">Entrata registrata</span> ${esc(r.iscritto)} · prova gratuita`;
        f.reset();
        setTimeout(() => paginaOggi().catch(errore), 2500);
      } else {
        out.innerHTML = `<span class="badge ko">Entrata bloccata</span> <a href="#/iscritti/${r.iscritto_id}">${esc(r.iscritto)}</a> · ${esc(r.motivo)}${!r.gia_iscritto && r.prima_prova ? ` il ${data(r.prima_prova)}` : ""}`;
      }
    } catch (err) { errore(err); } finally { btn.disabled = false; }
  });
  $$("[data-esci]").forEach((b) => b.addEventListener("click", async () => {
    b.disabled = true;
    try { await q(db.rpc("uscita_prova", { p_iscritto_id: b.dataset.esci })); toast("Uscita registrata."); paginaOggi().catch(errore); }
    catch (err) { b.disabled = false; errore(err); }
  }));
  stato.timer = setInterval(() => { if (location.hash === "" || location.hash === "#/") paginaOggi().catch(() => {}); }, 60000);
}

export { paginaOggi };
