import FinanceAuditEvent from "../models/FinanceAuditEvent.js";
import { assertFinancePaymentActor, getActorName } from "./incomeLedgerService.js";

/**
 * Append-only audit trail for finance writes.
 *
 * Two hard rules:
 *  1. Writing an audit row must NEVER break the business transaction. A failure
 *     is swallowed on purpose — losing evidence is bad, losing a recorded payment
 *     is worse.
 *  2. Reading the trail is finance-privileged, exactly like the money itself.
 *     Front-desk staff must not be able to reconstruct what the company pays.
 */

export type FinanceAuditInput = {
  workspaceId: any;
  userId: any;
  action: string;
  entityType: string;
  entityId?: string;
  entityLabel?: string;
  amount?: number | null;
  previousValue?: any;
  nextValue?: any;
  note?: string;
  actorRole?: string;
  /** Pass the already-resolved name to avoid an extra user lookup in hot paths. */
  actorName?: string;
};

export async function recordFinanceAudit(input: FinanceAuditInput): Promise<void> {
  try {
    if (!input?.workspaceId || !input?.action || !input?.entityType) return;
    const actorName = input.actorName || (await getActorName(input.userId));
    await FinanceAuditEvent.create({
      workspaceId: input.workspaceId,
      action: String(input.action).slice(0, 80),
      entityType: String(input.entityType).slice(0, 40),
      entityId: String(input.entityId || "").slice(0, 120),
      entityLabel: String(input.entityLabel || "").slice(0, 200),
      amount: typeof input.amount === "number" && Number.isFinite(input.amount) ? input.amount : null,
      previousValue: input.previousValue ?? null,
      nextValue: input.nextValue ?? null,
      note: String(input.note || "").slice(0, 500),
      actorUserId: input.userId || null,
      actorName: actorName || "",
      actorRole: String(input.actorRole || "").slice(0, 80),
    });
  } catch {
    // Intentionally swallowed — see rule 1 above.
  }
}

function safeString(value: any, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

export async function listFinanceAuditEvents(workspaceId: any, userId: any, query: any = {}) {
  await assertFinancePaymentActor(workspaceId, userId);

  const filter: any = { workspaceId };
  const entityType = safeString(query.entityType);
  if (entityType && entityType !== "All") filter.entityType = entityType;

  const search = safeString(query.search);
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(escaped, "i");
    filter.$or = [{ action: rx }, { entityLabel: rx }, { actorName: rx }, { entityId: rx }];
  }

  const limitRaw = Number(query.limit);
  const limit = Math.min(Math.max(Number.isFinite(limitRaw) ? Math.trunc(limitRaw) : 100, 1), 300);

  const events: any[] = await FinanceAuditEvent.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return {
    events: events.map((event: any) => ({
      id: String(event?._id || ""),
      action: safeString(event?.action),
      entityType: safeString(event?.entityType),
      entityId: safeString(event?.entityId),
      entityLabel: safeString(event?.entityLabel),
      amount: event?.amount ?? null,
      note: safeString(event?.note),
      actorName: safeString(event?.actorName, "System"),
      actorRole: safeString(event?.actorRole),
      at: event?.createdAt || null,
    })),
    summary: {
      total: events.length,
      todayCount: events.filter((event: any) => {
        if (!event?.createdAt) return false;
        const created = new Date(event.createdAt);
        const now = new Date();
        return (
          created.getUTCFullYear() === now.getUTCFullYear() &&
          created.getUTCMonth() === now.getUTCMonth() &&
          created.getUTCDate() === now.getUTCDate()
        );
      }).length,
    },
  };
}
