import { stato, db, app, esc, $, $$, oggiISO, mezzanotte, piuGiorni, data, dataBreve, ora, quando, euro, mese, durata, iniziali, proprietario, toast, errore, q, IC, ic, badgeSituazione, badgeStato, tabellaAccessi, scaricaCSV, dialogo } from "./base.js";

/* ------------------------------------------------------------ ACCESSI */
async function paginaAccessi() {
  const oggi = oggiISO();
  $("#main").innerHTML = `
    <div class="testa"><div><h1>Accessi</h1><p class="muted" id="riassunto"></p></div>
      <div class="azioni"><button class="btn vuoto" id="esporta">Esporta CSV</button></div></div>
    <div class="card form" style="margin-bottom:16px"><div class="riga">
      <label class="campo">Dal<input type="date" id="da" value="${piuGiorni(oggi, -6)}"></label>
      <label class="campo">Al<input type="date" id="a" value="${oggi}"></label>
      <label class="campo">Iscritto<input id="chi" placeholder="Nome o cognome"></label>
      <label class="campo">Esito<select id="esito"><option value="">Tutti</option><option value="consentito">Consentiti</option><option value="negato">Negati</option></select></label>
    </div></div>
    <div id="elenco"></div>`;
  let righe = [];
  const carica = async () => {
    let r = db.from("accessi").select("momento,direzione,esito,motivo,iscritto_id,codice_letto,fonte,iscritti(nome,cognome)")
      .gte("momento", mezzanotte($("#da").value)).lt("momento", mezzanotte(piuGiorni($("#a").value, 1)))
      .order("momento", { ascending: false }).limit(2000);
    if ($("#esito").value) r = r.eq("esito", $("#esito").value);
    const chi = $("#chi").value.trim().replace(/[,()*]/g, " ");
    if (chi) {
      const ids = (await q(db.from("iscritti").select("id").or(`nome.ilike.*${chi}*,cognome.ilike.*${chi}*`).limit(200))).map((x) => x.id);
      r = ids.length ? r.in("iscritto_id", ids) : r.eq("iscritto_id", "00000000-0000-0000-0000-000000000000");
    }
    righe = await q(r);
    const entrate = righe.filter((a) => a.direzione === "entrata" && a.esito === "consentito");
    const persone = new Set(entrate.map((a) => a.iscritto_id)).size;
    const negati = righe.filter((a) => a.esito === "negato").length;
    $("#riassunto").textContent = `${entrate.length} entrate · ${persone} persone diverse · ${negati} negati`;
    $("#elenco").innerHTML = righe.length ? tabellaAccessi(righe, true) + (righe.length === 2000 ? '<p class="muted small" style="margin-top:8px">Mostro i primi 2000: restringi il periodo.</p>' : "") : '<div class="card vuoto-msg">Nessun passaggio nel periodo.</div>';
  };
  let h;
  ["da", "a", "esito"].forEach((i) => $("#" + i).addEventListener("change", () => carica().catch(errore)));
  $("#chi").addEventListener("input", () => { clearTimeout(h); h = setTimeout(() => carica().catch(errore), 300); });
  $("#esporta").addEventListener("click", () => scaricaCSV("accessi.csv", righe.map((a) => ({ ...a, nome: a.iscritti ? a.iscritti.nome + " " + a.iscritti.cognome : "", quando: new Date(a.momento).toLocaleString("it-IT") })),
    [["quando", "Quando"], ["nome", "Iscritto"], ["codice_letto", "Tessera"], ["direzione", "Passaggio"], ["esito", "Esito"], ["motivo", "Motivo"], ["fonte", "Fonte"]]));
  await carica();
}

export { paginaAccessi };
