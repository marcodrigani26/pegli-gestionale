import { stato, db, app, esc, $, $$, oggiISO, mezzanotte, piuGiorni, data, dataBreve, ora, quando, euro, mese, durata, iniziali, proprietario, toast, errore, q, IC, ic, badgeSituazione, badgeStato, tabellaAccessi, scaricaCSV, dialogo } from "./base.js";

/* ------------------------------------------------------------ STATISTICHE */
async function paginaStatistiche() {
  const tutto = proprietario();   // lo staff non vede incassi e rinnovi (li filtra anche il database)
  const [mesi, rinnovi, tipi, affl, inattivi] = await Promise.all([
    q(db.from("v_stat_mesi").select("*").order("mese")),
    proprietario() ? q(db.from("v_stat_rinnovi").select("*").order("mese_scadenza")) : Promise.resolve([]),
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
      ${tutto ? `<div class="card kpi"><b class="num">${tassoTot != null ? tassoTot + "%" : "—"}</b><span>tasso di rinnovo (ultimi 6 mesi)</span></div>
      <div class="card kpi"><b class="num">${euro(corrente.incassi)}</b><span>incassi questo mese</span></div>`
      : `<div class="card kpi"><b class="num">${corrente.prove_gratuite ?? 0}</b><span>prove gratuite questo mese</span></div>
      <div class="card kpi"><b class="num">${corrente.ingressi ?? 0}</b><span>ingressi questo mese</span></div>`}
    </div>
    <div class="griglia g2">
      ${tutto ? `<div class="card"><h2>Incassi per mese</h2><div class="barre-graf">${ult.map((m) => `<div class="col" title="${euro(m.incassi)}"><div class="b" style="height:${(m.incassi / maxInc) * 130}px"></div><small>${mese(m.mese)}</small></div>`).join("")}</div></div>
      <div class="card"><h2>Abbonamenti venduti</h2><div class="barre-graf">${ult.map((m) => `<div class="col" title="${m.primi_abbonamenti} nuovi, ${m.rinnovi} rinnovi"><div class="pila" style="height:130px"><div class="b" style="height:${(m.primi_abbonamenti / maxAbb) * 130}px"></div><div class="b r" style="height:${(m.rinnovi / maxAbb) * 130}px"></div></div><small>${mese(m.mese)}</small></div>`).join("")}</div>
        <div class="legenda"><span><i style="background:var(--oro)"></i>nuovi</span><span><i style="background:var(--blu)"></i>rinnovi</span></div></div>` : ""}
      <div class="card" style="grid-column:1/-1"><h2>Quando viene la gente <span class="muted small">entrate degli ultimi 90 giorni</span></h2>
        <div style="overflow-x:auto"><div class="mappa-calore" style="min-width:640px"><span></span>${Array.from({ length: 16 }, (_, i) => `<span>${i + 7}</span>`).join("")}
        ${GG.map((g, gi) => `<span>${g}</span>${Array.from({ length: 16 }, (_, i) => { const c = affl.find((a) => a.giorno_settimana === gi + 1 && a.ora === i + 7); const v = c ? c.entrate : 0; return `<span class="c" title="${g} ore ${i + 7}: ${v} entrate" style="background:rgba(226,157,62,${v ? 0.15 + (0.85 * v) / maxAff : 0.04})">${v || ""}</span>`; }).join("")}`).join("")}
        </div></div></div>
      <div class="card"><h2>Riepilogo mensile</h2><div class="tab-wrap"><table><thead><tr><th>Mese</th><th class="r">Nuovi iscritti</th><th class="r">Prove gratuite</th>${tutto ? '<th class="r">Rinnovi</th>' : ""}<th class="r">Ingressi</th>${tutto ? '<th class="r">Incassi</th>' : ""}</tr></thead><tbody>
        ${ult.slice().reverse().map((m) => `<tr><td>${mese(m.mese)}</td><td class="r num">${m.nuovi_iscritti}</td><td class="r num">${m.prove_gratuite}${m.prove_gratuite ? ` <span class="muted small">(${m.prove_convertite} iscritti)</span>` : ""}</td>${tutto ? `<td class="r num">${m.rinnovi}</td>` : ""}<td class="r num">${m.ingressi}</td>${tutto ? `<td class="r num">${euro(m.incassi)}</td>` : ""}</tr>`).join("")}</tbody></table></div></div>
      ${tutto ? `<div class="card"><h2>Tasso di rinnovo</h2><div class="tab-wrap"><table><thead><tr><th>Scaduti a</th><th class="r">Scaduti</th><th class="r">Rinnovati</th><th class="r">%</th></tr></thead><tbody>
        ${rinnovi.slice(-12).reverse().map((r) => `<tr><td>${mese(r.mese_scadenza)}</td><td class="r num">${r.scaduti}</td><td class="r num">${r.rinnovati}</td><td class="r num">${r.tasso_rinnovo_pct ?? "—"}</td></tr>`).join("") || '<tr><td colspan="4" class="vuoto-msg">Ancora nessuna scadenza.</td></tr>'}</tbody></table></div></div>` : ""}
      <div class="card"><h2>Abbonamenti attivi per tipo</h2><ul class="lista">${tipi.map((t) => `<li><span>${esc(t.tipo)}</span><span class="num">${t.abbonamenti_attivi}${tutto ? ` · media ${euro(t.prezzo_medio)}` : ""}</span></li>`).join("") || '<li class="muted">Nessuno</li>'}</ul></div>
      <div class="card"><h2>Non vengono da almeno 14 giorni <span class="badge att">${inattivi.length}</span></h2><ul class="lista">${inattivi.map((x) => `<li><a href="#/iscritti/${x.id}">${esc(x.nome)} ${esc(x.cognome)}</a><span class="muted small">${x.giorni_di_assenza} giorni${x.telefono ? ` · <a href="tel:${esc(x.telefono)}">${esc(x.telefono)}</a>` : ""}</span></li>`).join("") || '<li class="muted">Nessuno</li>'}</ul></div>
    </div>`;
  const colonne = [["mese", "Mese"], ["nuovi_iscritti", "Nuovi iscritti"], ["prove_gratuite", "Prove gratuite"], ["prove_convertite", "Prove diventate iscritti"]]
    .concat(tutto ? [["abbonamenti_venduti", "Abbonamenti venduti"], ["primi_abbonamenti", "Primi abbonamenti"], ["rinnovi", "Rinnovi"], ["incassi", "Incassi"]] : [], [["ingressi", "Ingressi"], ["iscritti_con_abbonamento", "Iscritti con abbonamento"]]);
  $("#esporta").addEventListener("click", () => scaricaCSV("riepilogo-mensile.csv", mesi, colonne));
}

export { paginaStatistiche };
