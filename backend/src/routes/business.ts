import express, { Request, Response } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { asyncHandler, createError } from '../middleware/errorHandler';
import {
  BusinessProfile,
  getPublicProfile,
  PUBLIC_PROFILE_FIELDS,
} from '../models/BusinessProfile';
import { logger } from '../utils/logger';
import { TelegramService } from '../services/telegramService';

/** Identité publique du commerce : lecture publique, modification admin. */
const router = express.Router();

const URL_FIELDS = ['facebookUrl', 'instagramUrl', 'tiktokUrl'];
const PHONE_FIELDS = ['phone', 'whatsapp'];

// @route GET /api/business (public)
router.get(
  '/',
  asyncHandler(async (_req: Request, res: Response) => {
    res.set('Cache-Control', 'public, max-age=60');
    res.json({
      success: true,
      data: {
        profile: await getPublicProfile(),
        // formulaire de contact du site : seulement si les messages arrivent quelque part
        contactForm: TelegramService.isEnabled(),
      },
    });
  })
);

// @route PUT /api/business (admin)
router.put(
  '/',
  authenticate,
  authorize('admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const update: Record<string, string> = {};
    for (const f of PUBLIC_PROFILE_FIELDS) {
      const v = req.body?.[f];
      if (v === undefined) {
        continue;
      }
      if (typeof v !== 'string') {
        throw createError(`Valeur invalide : ${f}`, 400);
      }
      const value = v.trim();
      if (value && URL_FIELDS.includes(f) && !/^https:\/\/[^\s]+$/i.test(value)) {
        throw createError('Les liens des réseaux sociaux doivent commencer par https://', 400);
      }
      if (value && PHONE_FIELDS.includes(f) && !/^\+?[\d\s.-]{8,20}$/.test(value)) {
        throw createError('Numéro de téléphone invalide (ex : +216 22 123 456)', 400);
      }
      if (value && f === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        throw createError('Adresse e-mail invalide', 400);
      }
      if (value && f === 'heroImage' && !/^\/api\/files\/[a-f\d]{24}$/i.test(value)) {
        throw createError('Photo d’accueil invalide : envoyez-la depuis ce formulaire', 400);
      }
      if (f === 'name' && !value) {
        throw createError('Le nom du commerce est obligatoire', 400);
      }
      update[f] = value;
    }
    await BusinessProfile.findOneAndUpdate(
      { key: 'main' },
      { $set: update },
      { upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    logger.info(`Fiche du commerce modifiée par ${req.user?.email ?? 'admin'}`);
    res.json({ success: true, data: { profile: await getPublicProfile() } });
  })
);

export default router;
