import express, { Request, Response } from 'express';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { defaultLeadTimeHours, findCatalogItem, listCatalog } from '../services/catalogService';

/**
 * CATALOGUE CLIENT (public, sans connexion) : photos, textes, tailles, formats
 * de vente et prix. JAMAIS la composition ni le détail du calcul.
 */
const router = express.Router();

// @route   GET /api/catalog?search=&category=
router.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const { items, showPrices } = await listCatalog({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
    });
    const categories = Array.from(new Set(items.flatMap((i) => i.categories))).sort();
    res.json({
      success: true,
      data: { items, categories, showPrices, defaultLeadTimeHours: await defaultLeadTimeHours() },
    });
  })
);

// @route   GET /api/catalog/:slugOrId
router.get(
  '/:slugOrId',
  asyncHandler(async (req: Request, res: Response) => {
    const found = await findCatalogItem(req.params.slugOrId);
    if (!found) {
      throw createError('Création introuvable', 404);
    }
    res.json({
      success: true,
      data: { ...found, defaultLeadTimeHours: await defaultLeadTimeHours() },
    });
  })
);

export default router;
