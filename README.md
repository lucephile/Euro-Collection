# Suivi Pièces Euro — structure de départ

## Stack
- Next.js (App Router) + React
- Supabase (Postgres + Auth + RLS) — voir `supabase/schema.sql`
- Déploiement prévu sur Vercel (comme PizzaEval)

## Arborescence
```
app/
  layout.jsx        <- Header + Footer communs à TOUTES les pages (1 seul endroit à modifier)
  globals.css        <- palette (fond jaune pâle) + styles possédé/manquant
  page.jsx           <- landing page
  sets/page.jsx       <- tableau pièces Euro par pays (1c à 2€)
  commemoratives/page.jsx <- tableau 2€ commémoratives (année x pays)
  stats/page.jsx      <- statistiques utilisateur
  login/page.jsx      <- connexion / inscription (email + mdp)
components/
  Header.jsx          <- nav commune, menu burger en mobile
  Footer.jsx
  CoinCell.jsx        <- affichage d'une pièce (vert/rouge + tooltip infos)
  DisplayFilters.jsx  <- cases "cacher possédées" / "cacher manquantes"
lib/
  supabaseClient.js
supabase/
  schema.sql          <- tables + Row Level Security
```

## Comment lancer en local
1. Créer un projet sur https://supabase.com, exécuter `supabase/schema.sql` dans l'éditeur SQL
2. Copier `.env.example` en `.env.local` et renseigner `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. `npm install`
4. `npm run dev`

## État actuel (structure uniquement)
- Toutes les pages utilisent des **données d'exemple en dur** (2 pays, 2 pièces commémoratives)
- Le clic sur une pièce change son statut visuellement mais **n'écrit pas encore en base** —
  prochaine étape : brancher `CoinCell` sur `user_collection_pieces` / `user_collection_commemoratives`
- L'auth Supabase est câblée sur la page login mais le Header n'affiche pas encore l'utilisateur connecté
- Optimisé mobile-first (menu burger, tableaux avec `overflow-x: auto`) — le responsive desktop
  affinera surtout les colonnes du tableau plutôt que de tout refaire

## Prochaines étapes possibles
1. Import des données réelles (pays, séries, pièces, commémoratives) dans Supabase — je peux
   générer les scripts SQL d'import une fois que tu me confirmes comment tu veux me fournir les
   données (ex: export CSV de ta copie locale, ou je scrape moi-même les pages country par country)
   -> total : 8 valeurs x ~25 pays/séries pour les sets, + ~400 pièces commémoratives 2004-2027
2. Brancher la collection utilisateur (lecture + écriture Supabase) sur CoinCell
3. Page "par année" (v2, collectionneurs avancés)
4. Champ quotation sur les commémoratives (v2)
5. Design/UI (une fois la structure validée)

## Partage de collection par pseudo (ajouté)
- À l'inscription, l'utilisateur choisit un pseudo unique (lettres minuscules/chiffres/tirets, 3-30 car.)
- `/sets/[username]` et `/commemoratives/[username]` affichent la collection de cet utilisateur
  en lecture seule (vert/rouge), sans connexion requise côté visiteur
- Contrôlé par `profiles.is_public` (vrai par défaut) — RLS Supabase autorise la lecture publique
  de la collection uniquement si le profil est public ; aucune donnée d'un profil privé n'est exposée
- Le format retenu est `/sets/pseudo` (segment d'URL) plutôt que `#pseudo` (fragment), qui n'est
  jamais transmis au serveur et ne peut donc pas être lu ni partagé de façon fiable

## Import des données réelles — sets Euro (ajouté)
- `supabase/import_sets.sql` : script d'import généré à partir du tableau de
  https://monnaies-euros.com/euros.php, parsé directement (pas de reconstruction manuelle des noms
  de fichiers, pour éviter les erreurs — le site a quelques incohérences de nommage, ex: Luxembourg 2e série)
- Contenu : 25 pays, 43 séries (gère les pays multi-séries : Belgique, Espagne, Finlande, France,
  Luxembourg, Monaco, Pays-Bas, Saint-Marin, Vatican), 344 pièces (43 séries x 8 valeurs)
- **Flags non incluses** : cette page source n'affiche pas les drapeaux, `flag_url` est laissé vide
  — à sourcer séparément (ex: table de drapeaux SVG par code ISO, déjà présent dans `countries.iso_code`)
- À exécuter après `schema.sql` dans l'éditeur SQL Supabase
- Prochaine étape : brancher `app/sets/page.jsx` sur ces vraies données au lieu du tableau d'exemple

## Page /sets branchée sur les vraies données (ajouté)
- `app/sets/page.jsx` interroge maintenant Supabase (`coin_series` + `countries` + `pieces`) au
  lieu des données d'exemple codées en dur — corrige l'affichage incomplet observé sur le déploiement Vercel
- Drapeaux : comme `countries.flag_url` n'est pas encore rempli (non fourni par la page source), la
  page utilise temporairement flagcdn.com par `iso_code` (déjà en base) — à remplacer si vous
  préférez des drapeaux hébergés en local
- Si la page affiche une erreur de chargement : vérifier que `schema.sql` PUIS `import_sets.sql`
  ont bien été exécutés dans l'éditeur SQL Supabase (dans cet ordre), et que
  `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` sont bien réglées dans les variables
  d'environnement du projet Vercel (Settings > Environment Variables), puis redéployer
- `/commemoratives` utilise encore des données d'exemple (2 pièces de 2004) — import réel des
  2€ commémoratives (2004-2027) à faire dans un prochain lot

## Corrections apportées (lot bugs/UX)
- **Redirection email "localhost"** : `signUp` envoie maintenant `emailRedirectTo` basé sur
  `window.location.origin`. **Action requise côté Supabase** : dans le dashboard Supabase >
  Authentication > URL Configuration, régler "Site URL" sur l'URL Vercel de prod et ajouter cette
  même URL (+ `/login`) dans "Redirect URLs" — sinon Supabase rejette la redirection personnalisée
  par sécurité et retombe sur localhost
- **Redirection après connexion** : `/login` redirige vers `/` (accueil) après un `signInWithPassword` réussi
- **Filtres "cacher"** : seule l'image disparaît désormais (`visibility: hidden` sur `<img>`), la
  cellule colorée (vert/rouge) reste visible pour garder la grille lisible
- **Agrandissement des pièces** : bouton loupe "+" en haut à droite de chaque image (visible au
  survol), ouvre l'image en grand dans une fenêtre modale — plus fiable qu'un simple survol sur mobile/tactile
- **Header dynamique** : `Header.jsx` gère maintenant lui-même l'état de connexion Supabase
  (`onAuthStateChange`) ; affiche "Mon profil" au lieu de "Connexion" une fois connecté
- **Nouvelle page `/account` ("Mon profil")** : email, pseudo, liens de partage
  `/sets/pseudo` et `/commemoratives/pseudo` en clair, déconnexion, et suppression de compte
- **Suppression de compte** : nécessite une route serveur (`app/api/delete-account/route.js`) car
  la suppression d'un utilisateur Supabase Auth requiert la clé `service_role`, jamais exposée au
  navigateur. **Nouvelle variable d'environnement à ajouter sur Vercel** :
  `SUPABASE_SERVICE_ROLE_KEY` (Supabase > Project Settings > API > service_role — à garder secrète,
  ne jamais utiliser `NEXT_PUBLIC_`). Le profil et toute la collection partent automatiquement avec
  le compte (`ON DELETE CASCADE` déjà en place dans `schema.sql`)

## Fix build cassé par SUPABASE_SERVICE_ROLE_KEY manquante
- `app/api/delete-account/route.js` créait le client Supabase admin au chargement du module :
  si la variable d'env était absente, ça faisait planter **tout le build Vercel**, pas juste cet
  endpoint. Le client est maintenant créé à l'intérieur du handler `POST`, avec un message
  d'erreur clair (500) si la clé manque, au lieu de casser le déploiement.
- Il reste nécessaire d'ajouter `SUPABASE_SERVICE_ROLE_KEY` sur Vercel pour que la suppression de
  compte fonctionne réellement (voir section précédente) — mais son absence ne bloque plus le site.

## Fix : la collection n'était pas sauvegardée (ajouté)
- `app/sets/page.jsx` ne faisait que changer l'affichage local — rien n'était écrit en base.
  Corrigé : chaque clic sur une pièce fait maintenant un `upsert`/`delete` réel dans
  `user_collection_pieces` (via les nouvelles fonctions `setPieceOwned` / `getOwnedPieces` de
  `lib/collectionData.js`), et la collection de l'utilisateur connecté est rechargée au
  chargement de la page — elle persiste donc bien en changeant de page ou en se reconnectant
- Mise à jour optimiste : le clic change la couleur immédiatement, puis annule visuellement si la
  sauvegarde échoue (ex. session expirée)
- Si l'utilisateur n'est pas connecté, cliquer sur une pièce redirige vers `/login` (un message
  l'indique aussi en haut de la page)
- `/commemoratives` utilise toujours des données d'exemple (pas d'IDs réels en base) — la
  persistance y sera branchée une fois l'import réel des commémoratives terminé

## Fix : création de compte cassée par la confirmation email (ajouté)
- **Cause racine** : `signUp()` ne crée pas de session tant que l'email n'est pas confirmé (si la
  confirmation email est activée sur le projet Supabase, ce qui est le cas ici). Le code
  précédent tentait d'insérer le profil (pseudo) juste après `signUp()`, sans session active — la
  RLS (`auth.uid() = user_id`) refusait donc l'écriture à chaque fois, quel que soit le pseudo.
  Le message d'erreur affiché ("pseudo déjà pris ou invalide") était trompeur : la vraie cause
  était l'absence de session, pas le pseudo lui-même.
- **Fix** : le pseudo choisi est stocké temporairement dans `user_metadata` lors de l'inscription
  (`options.data.username`). Une fois l'email confirmé (retour sur `/login` via le lien reçu par
  mail, qui ouvre automatiquement une session), `ensureProfile()` récupère ce pseudo et crée enfin
  la ligne `profiles` — cette fois avec une session active, donc la RLS l'autorise.
- Si la confirmation email est désactivée sur le projet Supabase (session immédiate au signup), le
  profil est créé tout de suite sans attendre — les deux cas sont gérés.

### Concernant le lien "Email link is invalid or has expired"
Deux causes possibles à vérifier :
1. **Site URL / Redirect URLs mal réglées dans Supabase** (Authentication > URL Configuration) —
   si l'URL de prod Vercel n'y figure pas exactement, la confirmation échoue. À vérifier en
   premier.
2. **Pré-clic automatique du lien par un scanner anti-phishing** (Outlook Safe Links, certains
   antivirus/proxys d'entreprise) : ces outils "cliquent" le lien avant vous pour vérifier qu'il
   est sûr, ce qui consomme le jeton à usage unique — quand vous cliquez ensuite, il est déjà
   expiré. C'est un problème connu avec les liens de confirmation Supabase. Solution si c'est le
   cas : passer par un flux où le lien mène à une page de confirmation avec un bouton à cliquer
   manuellement (pas une action déclenchée automatiquement au chargement), plutôt que le lien
   direct par défaut.

## Fix : /login redirigeait systématiquement vers l'accueil (ajouté)
- Le `useEffect` de détection "retour de confirmation email" redirigeait dès qu'une session
  Supabase existait, même en visite normale de `/login` par quelqu'un déjà connecté par ailleurs
  (session persistée en local) — la page devenait inutilisable.
- Corrigé : ne se déclenche plus que si l'URL contient réellement les paramètres envoyés par
  Supabase au retour du lien de confirmation (`access_token` dans le hash, ou `code=` en query).
  Une visite normale de `/login` n'est plus affectée, qu'une session existe ou non.

## Fix : pseudo introuvable pour les comptes créés avant le fix précédent (ajouté)
- Les comptes créés pendant les essais précédents (avant l'ajout du stockage du pseudo dans
  `user_metadata`) n'ont jamais eu de pseudo associé, et n'en auront jamais automatiquement —
  `ensureProfile()` ne fait rien s'il ne trouve pas de pseudo en attente.
- Ajout d'un formulaire directement sur `/account` ("Mon profil") : si aucun pseudo n'est associé
  au compte, un champ apparaît pour en choisir un et le valider immédiatement (fonctionne car
  l'utilisateur a déjà une session active sur cette page, donc la RLS autorise l'écriture).
- Si tu es dans ce cas : va sur "Mon profil" et choisis ton pseudo depuis ce nouveau formulaire —
  pas besoin de recréer un compte.

## Fix : /sets/[username] affichait encore l'ancien tableau d'exemple (ajouté)
- Quand `/sets` a été branchée sur les vraies données Supabase, la page publique
  `/sets/[username]` n'avait pas été mise à jour en parallèle et utilisait toujours les 2 pays
  d'exemple codés en dur — d'où la différence observée entre les deux pages.
- Corrigé : `/sets/[username]` interroge maintenant les mêmes tables (`coin_series` + `countries` +
  `pieces`) que `/sets`, en lecture seule, avec la collection du pseudo consulté.
- `/commemoratives/[username]` reste sur des données d'exemple pour l'instant, cohérent avec
  `/commemoratives` qui n'a pas encore reçu l'import réel des 2€ commémoratives.

## Import des 2€ commémoratives 2004-2006 + pages branchées (ajouté)
- `supabase/import_commemoratives.sql` : 21 pièces réelles (2004: 6, 2005: 8, 2006: 7), transcrites
  depuis https://monnaies-euros.com/euro2commemorative{2004,2005,2006}.php — nom, tirage, date
  d'émission, cotation et image. **À exécuter après `import_sets.sql`** (les pays doivent déjà
  exister). Les années 2007-2027 restent à faire (mises en pause pour l'instant, à la demande).
- `/commemoratives` et `/commemoratives/[username]` fonctionnent maintenant exactement comme les
  pages `/sets` équivalentes :
  - vraies données Supabase (plus de tableau d'exemple)
  - sauvegarde réelle de la collection (`user_collection_commemoratives`) avec mise à jour
    optimiste, et redirection vers `/login` si non connecté (page publique par pseudo inchangée,
    lecture seule)
  - drapeaux via flagcdn.com par pays
  - loupe/agrandissement et filtres "cacher" (déjà communs via `CoinCell` / `DisplayFilters`,
    aucune modif nécessaire de ce côté)
- Les colonnes (pays) et lignes (années) du tableau sont désormais générées dynamiquement à partir
  des données chargées, plutôt que codées en dur — elles s'étendront automatiquement au fur et à
  mesure de l'import des années suivantes

## Adaptation : regroupement par "set" (année + raison) + import 2007-2010 (ajouté)
Deux besoins adressés ensemble :
1. Un même pays peut avoir plusieurs pièces différentes la même année (ex: Allemagne 2007 a une
   pièce Länder ET une pièce Traité de Rome).
2. Une émission commune (même design, plusieurs pays — ex: Traité de Rome 2007, EMU 2009) doit
   apparaître sur une seule ligne "année - raison" plutôt que dispersée par pays.

**Nouvelle table `commemorative_sets`** (year + name, unique) : chaque ligne du tableau
`/commemoratives` correspond maintenant à un set, pas à une année brute. `commemorative_coins`
pointe vers son set via `set_id` (remplace les anciennes colonnes `year`/`name`, qui vivent
maintenant sur le set). Ceci résout les deux points : un pays avec 2 pièces la même année produit
simplement 2 sets différents (2 lignes), et un design commun à 16 pays reste 1 seul set (1 ligne)
avec une pièce par pays émetteur.

**Fichiers à exécuter dans Supabase, DANS CET ORDRE** (si `import_sets.sql` et l'ancien
`import_commemoratives.sql` 2004-2006 sont déjà en place) :
1. `supabase/migrate_commemorative_sets.sql` — crée `commemorative_sets`, convertit
   automatiquement les données 2004-2006 déjà importées (rien à ressaisir), nettoie l'ancien schéma
2. `supabase/import_commemoratives.sql` — **remplacé** : contient maintenant 2004 à 2010 au format
   sets (57 sets, 88 pièces au total). Si 2004-2006 est déjà migré par le script ci-dessus, ce
   fichier ajoute uniquement 2007-2010 grâce à `on conflict (year, name) do nothing` sur les sets —
   sûr à ré-exécuter.

**Pages mises à jour** : `/commemoratives` et `/commemoratives/[username]` interrogent maintenant
`commemorative_sets` (avec ses pièces imbriquées) au lieu de `commemorative_coins` directement.
Colonne "Année" devient "Année - Raison".

## Fix : une pièce par pays = une ligne par année, pas une ligne par pièce (ajouté)
Le premier découpage en "sets" groupait par (année, nom) — comme chaque pièce spécifique à un
seul pays a un nom unique, ça créait une ligne par pièce au lieu de regrouper toutes les pièces
"un seul pays" d'une même année sur une seule ligne.

**Nouvelle règle** : un set n'a une raison affichée ("année - raison") QUE s'il est partagé par
au moins 2 pays. Sinon, toutes les pièces "un seul pays émetteur" d'une année sont rassemblées
sur une ligne générique, étiquetée juste par l'année.

**À exécuter dans Supabase, dans cet ordre** (après migrate_commemorative_sets.sql +
import_commemoratives.sql déjà en place) :
1. `supabase/fix_generic_sets.sql` — fusionne les sets "un seul pays" par année, laisse intactes
   les éditions communes (Traité de Rome, EMU, etc.)
2. `supabase/add_coin_names.sql` — **important** : la 1ère migration avait supprimé le nom propre
   à chaque pièce (il ne vivait plus que sur le set). Ce script restaure une colonne `name` sur
   `commemorative_coins` et la remplit pièce par pièce (via l'URL d'image, identifiant stable),
   pour que l'info-bulle au survol affiche bien la bonne raison individuelle même sur les lignes
   génériques.

Le code (`/commemoratives` et `/commemoratives/[username]`) a été mis à jour en conséquence :
étiquette de ligne = "année - raison" seulement si `set.name` existe, sinon juste l'année ;
l'info-bulle au survol utilise désormais le nom propre de la pièce (`coin.name`), plus celui du
set (qui serait `null` ou trompeur sur les lignes génériques).

## Fix : repair_commemoratives.sql à bien exécuter (rappel)
Le tableau renvoyé après le fix précédent était identique — `supabase/repair_commemoratives.sql`
(qui corrige à la fois les doublons de pièces ET refait la fusion "1 pays -> 1 ligne/année") doit
être exécuté dans l'éditeur SQL Supabase si ce n'est pas déjà fait. Toutes ses étapes sont
idempotentes (sûr de le relancer plusieurs fois).

## Améliorations page /sets (ajouté)
- `supabase/fix_single_series_label.sql` : les pays à série unique affichent maintenant
  "1re série (2002-)" au lieu de juste "(2002-)", cohérent avec les pays multi-séries
- Le libellé de série passe systématiquement à la ligne sous le nom du pays/drapeau (lisibilité)
- Espacement réduit entre la colonne pays et les pièces (padding des cellules resserré)
- Pièces affichées plus grandes (colonnes 110px au lieu de 80px) et désormais **de taille
  uniforme** : chaque case pièce est un carré (`aspect-ratio: 1/1` + `object-fit: contain`) — les
  centimes et les euros ont maintenant tous la même taille de case, quelle que soit la taille
  réelle de l'image source (c'était la cause du problème signalé sur mobile)
- La loupe "+" pour agrandir reste inchangée et fonctionne toujours
- **Colonne pays et ligne d'en-tête (valeurs) fixes au scroll** : en scrollant horizontalement, le
  nom du pays reste visible à gauche ; en scrollant verticalement, la ligne des valeurs (1c, 2c…)
  reste visible en haut. Les deux pages `/sets` et `/sets/[username]` en profitent.

## Fix : repair_commemoratives.sql échouait sur une contrainte (ajouté)
La normalisation des apostrophes (étape 1) entrait en collision avec la contrainte d'unicité
`(year, name)` avant même d'avoir pu fusionner les doublons — c'est justement cette collision
qu'on cherche à résoudre. Le script retire maintenant la contrainte au début, fait tout le
nettoyage, puis la remet en place avant l'étape de fusion "1 pays -> ligne générique".

## Réinitialisation complète des commémoratives (ajouté)
Après plusieurs échecs de migration incrémentale (contraintes, doublons résiduels), repartir de
zéro s'est avéré plus fiable. `supabase/reset_commemoratives.sql` supprime et recrée
`commemorative_sets` + `commemorative_coins` avec la structure finale correcte dès le départ (sets
nommés pour les éditions >= 2 pays, set générique par année sinon), puis réinsère les 88 pièces
2004-2010 déjà correctement réparties. Remplace tous les scripts de migration précédents
(migrate_commemorative_sets.sql, fix_generic_sets.sql, add_coin_names.sql, repair_commemoratives.sql
— obsolètes, à ignorer si le site est reparti sur cette base propre).

## Lisibilité : raison sur sa propre ligne, plus petite, non grasse (ajouté)
Dans la colonne "Année - Raison" de `/commemoratives` et `/commemoratives/[username]`, la raison
passe maintenant systématiquement à la ligne sous l'année, en texte plus petit (12px) et normal
(non gras) — l'année reste seule en gras. Corrige au passage `/commemoratives/[username]` qui
n'affichait pas encore la même version corrigée (année seule sans " - " pour les lignes
génériques) que `/commemoratives`.

## Pièces 2€ agrandies x2.5 (ajouté)
Cellules de `/commemoratives` et `/commemoratives/[username]` passées de 100px à 250px de large
(×2.5, comme demandé) — les images de pièces (carrées, `object-fit: contain`) suivent
automatiquement la taille de leur cellule.

## Fix : Braille (2009) n'est pas une vraie édition commune (ajouté)
- `supabase/fix_braille_set.sql` : déplace la pièce Louis Braille (Belgique + Italie, 2009) vers la
  ligne générique 2009 — ce n'était qu'une coïncidence de nom, pas une édition coordonnée.
- **Règle définitive pour les prochains imports (2011-2027)** : seules ces éditions ont leur propre
  ligne, quel que soit le nombre de pays qui partagent le nom :
  - 2007 - 50ème anniversaire du traité de Rome
  - 2009 - 10ème anniversaire de l'Union économique et monétaire
  - 2012 - 10 ans de l'euro
  - 2015 - 30 ans du drapeau européen
  - 2022 - 30 ans Erasmus
  Toute autre pièce va sur la ligne générique de son année, même en cas de coïncidence de nom
  entre pays. Le générateur d'import devra utiliser cette liste blanche au lieu de grouper
  automatiquement par (année, nom) partagé par ≥ 2 pays.

## Fix complémentaire : "60e anniversaire de la Déclaration Universelle des Droits de l'Homme" (2008)
Même correction que Braille : ce n'est pas non plus dans la liste exhaustive des vraies éditions
communes, donc coïncidence de nom (Belgique, Finlande, Italie, Portugal) -> ligne générique 2008.
Fichier renommé `supabase/fix_coincidental_sets.sql` (couvre maintenant les deux cas identifiés
dans les données 2004-2010 déjà importées).

## Améliorations /commemoratives alignées sur /sets (ajouté)
Mêmes améliorations que sur `/sets` appliquées à `/commemoratives` et `/commemoratives/[username]` :
- Colonne "Année - Raison" fixe à gauche au scroll horizontal
- Ligne des drapeaux fixe en haut au scroll vertical
- Pièces agrandies de 20% supplémentaires (250px -> 300px, soit x3 par rapport à la taille d'origine)
Réutilise les mêmes règles CSS que `/sets` (classe `.sets-table`), donc pas de nouveau code à
maintenir en double.

## Import 2011-2015 (ajouté)
`supabase/import_commemoratives_2011_2015.sql` : 143 pièces (2011: 16, 2012: 30, 2013: 23,
2014: 27, 2015: 47), en appliquant strictement la liste blanche exhaustive des vraies éditions
communes (fournie par l'utilisateur) plutôt qu'un regroupement automatique par nom partagé :
- 2012 "Dix ans de l'euro" et 2015 "30e anniversaire du drapeau européen" obtiennent leur ligne dédiée
- Toute autre coïncidence de nom entre pays (il n'y en a pas eu dans ce lot, mais la règle
  s'applique) resterait sur la ligne générique de son année
Script idempotent (on conflict do nothing sur sets et pièces). À exécuter après
reset_commemoratives.sql (2004-2010).

## Lot d'améliorations (ajouté)

### Tailles de pièces responsive (min/max au lieu de fixe)
`table-layout: fixed` était déjà en place mais avec des valeurs strictement fixes (aucune marge de
manœuvre selon la taille d'écran). Remplacé par `clamp()` :
- `/sets` (`.coin-col`) : entre 70px et 140px (10% de la largeur d'écran entre les deux)
- `/commemoratives` (`.coin-col-commem`) : entre 90px et 300px (14% de la largeur d'écran)
- Colonne pays/année (première colonne) : entre 140px et 220px
Valeurs à ajuster ensemble si besoin — dis-moi si un des paliers ne convient pas.

### En-têtes de colonnes /sets remplacés par des images
`lib/constants.js` centralise l'URL de base des images (`COIN_IMAGES_BASE`, pointant vers le repo
`euro-coin-images`). Les en-têtes "1c", "2c"... de `/sets` et `/sets/[username]` affichent
maintenant une image plutôt qu'un texte, chargée depuis :
`{COIN_IMAGES_BASE}/headers/{valeur}.webp` — donc 8 fichiers à uploader dans un dossier
`headers/` à la racine du repo `euro-coin-images` : `1c.webp`, `2c.webp`, `5c.webp`, `10c.webp`,
`20c.webp`, `50c.webp`, `1e.webp`, `2e.webp`.

### Nouvelle page /country ("Explorer par pays")
Sélecteur de pays (menu déroulant) ; une fois choisi, affiche sur une seule page : le tableau de
ses séries de pièces Euro (mêmes composants que `/sets`, filtré à ce pays), puis en dessous la
liste de ses 2€ commémoratives triées par année, avec sauvegarde de collection identique aux
autres pages (clic pour marquer possédée/non possédée, redirection connexion si besoin). Lien
ajouté dans le menu de navigation ("Explorer par pays").

## Fix : /country lecture seule + affichage /commemoratives (ajouté)
- `/country` : retiré la possibilité de cliquer pour cocher/décocher (à la fois sur le tableau de
  sets et sur la liste des commémoratives) — cette page reste purement une vue d'ensemble en
  lecture seule ; la gestion de la collection reste sur `/sets` et `/commemoratives`
- `/commemoratives` et `/commemoratives/[username]` : nouvelle classe `commem-table` pour un
  espacement vertical plus généreux (14px au lieu de 4px) et des pièces plus grandes au minimum
  (120px au lieu de 90px, jusqu'à 300px comme avant) — corrige le rendu tassé signalé

## Fix : colonnes écrasées au lieu de déborder avec scroll (ajouté)
Bug identifié : `width: "100%"` était posé sur les `<table>` elles-mêmes (`/sets`,
`/commemoratives` et leurs variantes `[username]`), ce qui forçait `table-layout: fixed` à
répartir proportionnellement toutes les colonnes pour qu'elles tiennent exactement dans l'écran —
écrasant les tailles minimales définies via `clamp()`, d'où l'affichage tassé avec plein d'espace
inutilisé signalé. Retiré `width: "100%"` : le tableau prend maintenant sa largeur naturelle (somme
des largeurs de colonnes), et le conteneur (`overflowX: "auto"`, déjà en place) fait apparaître une
barre de défilement horizontale dès que ça dépasse — plus besoin de coder un slider, le
comportement standard du navigateur s'en charge.

## Fix (suite) : le tableau ne s'étendait toujours pas (ajouté)
Retirer `width: "100%"` seul n'a pas suffi — le comportement de `table-layout: fixed` avec
`width: auto` reste ambigu/dépendant du navigateur pour forcer un tableau à dépasser son
conteneur. Remplacé par `width: "max-content"`, qui force explicitement le tableau à prendre sa
taille naturelle (somme des largeurs de colonnes `clamp()`), quel que soit le navigateur —
garantit que chaque pièce garde bien sa taille minimale et que le défilement horizontal
apparaît dès que ça dépasse, sur `/sets`, `/commemoratives`, `/country` et leurs variantes
`[username]`.

## Fix : taille des pièces (commémoratives) + largeur de page (ajouté)
- `.coin-col-commem` : taille fixe 100x100px (au lieu d'une plage `clamp()` qui montait jusqu'à
  300px) — suffisant maintenant que les vraies images des pièces s'affichent correctement
- `.container` (largeur générale du site) : `max-width` retiré (était 1100px, plafonnait toutes
  les pages sur grand écran avec de larges marges vides inutilisées, visible notamment sur
  `/commemoratives` avec son tableau large) — le site utilise maintenant toute la largeur
  disponible de l'écran

## Fix : double scroll + collection croisée entre pays sur /country (ajouté)

### Double barre de défilement vertical
Les conteneurs de tableau (`/sets`, `/commemoratives`) avaient `maxHeight: "80vh" + overflowY:
"auto"`, créant une zone de défilement interne séparée de celle de la page — d'où l'utilisateur
parfois "piégé" à ne faire défiler que les pièces sans atteindre le bas du site. Retiré : le
défilement vertical passe maintenant entièrement par la page (le défilement horizontal, lui,
reste local au tableau via `overflowX: "auto"`, inchangé). Les colonnes/lignes fixes (sticky)
continuent de fonctionner normalement, simplement ancrées à la fenêtre plutôt qu'à une zone interne.

### Bug : mauvais statut possédé/non-possédé selon le pays sur /country
Cause : `pieces.id` (sets) et `commemorative_coins.id` (commémoratives) sont deux séquences
auto-incrémentées indépendantes qui peuvent parfaitement tomber sur le même nombre. Le code
fusionnait les deux dans un seul objet `owned` — une pièce de set n°42 possédée pouvait donc faire
apparaître comme "possédée" une pièce commémorative n°42 d'un tout autre pays, non réellement
possédée. Corrigé : deux états séparés (`ownedPieces` / `ownedCommems`), chacun utilisé au bon
endroit — plus de collision possible entre les deux tables.

## Barre de défilement horizontale permanente + noms de pays natifs (ajouté)

### Barre de défilement toujours accessible
Nouveau composant `components/TableScrollWrapper.jsx` : ajoute une seconde barre de défilement
fine, synchronisée avec le tableau, collée en bas de l'écran (`position: sticky`) tant que le
tableau reste visible — plus besoin de descendre tout en bas d'une page très longue pour pouvoir
défiler horizontalement. Utilisé sur `/sets`, `/sets/[username]`, `/commemoratives` et
`/commemoratives/[username]`.
(Nettoyage au passage : un composant redondant `HScrollSync.jsx`, créé par erreur plus tôt dans la
même session, a été supprimé au profit de celui-ci.)

### Nom des pays dans leur langue d'origine
`lib/constants.js` contient maintenant `NATIVE_NAMES` (ex: allemagne → "Deutschland"). Affiché en
petit sous le drapeau, sous le nom français, dans l'en-tête de colonne de `/commemoratives` et
`/commemoratives/[username]`.

### Bandeau de nav + en-tête de tableau fixes (déjà en place)
Vérifié que ces deux points, demandés dans ce même message, étaient déjà implémentés lors d'un
tour précédent : le bandeau de navigation est `position: sticky; top: 0` sur toutes les pages, et
l'en-tête du tableau (valeurs/drapeaux) est fixé juste en dessous (`top: 57px`, soit la hauteur du
bandeau) plutôt que de s'y superposer.

## Fix : sticky header coupé + double scrollbar + taille noms de pays (ajouté)

### En-tête de tableau coupé/comportement sticky cassé
Cause trouvée : `overflow-x: auto` sur la zone de tableau force implicitement `overflow-y` à
`auto` si non précisé (comportement standard CSS) — ça créait sans le vouloir un nouveau contexte
de défilement vertical propre à cette zone, cassant la référence utilisée par `position: sticky`
pour la ligne d'en-tête (valeurs/pièces), d'où le rendu coupé observé après les dernières
modifications. Corrigé : `overflowY: "visible"` explicite dans `TableScrollWrapper` — l'en-tête
(zone verte de ton schéma) se fixe maintenant correctement juste sous le bandeau de nav pendant que
les lignes de pays défilent en dessous, exactement comme voulu.

### Barre de défilement horizontale en double
La barre native du navigateur (au bas de la zone de tableau elle-même) restait visible en plus de
la nouvelle barre synchronisée collée à l'écran. Masquée via CSS (`.hide-native-scrollbar`,
cross-navigateurs) — seule la barre synchronisée reste visible, la zone garde sa capacité de
défilement normalement (juste sans double affichage).

### Drapeaux et noms de pays agrandis (/commemoratives)
Doublés comme demandé : drapeaux de 20px à 40px, texte de 10px à 20px. Les noms les plus longs
(ex: Belgique dans ses 3 langues) passeront sur plusieurs lignes dans la cellule — signale si la
largeur de colonne doit aussi être ajustée en conséquence.

## Fix définitif : en-tête fixe + défilement horizontal (ajouté)
Le fix précédent (`overflowY: "visible"`) n'avait aucun effet réel : en CSS, dès qu'un axe
(`overflow-x`) passe à une valeur autre que `visible`, l'autre axe est automatiquement forcé à
`auto` en interne — même écrit "visible" explicitement, impossible d'empêcher ce comportement.
Ça cassait la référence utilisée par `position: sticky` pour la ligne d'en-tête.

**Solution définitive** : `TableScrollWrapper` sépare maintenant l'en-tête et le corps du tableau
en deux `<table>` distincts (technique standard des grilles de données avec en-tête fixe) :
- L'en-tête (`headerRow`) vit dans un `<div>` séparé, fixé sous le bandeau de nav
  (`position: sticky; top: 57px`), sans défilement propre
- Le corps (les lignes) défile horizontalement normalement
- Les deux, plus la barre de défilement collée en bas, sont synchronisés en JavaScript
  (`scrollLeft` répercuté entre les trois)

Toutes les pages concernées (`/sets`, `/sets/[username]`, `/commemoratives`,
`/commemoratives/[username]`) ont été adaptées pour passer leur ligne d'en-tête via la nouvelle
prop `headerRow`, et leurs lignes de données directement en enfants du composant.

## Fix : alignement en-tête/colonnes + centrage + colonne Année responsive (ajouté)
- **Désalignement pays/colonnes sur /commemoratives** : cause — l'en-tête et le corps du tableau
  étant maintenant deux `<table>` distinctes, chacune calcule sa propre largeur de colonne
  indépendamment (`table-layout: fixed`) ; l'en-tête n'avait pas la classe `coin-col-commem` fixant
  100px, donc il se dimensionnait selon son propre contenu (drapeaux + texte agrandis). Ajouté la
  classe manquante sur les `<th>` pays.
- **"—" centrés** : `text-align: center` ajouté aux classes `.coin-col` et `.coin-col-commem`.
- **Colonne "Année - Raison" plus étroite sur mobile** : largeur minimale réduite (90px au lieu de
  140px, spécifique à `/commemoratives` via `.commem-table`, sans toucher `/sets`) ; le
  `white-space: nowrap` qui empêchait le retour à la ligne a été retiré — les raisons longues
  (éditions communes) passent maintenant sur plusieurs lignes au lieu d'élargir la colonne.
- `supabase/shorten_uem_name.sql` : raccourcit "10ème anniversaire de l'Union économique et
  monétaire" en "10ème anniversaire de l'UEM" — à exécuter dans Supabase.

## Fix : désalignement mobile + retour à la ligne fiable (ajouté)
Cause commune aux deux problèmes signalés : la largeur de la colonne "Année - Raison" utilisait
`clamp()` avec une unité `vw` (pourcentage de la largeur d'écran). Comme l'en-tête et le corps du
tableau sont deux `<table>` séparées calculées indépendamment, de légers écarts d'arrondi entre les
deux ont fini par désaligner les colonnes suivantes (Vatican sorti de l'écran sur mobile) — et la
largeur réellement obtenue restait parfois trop large pour forcer le retour à la ligne des raisons
longues. Remplacé par une largeur fixe stricte de 110px (aucune unité `vw`), identique des deux
côtés — garantit l'alignement pixel-parfait et un retour à la ligne fiable et prévisible pour :
2007 (Traité de Rome), 2009 (UEM), 2012 (Dix ans de l'euro), 2015 (drapeau européen), 2022
(Erasmus).

Pour "2009 - 10ème anniversaire de l'UEM" : c'est une donnée en base, pas du code — le script
`supabase/shorten_uem_name.sql` (déjà fourni) fait exactement ce raccourci ; à exécuter dans
Supabase s'il ne l'a pas encore été.

## Fix : contenu d'en-tête trop grand pour la colonne (ajouté)
Le drapeau (40px) + texte agrandi (20px) demandés précédemment dépassaient de la colonne fixe de
100px partagée avec le tableau des pièces — donnant une impression de désalignement (le contenu
débordait visuellement, même si la grille elle-même était correcte). Réduit à 28px (drapeau) /
11px (texte) : tient maintenant proprement dans la même largeur de colonne que les pièces
en dessous, aligné pays par pays.

## Page /stats branchée sur les vraies données + valeur de collection (ajouté)
La page utilisait encore entièrement des données d'exemple (jamais branchée depuis le début du
projet) — corrigé en même temps que la demande sur la valeur de la collection, puisque l'une ne
faisait pas sens sans l'autre :
- **Sets par valeur** et **commémoratives par pays** : vraies statistiques (possédé / recherché /
  %) calculées depuis Supabase, plus des données d'exemple
- **Valeur estimée de la collection** (nouveau) :
  - Valeur faciale (sets + commémoratives) : calcul instantané, aucune donnée externe (1c=0,01€ …
    2€ commémorative=2€)
  - Valeur de revente estimée des commémoratives : somme de la colonne `quotation`, déjà en base
    depuis l'import initial (mais figée à ce moment-là, pas encore automatiquement rafraîchie)
- Redirection vers `/login` si non connecté
- Lien de partage utilise maintenant le vrai pseudo de l'utilisateur (au lieu du texte générique
  "votre-pseudo")

**Prochaine étape (mise à jour automatique de la cotation)** : nécessite la création d'une clé API
Numista par l'utilisateur, puis un travail de correspondance pièce par pièce avec le catalogue
Numista, avant de pouvoir mettre en place le rafraîchissement automatique (Vercel Cron). Non fait
dans ce lot.

## Correspondance Numista (en cours)
- `supabase/add_numista_id.sql` : ajoute `numista_id` et `quotation_updated_at` à
  `commemorative_coins`
- `scripts/match_numista.py` : interroge l'API Numista pour chacune des 613 pièces
  commémoratives, écrit un rapport `numista_matches.csv` (5 candidats par pièce) à valider
  manuellement — n'écrit rien en base automatiquement. Prévoir un essai limité (`TEST_LIMIT = 10`)
  avant le traitement complet.

## Correspondances Numista importées (ajouté)
`supabase/import_numista_ids.sql` : 612 pièces sur 613 associées à leur identifiant Numista
(`numista_id`), validées manuellement par l'utilisateur à partir du rapport généré. Seule
l'Allemagne 2027 reste sans correspondance (pièce trop récente, pas encore au catalogue Numista).
À exécuter après `add_numista_id.sql`.

Prochaine étape : construire le job de rafraîchissement automatique (Vercel Cron) qui interroge
l'API Numista via ces identifiants pour mettre à jour `quotation` périodiquement.

## Rafraîchissement automatique des cotations (ajouté)

### Ce qui est en place
- `app/api/refresh-quotations/route.js` : traite un lot de 50 pièces par exécution (les plus
  anciennement mises à jour en priorité), interroge l'API Numista pour chacune, et met à jour
  `quotation` + `quotation_updated_at`. Concurrence de 10 requêtes en parallèle pour rester dans
  les limites de temps d'exécution Vercel.
- `vercel.json` : programme ce job **tous les jours à 3h du matin (UTC)**. Avec un lot de 50/jour,
  un cycle complet sur les 612 pièces prend environ 12-13 jours — proche de "toutes les 2
  semaines" comme demandé. (Augmenter `BATCH_SIZE` dans le fichier si ton plan Vercel autorise des
  fonctions plus longues que 10s.)

### ⚠️ Étape de calibration nécessaire avant d'activer pour de vrai
Je n'ai jamais pu appeler l'API Numista moi-même (domaine hors de mon accès réseau), donc la
fonction `extractQuotation()` qui extrait le prix de la réponse est une **best guess** basée sur
la structure habituelle de ce genre de catalogue — pas garantie exacte.

**Variables d'environnement à ajouter sur Vercel avant tout test :**
- `NUMISTA_API_KEY` — ta clé Numista
- `CRON_SECRET` — une chaîne aléatoire de ton choix (protège l'endpoint contre les appels publics)

**Test à faire une fois déployé**, en visitant dans le navigateur (remplace les valeurs) :
```
https://ton-site.vercel.app/api/refresh-quotations?dryRun=true&limit=3&secret=TON_CRON_SECRET
```
`dryRun=true` ne modifie rien en base — ça renvoie juste la réponse brute de Numista pour 3
pièces. Envoie-moi ce résultat JSON pour que j'ajuste `extractQuotation()` si besoin avant
d'activer le vrai fonctionnement automatique (cron + écriture en base).

## Automatisation Numista abandonnée — retour au manuel (ajouté)
En creusant la documentation officielle de tarification Numista (en.numista.com/api/pricing.php),
il s'avère que les données de prix ("Sales results retrieval") sont **exclusivement réservées au
Plan Payant** (0,01€/requête + 100€ d'activation + 100€/mois minimum) — le Plan Gratuit (2000
requêtes/mois) ne donne accès qu'au catalogue et à la collection utilisateur, jamais aux prix.
L'automatisation via Numista n'était donc pas possible, quelle que soit la configuration.

**Décision** : abandon de l'automatisation. `vercel.json` (cron quotidien) et
`app/api/refresh-quotations` (route Numista) ont été supprimés pour éviter les erreurs
silencieuses. Les cotations resteront rafraîchies **ponctuellement, à la demande** (ex: 1x/mois) —
il suffit de redemander à Claude de refaire l'import des cotations depuis monnaies-euros.com
(même méthode que l'import initial), sans code ni scraper à maintenir.

Les identifiants Numista déjà associés (`numista_id`, 612/613 pièces) restent en base — inutiles
pour les prix, mais pourraient servir plus tard (ex: lien "voir sur Numista" sur chaque pièce).

**Variables Vercel devenues inutiles** (peuvent être supprimées si tu veux nettoyer, sans urgence) :
`NUMISTA_API_KEY`, `CRON_SECRET`.

## Lien de contact pour suggérer une image (ajouté)
Ajouté sur la page d'accueil : un lien `mailto:` qui ouvre le client mail du visiteur, avec un
sujet pré-rempli ("Suggestion d'image - Suivi Pièces Euro"). Aucune base de données ni formulaire
— la personne envoie directement l'image en pièce jointe par email, à toi de décider ensuite si tu
l'utilises.

**Action à faire** : dans `app/page.jsx`, remplacer `TON-EMAIL@exemple.com` (présent 2 fois sur la
même ligne, dans le `href`) par ta vraie adresse une fois choisie.

## Fix : valeur faciale sets/commémoratives affichée fusionnée (ajouté)
Les deux valeurs étaient déjà calculées séparément en interne, mais affichées additionnées sur une
seule carte. Séparé en 3 cartes distinctes : valeur faciale des sets, valeur faciale des
commémoratives, valeur de revente estimée des commémoratives.

## Améliorations page /stats (ajouté)
- **Tableau "2€ commémoratives par pays" resserré** : même bug que rencontré ailleurs
  (`width: "100%"` étirait les colonnes) — retiré, colonnes numériques fixées à 90-100px, plus
  facile à lire.
- **Compteur explicite** : "Valeur faciale (X pièces × 2€)" affiché au-dessus du montant, sur la
  carte de valeur faciale des commémoratives.
- **Sets et commémoratives séparés visuellement** : deux sous-titres ("Sets Euro par pays" /
  "2€ commémoratives") avec un retour à la ligne entre les deux blocs de cartes, au lieu d'une
  seule rangée mélangée.

## Valeur "kit" des sets Euro, série par série (ajouté)
Nouvelle carte "Valeur 'kit' estimée (par série)" sur `/stats`, calculée série par série
(coin_series) plutôt que globalement par pays :
- Série complète (8 valeurs possédées) : 10€, ou **60€** pour les micro-états (Monaco, Vatican,
  Saint-Marin)
- Série incomplète : somme des pièces possédées, chacune à sa valeur faciale **+10%**
  (**+100%** pour les micro-états)
- L'Andorre est explicitement traitée comme un pays classique, pas un micro-état

Exemple vérifié (Belgique) : 1re série complète = 10€, 2e série incomplète (1€+2€ possédés) =
(1×1,10)+(2×1,10) = 3,30€, 3e série complète = 10€ → total 23,30€ pour ce pays.

## Reconnaissance de pièces par photo (ajouté)

### Pourquoi pas le dépôt EuroCoinRecognition
Le dépôt GitHub envisagé (Fraf48/EuroCoinRecognition) ne convenait pas : il classe uniquement la
**dénomination** (1c…2€) par taille et couleur via OpenCV. Il ne peut structurellement pas
distinguer deux 2€ commémoratives de pays différents (même taille, même métal, seul le motif
change) — or c'est exactement ce dont le site a besoin. C'est aussi du Python, incompatible avec
le déploiement Next.js/Vercel sans service séparé.

### Ce qui a été mis en place à la place
Reconnaissance via **Gemini** (`gemini-2.0-flash`, modèle de vision), qui lit réellement le motif
de la pièce.
- `supabase/add_coin_identification.sql` :
  - table `coin_identifications` (historique, réponse brute du modèle, confiance, statut)
  - vues `commemorative_seekers` / `piece_seekers` : qui cherche quelle pièce, **restreintes aux
    profils publics** (`is_public`) conformément au choix retenu — un profil privé n'apparaît jamais
- `app/api/identify-coin/route.js` : reçoit la photo, interroge Gemini, fait la correspondance en
  base, retourne la pièce identifiée + la liste des membres publics qui la cherchent
- `app/identify/page.jsx` : page d'upload (avec `capture="environment"` pour l'appareil photo sur
  mobile), affichage du résultat
- Lien "Identifier une pièce" ajouté au menu

### Gestion des cas incertains (statut `pending_review`)
Une photo part en évaluation humaine dans trois cas :
1. confiance du modèle < 0,75 (seuil `CONFIDENCE_THRESHOLD`, ajustable dans la route)
2. plusieurs pièces possibles en base pour ce pays/cette année (pas de correspondance unique)
3. échec technique (quota Gemini dépassé, panne, réponse illisible) — la demande est conservée
   plutôt que perdue

Ces entrées sont consultables dans la table `coin_identifications` (filtre
`status = 'pending_review'`) depuis l'éditeur Supabase.

### ⚠️ À faire avant utilisation
1. Exécuter `supabase/add_coin_identification.sql` dans Supabase
2. Créer une clé API Gemini sur https://aistudio.google.com/apikey (offre gratuite disponible)
3. Ajouter la variable d'environnement `GEMINI_API_KEY` sur Vercel (Settings → Environments,
   Production), puis redéployer

### Limites connues
- La photo elle-même n'est pas encore stockée (colonne `image_path` prévue mais non remplie) : il
  faudrait créer un bucket Supabase Storage pour que la relecture humaine puisse voir l'image. À
  ajouter si tu veux vraiment pouvoir arbitrer les cas incertains.
- Pas encore d'interface d'administration pour traiter la file `pending_review` — tout se fait
  via l'éditeur de table Supabase pour l'instant.
- La précision réelle du modèle sur des pièces usées/mal éclairées reste à évaluer sur tes propres
  photos ; le seuil de confiance est probablement à ajuster après quelques essais.

## Fix : reconnaissance photo — modèle Gemini arrêté (ajouté)
**Cause racine** : le code utilisait `gemini-2.0-flash`, que Google a définitivement arrêté le
1er juin 2026. Chaque appel renvoyait une erreur 404, attrapée par le bloc catch qui affichait
"Le service de reconnaissance n'a pas pu traiter l'image" — message trompeur, qui laissait croire
que Gemini avait analysé la photo sans la reconnaître, alors que l'image ne lui parvenait jamais.

**Corrections** :
- Modèle par défaut : `gemini-flash-latest` (alias qui suit automatiquement le modèle Flash
  courant). Google retirant ses modèles rapidement — `gemini-2.5-flash` a déjà une date de fin
  annoncée — l'alias évite d'avoir à modifier le code à chaque cycle.
- Modèle surchargeable via la variable d'environnement optionnelle `GEMINI_MODEL`, si tu veux
  figer une version précise (ex: `gemini-3-flash-preview`).
- Les erreurs techniques remontent maintenant leur détail réel : dans les logs Vercel
  (`console.error`), dans la colonne `ai_raw_response` en base, et dans un bloc dépliable
  "Détail technique" sur la page — plus besoin de deviner la cause d'un échec.

## Fix : pièce identifiée mais non retrouvée en base (ajouté)
**Cause** : certains pays ont émis plusieurs pièces commémoratives la même année sans faire
partie d'une édition commune (ex: Allemagne 2024 — Mecklembourg-Poméranie ET Constitution de
Francfort). Le code exigeait une correspondance unique pays+année et abandonnait dès qu'il y en
avait plusieurs, même avec une identification à 99% de confiance.

**Fix** : quand plusieurs pièces existent pour le pays/l'année, comparaison par mots-clés entre le
thème identifié par Gemini (`commemorative_topic`, déjà demandé dans le prompt) et le nom
français de chaque pièce candidate en base — accents ignorés. Le meilleur score l'emporte s'il est
net (pas d'égalité avec le deuxième candidat), sinon la photo repart en vérification manuelle
comme avant.

## Diagnostic enrichi pour les cas "pending_review" (ajouté)
Avant de deviner encore une cause, ajout d'un vrai diagnostic : chaque branche de la logique de
correspondance (pays introuvable, année sans set, plusieurs candidats sans score net, valeur
manquante, confiance sous le seuil...) remplit maintenant un objet `matchDebug` précis, renvoyé
dans la réponse (`debug`) et affiché en clair sur la page (bloc "Détail technique", ouvert par
défaut sur les cas incertains) — plus besoin de deviner à l'aveugle.

Note pour la suite : la confiance de Gemini (sa certitude sur ce qu'il voit) et la certitude de la
correspondance en base (a-t-on trouvé une seule pièce sans ambiguïté) sont deux choses distinctes
et intentionnellement séparées — une confiance à 98% de Gemini n'empêche pas une ambiguïté côté
base si plusieurs pièces du même pays/année ont des noms trop proches pour le score de mots-clés.
Le detail technique dira exactement laquelle des deux est en cause.

## Fix : correspondance par mots exacts échouait sur variantes linguistiques (ajouté)
Cause confirmée via le diagnostic ajouté précédemment : Gemini répond avec l'orthographe
allemande/internationale des noms propres ("Mecklenburg-Vorpommern"), alors que la base est en
français ("Mecklembourg-Poméranie") — la comparaison mot-à-mot exact donnait un score de 0 des
deux côtés, malgré 98% de confiance sur l'identification elle-même.

Remplacé par une comparaison de **préfixes** (6 premières lettres de chaque mot significatif)
plutôt que des mots entiers — suffisant pour les noms propres géographiques malgré les variantes
orthographiques entre langues ("meckle" reconnu commun aux deux), sans tomber dans la complexité
d'un vrai algorithme de distance d'édition.

## Tri chronologique des sets + correction dates 1999 (ajouté)

### Tri chronologique
`/sets` et `/sets/[username]` ont maintenant une liste déroulante "Trier par" :
- **Pays (alphabétique)** : comportement d'origine, inchangé
- **Année d'édition (chronologique)** : chaque **série** (pas chaque pays) est placée à sa propre
  année de sortie (`coin_series.start_year`, déjà en base) ; à année égale, ordre alphabétique des
  pays. Ça place naturellement la 2e série de la Belgique (2008) juste après la Slovénie (2007) et
  avant Chypre/Malte (2008) et la 3e série belge (2009) juste avant la Slovaquie (2009), comme
  demandé — sans changer la structure des données, juste l'ordre d'affichage.
- Tri recalculé côté client (`useMemo`), aucun rechargement réseau au changement.

### Correction des dates d'adoption (1999 vs 2002)
`supabase/fix_1999_adoption_dates.sql` : corrige `countries.first_year` et le `start_year` de la
toute première série (`sort_order = 0`) pour les 12 pays fondateurs (Allemagne, Autriche,
Belgique, Espagne, Finlande, France, Grèce, Irlande, Italie, Luxembourg, Pays-Bas, Portugal) à
1999 — certains n'affichaient que 2002 (date de mise en circulation physique des pièces) au lieu
de la date réelle d'adoption de l'euro. Corrige aussi le libellé affiché ("(2002-)" → "(1999-)")
uniquement là où c'était encore faux ; les libellés déjà corrects (ex: Belgique "1999-2007")
restent inchangés. Idempotent, sûr à ré-exécuter.

**À exécuter dans Supabase**, puis redéployer le code pour voir le tri chronologique.

## Mise à jour 2026-2027 des commémoratives (ajouté)
Pages monnaies-euros.com relues en novembre 2026 :
- **2025** : à jour (36 pièces), rien à ajouter.
- **2026** : 37 pièces (+9) — Belgique IGN, Croatie Vukovar, Irlande U2, Lettonie marché de Noël,
  Lituanie Kaunas, Portugal Gulbenkian, Saint-Marin François d'Assise, Vatican x2.
- **2027** : 12 pièces (+11), dont la **Bulgarie (2 pièces)** qui apparaît donc pour la première
  fois en colonne sur `/commemoratives`.
- `supabase/update_commemoratives_2026_2027.sql` : idempotent, rend les nouvelles pièces dans la
  première ligne générique libre de l'année (crée une ligne si besoin) ; affiche en fin de script
  le décompte par année (attendu : 36 / 37 / 12).
- `scripts/download_new_images.py` : télécharge les 20 images vers l'arborescence du repo
  euro-coin-images. Plusieurs pièces n'ont pas encore de visuel (image "à venir" générique) :
  remplacer le fichier plus tard + purge jsDelivr.
- Note : la Bulgarie n'a **aucune commémorative en 2026** sur la source. Sa pièce de 2€ de 2026
  est la pièce de circulation (Cavalier de Madara), à cocher sur `/sets` (ligne Bulgarie).

## Descriptions des pièces de set (ajouté)
- `supabase/add_piece_descriptions.sql` : colonne `pieces.description` (texte libre, optionnelle).
  **À exécuter AVANT de déployer le code** : les pages `/sets`, `/sets/[username]` et `/country`
  demandent maintenant cette colonne, elles échoueraient sans elle.
- Affichage : infobulle au survol (ordinateur) + fenêtre d'agrandissement du « + » (aussi sur mobile,
  où l'infobulle n'existe pas). `CoinCell` accepte `info.description` ; les commémoratives sont
  inchangées.
- `scripts/modele_descriptions_sets.csv` : modèle prérempli des 344 pièces (séparateur `;`, UTF-8 avec
  BOM pour Excel FR). Colonnes : `pays_slug;serie_numero;serie_libelle;valeur;description`.
  La clé de rattachement est pays + numéro de série + valeur (le libellé n'est qu'informatif).
- `scripts/descriptions_csv_to_sql.py` : CSV → `import_piece_descriptions.sql`. Accepte
  `valeur` = une valeur, plusieurs séparées par `|` (ex `1c|2c|5c`) ou `*` (les 8). Ignore les
  descriptions vides, signale pays/série/valeur inconnus et doublons.

## Descriptions importées + correctif du convertisseur (ajouté)
CSV reçu : 344 pièces décrites, 43 séries, aucune vide. Défaut trouvé et corrigé dans
`descriptions_csv_to_sql.py` : un saut de ligne à l'intérieur d'une description (Monaco 1 €) était
supprimé sans espace ("Rainier IIIet du Prince"). Le script lit maintenant le CSV fidèlement et
remplace tout saut de ligne / espace multiple par une espace simple. Les virgules finales sont
retirées avec un avertissement (3 cas, Allemagne 1c/2c/5c).

## Restructuration de la 2e série de la France (ajouté)
Annonce de la 3e partie de la 2e série (centimes 1c/2c/5c, visuel Victor Hugo) : les 3 lignes
France (1999-2021) / 2e série (2022-2023) / 2e série bis (2024-) deviennent 2 lignes :
(1999-2021) et **2e série (2022-)** = 10c/20c/50c nouveaux visuels, 1€/2€ inchangés, 1c/2c/5c visuel
Victor Hugo + nouvelle description.
- `supabase/preview_restructure_france.sql` : lecture seule, nombre de membres ayant coché chaque
  pièce de la France (à lancer avant).
- `supabase/restructure_france_series2.sql` : bloc unique avec garde-fous (abandon sans rien modifier
  si la structure n'est pas celle attendue). Coches : anciens centimes (visuel identique à la série 1)
  reportés sur la série 1 ; 10c/20c/50c/1€/2€ de l'ex-série 3 reportés sur la série 2.
- Image : `cents-hugo.webp` à déposer dans `sets/france/serie-2/` du repo euro-coin-images (une seule
  image partagée par les 3 pièces 1c/2c/5c ; à scinder plus tard si les visuels diffèrent).
- Description des centimes : texte proposé modifiable en tête du script (variable `v_desc_cents`).
- `descriptions_csv_to_sql.py` : la France compte désormais 2 séries ; CSV modèle mis à jour.

## Correctif France série 2 : dossier d'image + descriptions (ajouté)
Cause : à la migration des images, les centimes des 3 séries françaises partageaient la même URL
source ; `update ... where image_url = <ancienne URL>` les a tous rattachés au dossier `serie-1`.
Le script de restructuration gardait le dossier d'origine → `serie-1/cents-hugo.webp`.
`supabase/fix_france_series2_hugo.sql` pointe les 3 centimes vers `sets/france/serie-2/cents-hugo.webp`
et met à jour les descriptions (centimes Victor Hugo ; 10c/20c/50c « Frappé à partir de 2024 »).

## Administration du site — lot 1 (ajouté)
**Ordre de mise en service** : (1) exécuter `supabase/add_admin.sql` ; (2) ajouter
`https://<site>/reset-password` aux *Redirect URLs* de Supabase (Authentication → URL Configuration) ;
(3) déployer ; (4) variable optionnelle `IDENTIFY_DAILY_LIMIT` (défaut 10 identifications / 24 h).

- **Droits** : table `admins` (identifiant du compte, pas le pseudo), sans aucune policy → inaccessible
  depuis le navigateur. Vérifiés côté serveur à chaque requête (`lib/adminServer.js`). Le compte
  « phile » est promu par le SQL.
- **`/admin`** : Membres (pseudo, email, inscription, dernière connexion, progression, identifications
  24 h ; renommer, masquer, suspendre, lien de mot de passe, supprimer avec confirmation par saisie du
  pseudo), Signalements, Statistiques, Journal, Administrateurs.
- **Garde-fous serveur** : aucune action destructive sur un admin ; impossible de retirer le dernier
  admin ; pseudo validé (`^[a-z0-9_-]{3,30}$`).
- **Profil masqué** (`profiles.moderation_hidden`) : pseudo + collection invisibles au public et absents
  des listes « qui cherche cette pièce ». Les membres ne peuvent pas lever eux-mêmes ce masquage
  (privilèges de colonnes restreints). Un profil masqué/privé apparaît comme « introuvable ».
- **Signalements** : lien « Signaler ce profil » sur `/sets/[pseudo]` et `/commemoratives/[pseudo]`
  (connexion requise, un signalement ouvert par couple).
- **Limite d'identifications** photo par membre (admins exemptés).
- **`/reset-password`** : choix d'un nouveau mot de passe depuis le lien généré par l'admin.
- Vérifications faites : compilation complète (16 pages) + 31 tests de logique sur base factice.
  NON testé : base Supabase réelle, rendu navigateur.
- Reste à faire (lot 2) : file de relecture des photos (nécessite le stockage des photos).
