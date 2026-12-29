const digitCount = (text: string) => text.replace(/\D/g, "").length;

/** Digits plus the usual formatting characters, with a real phone number's worth of digits. */
export const isPhoneNumber = (value: string) =>
  /^[+\d\s()-]{7,20}$/.test(value) && digitCount(value) >= 7 && digitCount(value) <= 15;

export const keepPhoneCharacters = (value: string) => value.replace(/[^+\d\s()-]/g, "");

/** The footer builds a wa.me link from the digits alone, so nothing else is kept. */
export const keepWhatsAppDigits = (value: string) => value.replace(/\D/g, "").slice(0, 15);

/** Checked only when enabled and filled. Older sites may have saved a full wa.me link, which still works. */
export const isValidWhatsApp = (social?: { enabled?: boolean; link?: string }) => {
  const link = String(social?.link || "").trim().replace(/^(https?:\/\/)?wa\.me\//i, "");
  return social?.enabled !== true || !link || isPhoneNumber(link);
};
