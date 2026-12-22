import type { NavRoute } from '../components/SidebarLayout.tsx';

export interface RouteSeoConfig {
  title: string;
  description: string;
  robots: string;
  indexable: boolean;
}

export const ROUTE_SEO: Record<NavRoute, RouteSeoConfig> = {
  subscriptions: {
    title: 'Sunu Poids Mystique — Souscription Personnelle & Couple',
    description:
      'Déposez une demande personnelle ou de couple selon la méthode Abjad maghrébine de Seydina Fall. Transcription arabe vérifiée et résultats confidentiels.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    indexable: true,
  },
  tracking: {
    title: 'Suivi confidentiel — Sunu Poids Mystique',
    description:
      'Consultez l’état et les résultats validés de votre dossier Sunu Poids Mystique grâce à votre identifiant unique et votre code secret.',
    robots: 'noindex, nofollow',
    indexable: false,
  },
  dashboard: {
    title: 'Tableau de bord — Sunu Poids Mystique',
    description:
      'Vue d’ensemble de la méthode Abjad maghrébine : exemples vérifiés, répartition des quatre éléments et accès rapide aux analyses.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    indexable: true,
  },
  'new-analysis': {
    title: 'Calculateur Abjad Maghrébin — Sunu Poids Mystique',
    description:
      'Calculez instantanément le poids mystique d’un prénom ou mot arabe avec décomposition lettre par lettre, reste modulo 4 et comparateur de graphies.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    indexable: true,
  },
  history: {
    title: 'Exemples & Analyses — Sunu Poids Mystique',
    description:
      'Consultez les analyses de référence vérifiées en Abjad maghrébin (Nour, Bab, Ali, Kitab, Shams = 1 340) et leurs fiches détaillées.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    indexable: true,
  },
  abjad: {
    title: 'Alphabet Abjad Maghrébin (28 lettres) — Sunu Poids Mystique',
    description:
      'Tableau officiel des 28 lettres arabes selon la numérotation Abjad maghrébine et comparatif direct avec l’ordre machriqi.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    indexable: true,
  },
  elements: {
    title: 'Les Quatre Éléments — Sunu Poids Mystique',
    description:
      'Correspondances traditionnelles des restes 0 à 3 : Terre (Marron/Noir), Feu (Rouge), Air (Jaune/Ciel/Bleu) et Eau (Blanc/Vert).',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    indexable: true,
  },
  compatibility: {
    title: 'Compatibilité des Couples — Sunu Poids Mystique',
    description:
      'Grille officielle de compatibilité entre les quatre éléments selon Seydina Fall, incluant Feu + Feu en vigilance et Feu + Eau non compatible.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    indexable: true,
  },
  library: {
    title: 'Bibliothèque & Enseignements — Sunu Poids Mystique',
    description:
      'Articles de référence sur le calcul Abjad maghrébin, la translittération arabe, les quatre éléments et les règles de normalisation.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    indexable: true,
  },
  documents: {
    title: 'Documents & Rapports A4 — Sunu Poids Mystique',
    description:
      'Générez et imprimez vos rapports A4 officiels Sunu Poids Mystique avec décomposition Abjad et correspondances traditionnelles.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    indexable: true,
  },
  admin: {
    title: 'Espace privé Seydina Fall — Sunu Poids Mystique',
    description:
      'Interface d’administration confidentielle réservée à Seydina Fall pour la validation des dossiers, transcriptions et règles.',
    robots: 'noindex, nofollow',
    indexable: false,
  },
};

const VALID_ROUTES = new Set<NavRoute>(Object.keys(ROUTE_SEO) as NavRoute[]);

export function getInitialRouteFromUrl(): NavRoute {
  if (typeof window === 'undefined') return 'subscriptions';
  const param = new URLSearchParams(window.location.search).get('page') as NavRoute | null;
  if (param && VALID_ROUTES.has(param)) {
    return param;
  }
  return 'subscriptions';
}

function setMetaContent(selector: string, content: string, attrName: string, attrVal: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrVal);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLinkHref(rel: string, href: string) {
  let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function applyRouteSeo(route: NavRoute) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const config = ROUTE_SEO[route] || ROUTE_SEO.subscriptions;

  document.title = config.title;
  setMetaContent('meta[name="description"]', config.description, 'name', 'description');
  setMetaContent('meta[name="robots"]', config.robots, 'name', 'robots');
  setMetaContent('meta[property="og:title"]', config.title, 'property', 'og:title');
  setMetaContent('meta[property="og:description"]', config.description, 'property', 'og:description');
  setMetaContent('meta[name="twitter:title"]', config.title, 'name', 'twitter:title');
  setMetaContent('meta[name="twitter:description"]', config.description, 'name', 'twitter:description');

  const origin = window.location.origin;
  const canonicalUrl =
    route === 'subscriptions'
      ? `${origin}/`
      : `${origin}/?page=${encodeURIComponent(route)}`;

  setLinkHref('canonical', canonicalUrl);
  setMetaContent('meta[property="og:url"]', canonicalUrl, 'property', 'og:url');
  setMetaContent('meta[property="og:image"]', `${origin}/og-image.png`, 'property', 'og:image');
  setMetaContent('meta[name="twitter:image"]', `${origin}/og-image.png`, 'name', 'twitter:image');

  // Update URL cleanly without polluting history stack on internal switches
  const desiredSearch = route === 'subscriptions' ? '' : `?page=${encodeURIComponent(route)}`;
  if (window.location.search !== desiredSearch) {
    const newUrl = `${window.location.pathname}${desiredSearch}${window.location.hash}`;
    window.history.replaceState(null, '', newUrl);
  }
}
