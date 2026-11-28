# Pura

Web app per scegliere prodotti beauty, cura della persona e casa con più coscienza:
segnalibri **rosso** (da evitare), **giallo** (in bilico), **verde** (scelta giusta), **blu** (ipoallergenico),
alternative cruelty-free e dove trovare i prodotti.

## Come funziona
- `build_catalog.py` scarica ogni notte i file completi di
  [Open Beauty Facts](https://world.openbeautyfacts.org) e [Open Products Facts](https://world.openproductsfacts.org),
  tiene i prodotti delle 6 porte (Viso, Corpo, Capelli, Trucco, Igiene orale, Casa), assegna i segnalibri con le regole in `config/`
  e scrive il catalogo in `site/data/`.
- `.github/workflows/aggiorna-catalogo.yml` lo lancia ogni notte su GitHub Actions e pubblica `site/` su GitHub Pages.
- Nessun login e nessun dato personale.

## Liste da aggiornare a mano (solo con fonte)
- `config/brands.json` → marche cruelty-free certificate (Leaping Bunny / PETA)
- `config/groups.json` → gruppi proprietari non certificati (segnalibro giallo)
- `config/rules.json` → ingredienti discussi e allergeni
- `config/stores.json` → catene per i bottoni "Cerca su…"

## Provare sul Mac
```bash
python3 build_catalog.py
python3 -m http.server 8766 --directory site
```

Dati: Open Beauty Facts / Open Products Facts, licenza ODbL; foto CC BY-SA.
