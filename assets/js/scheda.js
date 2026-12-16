import { stato, db, app, esc, $, $$, oggiISO, mezzanotte, piuGiorni, data, dataBreve, ora, quando, euro, mese, durata, iniziali, proprietario, toast, errore, q, IC, ic, badgeSituazione, badgeStato, tabellaAccessi, scaricaCSV, dialogo } from "./base.js";

/* ------------------------------------------------------------ SCHEDA ISCRITTO */
async function paginaIscritto(id, apriAbbonamento = false) {
  const da30 = piuGiorni(oggiISO(), -30);
  const [x, abbs, pags, ctrl, tess, pres, tipiCtrl, corsiAbb, acc] = await Promise.all([
    q(db.from("v_iscritti").select("*").eq("id", id).single()),
    q(db.from("v_abbonamenti").select("*").eq("iscritto_id", id).order("data_inizio", { ascending: false })),
    q(db.from("pagamenti").select("*, abbonamenti(tipi_abbonamento(nome))").eq("iscritto_id", id).order("pagato_il", { ascending: false })),
    q(db.from("v_controlli").select("*").eq("iscritto_id", id)),
    q(db.from("tessere").select("*").eq("iscritto_id", id).order("consegnata_il", { ascending: false })),
    q(db.rpc("presenze_iscritto", { p_iscritto: id, p_da: da30, p_a: oggiISO() })),
    q(db.from("tipi_controllo").select("*").order("nome")),
    q(db.from("abbonamenti").select("id,corsi").eq("iscritto_id", id)),
    q(db.from("iscritti").select("auth_id,app_consenso_il").eq("id", id).single()),
  ]);
  abbs.forEach((a) => { a.corsi = (corsiAbb.find((c) => c.id === a.id) || {}).corsi; });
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
        ${abbs.map((a) => `<tr><td>${esc(a.tipo_nome)}${a.e_rinnovo ? ' <span class="muted small">· rinnovo</span>' : ""}${a.corsi && a.corsi.length ? `<br><span class="muted small">${esc(a.corsi.join(", "))}</span>` : ""}${a.ingressi_totali ? `<br><span class="muted small">${a.ingressi_usati}/${a.ingressi_totali} ingressi usati</span>` : ""}</td>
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
          ${t.attiva ? `<span class="azioni"><span class="badge ok">attiva</span><button class="btn piccolo pericolo" data-blocca="${t.id}">Blocca</button></span>` : '<span class="badge ko">bloccata</span>'}</li>`).join("")}</ul>` : '<p class="muted">Nessuna tessera: senza tessera il tornello non lo riconosce.</p>'}</div>

      ${x.prova ? "" : `<div class="card"><h2>App iscritti</h2>
        <p>${acc.auth_id ? `<span class="badge ok">account attivo</span> <span class="muted small">entra con ${esc(x.email || "")}</span>` : '<span class="badge neutro">account non ancora attivato</span>'}</p>
        <p class="muted small" style="margin:8px 0 12px">${acc.auth_id ? "Se ha dimenticato la password, reimposta l'accesso: poi rifà il primo accesso sul sito con email e data di nascita e sceglie una password nuova." : "Sul sito, in Area iscritti → Primo accesso, mette questa email e la sua data di nascita e sceglie la password."}</p>
        ${acc.auth_id ? `<button class="btn piccolo vuoto" id="b-reimposta">${ic("chiave")} Reimposta accesso (password dimenticata)</button>` : ""}
        ${x.email && x.data_nascita ? "" : '<p class="muted small" style="margin-top:8px">Per l\'app servono email e data di nascita: completale con "Modifica dati".</p>'}</div>`}

      <div class="card"><h2>Pagamenti</h2>
        ${pags.length ? `<ul class="lista">${pags.map((p) => `<li><span>${euro(p.importo)} <span class="muted small">· ${esc(p.metodo)}${p.numero_ricevuta ? " · ric. " + esc(p.numero_ricevuta) : ""}</span><br><span class="muted small">${esc(p.abbonamenti?.tipi_abbonamento?.nome || CAUSALI[p.causale] || "")}</span></span><span class="muted small num">${data(p.pagato_il)}</span></li>`).join("")}</ul>` : '<p class="muted">Nessun pagamento.</p>'}</div>

      <div class="card"><h2>Presenze ultimi 30 giorni <span class="badge neutro">${pres.length}</span></h2>
        <div class="riga" style="margin-bottom:10px"><label class="campo">Dal<input type="date" id="p-da" value="${da30}"></label><label class="campo">Al<input type="date" id="p-a" value="${oggiISO()}"></label></div>
        <div id="presenze">${listaPresenze(pres)}</div></div>
    </div>`;

  const apri = () => dialogoAbbonamento(x, abbs, ctrl, tess);
  $("#b-abb").addEventListener("click", apri);
  // iscritto appena creato e ancora senza abbonamento: si passa subito alla scelta dell'abbonamento
  if (apriAbbonamento || (!abbs.length && !x.prova && Date.now() - new Date(x.creato_il) < 120000)) apri();
  $("#b-ctrl").addEventListener("click", () => dialogoControllo(id, tipiCtrl));
  $("#b-reimposta")?.addEventListener("click", async () => {
    if (!confirm(`Reimpostare l'accesso all'app di ${x.nome} ${x.cognome}? L'account dell'app viene tolto: rifarà il primo accesso con email e data di nascita.`)) return;
    try {
      const { data: r, error } = await db.functions.invoke("area-account", { body: { azione: "reimposta", iscritto: id } });
      if (error || !r?.ok) throw new Error(r?.errore || "Non sono riuscito a reimpostare l'accesso.");
      toast("Accesso reimpostato."); paginaIscritto(id);
    } catch (e) { errore(e); }
  });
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
  const aggiornaPresenze = async () => {
    const r = await q(db.rpc("presenze_iscritto", { p_iscritto: id, p_da: $("#p-da").value, p_a: $("#p-a").value }));
    $("#presenze").innerHTML = listaPresenze(r);
  };
  $("#p-da").addEventListener("change", () => aggiornaPresenze().catch(errore));
  $("#p-a").addEventListener("change", () => aggiornaPresenze().catch(errore));
  // staff: consulta la scheda e vende/rinnova l'abbonamento; il resto lo fa il proprietario
  if (!proprietario()) $$('a[href$="/modifica"], [data-annulla], #b-ctrl, #b-tess, [data-blocca], #b-reimposta').forEach((el) => el.remove());
}

function listaPresenze(r) {
  if (!r.length) return '<p class="muted">Nessuna presenza nel periodo.</p>';
  const conDurata = r.filter((p) => p.durata);
  const media = conDurata.length ? Math.round(conDurata.reduce((s, p) => { const m = String(p.durata).match(/(\d+):(\d+)/); return s + (m ? +m[1] * 60 + +m[2] : 0); }, 0) / conDurata.length) : null;
  return `<p class="small muted" style="margin-bottom:8px">${r.length} presenze${media ? ` · permanenza media ${Math.floor(media / 60) ? Math.floor(media / 60) + " h " : ""}${media % 60} min` : ""}</p>
    <ul class="lista">${r.slice().reverse().slice(0, 40).map((p) => `<li><span class="num">${data(p.giorno)}</span><span class="muted small num">${ora(p.entrata)} – ${p.uscita ? ora(p.uscita) : "?"} · ${durata(p.durata)}</span></li>`).join("")}</ul>`;
}

const CAUSALI = { iscrizione: "Iscrizione / assicurazione", tessera: "Tessera", altro: "Altro" };
const CORSI = ["Pilates", "Potenziamento muscolare", "HIT e pesistica", "Allenamento funzionale", "Total body"];
const CATEGORIE = { sala_pesi: "Sala pesi", pesi_corsi: "Sala pesi + corsi", corsi: "Sala corsi" };
const PERIODI = { mensile: "Mensile", trimestrale: "Trimestrale", annuale: "Annuale", ingressi: "A ingressi" };

async function dialogoAbbonamento(x, abbs, ctrl = [], tess = []) {
  const [tipi, extra] = await Promise.all([
    q(db.from("tipi_abbonamento").select("*").eq("in_vendita", true).order("ordine").order("nome")),
    q(db.from("voci_extra").select("*").order("ordine")),
  ]);
  if (!tipi.length) { toast(proprietario() ? "Il listino è vuoto: aggiungi i tipi di abbonamento in Impostazioni." : "Il listino è vuoto: chiedi al proprietario di compilarlo.", true); return; }
  const ultimo = abbs.find((a) => a.stato !== "annullato");
  // abbonamenti ancora in corso: il nuovo può partire dopo (rinnovo) o subito, insieme (aggiunta, es. i corsi)
  const inCorso = abbs.filter((a) => ["attivo", "in_scadenza"].includes(a.stato_calcolato)).sort((a, b) => b.data_fine.localeCompare(a.data_fine));
  const principale = inCorso[0];
  const dopoScadenza = ultimo && ultimo.data_fine >= oggiISO() ? piuGiorni(ultimo.data_fine, 1) : oggiISO();
  const modoIniziale = principale && principale.giorni_alla_scadenza > 30 ? "aggiunta" : "rinnovo";
  const inizio = modoIniziale === "aggiunta" ? oggiISO() : dopoScadenza;
  const iscr = extra.find((e) => e.codice === "iscrizione");
  const tessX = extra.find((e) => e.codice === "tessera");
  const quota = ctrl.find((c) => c.tipo === "quota_associativa");
  const serveIscrizione = !quota || (quota.data_scadenza && quota.data_scadenza < inizio);
  const serveTessera = !tess.length;
  // tipi raggruppati come nel listino: categoria e periodo
  const gruppi = [];
  tipi.forEach((t) => {
    const g = `${CATEGORIE[t.categoria] || "Altro"} · ${PERIODI[t.periodo] || ""}`;
    let gr = gruppi.find((x) => x.nome === g); if (!gr) gruppi.push(gr = { nome: g, tipi: [] });
    gr.tipi.push(t);
  });
  const etichetta = (t) => t.nome.split(" · ").slice(-1)[0];
  const d = dialogo(`<form class="form"><h2>${ultimo ? "Rinnovo o nuovo abbonamento" : "Primo abbonamento"}</h2>
    <p class="muted small">${esc(x.nome)} ${esc(x.cognome)}${ultimo ? ` · ultimo: ${esc(ultimo.tipo_nome)}, fino al ${data(ultimo.data_fine)}` : ""}</p>
    ${principale ? `<fieldset class="modo-abb"><legend>Cosa vuoi fare?</legend>
      <label class="scelta"><input type="radio" name="modo" value="rinnovo"${modoIniziale === "rinnovo" ? " checked" : ""}><span><b>Rinnovo</b>Parte il ${data(dopoScadenza)}, quando finisce quello attuale</span></label>
      <label class="scelta"><input type="radio" name="modo" value="aggiunta"${modoIniziale === "aggiunta" ? " checked" : ""}><span><b>In aggiunta</b>Parte oggi e vale insieme a "${esc(principale.tipo_nome)}" (es. aggiungere i corsi)</span></label>
    </fieldset>` : ""}
    <label class="campo">Abbonamento<select name="tipo">${gruppi.map((g) => `<optgroup label="${esc(g.nome)}">${g.tipi.map((t) => `<option value="${t.id}"${(modoIniziale === "aggiunta" ? t.id === (tipi.find((y) => y.categoria === "corsi") || {}).id : ultimo && ultimo.tipo_id === t.id) ? " selected" : ""}>${esc(etichetta(t))} · ${euro(t.prezzo)}</option>`).join("")}</optgroup>`).join("")}</select></label>
    <div id="scelta-corsi"></div>
    <div class="riga"><label class="campo">Inizio<input type="date" name="inizio" value="${inizio}" required></label>
      <label class="campo">Sconto €<input type="number" name="sconto" min="0" step="0.01" value="0"></label></div>
    ${iscr ? `<label class="check"><input type="checkbox" name="iscrizione"${serveIscrizione ? " checked" : ""}> ${esc(iscr.nome)} · ${euro(iscr.prezzo)}${quota && !serveIscrizione ? ` <span class="muted small">(valida fino al ${data(quota.data_scadenza)})</span>` : ""}</label>` : ""}
    ${tessX ? `<label class="check"><input type="checkbox" name="tessera"${serveTessera ? " checked" : ""}> ${esc(tessX.nome)} · ${euro(tessX.prezzo)}${!serveTessera ? ' <span class="muted small">(ha già una tessera)</span>' : ""}</label>` : ""}
    <p class="nota" id="riepilogo"></p>
    <h3 style="margin-top:6px">Pagamento adesso</h3>
    <div class="riga"><label class="campo">Importo € <small>0 se paga dopo</small><input type="number" name="importo" min="0" step="0.01"></label>
      <label class="campo">Metodo<select name="metodo"><option>contanti</option><option value="pos">POS</option><option>bonifico</option><option>altro</option></select></label></div>
    <label class="campo">Numero ricevuta<input name="ricevuta"></label>
    <p class="errore" id="err-abb" hidden></p>
    <div class="azioni"><button type="button" class="btn vuoto" data-chiudi>Annulla</button><button type="submit" class="btn">Salva</button></div></form>`,
  async (f) => {
    const t = tipi.find((y) => y.id === +f.tipo.value);
    const scelti = $$("input[name=corso]:checked", f).map((c) => c.value);
    if (t.corsi_inclusi && scelti.length !== t.corsi_inclusi) {
      const e = $("#err-abb", d); e.textContent = `Scegli ${t.corsi_inclusi === 1 ? "il corso" : t.corsi_inclusi + " corsi"}.`; e.hidden = false;
      throw new Error("Scegli i corsi compresi nell'abbonamento.");
    }
    const corsi = t.tutti_i_corsi ? ["Tutti i corsi"] : [...(t.con_total_body ? ["Total body"] : []), ...scelti];
    const sconto = +f.sconto.value || 0;
    const a = await q(db.from("abbonamenti").insert({ iscritto_id: x.id, tipo_id: t.id, data_inizio: f.inizio.value, sconto, corsi: corsi.length ? corsi : null, aggiunta: f.modo ? f.modo.value === "aggiunta" : false, venduto_da: stato.io.id }).select("id,prezzo_finale").single());
    // voci da pagare, nell'ordine: prima iscrizione e tessera, poi l'abbonamento
    const voci = [];
    if (f.iscrizione?.checked) {
      voci.push({ causale: "iscrizione", importo: +iscr.prezzo });
      const fine = new Date(f.inizio.value + "T12:00:00"); fine.setMonth(fine.getMonth() + (iscr.validita_mesi || 12)); fine.setDate(fine.getDate() - 1);
      await q(db.from("controlli").insert({ iscritto_id: x.id, tipo: "quota_associativa", data_rilascio: f.inizio.value, data_scadenza: fine.toISOString().slice(0, 10) }));
    }
    if (f.tessera?.checked) voci.push({ causale: "tessera", importo: +tessX.prezzo });
    voci.push({ causale: "abbonamento", importo: +a.prezzo_finale, abbonamento_id: a.id });
    let resto = +f.importo.value || 0;
    const righe = [];
    for (const v of voci) {
      const paga = Math.min(resto, v.importo);
      if (paga > 0) righe.push({ iscritto_id: x.id, abbonamento_id: v.abbonamento_id || null, causale: v.causale, importo: Math.round(paga * 100) / 100, metodo: f.metodo.value, numero_ricevuta: f.ricevuta.value.trim() || null, registrato_da: stato.io.id });
      resto -= paga;
    }
    if (righe.length) await q(db.from("pagamenti").insert(righe));
    toast("Abbonamento salvato.");
    paginaIscritto(x.id);
  });
  const f = $("form", d);
  const disegnaCorsi = () => {
    const t = tipi.find((y) => y.id === +f.tipo.value);
    const box = $("#scelta-corsi", d);
    if (!t.corsi_inclusi) {
      box.innerHTML = t.tutti_i_corsi ? '<p class="muted small">Comprende tutti i corsi.</p>' : t.con_total_body ? '<p class="muted small">Comprende il Total body.</p>' : "";
      return;
    }
    const elenco = CORSI.filter((c) => !(t.con_total_body && c === "Total body"));
    const prima = ultimo && ultimo.tipo_id === t.id ? (abbs.find((a) => a.id === ultimo.id)?.corsi || []) : [];
    box.innerHTML = `<div class="campo" style="display:flex;flex-direction:column;gap:6px"><span class="small muted">Scegli ${t.corsi_inclusi === 1 ? "il corso" : t.corsi_inclusi + " corsi"}${t.con_total_body ? " (il Total body è già compreso)" : ""}</span>
      ${elenco.map((c) => `<label class="check"><input type="checkbox" name="corso" value="${esc(c)}"${prima.includes(c) ? " checked" : ""}> ${esc(c)}</label>`).join("")}</div>`;
    $$("input[name=corso]", box).forEach((c) => c.addEventListener("change", () => {
      const sel = $$("input[name=corso]:checked", box);
      if (sel.length > t.corsi_inclusi) c.checked = false;
    }));
  };
  const calcola = () => {
    const t = tipi.find((y) => y.id === +f.tipo.value);
    const abb = Math.max(+t.prezzo - (+f.sconto.value || 0), 0);
    const ex = (f.iscrizione?.checked ? +iscr.prezzo : 0) + (f.tessera?.checked ? +tessX.prezzo : 0);
    const parti = [`Abbonamento ${euro(abb)}`];
    if (f.iscrizione?.checked) parti.push(`iscrizione ${euro(iscr.prezzo)}`);
    if (f.tessera?.checked) parti.push(`tessera ${euro(tessX.prezzo)}`);
    const fine = (() => {
      if (!t.durata_mesi && !t.durata_giorni) return null;
      const dd = new Date(f.inizio.value + "T12:00:00");
      if (t.durata_mesi) dd.setMonth(dd.getMonth() + t.durata_mesi); else dd.setDate(dd.getDate() + t.durata_giorni);
      dd.setDate(dd.getDate() - 1); return dd.toISOString().slice(0, 10);
    })();
    $("#riepilogo", d).innerHTML = `${parti.join(" + ")} = <b>${euro(abb + ex)}</b>${fine ? `<br>Valido dal ${data(f.inizio.value)} al ${data(fine)}` : t.ingressi ? `<br>${t.ingressi} ingressi` : ""}`;
    f.importo.value = (abb + ex).toFixed(2);
  };
  f.tipo.addEventListener("change", () => { disegnaCorsi(); calcola(); });
  $$("input[name=modo]", d).forEach((r) => r.addEventListener("change", () => {
    const agg = f.modo.value === "aggiunta";
    f.inizio.value = agg ? oggiISO() : dopoScadenza;
    const corsi1 = tipi.find((y) => y.categoria === "corsi");
    if (agg && corsi1 && +f.tipo.value === principale.tipo_id) f.tipo.value = corsi1.id;
    if (!agg && ultimo && tipi.some((y) => y.id === ultimo.tipo_id)) f.tipo.value = ultimo.tipo_id;
    disegnaCorsi(); calcola();
  }));
  ["sconto", "inizio"].forEach((n) => f[n].addEventListener("input", calcola));
  f.iscrizione?.addEventListener("change", calcola); f.tessera?.addEventListener("change", calcola);
  disegnaCorsi(); calcola();
}

function dialogoPagamento(abbId, resto, dopo) {
  dialogo(`<form class="form"><h2>Registra pagamento</h2>
    <div class="riga"><label class="campo">Importo €<input type="number" name="importo" min="0.01" step="0.01" value="${Number(resto).toFixed(2)}" required></label>
      <label class="campo">Data<input type="date" name="data" value="${oggiISO()}" required></label></div>
    <div class="riga"><label class="campo">Metodo<select name="metodo"><option>contanti</option><option value="pos">POS</option><option>bonifico</option><option>altro</option></select></label>
      <label class="campo">Numero ricevuta<input name="ricevuta"></label></div>
    <div class="azioni"><button type="button" class="btn vuoto" data-chiudi>Annulla</button><button type="submit" class="btn">Salva</button></div></form>`,
  async (f) => {
    await q(db.from("pagamenti").insert({ abbonamento_id: abbId, causale: "abbonamento", importo: +f.importo.value, pagato_il: f.data.value, metodo: f.metodo.value, numero_ricevuta: f.ricevuta.value.trim() || null, registrato_da: stato.io.id }));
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
