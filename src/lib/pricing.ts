export interface PricingConfig {
  baseRanges: { maxArea: number; price: number }[];
  furnishedMultiplier: number;
  commercialMultiplier: number;
  pricePerExtraM2: number;
  pricePerExtraM2Furnished: number;
}

export const DEFAULT_PRICING: PricingConfig = {
  baseRanges: [
    { maxArea: 50, price: 180 },
    { maxArea: 100, price: 270 },
    { maxArea: 150, price: 360 },
    { maxArea: 200, price: 450 },
    { maxArea: 300, price: 580 },
  ],
  furnishedMultiplier: 1.4,
  commercialMultiplier: 1.25,
  pricePerExtraM2: 2.0,
  pricePerExtraM2Furnished: 2.8,
};

export function calculatePrice(
  area: number,
  furnished: boolean,
  purpose: 'residencial' | 'comercial',
  config: PricingConfig = DEFAULT_PRICING
): number {
  let base = 0;
  const sorted = [...config.baseRanges].sort((a, b) => a.maxArea - b.maxArea);
  const maxRange = sorted[sorted.length - 1];

  if (area <= maxRange.maxArea) {
    const range = sorted.find((r) => area <= r.maxArea);
    base = range ? range.price : maxRange.price;
  } else {
    const extra = area - maxRange.maxArea;
    const perM2 = furnished
      ? config.pricePerExtraM2Furnished
      : config.pricePerExtraM2;
    base = maxRange.price + extra * perM2;
  }

  if (furnished) base *= config.furnishedMultiplier;
  if (purpose === 'comercial') base *= config.commercialMultiplier;

  return Math.round(base / 5) * 5;
}
