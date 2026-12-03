# Diy Oslo — proto go/no-go

Démo standalone (pas de repo produit). UI en français. Fixture Léa, template Oslo uniquement.

## Parcours

1. **Wow** — avant/après CSS (échantillon, pas d’API restyle)
2. **Tap** — hotspot sur l’étagère Oslo
3. **≤3 questions** — largeur meuble (cm), hauteur (cm), épaisseur 15/18/22 mm  
   Défauts si skip : W=min(120,190), H=180, e=18 mm
4. **Cut list** — 2 montants H×D×e + N tablettes (W−2e)×D×e ; vérif W = L + 2e ±0,1
5. **Chat** — NL → tools structurés → validate → commit ; photo restyle **jamais** régénérée

## Contraintes fixture

- Pièce 420×350×250 cm ; mur utile 200 cm ; marges 5+5 → **max largeur 190 cm**
- Oslo initial : W120 H180 D30 e1,8 cm (18 mm) N=4 hasBack=false
- clearGap = (H − N×e)/(N+1) ≥ 25 cm
- « un peu plus large » = **+10 cm** exact

## Tests T1–T6 (UI)

| ID | Critère | Comment démontrer |
|----|---------|-------------------|
| T1 | Wow fixture | Écran avant/après visible |
| T2 | Tap Oslo | Hotspot → Mode 1 questions |
| T3 | ≤3 questions | Wizard 3 étapes max |
| T4 | Cut list cohérente | Badge W = L + 2e ✓ |
| T5 | Dual chat | « Fais-la un peu plus large et ajoute une étagère » → W130 N5 same turn ; étagère≡tablette |
| T6 | Refus impossible | « largeur 200 » → refusé (max 190) |

## Ouvrir

Servir le dossier localement puis ouvrir l’URL (ou confirmer publish-app Cursor).

```bash
cd diy-oslo && python3 -m http.server 8765 --bind 127.0.0.1
# → http://127.0.0.1:8765
```

## Hors scope

Nesting, inventaire, multi-templates, freemium, API restyle live.
