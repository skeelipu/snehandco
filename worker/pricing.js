// ONE place to control pricing. Edit, then run: npx wrangler deploy
export const PRICING = {
  caps: { lt3: 75, m3to6: 50, gt6: 25 }, // highest asking price, as % of original price
  maxOriginal: { women: 10000, little: 5000 }, // highest buying price accepted. PLACEHOLDER
  commission: 20, // % of asking price. PLACEHOLDER: confirm
  delivery: 50, // seller's share in rupees. PLACEHOLDER: confirm
};
export function quote(original, used, price, kind) {
  const limit = PRICING.maxOriginal[kind] || 0;
  const max = Math.floor((Math.min(original, limit) * (PRICING.caps[used] || 0)) / 100);
  const commission = Math.round((price * PRICING.commission) / 100);
  return { max, limit, commission, delivery: PRICING.delivery, payout: price - commission - PRICING.delivery,
    ok: original > 0 && price > 0 && price <= max && price - commission - PRICING.delivery > 0 };
}
