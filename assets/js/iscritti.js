import { stato, db, app, esc, $, $$, oggiISO, mezzanotte, piuGiorni, data, dataBreve, ora, quando, euro, mese, durata, iniziali, proprietario, toast, errore, q, IC, ic, badgeSituazione, badgeStato, tabellaAccessi, scaricaCSV, dialogo } from "./base.js";

/* ------------------------------------------------------------ ISCRITTI */
const FILTRI = [
  ["tutti", "Tutti"], ["regola", "In regola"], ["scaduti", "Abbonamento scaduto"], ["sistemare", "Da sistemare"],
  ["pagare", "Da pagare"], ["inattivi", "Non vengono da 14 giorni"], ["cessati", "Sospesi o cessati"], ["prove", "Prove gratuite"],
];
let filtroIscritti = "tutti";
let cercaIscritti = "";

async function paginaIscritti() {
  const daRicerca = new URLSearchParams((location.hash.split("?")[1]) || "").get("q");
  if (daRicerca != null) { cercaIscritti = daRicerca; filtroIscritti = "tutti"; }
  $("#main").innerHTML = `
    <div class="testa"><div><h1>Iscritti</h1><p class="muted" id="conteggio"></p></div>
      <div class="azioni">${proprietario() ? '<button class="btn vuoto" id="esporta">Esporta CSV</button>' : ""}<a class="btn" href="#/iscritti/nuovo">${ic("piu")} Nuovo iscritto</a></div></div>
    <div class="form" style="margin-bottom:16px">
      <div class="cerca">${ic("cerca")}<input id="cerca" type="search" placeholder="Cerca per nome, cognome, codice fiscale, telefono o email" value="${esc(cercaIscritti)}"></div>
      <div class="filtri">${FILTRI.map(([k, t]) => `<button class="filtro" data-f="${k}" aria-pressed="${k === filtroIscritti}">${t}</button>`).join("")}</div>
    </div>
    <div id="tabella"></div>`;
  let righe = [];
  const carica = async () => {
    let r = db.from("v_iscritti").select("id,nome,cognome,codice_fiscale,telefono,email,stato,situazione,abbonamento,abbonamento_scade_il,abbonamento_stato,ingressi_rimasti,da_pagare,ultimo_accesso,entrate_30_giorni,data_iscrizione,prova_il").order("cognome").order("nome").limit(1000);
    const t = cercaIscritti.trim().replace(/[,()*]/g, " ");
    if (t) r = r.or(["nome", "cognome", "codice_fiscale", "telefono", "email"].map((c) => `${c}.ilike.*${t}*`).join(","));
    r = r.eq("prova", filtroIscritti === "prove");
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
  $("#esporta")?.addEventListener("click", () => scaricaCSV("iscritti.csv", righe, [
    ["cognome", "Cognome"], ["nome", "Nome"], ["codice_fiscale", "Codice fiscale"], ["telefono", "Telefono"], ["email", "Email"],
    ["situazione", "Situazione"], ["abbonamento", "Abbonamento"], ["abbonamento_scade_il", "Scade il"], ["da_pagare", "Da pagare"],
    ["ultimo_accesso", "Ultimo accesso"], ["entrate_30_giorni", "Entrate 30 giorni"], ["data_iscrizione", "Iscritto dal"]]));
  await carica();
  $("#cerca").focus();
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
        <label class="campo">Data di nascita<input type="date" name="data_nascita"${x.prova ? "" : " required"} value="${esc(x.data_nascita)}"></label>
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
        <label class="campo">Email ${x.prova ? "" : "<small>serve per entrare nell'app</small>"}<input name="email" type="email"${x.prova ? "" : " required"} value="${esc(x.email)}"></label>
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
      ${id ? "" : `<label class="check"><input type="checkbox" name="cert"> Ha consegnato il certificato medico</label>
      <div class="riga" id="cert-date" hidden>
        <label class="campo">Rilasciato il<input type="date" name="cert_rilascio" value="${oggiISO()}"></label>
        <label class="campo">Scade il<input type="date" name="cert_scadenza" value="${piuGiorni(oggiISO(), 364)}"></label>
      </div>`}
      <label class="campo">Note interne<textarea name="note" rows="3">${esc(x.note)}</textarea></label>
      <p class="errore" id="err" hidden></p>
      <div class="azioni"><button class="btn">${id ? "Salva modifiche" : "Crea iscritto"}</button><a class="btn vuoto" href="${id ? "#/iscritti/" + id : "#/iscritti"}">Annulla</a></div>
    </form>`;
  const f = $("#f-isc");
  if (f.cert) {
    f.cert.addEventListener("change", () => { $("#cert-date").hidden = !f.cert.checked; });
    f.cert_rilascio.addEventListener("change", () => { if (f.cert_rilascio.value) f.cert_scadenza.value = piuGiorni(f.cert_rilascio.value, 364); });
  }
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
    if (f.cert?.checked && f.cert_scadenza.value && f.cert_rilascio.value && f.cert_scadenza.value < f.cert_rilascio.value) { err.textContent = "La scadenza del certificato è prima della data di rilascio."; err.hidden = false; return; }
    try {
      const r = id ? await q(db.from("iscritti").update(v).eq("id", id).select("id").single())
                   : await q(db.from("iscritti").insert(v).select("id").single());
      if (!id && f.cert.checked) {
        try {
          await q(db.from("controlli").insert({ iscritto_id: r.id, tipo: "certificato_medico", data_rilascio: f.cert_rilascio.value || null, data_scadenza: f.cert_scadenza.value || null }));
        } catch (ex2) { toast("Iscritto creato, ma il certificato non è stato salvato: aggiungilo dalla scheda."); location.hash = "#/iscritti/" + r.id; return; }
      }
      toast(id ? "Modifiche salvate." : "Iscritto creato.");
      location.hash = "#/iscritti/" + r.id;
    } catch (ex) {
      err.textContent = /duplicate|unique/.test(ex.message) ? "Esiste già un iscritto con questo codice fiscale." : ex.message;
      err.hidden = false;
    }
  });
}

export { paginaIscritti, paginaFormIscritto };
