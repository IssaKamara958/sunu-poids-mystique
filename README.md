<div align="center">

<img src="public/og-image.png" alt="Sunu Poids Mystique — Méthode Abjad Maghrébine" width="760" />

# Sunu Poids Mystique

**Connais ton poids, connais ta force.**

Plateforme web et PWA dédiée à la méthode traditionnelle **Abjad maghrébine** enseignée par **Seydina Fall** *(Casamance, Sénégal — interventions directes à Dakar, Thiès, Touba, Diourbel, Mbour, Tivaouane, Linguère, Saint-Louis, Kaolack, Ziguinchor)* : souscriptions personnelles et de couple avec résultat immédiat (accès gratuit 24h, renouvellement Wave 500 FCFA au `+221 76 464 64 97`), correspondances des quatre éléments, grille de compatibilité symétrique, suivi confidentiel par code secret et administration privée entièrement éditable.

![React](https://img.shields.io/badge/React-19-073521?style=flat-square&logo=react&logoColor=F8F5EE)
![TypeScript](https://img.shields.io/badge/TypeScript-7-073521?style=flat-square&logo=typescript&logoColor=F8F5EE)
![Vite](https://img.shields.io/badge/Vite-8-073521?style=flat-square&logo=vite&logoColor=C9A23F)
![PWA](https://img.shields.io/badge/PWA-Installable-C9A23F?style=flat-square&labelColor=073521)
![API](https://img.shields.io/badge/API-Express_v2.1.0-073521?style=flat-square)
![Tests](https://img.shields.io/badge/Tests-Abjad_%26_Compatibilit%C3%A9-166534?style=flat-square)

</div>

---

## Sommaire

1. [Fonctionnalités principales](#fonctionnalités-principales)
2. [Règles métier : Abjad maghrébin, 4 éléments & compatibilité](#règles-métier)
3. [Architecture & arborescence](#architecture--arborescence)
4. [Installation et démarrage rapide](#installation-et-démarrage-rapide)
5. [Variables d'environnement](#variables-denvironnement)
6. [Commandes disponibles](#commandes-disponibles)
7. [API REST (`/api/v1`)](#api-rest-apiv1)
8. [Sécurité, confidentialité & audit Git](#sécurité-confidentialité--audit-git)
9. [SEO & PWA](#seo--pwa)
10. [Stratégie Git recommandée](#stratégie-git-recommandée)

---

## Fonctionnalités principales

### Espace public & visiteurs
- **Souscription personnelle et en couple** : deux cartes interactives sur la page d'accueil guidant l'utilisateur en plusieurs étapes (saisie, vérification, consentement, confirmation). Génère un identifiant unique (`DOS-2026-XXXXXX`) et un **code secret affiché une seule fois**.
- **Suivi confidentiel de dossier** (`/?page=tracking`) : consultation protégée par couple *(numéro de dossier + code secret)*, barre de progression, résultats strictement masqués avant validation par Seydina Fall, rapport A4 imprimable et dépôt de demandes de confidentialité (`ACCES`, `RECTIFICATION`, `SUPPRESSION`).
- **Calculateur Abjad maghrébin & comparateur** (`/?page=new-analysis`) : proposition de transcription arabe, clavier arabe 28 lettres intégré, règles de normalisation configurables et transparentes, comparaison multi-graphies côte à côte.
- **Alphabet Abjad maghrébin** (`/?page=abjad`) : référentiel officiel des 28 lettres avec mise en évidence des valeurs spécifiques au Maghreb et comparaison directe avec l'ordre machriqi.
- **Quatre éléments** (`/?page=elements`) : correspondances traditionnelles (reste, jour, couleurs, zikr, aumône communiquée).
- **Grille de compatibilité des couples** (`/?page=compatibility`) : référentiel public versionné (`compat-v1`), sans aucune donnée personnelle exposée.
- **Bibliothèque & Rapports A4** (`/?page=library`, `/?page=documents`) : enseignements publiés et mise en page prête pour impression PDF A4.
- **Double thème** : *Heritage Light* (ivoire, émeraude `#073521`, or antique `#C9A23F`) et *Neural Dark*.

### Espace privé — Seydina Fall (`/?page=admin`)
- Accès exclusif protégé par authentification serveur (`scrypt` + `timingSafeEqual` + jeton Bearer **uniquement en mémoire vive**, expiration après 20 minutes d'inactivité).
- Aucun mot de passe codé en dur : prise de contrôle unique via le formulaire de première configuration ou via la variable d'environnement `ADMIN_PASSCODE`.
- Gestion complète des dossiers : recherche/filtres, correction et validation explicite de la transcription arabe, calcul serveur du poids mystique et de la compatibilité, gestion des 9 statuts de workflow, notes privées et suppression.
- **Brouillons WhatsApp & e-mail manuels** : génère des liens préremplis `https://wa.me/...` et `mailto:` (sans jamais simuler d'envoi automatique).
- Gestion des demandes de confidentialité, des règles de compatibilité, des tests automatisés, du journal d'audit et des sauvegardes/restaurations JSON (l'empreinte du mot de passe administrateur est exclue des exports).

---

## Règles métier

### Moteur Abjad maghrébin (`maghrebi-v1`)
Le poids mystique (**PM**) est la somme des valeurs numériques des lettres arabes composant le prénom ou mot selon le classement maghrébin (`ش = 1 000`, `ض = 90`, `ص = 60`, `غ = 900`, `ظ = 800`, etc.).

> **Point de vérification majeur** : **شمس** (*Shams*) vaut **`1 340`** (`1 000 + 40 + 300`), et non `1 350`.  
> Division euclidienne : `1 340 = 4 × 335 + 0` → Reste **0** (**Terre**).

| Reste (`PM mod 4`) | Élément | Jour associé | Couleurs officielles |
| :---: | :--- | :--- | :--- |
| **0** | **Terre** | Samedi | **Marron / Noir** |
| **1** | **Feu** | Mardi | **Rouge** |
| **2** | **Air** | Mercredi | **Jaune / Ciel / Bleu** |
| **3** | **Eau** | Lundi | **Blanc / Vert** |

### Moteur de compatibilité symétrique (`compat-v1`)
Centralisé côté serveur (`shared/compatibilityEngine.ts`), indépendant du sexe présumé (*le sexe n'est jamais déduit du prénom*).

| Combinaison | Statut | Remarque |
| :--- | :--- | :--- |
| Terre + Eau | **Compatible** | Traditionnellement plus avantageux lorsque l'homme est Terre (si renseigné) |
| Terre + Feu · Terre + Air · Terre + Terre | **Compatible** | Association stable / équilibrée |
| Eau + Air · Eau + Eau · Air + Air | **Compatible** | Association fluide / complémentaire |
| **Feu + Feu** | **Compatible avec vigilance** | **Catégorie prioritaire** (impossible à rétrograder en simple *Compatible*) |
| **Feu + Eau** | **Non compatible** | Symétrique (`Feu + Eau` = `Eau + Feu`) |
| Feu + Air | **Non configuré** | En attente de précision traditionnelle validée |

---

## Architecture & arborescence

Cette application tourne en **full-stack TypeScript** sur un seul serveur Node.js (Express + middleware Vite en dev / fichiers statiques en prod) avec persistance atomique JSON (`data/store.json`).

```text
.
├── public/                     # Icônes PWA, favicon, og-image.png, robots.txt, sitemap.xml
│   └── assets/aistudio/        # Logo officiel (poid-mystiq-seydina_044ba3cb.jpeg)
├── shared/                     # Code pur partagé client/serveur
│   ├── abjadEngine.ts          # Moteur Abjad maghrébin 28 lettres + normalisation tracée
│   ├── abjadEngine.test.ts     # Tests unitaires Abjad & compatibilité
│   ├── compatibilityEngine.ts  # Règles symétriques versionnées + garde-fou Feu+Feu
│   ├── seedData.ts             # Données de référence (aucune donnée client fictive)
│   └── types.ts                # Contrats TypeScript partagés (schéma v2.0.0)
├── src/                        # Interface React 19 + Tailwind CSS v4
│   ├── components/             # SidebarLayout, ElementIcon, PWAInstallButton
│   ├── hooks/                  # usePWAInstall (installabilité + mode hors ligne)
│   ├── pages/                  # Subscriptions, Tracking, Dashboard, NewAnalysis, History,
│   │                           # Abjad, Elements, CompatibilityGrid, Library, Documents, Admin
│   ├── services/api.ts         # Client REST typé (Bearer token admin en mémoire)
│   └── utils/                  # format.ts, dossierLabels.ts, seo.ts
├── data/                       # [IGNORÉ PAR GIT] Base JSON atomique (créée au démarrage)
├── server.ts                   # Serveur Express, auth scrypt, rate-limit, SEO dynamique, API v1
├── index.html                  # Métadonnées SEO, OpenGraph, Twitter Cards, Schema.org JSON-LD
├── vite.config.ts              # Vite 8, Tailwind v4, vite-plugin-pwa (import.meta.dirname)
├── .env.example                # Modèle de variables d'environnement (sans secret)
└── .gitignore                  # Protection contre l'envoi de secrets, données et builds
```

> **Note d'évolution** : l'architecture cible long terme (Django REST Framework, Neon PostgreSQL, Cloudflare Pages & R2) peut remplacer la couche `server.ts` / `data/store.json` de manière indépendante tout en conservant intact le moteur `shared/`.

---

## Installation et démarrage rapide

**Prérequis** : Node.js `>= 20` (testé sur Node `v22`).

```bash
# 1. Installer les dépendances
npm install

# 2. Copier le modèle d'environnement
cp .env.example .env

# 3. Lancer la suite de tests Abjad & compatibilité
npm test

# 4. Démarrer le serveur full-stack (http://localhost:3000)
npm run dev
```

Au premier lancement :
- Le fichier local `data/store.json` (ignoré par Git) est créé automatiquement au schéma `2.0.0` avec uniquement les référentiels publics (`maghrebi-v1`, `compat-v1`, 4 éléments, articles pédagogiques) et **aucune donnée client fictive**.
- Ouvrez `/?page=admin` (**Espace Seydina**) pour définir votre mot de passe administrateur (une seule fois), ou configurez `ADMIN_PASSCODE` dans votre environnement serveur.

---

## Variables d'environnement

Définies dans `.env.example` (ne jamais commiter de fichier `.env` réel) :

| Variable | Obligatoire | Description |
| :--- | :---: | :--- |
| `ADMIN_PASSCODE` | Recommandé en prod | Mot de passe administrateur de Seydina Fall (`fallfatima001@gmail.com`). Si vide au premier démarrage, le formulaire de création initiale s'affiche dans *Espace Seydina*. |
| `APP_URL` | Recommandé en prod | URL publique canonique (ex. `https://votre-domaine.com`), utilisée pour `robots.txt`, `sitemap.xml`, `og:url`, `og:image` et `<link rel="canonical">`. |
| `PORT` | Non | Port d'écoute du serveur Express (défaut : `3000`). |
| `GEMINI_API_KEY` | Non | Présent dans l'environnement d'hébergement ; non requis par le moteur déterministe Abjad / compatibilité. |

---

## Commandes disponibles

| Commande | Action |
| :--- | :--- |
| `npm run dev` | Démarre Express + Vite en mode développement sur le port `3000` |
| `npm run build` | Compile l'application React + génère le Service Worker PWA (`dist/`) |
| `npm start` | Démarre le serveur en mode production (`node server.ts`) |
| `npm test` | Exécute les tests unitaires Abjad maghrébin & compatibilité |
| `npm run lint` | Vérifie les types TypeScript (`tsc --noEmit`) |
| `npm run clean` | Supprime les dossiers générés (`dist/`, `server.js`) |

---

## API REST (`/api/v1`)

### Routes publiques
| Méthode | Endpoint | Rôle |
| :--- | :--- | :--- |
| `GET` | `/health` | État de l'API (`version: "2.0.0"`) |
| `POST` | `/calculate` | Calcul Abjad maghrébin avec trace de normalisation |
| `POST` | `/transcriptions/propose` | Proposition de transcription arabe (lexique / phonétique) |
| `GET` | `/abjad` · `/elements` · `/knowledge` | Référentiels publics (articles publiés uniquement sans auth) |
| `GET` | `/compatibility/rules` | Grille publique des règles de compatibilité (`compat-v1`) |
| `POST` | `/subscriptions` | Création d'une souscription personnelle ou couple (retourne `accessCode` une seule fois) |
| `POST` | `/subscriptions/lookup` | Suivi confidentiel par `dossierId` + `accessCode` (résultats masqués avant validation) |
| `POST` | `/subscriptions/privacy-request` | Demande `ACCES`, `RECTIFICATION` ou `SUPPRESSION` |
| `GET` | `/tests` | Exécute et retourne les résultats des tests Abjad & compatibilité |

### Routes privées (en-tête `Authorization: Bearer <token>` requis)
- **Authentification** : `GET /admin/auth/status`, `POST /admin/auth/claim`, `POST /admin/auth/login`, `POST /admin/auth/logout`, `POST /admin/auth/change-password`.
- **Dossiers** : `GET /admin/dashboard`, `GET /admin/dossiers`, `PUT /admin/dossiers/:id/transcription`, `POST /admin/dossiers/:id/calculate`, `PUT /admin/dossiers/:id/status`, `POST /admin/dossiers/:id/whatsapp-draft`, `DELETE /admin/dossiers/:id`.
- **Gouvernance** : `GET/PUT /admin/compatibility`, `GET/PUT /admin/privacy-requests`, `GET /audit`, `PUT /abjad/letters/:letter`, `POST /abjad/versions/:version/restore`, `PUT /elements/:code`, `POST/PATCH/DELETE /analyses`, `POST/PUT /knowledge`, `GET /export/backup`, `POST /export/restore`.

---

## Sécurité, confidentialité & audit Git

### Mesures intégrées dans l'application
- **Zéro secret côté client** : aucun mot de passe, clé API ou jeton n'est présent dans `src/`.
- **Hachage fort & comparaison constante** : mots de passe admin et codes secrets de suivi hachés avec `crypto.scryptSync` (sel aléatoire 16 octets) et vérifiés via `crypto.timingSafeEqual`.
- **Sessions en mémoire uniquement** : le jeton admin Bearer n'est jamais enregistré dans `localStorage` ni `sessionStorage` et expire après 20 minutes d'inactivité.
- **Protection des endpoints** : toute route privilégiée exige `requireAdmin` (les anciens en-têtes `x-spm-role` simulés sont rejetés en `401`).
- **Anti-force brute** : limitation de débit en mémoire sur la connexion admin (`5 / 15 min`) et la consultation de dossier (`8 / 15 min`).
- **Exports assainis** : `GET /api/v1/export/backup` exclut systématiquement `adminAuth.passwordHash`.

### Contrôle avant chaque `git push`
Le `.gitignore` bloque automatiquement :
- `data/` (base locale `data/store.json` pouvant contenir des dossiers clients réels) ;
- `.env` et `.env.*` (seul `.env.example` est versionné) ;
- `dist/`, `dev-dist/`, `node_modules/`, caches et fichiers journaux ;
- clés privées, certificats (`*.pem`, `*.key`, `*.p12`, etc.) et exports `*backup*.json` ;
- `.aistudio/` et les notes brutes importées (`public/assets/aistudio/Paste_*`).

Vérification rapide avant envoi :
```bash
git status
git diff --cached --stat
```

> **Conseil** : supprimez `public/assets/aistudio/Paste_December_22__2026_-_1_35AM_96735e55` avant la mise en production si vous ne souhaitez pas qu'il soit copié dans `dist/` par Vite (il est déjà exclu de Git par `.gitignore` et ne contient aucun secret, mais il n'est pas utilisé par l'application).

---

## SEO & PWA

- **SEO** : balises `<title>`, `<meta name="description">`, mots-clés, géolocalisation (`SN-KD` / Casamance), **OpenGraph** et **Twitter Cards** (`public/og-image.png`, `1200×630`), données structurées **Schema.org JSON-LD** (`WebApplication` + `FAQPage`), endpoints dynamiques `/robots.txt` et `/sitemap.xml`, URLs canoniques et `noindex, nofollow` automatique sur les pages privées (`tracking`, `admin`).
- **PWA** : manifeste complet (`id`, `name`, `short_name` ≤ 12 caractères, `display: standalone`), icônes `192×192`, `512×512`, `maskable` et `apple-touch-icon.png`, bouton d'installation intégré, indicateur hors ligne et précache de production généré par `vite-plugin-pwa`.

---

## Stratégie Git recommandée

```bash
git init
git branch -M main
git add .
git commit -m "feat: initialize Sunu Poids Mystique v2 (Abjad, compatibilité, admin privé, SEO, PWA)"
git remote add origin https://github.com/VOTRE_COMPTE/sunu-poids-mystique.git
git push -u origin main

git switch -c develop
git push -u origin develop
```

Branches : `main` (production stable), `develop` (intégration), `feature/*`, `fix/*`, `release/*`.

---

<p align="center">
  <em>Méthode traditionnelle enseignée par Seydina Fall — Casamance, Sénégal (+221 76 464 64 97).</em><br />
  <sub>Avertissement : les résultats et correspondances relèvent de la tradition culturelle et spirituelle et ne constituent ni des vérités scientifiques ni des obligations religieuses universelles.</sub>
</p>
