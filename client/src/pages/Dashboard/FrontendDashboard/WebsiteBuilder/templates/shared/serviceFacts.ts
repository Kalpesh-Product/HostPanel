import { formatTime12h } from "../leadForms";
import type { ServiceItem } from "../serviceAdapter";
import type { ServiceKind } from "../verticalProfiles";

type Hours = { days: string; hours: string }[];
type Facts = { rows: string[][]; rules: string[]; note: string };

/** The practical details that suit this kind of service. Check-in times and house rules are only for stays. */
export const serviceFacts = (draft: any, kind: ServiceKind, item: Pick<ServiceItem, "raw" | "capacity">, openingHours: Hours): Facts => {
  const raw = item.raw || {};
  const keep = (rows: [string, unknown][]) => rows.filter(([, value]) => value) as string[][];

  if (kind === "hostel" || kind === "coLiving") {
    const policy = draft?.stayPolicy || {};
    const nights = kind === "hostel" ? Number(policy.minStayNights) || 0 : 0;
    return {
      rows: keep([
        ["Check-in", policy.checkInTime && `From ${formatTime12h(policy.checkInTime)}`],
        ["Check-out", policy.checkOutTime && `Until ${formatTime12h(policy.checkOutTime)}`],
        ["Minimum stay", nights && `${nights} night${nights > 1 ? "s" : ""}`],
      ]),
      rules: policy.houseRules || [],
      note: policy.cancellationNote || "",
    };
  }
  if (kind === "workation") return { rows: keep([["Duration", raw.duration]]), rules: [], note: "" };

  const hours = openingHours.map((row) => [row.days, row.hours]);
  const open = hours.length ? hours : keep([["Opening hours", draft?.contactBusinessHours]]);
  if (kind === "menu") {
    const table = draft?.reservation?.enabled ? draft.reservation : {};
    return {
      rows: [
        ...keep([
          ["Seating", (table.seatingOptions || []).join(", ")],
          ["Table bookings", table.maxGuests && `Up to ${table.maxGuests} guests`],
        ]),
        ...open,
      ],
      rules: [],
      note: table.confirmationNote || "",
    };
  }
  const seats = Number(raw.seats) || 0;
  return {
    rows: [
      ...keep([
        ["Capacity", item.capacity && `Up to ${item.capacity} people`],
        ["Seats", seats],
        ["Access", raw.accessHours],
      ]),
      // A space's own access hours win over the general opening hours, which may differ.
      ...(raw.accessHours ? [] : open),
    ],
    rules: [],
    note: "",
  };
};
