# Pegli Fitness Club · gestionale staff

Pagine per proprietario e staff della palestra: iscritti (con codice fiscale automatico), abbonamenti e rinnovi, pagamenti, controlli (certificato medico), tessere, accessi dal tornello e statistiche.

- Sito statico (HTML, CSS, JavaScript), nessun passaggio di build: Vercel pubblica i file così come sono.
- Dati su Supabase, progetto "Nextway Project", schema `palestra`. La chiave nel codice è quella pubblica: i dati sono protetti dalle regole del database (row level security), che li mostrano solo agli utenti in `palestra.utenti_admin`.
- Entrano solo proprietario e staff con email e password del progetto Supabase.

## File

```
index.html        pagina unica
assets/app.css    stile (colori del Brand Book Pegli)
assets/app.js     tutte le pagine: Oggi, Iscritti, scheda iscritto, Accessi, Statistiche, Impostazioni
vercel.json       intestazioni di sicurezza
```

## Aggiungere una persona dello staff

1. In Impostazioni › Staff aggiungi nome ed email.
2. In Supabase › Authentication › Users › Add user crea l'account con la stessa email.
3. Al primo accesso l'account viene collegato da solo.
