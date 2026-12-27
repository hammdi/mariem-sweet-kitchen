import { useEffect } from 'react';

/**
 * Titre et balises de la page pendant la navigation dans l'application.
 * Le serveur envoie déjà ces balises au premier chargement (moteurs de
 * recherche, réseaux sociaux) ; ici on les garde à jour d'une page à l'autre.
 */
export function useSeo(opts: {
  title: string;
  description?: string;
  canonicalPath?: string | null; // null : pas d'adresse canonique (page privée / 404)
  noindex?: boolean;
  image?: string;
}) {
  const { title, description, canonicalPath, noindex, image } = opts;
  useEffect(() => {
    document.title = title;
    const setMeta = (attr: 'name' | 'property', key: string, content?: string) => {
      let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
      if (!content) {
        el?.remove();
        return;
      }
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };
    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    if (image) setMeta('property', 'og:image', new URL(image, window.location.origin).href);
    setMeta('name', 'robots', noindex ? 'noindex,nofollow' : 'index,follow');
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonicalPath === null || canonicalPath === undefined) {
      link?.remove();
    } else {
      const href = new URL(canonicalPath, window.location.origin).href;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = href;
      setMeta('property', 'og:url', href);
    }
  }, [title, description, canonicalPath, noindex, image]);
}
