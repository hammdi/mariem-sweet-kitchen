import { useEffect, useState } from 'react';
import api from '../../services/api';
import { CatalogItem } from './catalog';

/** Catalogue public (sans connexion). */
export function useCatalog(params: { search?: string; category?: string } = {}) {
  const [items, setItems] = useState<CatalogItem[] | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [showPrices, setShowPrices] = useState(true);
  const [defaultLeadTimeHours, setDefaultLead] = useState<number | null>(null);
  const { search = '', category = '' } = params;

  useEffect(() => {
    let alive = true;
    const t = setTimeout(
      () => {
        api
          .get('/catalog', {
            params: { search: search || undefined, category: category || undefined },
          })
          .then((res) => {
            if (!alive) return;
            setItems(res.data.data?.items || []);
            setShowPrices(res.data.data?.showPrices !== false);
            setDefaultLead(res.data.data?.defaultLeadTimeHours ?? null);
            if (!category && !search) setCategories(res.data.data?.categories || []);
          })
          .catch(() => alive && setItems([]));
      },
      search ? 250 : 0
    );
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [search, category]);

  // ouverture directe d'un catalogue filtré (ex. /catalogue?categorie=gateau) :
  // la liste complète des catégories vient d'une requête sans filtre
  const needCategories = (!!category || !!search) && categories.length === 0;
  useEffect(() => {
    if (!needCategories) return;
    let alive = true;
    api
      .get('/catalog')
      .then((res) => alive && setCategories(res.data.data?.categories || []))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [needCategories]);

  return { items, categories, showPrices, defaultLeadTimeHours };
}
