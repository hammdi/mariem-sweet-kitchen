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
  story: string;
  heroImage: string;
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
  story: '',
  heroImage: '',
};

let cache: Promise<{ profile: BusinessProfile; contactForm: boolean }> | null = null;

const loadAll = (force = false) => {
  if (!cache || force) {
    cache = api
      .get('/business')
      .then((r) => ({
        profile: { ...DEFAULT_PROFILE, ...(r.data.data?.profile || {}) },
        contactForm: r.data.data?.contactForm === true,
      }))
      .catch(() => ({ profile: DEFAULT_PROFILE, contactForm: false }));
  }
  return cache;
};

export const loadBusiness = (force = false) => loadAll(force).then((r) => r.profile);

/** Le formulaire de contact du site transmet-il les messages (Telegram configuré) ? */
export function useContactForm() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    loadAll().then((r) => alive && setEnabled(r.contactForm));
    return () => {
      alive = false;
    };
  }, []);
  return enabled;
}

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
