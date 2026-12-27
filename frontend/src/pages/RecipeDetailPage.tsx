import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  Box,
  Breadcrumbs,
  Button,
  ButtonBase,
  Card,
  Checkbox,
  FormControlLabel,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Link,
  Skeleton,
  TextField,
  Typography,
} from '@mui/material';
import { Add, CheckCircle, Remove, Schedule, ShoppingBag, WhatsApp } from '@mui/icons-material';
import api from '../services/api';
import OrderDatePicker from '../components/common/OrderDatePicker';
import CatalogCard from '../components/catalog/CatalogCard';
import Gallery from '../storefront/Gallery';
import Reveal from '../storefront/Reveal';
import { categoryLabel } from '../storefront/content';
import { displaySx, overlineSx, sf } from '../storefront/theme';
import { Page, SentCheck } from '../storefront/ui';
import { useCatalog } from '../components/catalog/useCatalog';
import {
  CatalogItem,
  PublicTier,
  SaleUnit,
  clampQuantity,
  formatPrice,
  priceForQuantity,
  tierRangeText,
  fromPriceText,
  leadTimeText,
  optionPrice,
  packagingForQuantity,
  perUnitPackaging,
  roundMoney,
  priceWithUnit,
  productPath,
  saleFormats,
  UNIT_LABELS,
  variantFacts,
  whatsappUrl,
} from '../components/catalog/catalog';
import { pub } from '../components/catalog/publicTheme';
import { useBusiness } from '../hooks/useBusiness';
import { useSeo } from '../hooks/useSeo';
import { color, radius } from '../theme/tokens';

const qtyLabel = (unit: 'whole' | 'portion' | 'piece', q: number) =>
  unit === 'whole' ? `× ${q}` : `${q} ${q > 1 ? UNIT_LABELS[unit].many : UNIT_LABELS[unit].one}`;

const countText = (unit: SaleUnit, q: number) =>
  unit === 'whole'
    ? `${q} ${q > 1 ? 'entiers' : 'entier'}`
    : `${q} ${q > 1 ? UNIT_LABELS[unit].many : UNIT_LABELS[unit].one}`;

/**
 * Prix dégressifs : une ligne par tranche (prix normal d'abord), la tranche de la
 * quantité choisie en évidence, et combien il manque pour la tranche suivante.
 * Seuls les paliers réellement appliqués par le serveur sont publiés.
 */
function TierTable({
  unit,
  minQuantity,
  normalUnitPrice,
  tiers,
  quantity,
  step,
}: {
  unit: SaleUnit;
  minQuantity: number;
  normalUnitPrice: number;
  tiers: PublicTier[];
  quantity: number;
  step: number;
}) {
  const rows: { key: string; range: string; price: number; off: number | null; active: boolean }[] =
    [];
  const first = tiers[0];
  if (first && first.minQuantity > minQuantity) {
    const normalRange = { minQuantity, maxQuantity: first.minQuantity - 1 };
    rows.push({
      key: 'normal',
      range: tierRangeText(normalRange, unit),
      price: normalUnitPrice,
      off: null,
      active: quantity < first.minQuantity,
    });
  }
  for (const t of tiers) {
    rows.push({
      key: `${t.minQuantity}`,
      range: tierRangeText(t, unit),
      price: t.unitSalePrice,
      off: t.percentOff,
      active: quantity >= t.minQuantity && (t.maxQuantity === null || quantity <= t.maxQuantity),
    });
  }
  const next = tiers.find((t) => t.minQuantity > quantity);
  // quantité commandable la plus proche du seuil suivant (minimum + pas)
  const reach = next
    ? Math.max(
        next.minQuantity,
        minQuantity + Math.ceil((next.minQuantity - minQuantity) / step) * step
      )
    : null;
  return (
    <Box sx={{ mt: 2 }} data-testid="tier-table">
      <Typography component="h3" sx={{ fontWeight: 700, fontSize: '0.98rem', mb: 0.75 }}>
        Prix dégressifs
      </Typography>
      <Box
        component="ul"
        sx={{
          listStyle: 'none',
          p: 0,
          m: 0,
          border: `1px solid ${color.border}`,
          borderRadius: `${radius.md}px`,
          overflow: 'hidden',
        }}
      >
        {rows.map((row, i) => (
          <Box
            component="li"
            key={row.key}
            aria-current={row.active ? 'true' : undefined}
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              gap: 1,
              px: 1.5,
              py: 1,
              borderTop: i ? `1px solid ${color.border}` : 'none',
              bgcolor: row.active ? color.successSoft : 'transparent',
              fontWeight: row.active ? 700 : 400,
            }}
          >
            <Typography sx={{ fontWeight: 'inherit' }}>
              {row.range}
              {row.active && ' '}
              {row.active && (
                <Typography
                  component="span"
                  sx={{ ml: 1, fontSize: '0.8rem', color: color.successDark }}
                >
                  ✓ votre quantité
                </Typography>
              )}
            </Typography>
            <Typography sx={{ fontWeight: 'inherit', whiteSpace: 'nowrap' }}>
              {priceWithUnit(row.price, unit)}
              {row.off !== null && ' '}
              {row.off !== null && (
                <Typography
                  component="span"
                  sx={{ ml: 0.75, color: color.successDark, fontWeight: 700 }}
                >
                  −{String(row.off).replace('.', ',')} %
                </Typography>
              )}
            </Typography>
          </Box>
        ))}
      </Box>
      {next && reach !== null && (
        <Typography variant="body2" sx={{ mt: 0.75, color: color.inkSoft }}>
          À partir de {countText(unit, reach)} : {priceWithUnit(next.unitSalePrice, unit)}
        </Typography>
      )}
    </Box>
  );
}

/**
 * Fiche d'une création : photos, description, conseils, formats de vente
 * (portion, pièce, entier…), quantité, total en direct et commande.
 */
const RecipeDetailPage = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const business = useBusiness();
  const [item, setItem] = useState<CatalogItem | null>(null);
  const [defaultLead, setDefaultLead] = useState<number | null>(null);
  const [formatKey, setFormatKey] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [qtyText, setQtyText] = useState('1');
  const [orderOpen, setOrderOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<{ orderNumber?: number; totalPrice?: number } | null>(null);
  const [options, setOptions] = useState<string[]>([]); // options d'emballage cochées
  const [form, setForm] = useState({
    clientName: '',
    clientPhone: '',
    requestedDate: '',
    notes: '',
  });
  const { items: related } = useCatalog({ category: item?.categories[0] || '' });

  useEffect(() => {
    let alive = true;
    setItem(null);
    api
      .get(`/catalog/${slug}`)
      .then((res) => {
        if (!alive) return;
        const it: CatalogItem = res.data.data.item;
        setDefaultLead(res.data.data.defaultLeadTimeHours ?? null);
        // ancienne adresse (identifiant) : vers l'adresse lisible
        if (it.slug && slug !== it.slug) navigate(productPath(it), { replace: true });
        setItem(it);
        const first = saleFormats(it)[0];
        setFormatKey(first?.key || '');
        setQuantity(first?.minQuantity || 1);
        setQtyText(String(first?.minQuantity || 1));
      })
      .catch(() => alive && navigate('/catalogue', { replace: true }));
    window.scrollTo({ top: 0 });
    return () => {
      alive = false;
    };
  }, [slug, navigate]);

  const formats = useMemo(() => (item ? saleFormats(item) : []), [item]);
  const format = formats.find((f) => f.key === formatKey) || formats[0];
  const qp = format ? priceForQuantity(format, quantity) : null; // remise de palier comprise
  // emballages : obligatoires (toujours comptés) + options cochées — recalculés par le serveur
  const pack = format ? packagingForQuantity(format, quantity, options) : null;
  const packPerUnit = format ? perUnitPackaging(format) : 0; // compris dans le prix unitaire affiché
  const optionalPack = format ? format.packaging.filter((p) => !p.required) : [];
  const total = qp && pack ? roundMoney(qp.total + pack.total) : null;
  const priceText = item ? fromPriceText(item) : null;

  useSeo({
    title: item
      ? `${item.name}${priceText ? ` — ${priceText.replace('À partir', 'à partir')}` : ''} | ${business.name}`
      : business.name,
    description: item ? item.summary || item.description : undefined,
    canonicalPath: item ? productPath(item) : undefined,
    image: item?.images.find((u) => !u.endsWith('.svg')),
  });

  if (!item) {
    return (
      // Hauteur d'écran pendant le chargement : le pied de page reste hors de la vue
      // et ne « saute » pas quand la fiche arrive (CLS).
      <Page sx={{ py: 4, minHeight: '100vh' }}>
        <Skeleton variant="text" width={180} />
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '7fr 5fr' },
            gap: 4,
            mt: 2,
          }}
        >
          <Skeleton variant="rounded" sx={{ height: { xs: 360, md: 600 }, borderRadius: '28px' }} />
          <Box>
            <Skeleton variant="text" height={60} />
            <Skeleton variant="text" />
            <Skeleton variant="rounded" height={140} sx={{ mt: 2 }} />
          </Box>
        </Box>
      </Page>
    );
  }

  const lead = leadTimeText(item.leadTimeHours ?? defaultLead);
  const others = (related || []).filter((r) => r._id !== item._id).slice(0, 3);
  const wa = whatsappUrl(
    business.whatsapp,
    `Bonjour, je suis intéressé(e) par « ${item.name} »${format ? ` (${format.title})` : ''}.`
  );

  const pickFormat = (key: string) => {
    const f = formats.find((x) => x.key === key);
    if (!f) return;
    setFormatKey(key);
    setQuantity(f.minQuantity);
    setQtyText(String(f.minQuantity));
    setOptions([]);
  };
  const changeQty = (q: number) => {
    if (!format) return;
    const next = clampQuantity(format, q);
    setQuantity(next);
    setQtyText(String(next));
  };

  const sendOrder = async () => {
    if (!format) return;
    setSending(true);
    try {
      const res = await api.post('/orders', {
        clientName: form.clientName.trim(),
        clientPhone: form.clientPhone.trim(),
        requestedDate: form.requestedDate ? new Date(form.requestedDate).toISOString() : null,
        items: [
          {
            recipeId: item._id,
            variantIndex: format.variantIndex,
            saleUnit: format.unit,
            saleQuantity: quantity,
            packagingOptions: options,
          },
        ],
        notes: form.notes,
      });
      setDone({
        orderNumber: res.data.data?.order?.orderNumber,
        totalPrice: res.data.data?.order?.totalPrice, // total recalculé par le serveur
      });
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'La commande n’a pas pu être envoyée');
    }
    setSending(false);
  };

  return (
    <Box>
      <Page sx={{ py: { xs: 2.5, md: 4 } }}>
        <Breadcrumbs
          aria-label="Fil d’Ariane"
          sx={{ mb: { xs: 2, md: 3 }, fontSize: '0.95rem', color: sf.inkMuted }}
        >
          <Link component={RouterLink} to="/" underline="hover" color="inherit">
            Accueil
          </Link>
          <Link component={RouterLink} to="/catalogue" underline="hover" color="inherit">
            Catalogue
          </Link>
          <Typography component="span" sx={{ color: color.ink, fontSize: 'inherit' }}>
            {item.name}
          </Typography>
        </Breadcrumbs>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 6fr) minmax(0, 5fr)' },
            gap: { xs: 3.5, md: 7 },
            alignItems: 'start',
          }}
        >
          {/* Photos */}
          <Box sx={{ position: { md: 'sticky' }, top: { md: 104 } }}>
            <Gallery images={item.images} name={item.name} />
          </Box>

          {/* Présentation et commande */}
          <Box>
            {item.categories.length > 0 && (
              <Typography component="p" sx={{ ...overlineSx, mb: 1 }}>
                {item.categories.map(categoryLabel).join(' · ')}
              </Typography>
            )}
            <Typography
              component="h1"
              sx={{ ...displaySx, m: 0, fontSize: { xs: '2.6rem', md: '3.4rem' } }}
            >
              {item.name}
            </Typography>
            {format && format.unitPrice !== null && (
              <Typography
                sx={{ mt: 1.5, fontSize: '1.7rem', fontWeight: 700, color: sf.terracottaDark }}
                data-testid="unit-price"
              >
                {priceWithUnit(format.unitPrice + packPerUnit, format.unit)}
                {packPerUnit > 0 && (
                  <Typography
                    component="span"
                    sx={{ ml: 1, fontSize: '0.95rem', fontWeight: 400, color: sf.inkSoft }}
                  >
                    emballage compris
                  </Typography>
                )}
              </Typography>
            )}
            {format && format.packaging.some((p) => p.required && p.rule !== 'per_unit') && (
              <Typography variant="body2" sx={{ mt: 0.5, color: sf.inkSoft }}>
                + emballage (
                {format.packaging
                  .filter((p) => p.required && p.rule !== 'per_unit')
                  .map((p) => p.name)
                  .join(', ')}
                ), compté dans le total
              </Typography>
            )}
            {format && format.tiers.length > 0 && (
              <Typography sx={{ mt: 0.5, color: color.successDark, fontWeight: 700 }}>
                Prix dégressif :{' '}
                {priceWithUnit(format.tiers[0].unitSalePrice + packPerUnit, format.unit)} dès{' '}
                {countText(format.unit, format.tiers[0].minQuantity)}
              </Typography>
            )}
            {item.summary && (
              <Typography sx={{ mt: 2, fontSize: '1.2rem', color: sf.ink }}>
                {item.summary}
              </Typography>
            )}
            {item.description && item.description !== item.summary && (
              <Typography sx={{ mt: 1.5, color: sf.inkSoft, lineHeight: 1.75 }}>
                {item.description}
              </Typography>
            )}

            {item.recommendations.length > 0 && (
              <Box
                component="ul"
                sx={{ listStyle: 'none', p: 0, m: 0, mt: 2.5, display: 'grid', gap: 1 }}
              >
                {item.recommendations.map((r) => (
                  <Box
                    component="li"
                    key={r}
                    sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}
                  >
                    <CheckCircle sx={{ fontSize: 20, color: sf.terracotta, mt: '3px' }} />
                    <Typography>{r}</Typography>
                  </Box>
                ))}
              </Box>
            )}

            {/* Formats */}
            <Typography component="h2" sx={{ ...overlineSx, color: sf.ink, mt: 4, mb: 1.5 }}>
              {formats.length > 1 ? 'Choisissez le format' : 'Format'}
            </Typography>
            <Box sx={{ display: 'grid', gap: 1.25 }} role="radiogroup" aria-label="Format">
              {formats.map((f) => {
                const v = item.variants[f.variantIndex];
                const active = f.key === format?.key;
                return (
                  <ButtonBase
                    key={f.key}
                    role="radio"
                    aria-checked={active}
                    onClick={() => pickFormat(f.key)}
                    sx={{
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 2,
                      p: 1.75,
                      textAlign: 'left',
                      borderRadius: '18px',
                      border: `2px solid ${active ? sf.terracotta : sf.line}`,
                      bgcolor: active ? '#F8EBDD' : sf.paper,
                      transition: `border-color 250ms ${sf.ease}, background-color 250ms ${sf.ease}, transform 250ms ${sf.ease}`,
                      '&:hover': { borderColor: active ? sf.terracotta : sf.lineStrong },
                      '&.Mui-focusVisible': { outline: `3px solid ${sf.honey}`, outlineOffset: 2 },
                    }}
                  >
                    <Box>
                      <Typography sx={{ fontWeight: 700 }}>
                        {f.title}
                        {item.variants.length > 1 && f.unit !== 'whole' ? ` — ${v.sizeName}` : ''}
                      </Typography>
                      <Typography variant="body2" sx={{ color: color.inkSoft }}>
                        {variantFacts(v).join(' · ')}
                        {f.unit !== 'whole' && f.minQuantity > 1
                          ? ` · minimum ${f.minQuantity}`
                          : ''}
                      </Typography>
                    </Box>
                    <Typography sx={{ fontWeight: 800, whiteSpace: 'nowrap', color: pub.accent }}>
                      {f.unitPrice !== null
                        ? priceWithUnit(f.unitPrice + perUnitPackaging(f), f.unit)
                        : 'Prix sur demande'}
                    </Typography>
                  </ButtonBase>
                );
              })}
            </Box>

            {format && (
              <Card
                sx={{ p: { xs: 2.25, md: 3 }, mt: 3, borderRadius: '24px' }}
                data-testid="order-card"
              >
                {/* Quantité et total */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                  <Typography component="label" htmlFor="qty" sx={{ fontWeight: 700, flex: 1 }}>
                    Quantité
                    <Typography
                      component="span"
                      variant="body2"
                      sx={{ display: 'block', color: color.inkSoft, fontWeight: 400 }}
                    >
                      {format.unit === 'whole'
                        ? format.title
                        : `En ${UNIT_LABELS[format.unit].many}${format.step > 1 ? `, par ${format.step}` : ''}`}
                    </Typography>
                  </Typography>
                  <IconButton
                    aria-label="Diminuer la quantité"
                    disabled={quantity <= format.minQuantity}
                    onClick={() => changeQty(quantity - format.step)}
                    sx={{ border: `1px solid ${color.borderStrong}`, width: 44, height: 44 }}
                  >
                    <Remove />
                  </IconButton>
                  <TextField
                    id="qty"
                    value={qtyText}
                    onChange={(e) => setQtyText(e.target.value.replace(/\D/g, ''))}
                    onBlur={() => changeQty(parseInt(qtyText, 10))}
                    inputProps={{
                      inputMode: 'numeric',
                      readOnly: !format.customQuantity,
                      style: { textAlign: 'center', width: 48, fontWeight: 700 },
                      'aria-label': 'Quantité',
                    }}
                    size="small"
                  />
                  <IconButton
                    aria-label="Augmenter la quantité"
                    onClick={() => changeQty(quantity + format.step)}
                    sx={{ border: `1px solid ${color.borderStrong}`, width: 44, height: 44 }}
                  >
                    <Add />
                  </IconButton>
                </Box>
                {format.tiers.length > 0 && format.unitPrice !== null && (
                  <TierTable
                    unit={format.unit}
                    minQuantity={format.minQuantity}
                    normalUnitPrice={format.unitPrice + packPerUnit}
                    tiers={format.tiers.map((t) => ({
                      ...t,
                      unitSalePrice: t.unitSalePrice + packPerUnit,
                    }))}
                    quantity={quantity}
                    step={format.step}
                  />
                )}
                {optionalPack.length > 0 && (
                  <Box sx={{ mt: 2 }} data-testid="packaging-options">
                    <Typography sx={{ fontWeight: 700 }}>Options d’emballage</Typography>
                    {optionalPack.map((p) => {
                      const extra = optionPrice(format, p, quantity);
                      return (
                        <FormControlLabel
                          key={p.id}
                          sx={{ display: 'flex', mr: 0 }}
                          control={
                            <Checkbox
                              checked={options.includes(p.id)}
                              onChange={(e) =>
                                setOptions((o) =>
                                  e.target.checked ? [...o, p.id] : o.filter((x) => x !== p.id)
                                )
                              }
                            />
                          }
                          label={
                            <span>
                              {p.name}
                              {extra !== null && (
                                <Box component="span" sx={{ color: sf.inkSoft, ml: 0.75 }}>
                                  + {formatPrice(extra)}
                                </Box>
                              )}
                            </span>
                          }
                        />
                      );
                    })}
                  </Box>
                )}
                {total !== null && qp && (
                  <Box
                    sx={{
                      mt: 2,
                      p: 2,
                      borderRadius: '16px',
                      bgcolor: sf.semolina,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      gap: 1,
                      flexWrap: 'wrap',
                    }}
                    data-testid="order-total"
                  >
                    <Typography sx={{ color: color.ink }}>
                      {qtyLabel(format.unit, quantity)} ×{' '}
                      {qp.tier && (
                        <Box
                          component="s"
                          sx={{ color: color.inkSoft, mr: 0.5 }}
                          aria-label={`au lieu de ${formatPrice(qp.normalUnitPrice)}`}
                        >
                          {formatPrice(qp.normalUnitPrice)}
                        </Box>
                      )}
                      {qp.tier && ' '}
                      {formatPrice(qp.unitPrice)}
                    </Typography>
                    <Box sx={{ textAlign: 'right' }}>
                      {qp.tier && (
                        <Typography
                          component="s"
                          sx={{ display: 'block', color: color.inkSoft, fontSize: '0.9rem' }}
                          aria-label={`au lieu de ${formatPrice(qp.normalTotal)}`}
                        >
                          {formatPrice(qp.normalTotal)}
                        </Typography>
                      )}
                      <Typography
                        key={total}
                        aria-live="polite"
                        sx={{
                          fontWeight: 700,
                          fontSize: '1.6rem',
                          color: sf.terracottaDark,
                          animation: `sf-pop 380ms ${sf.ease}`,
                        }}
                      >
                        {formatPrice(total)}
                      </Typography>
                    </Box>
                    {pack && pack.lines.length > 0 && (
                      <Box
                        component="ul"
                        data-testid="order-packaging"
                        sx={{ width: '100%', listStyle: 'none', p: 0, m: 0, color: sf.inkSoft }}
                      >
                        <Typography component="li" variant="body2" sx={{ fontWeight: 700 }}>
                          Produits : {formatPrice(qp.total)}
                        </Typography>
                        {pack.lines.map((l) => (
                          <Typography
                            component="li"
                            variant="body2"
                            key={l.id}
                            sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}
                          >
                            <span>
                              {l.name} × {l.count}
                              {l.required ? '' : ' (option)'}
                            </span>
                            <span>{formatPrice(l.total)}</span>
                          </Typography>
                        ))}
                      </Box>
                    )}
                    {qp.tier && qp.savings > 0 && (
                      <Typography
                        data-testid="order-savings"
                        sx={{ width: '100%', color: color.successDark, fontWeight: 700 }}
                      >
                        Vous économisez {formatPrice(qp.savings)} — prix dégressif{' '}
                        {tierRangeText(qp.tier, format.unit)}
                      </Typography>
                    )}
                  </Box>
                )}
                {lead && (
                  <Typography
                    variant="body2"
                    sx={{
                      mt: 1.5,
                      color: color.inkSoft,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 0.75,
                    }}
                  >
                    <Schedule sx={{ fontSize: 18 }} /> {lead}
                  </Typography>
                )}

                <Divider sx={{ my: 2 }} />
                <OrderDatePicker
                  value={form.requestedDate}
                  onChange={(v: string) => setForm({ ...form, requestedDate: v })}
                />
                <Box sx={{ display: 'grid', gap: 1.25, mt: 2 }}>
                  <Button
                    variant="contained"
                    size="large"
                    startIcon={<ShoppingBag />}
                    disabled={!form.requestedDate}
                    onClick={() => {
                      setDone(null);
                      setOrderOpen(true);
                    }}
                    sx={{ py: 1.4 }}
                  >
                    {form.requestedDate ? 'Commander' : 'Choisissez une date pour commander'}
                  </Button>
                  {wa && (
                    <Button
                      variant="outlined"
                      size="large"
                      startIcon={<WhatsApp />}
                      href={wa}
                      target="_blank"
                      rel="noopener"
                    >
                      Poser une question sur WhatsApp
                    </Button>
                  )}
                </Box>
                <Typography
                  variant="caption"
                  sx={{ display: 'block', mt: 1.25, color: color.inkSoft, textAlign: 'center' }}
                >
                  Confirmation par téléphone après votre demande · paiement en espèces à la
                  récupération
                </Typography>
              </Card>
            )}

            {/* Détails de la taille choisie */}
            {format && (
              <Box component="section" aria-labelledby="details" sx={{ mt: 4 }}>
                <Typography
                  id="details"
                  component="h2"
                  sx={{ ...overlineSx, color: sf.ink, mb: 1 }}
                >
                  Détails
                </Typography>
                <Box
                  component="dl"
                  sx={{
                    m: 0,
                    display: 'grid',
                    gridTemplateColumns: 'auto minmax(0,1fr)',
                    columnGap: 0,
                    '& dt': { pr: 3 },
                  }}
                >
                  {[
                    ['Taille', item.variants[format.variantIndex].sizeName],
                    [
                      format.unit === 'piece' ? 'Pièces' : 'Portions',
                      String(
                        format.unit === 'piece'
                          ? item.variants[format.variantIndex].sale.unitsPerRecipe
                          : item.variants[format.variantIndex].portions
                      ),
                    ],
                    [
                      'Poids',
                      variantFacts(item.variants[format.variantIndex]).find((f) =>
                        f.startsWith('≈')
                      ) || '',
                    ],
                    ['Dimensions', item.variants[format.variantIndex].dimensions],
                    ['Vente', item.variants[format.variantIndex].saleMode || format.title],
                    ['Délai', lead || ''],
                  ]
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <Box
                        key={k}
                        sx={{
                          display: 'contents',
                          '& > *': { py: 1.1, borderBottom: `1px solid ${sf.line}` },
                        }}
                      >
                        <Typography component="dt" sx={{ color: sf.inkMuted }}>
                          {k}
                        </Typography>
                        <Typography
                          component="dd"
                          sx={{ m: 0, fontWeight: 700, textAlign: 'right' }}
                        >
                          {v.replace(/^≈ /, '≈ ').replace(/^À commander /, '')}
                        </Typography>
                      </Box>
                    ))}
                </Box>
              </Box>
            )}
          </Box>
        </Box>

        {others.length > 0 && (
          <Box component="section" sx={{ mt: { xs: 8, md: 12 }, mb: { xs: 4, md: 6 } }}>
            <Typography component="p" sx={{ ...overlineSx, mb: 1 }}>
              Dans la même veine
            </Typography>
            <Typography
              component="h2"
              sx={{ ...displaySx, fontSize: { xs: '2.1rem', md: '2.6rem' }, mb: 3.5 }}
            >
              Vous aimerez aussi
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'minmax(0, 1fr)',
                  sm: 'repeat(2, minmax(0, 1fr))',
                  md: 'repeat(3, minmax(0, 1fr))',
                },
                gap: 3,
              }}
            >
              {others.map((o, i) => (
                <Reveal key={o._id} delay={i * 90}>
                  <CatalogCard item={o} />
                </Reveal>
              ))}
            </Box>
          </Box>
        )}
      </Page>

      {/* Commande */}
      <Dialog
        open={orderOpen}
        onClose={() => setOrderOpen(false)}
        maxWidth="xs"
        fullWidth
        scroll="body"
      >
        {done ? (
          <DialogContent
            role="status"
            sx={{ textAlign: 'center', py: 5, animation: `sf-pop 500ms ${sf.ease}` }}
          >
            <SentCheck />
            <Typography sx={{ ...displaySx, fontSize: '2rem', mt: 1.5 }}>
              Merci {form.clientName.split(' ')[0]} !
            </Typography>
            <Typography sx={{ color: color.inkSoft, mt: 1 }}>
              Votre demande{done.orderNumber ? ` n° ${done.orderNumber}` : ''} est envoyée. Nous
              vous rappelons au {form.clientPhone} pour la confirmer.
            </Typography>
            {typeof done.totalPrice === 'number' && (
              <Typography sx={{ mt: 1, fontWeight: 700 }} data-testid="confirmed-total">
                Total de la demande : {formatPrice(done.totalPrice)}
              </Typography>
            )}
            <Button variant="contained" sx={{ mt: 3 }} onClick={() => setOrderOpen(false)}>
              Fermer
            </Button>
          </DialogContent>
        ) : (
          <>
            <DialogTitle sx={{ ...displaySx, fontSize: '1.9rem', pb: 1 }}>
              Commander {item.name}
            </DialogTitle>
            <DialogContent>
              {format && (
                <Box
                  sx={{ p: 1.5, mb: 2, borderRadius: `${radius.md}px`, bgcolor: color.primarySoft }}
                >
                  <Typography sx={{ fontWeight: 700 }}>
                    {format.title} · {qtyLabel(format.unit, quantity)}
                  </Typography>
                  {total !== null && (
                    <Typography sx={{ color: pub.accent, fontWeight: 800 }}>
                      Total : {formatPrice(total)}
                      {pack && pack.total > 0 && (
                        <Typography component="span" variant="body2" sx={{ ml: 0.75 }}>
                          (emballage {formatPrice(pack.total)} compris)
                        </Typography>
                      )}
                    </Typography>
                  )}
                  {pack && pack.lines.length > 0 && (
                    <Typography variant="body2" sx={{ color: color.inkSoft }}>
                      Emballage : {pack.lines.map((l) => `${l.name} × ${l.count}`).join(', ')}
                    </Typography>
                  )}
                  {qp?.tier && qp.savings > 0 && (
                    <Typography variant="body2" sx={{ color: color.successDark, fontWeight: 700 }}>
                      Prix dégressif appliqué : {formatPrice(qp.unitPrice)} au lieu de{' '}
                      {formatPrice(qp.normalUnitPrice)} — vous économisez {formatPrice(qp.savings)}
                    </Typography>
                  )}
                  {form.requestedDate && (
                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                      📅 {/* fr-TN donne « 10:00 AM » dans certains navigateurs : format 24 h */}
                      {new Date(form.requestedDate).toLocaleString('fr-FR', {
                        weekday: 'long',
                        day: '2-digit',
                        month: 'long',
                        hour: '2-digit',
                        minute: '2-digit',
                        hourCycle: 'h23',
                      })}
                    </Typography>
                  )}
                </Box>
              )}
              <TextField
                fullWidth
                label="Votre nom"
                required
                autoComplete="name"
                sx={{ mb: 2 }}
                value={form.clientName}
                onChange={(e) => setForm({ ...form, clientName: e.target.value })}
              />
              <TextField
                fullWidth
                label="Votre téléphone"
                required
                autoComplete="tel"
                inputProps={{ inputMode: 'tel' }}
                placeholder="+216 XX XXX XXX"
                sx={{ mb: 2 }}
                value={form.clientPhone}
                onChange={(e) => setForm({ ...form, clientPhone: e.target.value })}
              />
              <TextField
                fullWidth
                label="Message (optionnel)"
                multiline
                rows={2}
                placeholder="Inscription sur le gâteau, allergies…"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
              <Typography
                variant="caption"
                sx={{ display: 'block', mt: 1.5, color: color.inkSoft }}
              >
                Paiement en espèces à la récupération.
              </Typography>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setOrderOpen(false)}>Annuler</Button>
              <Button
                variant="contained"
                onClick={sendOrder}
                disabled={sending || !form.clientName.trim() || !form.clientPhone.trim()}
              >
                {sending ? 'Envoi…' : 'Envoyer la commande'}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export default RecipeDetailPage;
