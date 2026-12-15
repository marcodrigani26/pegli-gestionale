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
  let righe = [], coppie = [];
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
    coppie = accoppia(righe);
    $("#elenco").innerHTML = coppie.length ? tabellaCoppie(coppie) + (righe.length === 2000 ? '<p class="muted small" style="margin-top:8px">Mostro i primi 2000 passaggi: restringi il periodo.</p>' : "") : '<div class="card vuoto-msg">Nessun passaggio nel periodo.</div>';
  };
  let h;
  ["da", "a", "esito"].forEach((i) => $("#" + i).addEventListener("change", () => carica().catch(errore)));
  $("#chi").addEventListener("input", () => { clearTimeout(h); h = setTimeout(() => carica().catch(errore), 300); });
  $("#esporta").addEventListener("click", () => scaricaCSV("accessi.csv", coppie.map((c) => ({ giorno: data(c.giorno), nome: c.nome, entrata: c.entrata ? ora(c.entrata) : "", uscita: c.uscita ? ora(c.uscita) : "", permanenza: c.minuti != null ? c.minuti : "", esito: c.negato ? "negato" : "ok", motivo: c.motivo || "" })),
    [["giorno", "Giorno"], ["nome", "Iscritto"], ["entrata", "Entrata"], ["uscita", "Uscita"], ["permanenza", "Minuti"], ["esito", "Esito"], ["motivo", "Motivo"]]));
  await carica();
}

/* entrata e uscita della stessa persona nello stesso giorno sulla stessa riga; uscita vuota se è ancora dentro */
const giornoRoma = (iso) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Europe/Rome" });
function accoppia(righe) {
  const out = [], aperte = {};
  const nomeDi = (a) => a.iscritti ? `${a.iscritti.nome} ${a.iscritti.cognome}` : a.codice_letto ? `tessera ${a.codice_letto}` : "—";
  [...righe].sort((x, y) => x.momento.localeCompare(y.momento)).forEach((a) => {
    const g = giornoRoma(a.momento), k = (a.iscritto_id || a.codice_letto || "?") + "|" + g;
    if (a.esito !== "consentito") { out.push({ giorno: g, nome: nomeDi(a), iscritto_id: a.iscritto_id, entrata: a.direzione === "entrata" ? a.momento : null, uscita: a.direzione === "uscita" ? a.momento : null, negato: true, motivo: a.motivo, ord: a.momento }); return; }
    if (a.direzione === "entrata") {
      const c = { giorno: g, nome: nomeDi(a), iscritto_id: a.iscritto_id, entrata: a.momento, uscita: null, fonte: a.fonte, motivo: a.motivo, ord: a.momento };
      out.push(c); aperte[k] = c;
    } else if (aperte[k] && !aperte[k].uscita) { aperte[k].uscita = a.momento; delete aperte[k]; }
    else out.push({ giorno: g, nome: nomeDi(a), iscritto_id: a.iscritto_id, entrata: null, uscita: a.momento, ord: a.momento });
  });
  out.forEach((c) => { c.minuti = c.entrata && c.uscita ? Math.round((new Date(c.uscita) - new Date(c.entrata)) / 60000) : null; });
  return out.sort((x, y) => y.ord.localeCompare(x.ord));
}
const durataMin = (m) => (m == null ? "" : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
function tabellaCoppie(c) {
  return `<div class="tab-wrap"><table><thead><tr><th>Giorno</th><th>Iscritto</th><th>Entrata</th><th>Uscita</th><th class="nascondi-tel">Permanenza</th><th>Esito</th></tr></thead><tbody>
    ${c.map((x) => `<tr${x.iscritto_id ? ` class="link" data-href="#/iscritti/${x.iscritto_id}"` : ""}><td class="num">${dataBreve(x.giorno)}</td><td>${esc(x.nome)}${x.motivo === "prova gratuita" ? ' <span class="badge att">prova</span>' : ""}</td>
      <td class="num">${x.entrata ? ora(x.entrata) : ""}</td><td class="num">${x.uscita ? ora(x.uscita) : ""}</td><td class="num nascondi-tel">${durataMin(x.minuti)}</td>
      <td>${x.negato ? `<span class="badge ko">${esc(x.motivo || "negato")}</span>` : x.entrata && !x.uscita ? (x.giorno === giornoRoma(new Date().toISOString()) ? '<span class="badge neutro">dentro</span>' : '<span class="badge neutro">uscita non letta</span>') : '<span class="badge ok">ok</span>'}</td></tr>`).join("")}</tbody></table></div>`;
}

export { paginaAccessi };
