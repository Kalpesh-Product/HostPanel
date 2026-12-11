import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Archive,
  CheckCircle2,
  ExternalLink,
  FileText,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  Upload,
  X,
} from "lucide-react";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import {
  archiveComplianceDocument,
  createComplianceDocument,
  getComplianceDocumentFile,
  getComplianceDocuments,
  updateComplianceDocument,
  uploadComplianceDocumentFile,
} from "@/services/financeOps";

/**
 * Company compliance documents panel — rendered as a tab of the Statutory page.
 *
 * The register answers three questions an inspection asks in order: does the
 * document exist, is it still valid, and where is the original. Director KYC is
 * just another document type here, because separating "company papers" from
 * "director papers" is exactly how KYC renewals get missed.
 */

const DOCUMENT_TYPES = [
  "GST Registration",
  "PAN",
  "TAN",
  "Incorporation",
  "Trade Licence",
  "Fire NOC",
  "Lease Deed",
  "Insurance",
  "Director KYC",
  "Other",
];

const inputClass =
  "w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all";

const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

const FILE_ACCEPT =
  "application/pdf,image/jpeg,image/png,image/webp,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const formatBytes = (value: unknown) => {
  const bytes = Number(value || 0);
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const toIsoDate = (value: string) => {
  if (!value) return null;
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

const statusTone = (status: string) =>
  status === "Expired"
    ? "bg-rose-100 text-rose-700"
    : status === "Expiring soon"
      ? "bg-amber-100 text-amber-700"
      : status === "Valid"
        ? "bg-emerald-100 text-emerald-700"
        : "bg-slate-100 text-slate-600";

export default function ComplianceDocumentsPanel({ workspaceId }: { workspaceId?: string }) {
  const preferences = useWorkspacePreferences();
  const money = (value: number) =>
    formatWorkspaceCurrency(Number(value || 0), preferences.currency, { maximumFractionDigits: 0 });
  void money; // currency preference is loaded for consistent page context

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [includeArchived, setIncludeArchived] = useState(false);

  const [documents, setDocuments] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [form, setForm] = useState<any>(null);
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [openingId, setOpeningId] = useState("");

  const load = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const data: any = await getComplianceDocuments({
        documentType: typeFilter,
        includeArchived: includeArchived ? "true" : "false",
      }, workspaceId);
      setDocuments(Array.isArray(data?.documents) ? data.documents : []);
      setSummary(data?.summary || {});
    } catch (loadError: any) {
      setError(errorMessage(loadError, "Could not load compliance documents."));
    } finally {
      setIsLoading(false);
    }
  }, [typeFilter, includeArchived, workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const statCards = useMemo(
    () => [
      {
        key: "total",
        label: "Registered",
        value: String(summary.total ?? 0),
        sub: "Active documents in the register",
        icon: FileText,
        accent: "border-l-blue-500",
        iconClass: "bg-blue-50 text-blue-600",
      },
      {
        key: "valid",
        label: "Valid",
        value: String((summary.active ?? 0) - (summary.expired ?? 0)),
        sub: "In force today",
        icon: ShieldCheck,
        accent: "border-l-emerald-500",
        iconClass: "bg-emerald-50 text-emerald-600",
      },
      {
        key: "expiring",
        label: "Expiring soon",
        value: String(summary.expiringSoon ?? 0),
        sub: "Within 60 days",
        icon: ShieldAlert,
        accent: "border-l-amber-500",
        iconClass: "bg-amber-50 text-amber-600",
      },
      {
        key: "expired",
        label: "Expired",
        value: String(summary.expired ?? 0),
        sub: "Renew before the next inspection",
        icon: ShieldAlert,
        accent: "border-l-rose-500",
        iconClass: "bg-rose-50 text-rose-600",
      },
    ],
    [summary],
  );

  const openCreate = () => {
    setDocumentFile(null);
    setForm({
      documentType: "GST Registration",
      name: "",
      number: "",
      issuer: "",
      issueDate: "",
      expiryDate: "",
      documentUrl: "",
      attachment: null,
      responsiblePerson: "",
      notes: "",
    });
  };

  const openEdit = (document: any) => {
    setDocumentFile(null);
    setForm({
      id: document.id,
      documentType: document.documentType,
      name: document.name,
      number: document.number,
      issuer: document.issuer,
      issueDate: document.issueDate ? String(document.issueDate).slice(0, 10) : "",
      expiryDate: document.expiryDate ? String(document.expiryDate).slice(0, 10) : "",
      documentUrl: document.documentUrl,
      attachment: document.attachment || null,
      responsiblePerson: document.responsiblePerson,
      notes: document.notes,
    });
  };

  const openDocument = async (document: any) => {
    if (document.hasAttachment) {
      const preview = window.open("about:blank", "_blank");
      if (!preview) {
        toast.error("Allow pop-ups to open the uploaded copy.");
        return;
      }
      preview.opener = null;
      setOpeningId(document.id);
      try {
        const file = await getComplianceDocumentFile(document.id, workspaceId);
        if (preview.closed) return;
        const url = URL.createObjectURL(file);
        if (["application/pdf", "image/jpeg", "image/png", "image/webp", "text/csv"].includes(file.type)) {
          preview.location.replace(url);
        } else {
          preview.close();
          const link = window.document.createElement("a");
          link.href = url;
          link.download = document.attachment?.name || "compliance-document";
          link.click();
        }
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      } catch (error: any) {
        preview.close();
        toast.error(errorMessage(error, "Could not open the uploaded copy."));
      } finally {
        setOpeningId("");
      }
      return;
    }
    if (document.documentUrl) window.open(document.documentUrl, "_blank", "noopener,noreferrer");
  };

  const submit = async () => {
    if (!form) return;
    if (!String(form.name || "").trim()) {
      toast.error("Document name is required.");
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        documentType: form.documentType,
        name: form.name,
        number: form.number,
        issuer: form.issuer,
        issueDate: toIsoDate(form.issueDate),
        expiryDate: toIsoDate(form.expiryDate),
        documentUrl: form.documentUrl,
        responsiblePerson: form.responsiblePerson,
        notes: form.notes,
      };
      if (form.id) {
        const saved: any = await updateComplianceDocument(form.id, payload, workspaceId);
        // The file uploads after the record is saved, so a failed upload can
        // never leave a row pointing at a key that does not exist.
        if (documentFile) {
          try {
            await uploadComplianceDocumentFile(form.id, documentFile, workspaceId);
          } catch (uploadError: any) {
            toast.error(errorMessage(uploadError, "Document saved, but the file did not upload. Open it again to retry."));
          }
        }
        void saved;
        toast.success("Compliance document updated.");
      } else {
        const created: any = await createComplianceDocument(payload, workspaceId);
        const newId = created?.document?.id;
        if (documentFile && newId) {
          try {
            await uploadComplianceDocumentFile(String(newId), documentFile, workspaceId);
          } catch (uploadError: any) {
            toast.error(errorMessage(uploadError, "Document saved, but the file did not upload. Open it again to retry."));
          }
        }
        toast.success("Compliance document registered.");
      }
      setDocumentFile(null);
      setForm(null);
      await load();
    } catch (saveError: any) {
      toast.error(errorMessage(saveError, "Could not save this document."));
    } finally {
      setIsSaving(false);
    }
  };

  const toggleArchive = async (document: any) => {
    try {
      await archiveComplianceDocument(document.id, document.isActive, workspaceId);
      toast.success(document.isActive ? "Document archived." : "Document reactivated.");
      await load();
    } catch (archiveError: any) {
      toast.error(errorMessage(archiveError, "Could not update this document."));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11px] font-pmedium text-slate-700 shadow-sm outline-none"
          >
            <option value="All">All document types</option>
            {DOCUMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600 shadow-sm">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(event) => setIncludeArchived(event.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300"
            />
            Show archived
          </label>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-700"
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-pmedium text-white shadow-sm transition-all hover:bg-primary/95"
        >
          <Plus size={14} /> Register document
        </button>
      </div>

      {error ? (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-pmedium text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-wider text-rose-700"
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              className={`flex items-center justify-between rounded-[2rem] border border-slate-100 bg-white p-5 shadow-sm transition-all hover:shadow-md border-l-4 ${card.accent}`}
            >
              <div className="min-w-0">
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{card.label}</p>
                <p className="mt-1 truncate text-[15px] font-pmedium text-slate-900">{card.value}</p>
                <p className="mt-0.5 truncate text-[10px] text-slate-400">{card.sub}</p>
              </div>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${card.iconClass}`}>
                <Icon size={18} />
              </span>
            </div>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left">
            <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
              <tr>
                <th className="px-5 py-3">Document</th>
                <th className="px-3 py-3">Number</th>
                <th className="px-3 py-3">Issuer</th>
                <th className="px-3 py-3">Issued</th>
                <th className="px-3 py-3">Expires</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {documents.map((document) => (
                <tr key={document.id} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                  <td className="px-5 py-3">
                    <p className="truncate font-pmedium text-slate-900">{document.name}</p>
                    <p className="truncate text-[9px] uppercase tracking-wider text-slate-400">
                      {document.documentType}
                      {document.responsiblePerson ? ` · ${document.responsiblePerson}` : ""}
                      {!document.isActive ? " · archived" : ""}
                      {document.hasAttachment ? " · copy uploaded" : ""}
                    </p>
                  </td>
                  <td className="px-3 py-3">{document.number || "—"}</td>
                  <td className="px-3 py-3">{document.issuer || "—"}</td>
                  <td className="px-3 py-3">{document.issueDateLabel || "—"}</td>
                  <td className="px-3 py-3">
                    {document.expiryDateLabel || "No expiry"}
                    {document.daysToExpiry !== null && document.daysToExpiry >= 0 ? (
                      <span className="ml-1 text-[9px] uppercase tracking-wider text-slate-400">
                        ({document.daysToExpiry}d)
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wider ${statusTone(document.status)}`}
                    >
                      {document.status}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {document.hasAttachment ? (
                        <button
                          type="button"
                          onClick={() => void openDocument(document)}
                          disabled={openingId === document.id}
                          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-blue-200 hover:text-blue-700 disabled:opacity-50"
                          title="Open the uploaded copy (link expires in 5 minutes)"
                        >
                          <FileText size={13} />
                        </button>
                      ) : document.documentUrl ? (
                        <button
                          type="button"
                          onClick={() => void openDocument(document)}
                          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-blue-200 hover:text-blue-700"
                          title="Open the saved link"
                        >
                          <ExternalLink size={13} />
                        </button>
                      ) : (
                        <span
                          className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-amber-600"
                          title="No copy attached — upload the paper so an inspection can be answered"
                        >
                          <ShieldAlert size={13} />
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(document)}
                        className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-blue-200 hover:text-blue-700"
                        title="Edit"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleArchive(document)}
                        className={`rounded-lg border p-2 transition ${
                          document.isActive
                            ? "border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:text-rose-600"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700"
                        }`}
                        title={document.isActive ? "Archive" : "Reactivate"}
                      >
                        {document.isActive ? <Archive size={13} /> : <CheckCircle2 size={13} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!documents.length && !isLoading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-[11px] text-slate-400">
                    No documents registered yet. Start with GST registration, the lease deed and each director's KYC.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {summary.missingDocumentLink ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-pmedium text-amber-800">
          {summary.missingDocumentLink} registered document{summary.missingDocumentLink === 1 ? "" : "s"} have no copy
          linked. A register without the paper is only a reminder.
        </div>
      ) : null}

      {form ? (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-[#0F172A]/80 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-2xl">
            <div className="flex shrink-0 items-start justify-between border-b border-slate-100 bg-slate-50 px-6 py-5">
              <div>
                <span className="mb-2 inline-block rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-widest text-blue-600">
                  Compliance
                </span>
                <h2 className="text-lg font-pmedium text-slate-900">
                  {form.id ? "Edit document" : "Register compliance document"}
                </h2>
                <p className="mt-0.5 text-[10px] font-pmedium uppercase text-slate-400">
                  Registrations, licences and director KYC
                </p>
              </div>
              <button
                type="button"
                onClick={() => setForm(null)}
                className="rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-8">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                    Document type <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={form.documentType}
                    onChange={(event) => setForm({ ...form, documentType: event.target.value })}
                    className={inputClass}
                  >
                    {DOCUMENT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                    Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    className={inputClass}
                    placeholder="GST registration — Karnataka"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                    Number
                  </label>
                  <input
                    value={form.number}
                    onChange={(event) => setForm({ ...form, number: event.target.value })}
                    className={inputClass}
                    placeholder="29ABCDE1234F1Z5 / PAN / TAN"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                    Issuer
                  </label>
                  <input
                    value={form.issuer}
                    onChange={(event) => setForm({ ...form, issuer: event.target.value })}
                    className={inputClass}
                    placeholder="GST Department / MCA / BBMP"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                    Issue date
                  </label>
                  <input
                    type="date"
                    value={form.issueDate}
                    onChange={(event) => setForm({ ...form, issueDate: event.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                    Expiry date
                  </label>
                  <input
                    type="date"
                    value={form.expiryDate}
                    onChange={(event) => setForm({ ...form, expiryDate: event.target.value })}
                    className={inputClass}
                  />
                  <p className="text-[9px] text-slate-400">Leave blank for documents that never expire.</p>
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                    Document copy
                  </label>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-blue-600">
                          <Upload size={14} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[12px] font-pmedium text-slate-800">Upload document</p>
                          <p className="text-[10px] text-slate-500">PDF, Word, Excel or an image. Up to 20 MB.</p>
                        </div>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-2 text-[10px] font-pmedium uppercase tracking-wider text-white shadow-sm transition hover:bg-blue-700">
                        {documentFile ? "Change file" : form.attachment ? "Replace file" : "Choose file"}
                        <input
                          type="file"
                          accept={FILE_ACCEPT}
                          className="hidden"
                          onChange={(event) => setDocumentFile(event.target.files?.[0] ?? null)}
                        />
                      </label>
                    </div>
                    {documentFile ? (
                      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-emerald-700">
                        <FileText size={12} />
                        <span className="truncate">{documentFile.name}</span>
                        {formatBytes(documentFile.size) ? (
                          <span className="text-emerald-600/80">{formatBytes(documentFile.size)}</span>
                        ) : null}
                        <span className="text-slate-400">uploads when you save</span>
                      </p>
                    ) : form.attachment ? (
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                        <FileText size={12} />
                        <span className="truncate">{form.attachment.name}</span>
                        {formatBytes(form.attachment.size) ? (
                          <span className="text-slate-400">{formatBytes(form.attachment.size)}</span>
                        ) : null}
                        {form.id ? (
                          <button
                            type="button"
                            onClick={() => void openDocument({ id: form.id, hasAttachment: true, attachment: form.attachment })}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[9px] font-pmedium uppercase tracking-wider text-slate-600 transition hover:border-blue-200 hover:text-blue-700"
                          >
                            Open
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <p className="mt-2 text-[10px] text-slate-400">No copy uploaded yet.</p>
                    )}
                  </div>
                  <div className="rounded-xl border border-dashed border-slate-200 px-3 py-2">
                    <label className="flex items-center gap-1.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-400">
                      <Link2 size={11} /> Or add a link instead
                    </label>
                    <input
                      value={form.documentUrl}
                      onChange={(event) => setForm({ ...form, documentUrl: event.target.value })}
                      className={`${inputClass} mt-1`}
                      placeholder="https://…"
                    />
                    <p className="mt-1 text-[9px] text-slate-400">
                      Existing links are kept. You can save a link and an uploaded copy together.
                    </p>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                    Responsible person
                  </label>
                  <input
                    value={form.responsiblePerson}
                    onChange={(event) => setForm({ ...form, responsiblePerson: event.target.value })}
                    className={inputClass}
                    placeholder="Who holds the original"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(event) => setForm({ ...form, notes: event.target.value })}
                    className={inputClass}
                    placeholder="Renewal fee, filing portal login owner, inspection remarks…"
                  />
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4">
              <button
                type="button"
                onClick={() => setForm(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submit()}
                disabled={isSaving}
                className="rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
              >
                {isSaving ? "Saving…" : form.id ? "Save changes" : "Register document"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
