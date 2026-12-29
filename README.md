# hichamakil.ma

Site personnel de Hicham AKIL, publié avec GitHub Pages (Jekyll).

## Modifier le contenu

Tous les textes sont dans deux fichiers, sans toucher au code :

- `_data/fr.yml` : version française
- `_data/ar.yml` : version arabe

Pour ajouter un projet, une compétence ou un service, copiez un bloc existant dans ces fichiers et modifiez-le. GitHub republie le site automatiquement après chaque modification.

## Structure

- `index.html` : accueil avec les « portes » vers chaque section
- `cv/`, `portfolio/`, `services/`, `boutique/`, `contact/` : pages françaises
- `ar/...` : les mêmes pages en arabe
- `_layouts/`, `_includes/` : gabarits des pages
- `assets/` : style et script

## Compatibilité amoureuse

`/compatibilite-amoureuse/` (français), `/ar/compatibilite-amoureuse/` (arabe) et `/compatibilite-amoureuse/en/` (anglais). Tous les textes sont dans `_data/duo.yml`, la page dans `_includes/duo.html`, le calcul et le dessin dans `compatibilite-amoureuse/moteur.js`, le reste dans `duo.js`. Aucune donnée n'est envoyée.

## Livret amoureux

`/livret-amoureux/` et `/ar/livret-amoureux/`. Textes de la page dans `_data/livret.yml`, textes des 16 pages du PDF dans `_data/livret_pages.yml`. En haut de `_data/livret.yml`, `gratuit: true` laisse chacun créer son PDF sur la page ; `gratuit: false` cache le formulaire et remet le choix du pays, le prix et la commande WhatsApp.
