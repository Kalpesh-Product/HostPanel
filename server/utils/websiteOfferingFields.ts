// @ts-nocheck
// Sanitizers for the optional, vertical-specific website-builder fields
// (menu dietary/spice, dorm bed type, co-living specs, opening hours, ...).
//
// The draft-save path rebuilds every offering item field by field, so any field
// that is not copied here is silently dropped on autosave. Keeping the list in
// one place means adding a field touches the schema + this file only.

const str = (value) => String(value ?? "").trim();
const bool = (value) => value === true || value === "true";
const numOrUndefined = (value) => {
  if (value === "" || value === null || value === undefined) return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};
const countOrUndefined = (value) => {
  const n = numOrUndefined(value);
  return n !== undefined && n > 0 ? n : undefined;
};
const oneOf = (value, allowed) => {
  const v = str(value).toLowerCase();
  return allowed.includes(v) ? v : "";
};
const strList = (value) => {
  const list = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[\n,]/)
      : [];
  return list.map(str).filter(Boolean);
};

// Fields every offering type carries.
const commonExtras = (item) => ({
  badge: str(item?.badge),
  priceUnit: str(item?.priceUnit),
  features: strList(item?.features),
  featured: bool(item?.featured),
});

const KIND_EXTRAS = {
  menu: (item) => ({
    dietary: oneOf(item?.dietary, ["veg", "non-veg", "vegan", "egg"]),
    spiceLevel: Math.min(3, Math.max(0, numOrUndefined(item?.spiceLevel) ?? 0)),
    popular: bool(item?.popular),
  }),
  dorm: (item) => ({
    bedType: oneOf(item?.bedType, ["bunk", "single"]),
    genderPolicy: oneOf(item?.genderPolicy, ["mixed", "female", "male"]),
    roomKind: oneOf(item?.roomKind, ["dorm", "private"]),
    bathroom: oneOf(item?.bathroom, ["ensuite", "shared"]),
  }),
  coLiving: (item) => {
    const extras = {
      stayType: oneOf(item?.stayType, ["short_stay", "monthly"]) || "short_stay",
      occupancy: oneOf(item?.occupancy, ["single", "double", "triple"]),
      furnished: bool(item?.furnished),
      ac: bool(item?.ac),
      bathroom: oneOf(item?.bathroom, ["ensuite", "shared"]),
      deposit: str(item?.deposit),
      availableFrom: str(item?.availableFrom),
    };
    const minStay = countOrUndefined(item?.minStayMonths);
    if (minStay !== undefined) extras.minStayMonths = minStay;
    return extras;
  },
  package: (item) => ({
    inclusions: strList(item?.inclusions),
    perPerson: bool(item?.perPerson),
  }),
  meeting: (item) => {
    const capacity = countOrUndefined(item?.capacity);
    return capacity === undefined ? {} : { capacity };
  },
  room: () => ({}),
  subProduct: (item) => {
    const extras = { accessHours: str(item?.accessHours) };
    const seats = countOrUndefined(item?.seats);
    if (seats !== undefined) extras.seats = seats;
    return extras;
  },
};

export const sanitizeItemExtras = (kind, item) => ({
  ...commonExtras(item),
  ...(KIND_EXTRAS[kind] ? KIND_EXTRAS[kind](item) : {}),
});

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export const sanitizeOpeningHours = (value) =>
  (Array.isArray(value) ? value : [])
    .map((row) => ({
      day: oneOf(row?.day, WEEKDAYS),
      open: str(row?.open),
      close: str(row?.close),
      closed: bool(row?.closed),
    }))
    .filter((row) => row.day);

export const sanitizeReservationPolicy = (value) => ({
  allowOnlineReservations: value?.allowOnlineReservations === undefined ? true : bool(value.allowOnlineReservations),
  type: oneOf(value?.type, ["free", "cover_charge"]) || "free",
  chargeBasis: oneOf(value?.chargeBasis, ["per_table", "per_person"]) || "per_table",
  coverChargeAmount: Math.max(0, numOrUndefined(value?.coverChargeAmount) ?? 0),
  minimumSpend: value?.minimumSpend === undefined ? true : bool(value.minimumSpend),
});

export const sanitizeReservation = (value) => ({
  enabled: value?.enabled === undefined ? true : bool(value.enabled),
  maxGuests: Math.max(1, numOrUndefined(value?.maxGuests) ?? 10),
  slotIntervalMinutes: Math.max(5, numOrUndefined(value?.slotIntervalMinutes) ?? 30),
  seatingOptions: strList(value?.seatingOptions),
  confirmationNote: str(value?.confirmationNote),
  reservationPolicy: sanitizeReservationPolicy(value?.reservationPolicy),
});

export const sanitizeStayPolicy = (value) => {
  const policy = {
    checkInTime: str(value?.checkInTime),
    checkOutTime: str(value?.checkOutTime),
    houseRules: strList(value?.houseRules),
    cancellationNote: str(value?.cancellationNote),
  };
  const minStay = numOrUndefined(value?.minStayNights);
  if (minStay !== undefined) policy.minStayNights = minStay;
  return policy;
};

export const sanitizeTourBooking = (value) => ({
  enabled: value?.enabled === undefined ? true : bool(value.enabled),
});

// Accepts either an already-parsed value or the JSON string sent in multipart forms.
// Editable template wording. Keys look like "home.spaces.title"; values are short plain text.
const CONTENT_KEY = /^[a-z0-9_.-]{1,64}$/i;
const cleanContentMap = (map, maxLength) => {
  const out = {};
  Object.entries(map && typeof map === "object" && !Array.isArray(map) ? map : {})
    .slice(0, 150)
    .forEach(([key, value]) => {
      if (!CONTENT_KEY.test(key)) return;
      const text = str(value).slice(0, maxLength);
      if (text) out[key] = text;
    });
  return out;
};

export const sanitizeTemplateContent = (value) => {
  const raw = value && typeof value === "object" ? value : {};
  const steps = (Array.isArray(raw.steps) ? raw.steps : [])
    .slice(0, 8)
    .map((step) => ({
      title: str(step?.title).slice(0, 80),
      body: str(step?.body).slice(0, 300),
      image: str(step?.image).slice(0, 600),
    }))
    .filter((step) => step.title || step.body);
  return { copy: cleanContentMap(raw.copy, 300), images: cleanContentMap(raw.images, 600), steps };
};

export const parseJsonField = (value, fallback) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};
