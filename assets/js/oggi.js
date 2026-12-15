import { stato, db, app, esc, $, $$, oggiISO, mezzanotte, piuGiorni, data, dataBreve, ora, quando, euro, mese, durata, iniziali, proprietario, toast, errore, q, IC, ic, badgeSituazione, badgeStato, tabellaAccessi, scaricaCSV, dialogo } from "./base.js";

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
  stato.timer = setInterval(() => { if (location.hash === "" || location.hash === "#/") paginaOggi().catch(() => {}); }, 60000);
}

export { paginaOggi };
