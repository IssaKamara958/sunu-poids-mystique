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
    title: 'Tableau de bord interne — Sunu Poids Mystique',
    description: 'Espace interne réservé au super administrateur Seydina Fall.',
    robots: 'noindex, nofollow',
    indexable: false,
  },
  'new-analysis': {
    title: 'Calculateur Abjad interne — Sunu Poids Mystique',
    description: 'Espace de calcul réservé au super administrateur Seydina Fall.',
    robots: 'noindex, nofollow',
    indexable: false,
  },
  history: {
    title: 'Historique interne — Sunu Poids Mystique',
    description: 'Historique réservé au super administrateur Seydina Fall.',
    robots: 'noindex, nofollow',
    indexable: false,
  },
  abjad: {
    title: 'Alphabet Abjad interne — Sunu Poids Mystique',
    description: 'Référentiel interne réservé au super administrateur Seydina Fall.',
    robots: 'noindex, nofollow',
    indexable: false,
  },
  elements: {
    title: 'Quatre éléments interne — Sunu Poids Mystique',
    description: 'Correspondances internes réservées au super administrateur Seydina Fall.',
    robots: 'noindex, nofollow',
    indexable: false,
  },
  compatibility: {
    title: 'Compatibilité interne — Sunu Poids Mystique',
    description: 'Grille de compatibilité réservée au super administrateur Seydina Fall.',
    robots: 'noindex, nofollow',
    indexable: false,
  },
  library: {
    title: 'Bibliothèque interne — Sunu Poids Mystique',
    description: 'Bibliothèque interne réservée au super administrateur Seydina Fall.',
    robots: 'noindex, nofollow',
    indexable: false,
  },
  documents: {
    title: 'Documents A4 interne — Sunu Poids Mystique',
    description: 'Rapports A4 réservés au super administrateur Seydina Fall.',
    robots: 'noindex, nofollow',
    indexable: false,
  },
  admin: {
    title: 'Connexion super admin — Sunu Poids Mystique',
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
