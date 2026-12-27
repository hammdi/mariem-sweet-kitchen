import express, { Request, Response } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { countUnits, recipeFinishedStock } from '../services/finishedStockService';

/** Portions déjà prêtes (produits finis) — admin uniquement, jamais public. */
const router = express.Router();

// @route GET /api/finished-stock/:recipeId
router.get(
  '/:recipeId',
  authenticate,
  authorize('admin'),
  asyncHandler(async (req: Request, res: Response) => {
    res.json({ success: true, data: { sizes: await recipeFinishedStock(req.params.recipeId) } });
  })
);

// @route PUT /api/finished-stock/:recipeId/:variantIndex   { units, note? }
router.put(
  '/:recipeId/:variantIndex',
  authenticate,
  authorize('admin'),
  asyncHandler(async (req: Request, res: Response) => {
    await countUnits(
      req.params.recipeId,
      Number(req.params.variantIndex),
      req.body?.units,
      req.user!.email,
      req.body?.note
    );
    res.json({ success: true, data: { sizes: await recipeFinishedStock(req.params.recipeId) } });
  })
);

export default router;
