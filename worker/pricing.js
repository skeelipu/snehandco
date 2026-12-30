// ONE place to control pricing. Edit, then run: npx wrangler deploy
export const PRICING = {
  caps: { lt3: 75, m3to6: 50, gt6: 25 }, // highest asking price, as % of original price
  maxOriginal: { women: 6000, little: 2500 }, // highest buying price accepted. PLACEHOLDER
  commission: 10, // % of asking price
  delivery: 50, // deducted from seller, rupees
  buyerDelivery: 50, // added to buyer's total, rupees
};
export function quote(original, used, price, kind) {
  const limit = PRICING.maxOriginal[kind] || 0;
  const max = Math.floor((Math.min(original, limit) * (PRICING.caps[used] || 0)) / 100);
  const commission = Math.round((price * PRICING.commission) / 100);
  return { max, limit, commission, delivery: PRICING.delivery, payout: price - commission - PRICING.delivery,
    ok: original > 0 && price > 0 && price <= max && price - commission - PRICING.delivery > 0 };
}
