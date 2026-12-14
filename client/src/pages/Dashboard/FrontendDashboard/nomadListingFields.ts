// Shared by the Add (NomadListing.tsx) and Edit (EditNomadListing.tsx) listing forms.
export const NOMAD_LISTING_LIMITS = {
  companyTitle: 100,
  website: 200,
  address: 200,
  about: 1000,
} as const;

/** "Hint · 12/100" — the live character counter shown under a limited field. */
export const lengthHint = (value: unknown, max: number, hint?: string) =>
  `${hint ? `${hint} · ` : ""}${String(value ?? "").length}/${max}`;

// Optional: blank falls back to the generated "company.wono.co" address
// server-side. That default has no http://, so bare domains must pass too.
export const isWebsiteUrl = (value: string) =>
  /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?([/?#]\S*)?$/i.test(value);

export const WEBSITE_URL_RULE = {
  validate: (value: unknown) => {
    const text = String(value ?? "").trim();
    return !text || isWebsiteUrl(text) || "Enter a web address like example.com or https://example.com";
  },
};
