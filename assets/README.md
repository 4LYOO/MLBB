# Icône de l'application

`app-icon.svg` est la source de l'icône (bouclier étoilé + « MLBB », gris sur fond sombre, style mode sombre iOS).

Les images utilisées par l'app sont générées à partir de ce fichier :

| Fichier | Taille | Usage |
| --- | --- | --- |
| `src/app/apple-icon.png` | 180 × 180 | Écran d'accueil de l'iPhone |
| `src/app/icon.png` | 64 × 64 | Onglet du navigateur |
| `public/icon-192.png`, `public/icon-512.png` | 192 et 512 | Appli installée, logo en haut de l'app |

Pour modifier l'icône : édite le SVG, puis exporte-le à ces tailles (par exemple avec un navigateur ou Inkscape).
