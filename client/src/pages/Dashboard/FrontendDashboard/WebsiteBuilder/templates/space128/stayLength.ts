import { parsePriceNumber } from "../leadForms";

/** How many of each unit the squares go up to. Anything else (per person, a plain price) cannot be multiplied. */
const LONGEST = { hour: 8, day: 7, night: 7, week: 4, month: 12 } as const;
export type LengthUnit = keyof typeof LONGEST;

export const longest = (unit: LengthUnit) => LONGEST[unit];

/** "per hour" gives "hour"; null when the price is not for a length of time. */
export const lengthUnit = (priceUnit: string): LengthUnit | null =>
  (String(priceUnit || "").toLowerCase().match(/\b(hour|day|night|week|month)\b/)?.[1] as LengthUnit) || null;

export const lengthText = (count: number, unit: LengthUnit) => `${count} ${unit}${count === 1 ? "" : "s"}`;

/** The price for that long, or null when the price has no number in it. */
export const totalFor = (price: string, count: number): number | null => {
  const each = parsePriceNumber(price);
  return each === null ? null : Math.round(each * count * 100) / 100;
};

/** Puts the chosen length into the form's notes, without touching anything the guest wrote. */
export const withLength = (notes: string, count: number, unit: LengthUnit) => {
  const rest = String(notes || "").replace(/^Length: \d+ (hour|day|night|week|month)s?\.?\s*/, "");
  return `Length: ${lengthText(count, unit)}.${rest ? ` ${rest}` : ""}`;
};
