# Itinerario Giappone

Web app dell'itinerario (25 dic 2026 – 5 gen 2027) di Ermes e Flavia. Claude è owner e maintainer: decide il design e cura il codice nel tempo.

## Architettura
- Pagina statica su GitHub Pages (`https://mms0770.github.io/itinerario-giappone/`), senza build. Codice in JavaScript ES5 senza moduli, perché giri anche su telefoni vecchi.
- `index.html`: interfaccia, mappa Leaflet/OpenStreetMap, poster, sincronizzazione.
- `logic.js`: logica pura di allegati e alternative; è l'unica parte con test unitari. La logica nuova va qui, con test.
- `vendor/pdfjs/`: pdf.js 2.16.105 (build legacy, licenza Apache 2.0). Disegna i PDF dei biglietti dentro l'app, perché su Android il browser scarica i PDF invece di mostrarli. È nel service worker, quindi funziona senza rete.
- `offline-files.js`: copie dei biglietti in IndexedDB. `sw.js`: service worker, prima la rete e poi la copia, solo per i file dell'app.
- `config.js`: URL e chiave pubblica Supabase. Sono pubbliche per scelta: la protezione è la parola d'ordine.
- Supabase `dkqifgsefbyjfmkpimwh`: tabella `trip` con un solo record JSON e un numero di versione; accesso solo con le RPC `get_trip` e `save_trip`. Schema in `supabase/migrations/`.
- Biglietti: bucket privato `tickets`, raggiunto solo con la funzione `ticket-files`.

## Regole
- Repository pubblico: mai link di biglietti, parole d'ordine, hash o chiavi di servizio nei file, nei test o nei commit.
- Dati condivisi: un solo documento JSON, salvato con controllo di versione. Ogni campo nuovo deve essere facoltativo: un telefono con la pagina vecchia non deve perderlo.
- Se cambiano `logic.js` o `offline-files.js`, aumentare `?v=` in `index.html` e in `sw.js` (lo controlla `test/versioni.test.js`). Se cambia `sw.js`, aumentare `CACHE`.
- Testi dell'interfaccia in italiano.
- Lavorare su un ramo; il push su `main` (cioè la pubblicazione) solo dopo conferma di Ermes.
- Prima di modifiche ai dati o allo schema: backup dall'app ("Scarica backup").

## Comandi
- Test: `npm test` (equivale a `node --test test/*.test.js`; `node --test test/` non funziona con Node 22).
- Funzione server: `supabase/functions/ticket-files/`; regole in `handler.js`, testate con Node.
- Link di Maps: la funzione `maps-resolve` (`supabase/functions/maps-resolve/`, pubblicata con verify_jwt disattivato) segue i link corti di «Condividi» e restituisce coordinate e nome; accetta solo host di Google. Regole in `handler.js`, testate con Node.
