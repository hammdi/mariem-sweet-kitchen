import express, { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { TelegramService } from '../services/telegramService';
import { logger } from '../utils/logger';

/**
 * Formulaire « Contact » du site : le message est transmis à l'atelier sur Telegram
 * (comme les commandes). Rien n'est enregistré en base. Sans Telegram configuré,
 * le formulaire n'est pas proposé (GET /api/business → contactForm: false).
 */
const router = express.Router();

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  // seuls les messages réellement transmis comptent : une faute de saisie ne bloque pas le visiteur
  skipFailedRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Trop de messages envoyés, réessayez plus tard' },
});

const clean = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const html = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// @route POST /api/contact (public)
router.post(
  '/',
  contactLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    // champ invisible rempli = robot : réponse normale, rien n'est envoyé
    if (clean(req.body?.website, 100)) {
      res.json({ success: true, message: 'Message envoyé' });
      return;
    }
    const name = clean(req.body?.name, 80);
    const phone = clean(req.body?.phone, 30);
    const email = clean(req.body?.email, 120);
    const message =
      typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 2000) : '';
    if (name.length < 2) {
      throw createError('Indiquez votre nom', 400);
    }
    if (!phone && !email) {
      throw createError('Indiquez un téléphone ou un e-mail pour la réponse', 400);
    }
    if (phone && !/^\+?[\d\s.-]{8,20}$/.test(phone)) {
      throw createError('Numéro de téléphone invalide (ex : +216 22 123 456)', 400);
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw createError('Adresse e-mail invalide', 400);
    }
    if (message.length < 5) {
      throw createError('Écrivez votre message', 400);
    }
    if (!TelegramService.isEnabled()) {
      throw createError('Le formulaire n’est pas disponible : contactez-nous directement', 503);
    }
    const ok = await TelegramService.sendChecked(
      [
        '✉️ <b>Message du site</b>',
        `👤 ${html(name)}`,
        phone ? `📞 ${html(phone)}` : '',
        email ? `📧 ${html(email)}` : '',
        '',
        html(message),
      ]
        .filter((l, i) => l || i === 4)
        .join('\n')
    );
    if (!ok) {
      throw createError('Le message n’a pas pu être envoyé, réessayez ou appelez-nous', 502);
    }
    logger.info('Message de contact transmis');
    res.json({ success: true, message: 'Message envoyé' });
  })
);

export default router;
