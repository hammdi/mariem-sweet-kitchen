import mongoose, { Document, Schema } from 'mongoose';

/**
 * IDENTITÉ PUBLIQUE DU COMMERCE (une seule fiche), modifiable dans l'admin.
 * Sert au site client (pied de page, boutons WhatsApp / appel), aux moteurs de
 * recherche (données structurées) et aux partages sur les réseaux sociaux.
 * Un champ vide n'est jamais affiché ni annoncé : rien n'est inventé.
 */
export interface IBusinessProfile extends Document {
  key: 'main';
  name: string;
  tagline: string;
  description: string;
  phone: string;
  whatsapp: string;
  email: string;
  serviceArea: string; // zone desservie (ville, quartier…) — seulement si confirmée
  address: string;
  openingHours: string;
  facebookUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  story: string; // « Notre histoire » : texte écrit par l'atelier (vide = rien d'inventé)
  heroImage: string; // photo d'accueil : /api/files/<id> (envoyée depuis l'admin)
  updatedAt: Date;
}

export const DEFAULT_BUSINESS_NAME = "Mariem's Sweet Kitchen";

const str = (max: number) => ({ type: String, trim: true, maxlength: max, default: '' });

const businessProfileSchema = new Schema<IBusinessProfile>(
  {
    key: { type: String, enum: ['main'], default: 'main', unique: true },
    name: { ...str(80), default: DEFAULT_BUSINESS_NAME },
    tagline: str(120),
    description: str(500),
    phone: str(30),
    whatsapp: str(30),
    email: str(120),
    serviceArea: str(120),
    address: str(200),
    openingHours: str(200),
    facebookUrl: str(300),
    instagramUrl: str(300),
    tiktokUrl: str(300),
    story: str(4000),
    heroImage: str(300),
  },
  { timestamps: true }
);

export const BusinessProfile = mongoose.model<IBusinessProfile>(
  'BusinessProfile',
  businessProfileSchema
);

export const PUBLIC_PROFILE_FIELDS = [
  'name',
  'tagline',
  'description',
  'phone',
  'whatsapp',
  'email',
  'serviceArea',
  'address',
  'openingHours',
  'facebookUrl',
  'instagramUrl',
  'tiktokUrl',
  'story',
  'heroImage',
] as const;
export type PublicProfile = Record<(typeof PUBLIC_PROFILE_FIELDS)[number], string>;

/** Fiche actuelle (valeurs par défaut si jamais enregistrée : nom seul). */
export async function getPublicProfile(): Promise<PublicProfile> {
  const doc = (await BusinessProfile.findOne({ key: 'main' }).lean()) as Record<
    string,
    unknown
  > | null;
  const out = {} as PublicProfile;
  for (const f of PUBLIC_PROFILE_FIELDS) {
    const value = doc?.[f];
    out[f] = (typeof value === 'string' && value) || (f === 'name' ? DEFAULT_BUSINESS_NAME : '');
  }
  return out;
}
