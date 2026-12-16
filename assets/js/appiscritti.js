import { stato, db, app, esc, $, $$, oggiISO, mezzanotte, piuGiorni, data, dataBreve, ora, quando, euro, mese, durata, iniziali, proprietario, toast, errore, q, IC, ic, badgeSituazione, badgeStato, tabellaAccessi, scaricaCSV, dialogo } from "./base.js";

/* ------------------------------------------------------------ APP ISCRITTI
   Quello che gli iscritti vedono nell'area del sito: avvisi, posti dei corsi, prenotazioni. */
const TIPI = { avviso: "Avviso", orari: "Orari", novita: "Novità", corsi: "Corsi" };
const GIORNI = ["", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];

async function paginaApp() {
  const oggi = oggiISO();
  const [avvisi, orario, posti, pren, account] = await Promise.all([
    q(db.from("avvisi").select("id,titolo,testo,tipo,fissato,creato_il").is("per", null).order("fissato", { ascending: false }).order("creato_il", { ascending: false }).limit(50)),
    q(db.from("orario_corsi").select("*").order("giorno").order("ora")),
    q(db.from("posti_corsi").select("*")),
    q(db.from("prenotazioni").select("id,corso,data,ora,iscritto_id,iscritti(nome,cognome,telefono)").gte("data", oggi).lte("data", piuGiorni(oggi, 10)).order("data").order("ora")),
    db.from("iscritti").select("id", { count: "exact", head: true }).not("auth_id", "is", null),
  ]);
  const corsi = [...new Set(orario.map((o) => o.corso))];
  const postiDi = (c) => (posti.find((p) => p.corso === c) || {}).posti ?? null;
  // lezioni dei prossimi 10 giorni con chi ha prenotato
  const lezioni = [];
  for (let i = 0; i <= 10; i++) {
    const d = piuGiorni(oggi, i), g = ((new Date(d + "T12:00:00").getDay() + 6) % 7) + 1;
    orario.filter((o) => o.giorno === g).forEach((o) => lezioni.push({ ...o, data: d, chi: pren.filter((p) => p.corso === o.corso && p.data === d && p.ora === o.ora) }));
  }
  const conPren = lezioni.filter((l) => l.chi.length);

  $("#main").innerHTML = `
    <div class="testa"><div><h1>App iscritti</h1><p class="muted">Quello che gli iscritti vedono nell'area del sito. ${account.count === 1 ? "1 iscritto ha" : (account.count ?? 0) + " iscritti hanno"} attivato l'account.</p></div>
      <div class="azioni"><a class="btn vuoto" href="https://pegli-fitness-club.vercel.app/area.html" target="_blank" rel="noopener">Apri l'area iscritti</a></div></div>
    <div class="griglia g2">
      <div class="card"><h2>Nuovo avviso</h2>
        <form id="f-avv" class="form">
          <label class="campo">Titolo<input name="titolo" required minlength="3" maxlength="90"></label>
          <label class="campo">Testo<textarea name="testo" rows="3" maxlength="600"></textarea></label>
          <div class="riga"><label class="campo">Tipo<select name="tipo">${Object.entries(TIPI).map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select></label></div>
          <label class="check"><input type="checkbox" name="fissato"> Tienilo in evidenza in cima</label>
          <label class="check"><input type="checkbox" name="notifica" checked> Manda la notifica ai telefoni</label>
          <div class="azioni"><button class="btn">Pubblica</button></div></form></div>
      <div class="card"><h2>Avvisi pubblicati <span class="badge neutro">${avvisi.length}</span></h2>
        ${avvisi.length ? `<ul class="lista">${avvisi.map((a) => `<li><span><b>${esc(a.titolo)}</b> <span class="badge neutro">${TIPI[a.tipo] || a.tipo}</span>${a.fissato ? ' <span class="badge att">in evidenza</span>' : ""}<br><span class="muted small">${quando(a.creato_il)}${a.testo ? " · " + esc(a.testo.slice(0, 80)) + (a.testo.length > 80 ? "…" : "") : ""}</span></span>
          <span class="azioni"><button class="btn piccolo vuoto" data-fissa="${a.id}" data-su="${a.fissato ? 0 : 1}">${a.fissato ? "Togli evidenza" : "In evidenza"}</button><button class="btn piccolo pericolo" data-togli="${a.id}">Elimina</button></span></li>`).join("")}</ul>` : '<p class="muted">Nessun avviso. Quelli degli ultimi 21 giorni compaiono anche nella home del sito.</p>'}</div>
      <div class="card"><h2>Posti per corso</h2><p class="muted small" style="margin-bottom:10px">Vuoto = nessun limite.</p>
        <ul class="lista">${corsi.map((c) => `<li><span>${esc(c)}<br><span class="muted small">${orario.filter((o) => o.corso === c).map((o) => GIORNI[o.giorno].slice(0, 3) + " " + o.ora).join(" · ")}</span></span>
          <span class="azioni"><input type="number" min="1" max="200" style="width:80px" data-posti="${esc(c)}" value="${postiDi(c) ?? ""}"><button class="btn piccolo vuoto" data-salva="${esc(c)}">Salva</button></span></li>`).join("")}</ul></div>
      <div class="card"><h2>Prenotazioni prossimi 10 giorni <span class="badge neutro">${pren.length}</span></h2>
        ${conPren.length ? `<ul class="lista">${conPren.map((l) => `<li style="align-items:flex-start"><span><b>${esc(l.corso)}</b><br><span class="muted small">${GIORNI[l.giorno]} ${dataBreve(l.data)} · ${l.ora}–${l.fine}</span></span>
          <span style="text-align:right">${l.chi.map((p) => `<div class="small"><a href="#/iscritti/${p.iscritto_id}">${esc(p.iscritti ? p.iscritti.nome + " " + p.iscritti.cognome : "?")}</a> <button class="btn piccolo vuoto" data-disdici="${p.id}" title="Togli la prenotazione">×</button></div>`).join("")}<span class="muted small">${l.chi.length}${postiDi(l.corso) ? " su " + postiDi(l.corso) : ""} posti</span></span></li>`).join("")}</ul>` : '<p class="muted">Nessuna prenotazione.</p>'}</div>
    </div>`;

  const f = $("#f-avv");
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = $("button", f); b.disabled = true;
    try {
      const v = { titolo: f.titolo.value.trim(), testo: f.testo.value.trim(), tipo: f.tipo.value, fissato: f.fissato.checked };
      await q(db.from("avvisi").insert(v));
      let msg = "Avviso pubblicato.";
      if (f.notifica.checked) {
        const { data: r, error } = await db.functions.invoke("area-account", { body: { azione: "notifica", titolo: v.titolo, testo: v.testo } });
        msg += error || !r?.ok ? " Notifiche non inviate." : ` Notifica inviata a ${r.telefoni} ${r.telefoni === 1 ? "telefono" : "telefoni"}.`;
      }
      toast(msg); paginaApp().catch(errore);
    } catch (ex) { errore(ex); b.disabled = false; }
  });
  $("#main").onclick = async (e) => {
    const b = e.target.closest("button[data-fissa],button[data-togli],button[data-salva],button[data-disdici]"); if (!b) return;
    try {
      if (b.dataset.fissa) await q(db.from("avvisi").update({ fissato: b.dataset.su === "1" }).eq("id", b.dataset.fissa));
      if (b.dataset.togli) { if (!confirm("Eliminare questo avviso?")) return; await q(db.from("avvisi").delete().eq("id", b.dataset.togli)); }
      if (b.dataset.disdici) { if (!confirm("Togliere questa prenotazione?")) return; await q(db.from("prenotazioni").delete().eq("id", b.dataset.disdici)); }
      if (b.dataset.salva) {
        const c = b.dataset.salva, inp = $$("input[data-posti]").find((x) => x.dataset.posti === c), n = parseInt(inp.value, 10);
        if (inp.value.trim() === "") await q(db.from("posti_corsi").delete().eq("corso", c));
        else if (n >= 1 && n <= 200) await q(db.from("posti_corsi").upsert({ corso: c, posti: n }));
        else return toast("Scrivi un numero tra 1 e 200, oppure lascia vuoto.", true);
      }
      toast("Fatto."); paginaApp().catch(errore);
    } catch (ex) { errore(ex); }
  };
}

export { paginaApp };
