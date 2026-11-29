import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  Box,
  Button,
  Collapse,
  InputAdornment,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { ExpandLess, ExpandMore } from '@mui/icons-material';
import api from '../../services/api';
import { ResponsiveDialog } from '../ui';
import { PACKAGING_TYPES, PACKAGING_USE_LABELS, PackagingUse } from '../../utils/packaging';
import { color } from '../../theme/tokens';

/**
 * Créer un ingrédient sans quitter l'achat en cours (facture).
 *  - Ajout rapide : nom, unité, catégorie, prix — le prix payé sur la facture, si déjà saisi.
 *  - « Plus de détails » : seuil d'alerte, description, fournisseur habituel, ou un emballage.
 * Si la facture a un fournisseur, le prix est enregistré comme prix chez ce fournisseur
 * (même règle que la fiche ingrédient : le prix utilisé est la moyenne des sources).
 * Le stock n'est jamais saisi ici : il augmente avec l'achat.
 */
const CATEGORIES = [
  { value: 'base', label: 'Base' },
  { value: 'sweetener', label: 'Sucrant' },
  { value: 'dairy', label: 'Produit laitier' },
  { value: 'flavoring', label: 'Arôme' },
  { value: 'leavening', label: 'Levant' },
  { value: 'other', label: 'Autre' },
];
const UNITS = ['kg', 'g', 'l', 'ml', 'piece', 'cuillere', 'tasse'] as const;

interface Props {
  open: boolean;
  initialName?: string;
  initialPrice?: string; // prix payé déjà saisi sur la ligne de facture
  source?: { _id: string; name: string } | null; // fournisseur de la facture
  onClose: () => void;
  onCreated: (ingredient: any) => void;
}

const emptyForm = (name = '', price = '') => ({
  name,
  unit: 'kg',
  category: 'other',
  price,
  minStock: '',
  description: '',
  supplier: '',
  packaging: false,
  packagingType: 'box',
  packagingUse: 'per_item' as PackagingUse,
});

const num = (s: string) => parseFloat(s.replace(',', '.'));

export default function IngredientQuickCreateDialog({
  open,
  initialName,
  initialPrice,
  source,
  onClose,
  onCreated,
}: Props) {
  const [form, setForm] = useState(emptyForm());
  const [more, setMore] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(emptyForm(initialName?.trim() || '', initialPrice || ''));
    setMore(false);
  }, [open, initialName, initialPrice]);

  const unit = form.packaging ? 'piece' : form.unit;
  const priceOk = num(form.price) > 0;
  const minStockOk = form.minStock.trim() === '' || num(form.minStock) >= 0;
  const ready = form.name.trim().length > 0 && priceOk && minStockOk && !saving;

  const save = async () => {
    if (!ready) return;
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        name: form.name.trim(),
        unit,
        category: form.category,
      };
      if (source) {
        body.sourceId = source._id;
        body.sourcePrice = num(form.price);
      } else {
        body.pricePerUnit = num(form.price);
      }
      if (form.minStock.trim() !== '') body.minStock = num(form.minStock);
      if (form.description.trim()) body.description = form.description.trim();
      if (form.supplier.trim()) body.supplier = form.supplier.trim();
      if (form.packaging) {
        body.kind = 'packaging';
        body.packagingType = form.packagingType;
        body.packagingUse = form.packagingUse;
      }
      const res = await api.post('/ingredients', body);
      const created = res.data.data.ingredient;
      toast.success(`${form.packaging ? 'Emballage' : 'Ingrédient'} « ${created.name} » créé`);
      onCreated(created);
    } catch {
      /* toast intercepteur (message du serveur, ex : nom déjà utilisé) */
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      title={form.packaging ? 'Nouvel emballage' : 'Nouvel ingrédient'}
      subtitle="Créé tout de suite et ajouté à la ligne de la facture. Son stock augmentera avec l’achat."
      actions={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="contained" onClick={save} disabled={!ready}>
            {saving ? 'Création…' : 'Créer et utiliser'}
          </Button>
        </>
      }
    >
      <TextField
        fullWidth
        autoFocus
        required
        size="small"
        label="Nom"
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        inputProps={{ maxLength: 100 }}
        sx={{ mt: 1, mb: 2 }}
      />
      <Box sx={{ display: 'flex', gap: 1.5, mb: 2 }}>
        <TextField
          select
          fullWidth
          size="small"
          label="Unité"
          value={unit}
          disabled={form.packaging}
          onChange={(e) => setForm({ ...form, unit: e.target.value })}
        >
          {UNITS.map((u) => (
            <MenuItem key={u} value={u}>
              {u}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          fullWidth
          size="small"
          label="Catégorie"
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
        >
          {CATEGORIES.map((c) => (
            <MenuItem key={c.value} value={c.value}>
              {c.label}
            </MenuItem>
          ))}
        </TextField>
      </Box>
      <TextField
        fullWidth
        required
        size="small"
        type="number"
        label={source ? `Prix chez ${source.name}` : 'Prix'}
        value={form.price}
        onChange={(e) => setForm({ ...form, price: e.target.value })}
        InputProps={{ endAdornment: <InputAdornment position="end">DT/{unit}</InputAdornment> }}
        inputProps={{ min: 0, step: 0.001, inputMode: 'decimal' }}
        helperText={
          source
            ? 'Enregistré comme prix chez ce fournisseur.'
            : 'Prix utilisé pour calculer le coût des recettes (modifiable ensuite).'
        }
      />

      <Button
        size="small"
        onClick={() => setMore(!more)}
        endIcon={more ? <ExpandLess /> : <ExpandMore />}
        sx={{ mt: 1.5 }}
      >
        Plus de détails
      </Button>
      <Collapse in={more}>
        <Box sx={{ pt: 1.5, display: 'grid', gap: 2 }}>
          <TextField
            size="small"
            type="number"
            label="Seuil d’alerte de stock (facultatif)"
            value={form.minStock}
            onChange={(e) => setForm({ ...form, minStock: e.target.value })}
            InputProps={{ endAdornment: <InputAdornment position="end">{unit}</InputAdornment> }}
            inputProps={{ min: 0, step: 0.01, inputMode: 'decimal' }}
            error={!minStockOk}
          />
          <TextField
            size="small"
            label="Fournisseur habituel (facultatif)"
            value={form.supplier}
            onChange={(e) => setForm({ ...form, supplier: e.target.value })}
            inputProps={{ maxLength: 100 }}
          />
          <TextField
            size="small"
            multiline
            minRows={2}
            label="Description (facultatif)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            inputProps={{ maxLength: 500 }}
          />
          <TextField
            select
            size="small"
            label="C’est…"
            value={form.packaging ? 'packaging' : 'ingredient'}
            onChange={(e) => setForm({ ...form, packaging: e.target.value === 'packaging' })}
          >
            <MenuItem value="ingredient">Un ingrédient</MenuItem>
            <MenuItem value="packaging">Un emballage (compté à la pièce)</MenuItem>
          </TextField>
          {form.packaging && (
            <Box sx={{ display: 'flex', gap: 1.5 }}>
              <TextField
                select
                fullWidth
                size="small"
                label="Type d’emballage"
                value={form.packagingType}
                onChange={(e) => setForm({ ...form, packagingType: e.target.value })}
              >
                {PACKAGING_TYPES.map((t) => (
                  <MenuItem key={t.value} value={t.value}>
                    {t.emoji} {t.label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                fullWidth
                size="small"
                label="Utilisé"
                value={form.packagingUse}
                onChange={(e) => setForm({ ...form, packagingUse: e.target.value as PackagingUse })}
              >
                {(Object.keys(PACKAGING_USE_LABELS) as PackagingUse[]).map((u) => (
                  <MenuItem key={u} value={u}>
                    {PACKAGING_USE_LABELS[u].short}
                  </MenuItem>
                ))}
              </TextField>
            </Box>
          )}
          <Typography variant="caption" sx={{ color: color.inkSoft }}>
            Tout le reste (sources, prix, historique) se règle ensuite dans la fiche de
            l’ingrédient.
          </Typography>
        </Box>
      </Collapse>
    </ResponsiveDialog>
  );
}
