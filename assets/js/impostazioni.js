import { stato, db, app, esc, $, $$, oggiISO, mezzanotte, piuGiorni, data, dataBreve, ora, quando, euro, mese, durata, iniziali, proprietario, toast, errore, q, IC, ic, badgeSituazione, badgeStato, tabellaAccessi, scaricaCSV, dialogo } from "./base.js";

/* ------------------------------------------------------------ IMPOSTAZIONI */
async function paginaImpostazioni() {
  const modifica = proprietario();   // lo staff vede listino e impostazioni ma non li cambia
  const [tipi, ctrl, utenti, extra] = await Promise.all([
    q(db.from("tipi_abbonamento").select("*").order("in_vendita", { ascending: false }).order("ordine").order("nome")),
    q(db.from("tipi_controllo").select("*").order("nome")),
    q(db.from("utenti_admin").select("*").order("nome")),
    q(db.from("voci_extra").select("*").order("ordine")),
  ]);
  const durataTesto = (t) => [t.durata_mesi ? `${t.durata_mesi} ${t.durata_mesi === 1 ? "mese" : "mesi"}` : "", t.durata_giorni ? `${t.durata_giorni} giorni` : "", t.ingressi ? `${t.ingressi} ingressi` : ""].filter(Boolean).join(" · ");
  $("#main").innerHTML = `
    <div class="testa"><div><h1>Impostazioni</h1><p class="muted">${modifica ? "Listino, controlli e accessi dello staff." : "Le modifiche le fa solo il proprietario."}</p></div></div>
    <div class="griglia">
      <div class="card"><h2>Listino abbonamenti <button class="btn piccolo" id="n-tipo">${ic("piu")} Nuovo tipo</button></h2>
        ${tipi.length ? `<div class="tab-wrap"><table><thead><tr><th>Nome</th><th>Durata</th><th>Corsi</th><th class="r">Prezzo</th><th>In vendita</th><th></th></tr></thead><tbody>
        ${tipi.map((t) => `<tr><td>${esc(t.nome)}</td><td>${esc(durataTesto(t))}</td><td>${t.tutti_i_corsi ? "tutti" : [t.corsi_inclusi ? t.corsi_inclusi + (t.corsi_inclusi === 1 ? " corso" : " corsi") : "", t.con_total_body ? "total body" : ""].filter(Boolean).join(" + ") || "—"}</td><td class="r num">${euro(t.prezzo)}</td><td>${t.in_vendita ? '<span class="badge ok">sì</span>' : '<span class="badge neutro">no</span>'}</td>
          <td class="r"><button class="btn piccolo vuoto" data-tipo="${t.id}">Modifica</button></td></tr>`).join("")}</tbody></table></div>` : '<p class="muted">Il listino è vuoto: aggiungi il primo tipo di abbonamento.</p>'}
        <p class="muted small" style="margin-top:10px">Cambiare un prezzo non tocca gli abbonamenti già venduti. Un tipo che non vendi più si mette "non in vendita" invece di cancellarlo.</p></div>

      <div class="card"><h2>Altre voci</h2>
        <div class="tab-wrap"><table><thead><tr><th>Voce</th><th>Prezzo €</th><th>Validità</th></tr></thead><tbody>
        ${extra.map((v) => `<tr><td>${esc(v.nome)}</td><td><input type="number" min="0" step="0.01" style="max-width:120px" data-extra="${esc(v.codice)}" value="${v.prezzo}"></td><td>${v.validita_mesi ? v.validita_mesi + " mesi" : "una volta"}</td></tr>`).join("")}</tbody></table></div>
        <p class="muted small" style="margin-top:10px">Quando vendi un abbonamento, l'iscrizione viene proposta se manca o è scaduta, la tessera se l'iscritto non ne ha mai avuta una.</p></div>

      <div class="card"><h2>Controlli sugli iscritti</h2>
        <div class="tab-wrap"><table><thead><tr><th>Controllo</th><th>Blocca il tornello se scaduto</th><th>Avviso prima della scadenza</th></tr></thead><tbody>
        ${ctrl.map((c) => `<tr><td>${esc(c.nome)}</td><td><label class="check"><input type="checkbox" data-obb="${esc(c.codice)}"${c.obbligatorio_per_entrare ? " checked" : ""}> sì</label></td>
          <td><input type="number" min="0" max="365" style="max-width:100px" data-pre="${esc(c.codice)}" value="${c.preavviso_giorni}"> giorni</td></tr>`).join("")}</tbody></table></div></div>

      <div class="card"><h2>Staff <button class="btn piccolo" id="n-utente">${ic("piu")} Aggiungi</button></h2>
        <div class="tab-wrap"><table><thead><tr><th>Nome</th><th>Email</th><th>Ruolo</th><th>Stato</th><th></th></tr></thead><tbody>
        ${utenti.map((u) => `<tr><td>${esc(u.nome)}</td><td>${esc(u.email)}</td><td>${esc(u.ruolo)}</td><td>${!u.attivo ? '<span class="badge ko">disattivato</span>' : u.auth_id ? '<span class="badge ok">attivo</span>' : '<span class="badge att">non ha ancora fatto l\'accesso</span>'}</td>
          <td class="r">${u.id !== stato.io.id ? `<button class="btn piccolo vuoto" data-utente="${u.id}" data-attivo="${u.attivo}">${u.attivo ? "Disattiva" : "Riattiva"}</button>` : ""}</td></tr>`).join("")}</tbody></table></div>
        <p class="muted small" style="margin-top:10px">Per far entrare una persona dello staff: aggiungila qui con la sua email, poi crea il suo account in Supabase (Authentication › Users › Add user) con la stessa email. Al primo accesso viene collegata da sola.</p></div>
    </div>`;

  const formTipo = (t = {}) => dialogo(`<form class="form"><h2>${t.id ? "Modifica tipo" : "Nuovo tipo di abbonamento"}</h2>
    <label class="campo">Nome<input name="nome" required value="${esc(t.nome)}" placeholder="es. Mensile sala pesi"></label>
    <div class="riga"><label class="campo">Durata in mesi<input type="number" name="mesi" min="1" value="${t.durata_mesi ?? ""}"></label>
      <label class="campo">oppure in giorni<input type="number" name="giorni" min="1" value="${t.durata_giorni ?? ""}"></label>
      <label class="campo">Numero di ingressi <small>per i carnet</small><input type="number" name="ingressi" min="1" value="${t.ingressi ?? ""}"></label></div>
    <div class="riga"><label class="campo">Prezzo €<input type="number" name="prezzo" min="0" step="0.01" required value="${t.prezzo ?? ""}"></label>
      <label class="campo">Sala<select name="categoria">${[["sala_pesi", "Sala pesi"], ["pesi_corsi", "Sala pesi + corsi"], ["corsi", "Sala corsi"]].map(([v, l]) => `<option value="${v}"${t.categoria === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
      <label class="campo">Periodo<select name="periodo">${[["mensile", "Mensile"], ["trimestrale", "Trimestrale"], ["annuale", "Annuale"], ["ingressi", "A ingressi"]].map(([v, l]) => `<option value="${v}"${t.periodo === v ? " selected" : ""}>${l}</option>`).join("")}</select></label></div>
    <div class="riga"><label class="campo">Corsi da scegliere <small>vuoto se nessuno o tutti</small><input type="number" name="corsi" min="1" max="4" value="${t.corsi_inclusi ?? ""}"></label>
      <label class="campo">Ordine nel listino<input type="number" name="ordine" value="${t.ordine ?? 0}"></label></div>
    <label class="check"><input type="checkbox" name="tutti"${t.tutti_i_corsi ? " checked" : ""}> Comprende tutti i corsi</label>
    <label class="check"><input type="checkbox" name="tb"${t.con_total_body ? " checked" : ""}> Comprende il Total body</label>
    <label class="campo">Descrizione<input name="descrizione" value="${esc(t.descrizione)}"></label>
    <label class="check"><input type="checkbox" name="in_vendita"${t.in_vendita !== false ? " checked" : ""}> In vendita</label>
    <div class="azioni"><button type="button" class="btn vuoto" data-chiudi>Annulla</button><button type="submit" class="btn">Salva</button></div></form>`,
  async (f) => {
    const v = { nome: f.nome.value.trim(), durata_mesi: +f.mesi.value || null, durata_giorni: +f.giorni.value || null, ingressi: +f.ingressi.value || null,
      prezzo: +f.prezzo.value, categoria: f.categoria.value, periodo: f.periodo.value, comprende: { sala_pesi: "sala_pesi", corsi: "corsi", pesi_corsi: "completo" }[f.categoria.value],
      corsi_inclusi: +f.corsi.value || null, tutti_i_corsi: f.tutti.checked, con_total_body: f.tb.checked, ordine: +f.ordine.value || 0, descrizione: f.descrizione.value.trim() || null, in_vendita: f.in_vendita.checked };
    if (!v.durata_mesi && !v.durata_giorni && !v.ingressi) throw new Error("Indica la durata (mesi o giorni) oppure il numero di ingressi.");
    await q(t.id ? db.from("tipi_abbonamento").update(v).eq("id", t.id) : db.from("tipi_abbonamento").insert(v));
    toast("Listino aggiornato."); paginaImpostazioni();
  });
  if (!modifica) {
    $$("#main button").forEach((b) => b.remove());
    $$("#main input, #main select").forEach((c) => { c.disabled = true; });
    return;
  }
  $("#n-tipo").addEventListener("click", () => formTipo());
  $$("[data-tipo]").forEach((b) => b.addEventListener("click", () => formTipo(tipi.find((t) => t.id === +b.dataset.tipo))));

  $$("[data-extra]").forEach((c) => c.addEventListener("change", async () => {
    try { await q(db.from("voci_extra").update({ prezzo: +c.value || 0 }).eq("codice", c.dataset.extra)); toast("Prezzo aggiornato."); } catch (e) { errore(e); }
  }));
  $$("[data-obb]").forEach((c) => c.addEventListener("change", async () => {
    try { await q(db.from("tipi_controllo").update({ obbligatorio_per_entrare: c.checked }).eq("codice", c.dataset.obb)); toast("Salvato."); } catch (e) { errore(e); }
  }));
  $$("[data-pre]").forEach((c) => c.addEventListener("change", async () => {
    try { await q(db.from("tipi_controllo").update({ preavviso_giorni: +c.value || 0 }).eq("codice", c.dataset.pre)); toast("Salvato."); } catch (e) { errore(e); }
  }));

  $("#n-utente").addEventListener("click", () => dialogo(`<form class="form"><h2>Aggiungi persona dello staff</h2>
    <label class="campo">Nome<input name="nome" required></label>
    <label class="campo">Email<input name="email" type="email" required></label>
    <label class="campo">Ruolo<select name="ruolo"><option value="staff">Staff (reception)</option><option value="proprietario">Proprietario (vede statistiche e impostazioni)</option></select></label>
    <div class="azioni"><button type="button" class="btn vuoto" data-chiudi>Annulla</button><button type="submit" class="btn">Aggiungi</button></div></form>`,
  async (f) => {
    await q(db.from("utenti_admin").insert({ nome: f.nome.value.trim(), email: f.email.value.trim().toLowerCase(), ruolo: f.ruolo.value }));
    toast("Aggiunto. Ora crea il suo account in Supabase con la stessa email."); paginaImpostazioni();
  }));
  $$("[data-utente]").forEach((b) => b.addEventListener("click", async () => {
    try { await q(db.from("utenti_admin").update({ attivo: b.dataset.attivo !== "true" }).eq("id", b.dataset.utente)); paginaImpostazioni(); } catch (e) { errore(e); }
  }));
}

export { paginaImpostazioni };
