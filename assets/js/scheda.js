import { stato, db, app, esc, $, $$, oggiISO, mezzanotte, piuGiorni, data, dataBreve, ora, quando, euro, mese, durata, iniziali, proprietario, toast, errore, q, IC, ic, badgeSituazione, badgeStato, tabellaAccessi, scaricaCSV, dialogo } from "./base.js";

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
    const a = await q(db.from("abbonamenti").insert({ iscritto_id: x.id, tipo_id: +f.tipo.value, data_inizio: f.inizio.value, sconto: +f.sconto.value || 0, venduto_da: stato.io.id }).select("id").single());
    const imp = +f.importo.value;
    if (imp > 0) await q(db.from("pagamenti").insert({ abbonamento_id: a.id, importo: imp, metodo: f.metodo.value, numero_ricevuta: f.ricevuta.value.trim() || null, registrato_da: stato.io.id }));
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
    await q(db.from("pagamenti").insert({ abbonamento_id: abbId, importo: +f.importo.value, pagato_il: f.data.value, metodo: f.metodo.value, numero_ricevuta: f.ricevuta.value.trim() || null, registrato_da: stato.io.id }));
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

export { paginaIscritto };
