import { useEffect, useState } from 'react';
import api from '../services/api';

/**
 * Fiche publique du commerce (nom, contacts, réseaux sociaux), saisie dans
 * Paramètres → Commerce. Un champ vide n'est pas affiché : rien d'inventé.
 */
export interface BusinessProfile {
  name: string;
  tagline: string;
  description: string;
  phone: string;
  whatsapp: string;
  email: string;
  serviceArea: string;
  address: string;
  openingHours: string;
  facebookUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
}

export const DEFAULT_PROFILE: BusinessProfile = {
  name: "Mariem's Sweet Kitchen",
  tagline: '',
  description: '',
  phone: '',
  whatsapp: '',
  email: '',
  serviceArea: '',
  address: '',
  openingHours: '',
  facebookUrl: '',
  instagramUrl: '',
  tiktokUrl: '',
};

let cache: Promise<BusinessProfile> | null = null;

export const loadBusiness = (force = false) => {
  if (!cache || force) {
    cache = api
      .get('/business')
      .then((r) => ({ ...DEFAULT_PROFILE, ...(r.data.data?.profile || {}) }))
      .catch(() => DEFAULT_PROFILE);
  }
  return cache;
};

export function useBusiness() {
  const [profile, setProfile] = useState<BusinessProfile>(DEFAULT_PROFILE);
  useEffect(() => {
    let alive = true;
    loadBusiness().then((p) => alive && setProfile(p));
    return () => {
      alive = false;
    };
  }, []);
  return profile;
}
