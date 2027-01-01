import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Upload,
  X,
  Headphones,
  AlertCircle,
  AlertTriangle,
  Clock,
  CheckCircle2,
  UserCheck,
  Eye,
  FileText,
  Plus,
  Pencil,
  Trash2,
  Paperclip,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";
import { useLocation } from "react-router-dom";
import useAxiosPrivate from "../../hooks/useAxiosPrivate";
import useDashboardAccess from "../../hooks/useDashboardAccess";
import { canExportReports } from "../../utils/workspacePlanAccess";
import PageFrame from "../../components/Pages/PageFrame";
import PageShell from "../../components/page/PageShell";
import ModuleHeader from "../../components/page/ModuleHeader";
import MetricCardGrid, {
  type MetricCard,
} from "../../components/page/MetricCardGrid";
import DataTable from "../../components/page/DataTable";
import { statusPillClass } from "../../lib/status-pill";
import { createReport } from "../../services/reports";
import ExportReportModal, {
  type ExportParams,
} from "@/components/ExportReportModal";
import ReportExportButton from "@/components/ReportExportButton";
import { isDateInExportPeriod } from "@/utils/export-period";
import { downloadReportFile } from "../../utils/report-download";
import useReadOnlySession from "../../hooks/useReadOnlySession";
import { CustomerSupportSkeleton } from "../../components/ui/Skeleton";
import { getStoredUser } from "../../lib/auth-session";
import {
  LocalAttachmentList,
  StoredAttachmentList,
} from "../../components/AttachmentPreview";
import UnitScopeSelector, {
  unitScopeQueryParam,
  useUnitScopeOptions,
  type UnitScope,
} from "../../components/UnitScopeSelector";

type TicketStatus =
  | "Open"
  | "Accepted"
  | "In Progress"
  | "Resolved"
  | "Closed"
  | "Pending"
  | "Escalated"
  | "Rejected"
  | "Draft";

type SupportTicket = {
  id: string;
  ticketId: string;
  title: string;
  description: string;
  status: TicketStatus;
  requestedAt: string;
  requestedByName: string;
  requestedByEmail: string;
  acceptedByName: string;
  acceptedByEmail: string;
  resolvedByName: string;
  resolvedByEmail: string;
  role: string;
  department: string | null;
  workspaceName: string;
  pageUrl: string;
  image: { id: string; url: string };
  images: { id: string; url: string; name?: string }[];
  resolutionMessage: string;
  resolutionAttachment: { id: string; url: string };
  resolvedAt: string | null;
  closedByUserAt: string | null;
};

type SupportPayload = {
  raised: SupportTicket[];
  history: SupportTicket[];
};

const getTicketAttachments = (
  ticket: Pick<SupportTicket, "image" | "images">,
) =>
  ticket.images?.length
    ? ticket.images
    : ticket.image?.url
      ? [{ ...ticket.image, name: "Uploaded attachment" }]
      : [];

type SupportTicketDraft = {
  title: string;
  description: string;
  pageUrl: string;
  savedAt: string;
};

const SUPPORT_TICKETS_API = "/api/tickets/support-tickets";
// Same limits the server enforces in supportTicketControllers.ts.
const TITLE_MAX = 180;
const DESCRIPTION_MAX = 3000;
const PAGE_URL_MAX = 500;
const isValidPageUrl = (value: string) =>
  !value || value.startsWith("/") || /^https?:\/\/\S+$/i.test(value);
const PAGE_URL_ERROR =
  "Page URL must start with / or http(s):// — e.g. /extra-common-modules/assets.";
const SUPPORT_DRAFT_KEY_PREFIX = "hostpanel_support_ticket_draft";
const SUPPORT_DRAFT_DB_NAME = "hostpanel-support-ticket-drafts";
const SUPPORT_DRAFT_DB_STORE = "attachments";

const getSupportDraftKey = (workspaceOverride?: string) => {
  const user = getStoredUser();
  const workspaceId =
    workspaceOverride ||
    user?.workspaceMembership?.workspace ||
    user?.primaryWorkspace ||
    user?.workspaceId ||
    "workspace";
  const userId = user?._id || user?.id || user?.email || "user";
  return `${SUPPORT_DRAFT_KEY_PREFIX}:${workspaceId}:${userId}`;
};

const openSupportDraftDatabase = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(SUPPORT_DRAFT_DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(SUPPORT_DRAFT_DB_STORE)) {
        request.result.createObjectStore(SUPPORT_DRAFT_DB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const readSupportDraftAttachment = async (draftKey: string) => {
  const database = await openSupportDraftDatabase();
  try {
    return await new Promise<File[]>((resolve, reject) => {
      const request = database
        .transaction(SUPPORT_DRAFT_DB_STORE, "readonly")
        .objectStore(SUPPORT_DRAFT_DB_STORE)
        .get(draftKey);
      request.onsuccess = () => {
        const stored = request.result;
        if (Array.isArray(stored)) {
          resolve(stored.filter((entry) => entry instanceof File));
        } else if (stored instanceof File) {
          resolve([stored]);
        } else {
          resolve([]);
        }
      };
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
};

const writeSupportDraftAttachment = async (draftKey: string, files: File[]) => {
  const database = await openSupportDraftDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(
        SUPPORT_DRAFT_DB_STORE,
        "readwrite",
      );
      const store = transaction.objectStore(SUPPORT_DRAFT_DB_STORE);
      if (files && files.length) store.put(files, draftKey);
      else store.delete(draftKey);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
};

const capitalizeFirst = (value?: string | null) => {
  if (!value) return "-";
  return value.charAt(0).toUpperCase() + value.slice(1);
};

const formatDate = (value?: string | null) => {
  if (!value) return "-";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "-";
  return parsed.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function CustomerSupportPage({
  modulePage,
}: {
  modulePage?: "raised" | "resolved";
} = {}) {
  const axios = useAxiosPrivate();
  const location = useLocation();
  const { plan, roleBand } = useDashboardAccess();
  const { canSwitch: canSwitchUnits } = useUnitScopeOptions();
  const { isReadOnly, readOnlyTooltip } = useReadOnlySession();
  const showReportExports = canExportReports(plan);
  const canSelectUnit =
    plan !== "basic" &&
    (roleBand === "owner" || roleBand === "super_admin") &&
    canSwitchUnits;
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const [activeTab, setActiveTab] = useState<"raised" | "resolved">(
    () => modulePage || (location.state?.tab === "resolved" ? "resolved" : "raised"),
  );

  useEffect(() => {
    if (modulePage) setActiveTab(modulePage);
  }, [modulePage]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(
    null,
  );
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPageUrl, setEditPageUrl] = useState("");
  const [editImageFiles, setEditImageFiles] = useState<File[]>([]);
  const [editAttachmentError, setEditAttachmentError] = useState("");
  const [supportData, setSupportData] = useState<SupportPayload>({
    raised: [],
    history: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isRemovingDraft, setIsRemovingDraft] = useState(false);
  const [savedDraft, setSavedDraft] = useState<SupportTicketDraft | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pageUrl, setPageUrl] = useState("");
  const [followUpDescription, setFollowUpDescription] = useState("");
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [attachmentError, setAttachmentError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [isExportingReport, setIsExportingReport] = useState("");
  const [showExportModal, setShowExportModal] = useState(false);
  const draftStorageKey = useMemo(
    () =>
      getSupportDraftKey(
        unitScope !== "current" && unitScope !== "all" ? unitScope : undefined,
      ),
    [unitScope],
  );

  const draftTicket = useMemo<SupportTicket | null>(
    () =>
      savedDraft
        ? {
            id: "local-support-ticket-draft",
            ticketId: "DRAFT",
            title:
              String(savedDraft.title || "").trim() || "Untitled support issue",
            description: String(savedDraft.description || ""),
            status: "Draft",
            requestedAt: savedDraft.savedAt || new Date().toISOString(),
            requestedByName: "You",
            requestedByEmail: "",
            acceptedByName: "",
            acceptedByEmail: "",
            resolvedByName: "",
            resolvedByEmail: "",
            role: "",
            department: null,
            workspaceName: "",
            pageUrl: String(savedDraft.pageUrl || ""),
            image: { id: "", url: "" },
            images: [],
            resolutionMessage: "",
            resolutionAttachment: { id: "", url: "" },
            resolvedAt: null,
            closedByUserAt: null,
          }
        : null,
    [savedDraft],
  );

  const currentList = useMemo(
    () =>
      activeTab === "raised"
        ? draftTicket
          ? [draftTicket, ...supportData.raised]
          : supportData.raised
        : supportData.history,
    [activeTab, draftTicket, supportData],
  );

  const allTickets = useMemo(
    () => [
      ...(draftTicket ? [draftTicket] : []),
      ...supportData.raised,
      ...supportData.history,
    ],
    [draftTicket, supportData],
  );
  const openCount = useMemo(
    () => allTickets.filter((t) => t.status === "Open").length,
    [allTickets],
  );
  const acceptedCount = useMemo(
    () => allTickets.filter((t) => t.status === "Accepted").length,
    [allTickets],
  );
  const inProgressCount = useMemo(
    () => allTickets.filter((t) => t.status === "In Progress").length,
    [allTickets],
  );
  const resolvedOnlyCount = useMemo(
    () => supportData.history.filter((t) => t.status === "Resolved").length,
    [supportData.history],
  );
  const closedOnlyCount = useMemo(
    () => supportData.history.filter((t) => t.status === "Closed").length,
    [supportData.history],
  );
  const resolvedThisMonthCount = useMemo(() => {
    const now = new Date();
    return supportData.history.filter((t) => {
      const when = new Date(t.resolvedAt || t.closedByUserAt || "");
      return (
        !Number.isNaN(when.getTime()) &&
        when.getFullYear() === now.getFullYear() &&
        when.getMonth() === now.getMonth()
      );
    }).length;
  }, [supportData.history]);

  const filteredList = useMemo(() => {
    let list = currentList;
    if (activeTab === "raised" && statusFilter !== "All") {
      list = list.filter((t) => t.status === statusFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.ticketId?.toLowerCase().includes(q) ||
          t.title?.toLowerCase().includes(q) ||
          t.requestedByName?.toLowerCase().includes(q) ||
          t.status?.toLowerCase().includes(q),
      );
    }
    return list;
  }, [activeTab, currentList, searchQuery, statusFilter]);

  const loadTickets = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await axios.get(SUPPORT_TICKETS_API, {
        params: canSelectUnit ? unitScopeQueryParam(unitScope) : undefined,
      });
      const payload = response?.data?.data || {};
      setSupportData({
        raised: Array.isArray(payload?.raised) ? payload.raised : [],
        history: Array.isArray(payload?.history) ? payload.history : [],
      });
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Failed to load support tickets.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [axios, canSelectUnit, unitScope]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    try {
      const rawDraft = localStorage.getItem(draftStorageKey);
      setSavedDraft(
        rawDraft ? (JSON.parse(rawDraft) as SupportTicketDraft) : null,
      );
    } catch {
      setSavedDraft(null);
    }
  }, [draftStorageKey]);

  const resetCreateForm = () => {
    setTitle("");
    setDescription("");
    setPageUrl("");
    setImageFiles([]);
    setAttachmentError("");
  };

  const restoreDraft = async () => {
    resetCreateForm();
    try {
      const rawDraft = localStorage.getItem(draftStorageKey);
      if (rawDraft) {
        const draft = JSON.parse(rawDraft) as Partial<SupportTicketDraft>;
        setSavedDraft(draft as SupportTicketDraft);
        setTitle(String(draft.title || ""));
        setDescription(String(draft.description || ""));
        setPageUrl(String(draft.pageUrl || ""));
      }
      const storedFiles = await readSupportDraftAttachment(draftStorageKey);
      setImageFiles(storedFiles);
    } catch {
      toast.error("The saved ticket draft could not be restored.");
    }
  };

  const openCreateModal = () => {
    setIsCreateModalOpen(true);
    void restoreDraft();
  };

  const saveDraft = async () => {
    if (
      !title.trim() &&
      !description.trim() &&
      !pageUrl.trim() &&
      !imageFiles.length
    ) {
      toast.error("Add ticket details before saving a draft.");
      return;
    }

    try {
      setIsSavingDraft(true);
      const draft: SupportTicketDraft = {
        title,
        description,
        pageUrl,
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem(draftStorageKey, JSON.stringify(draft));
      await writeSupportDraftAttachment(draftStorageKey, imageFiles);
      setSavedDraft(draft);
      setIsCreateModalOpen(false);
      toast.success("Ticket saved as draft. It has not been submitted.");
    } catch {
      toast.error("Failed to save the ticket draft.");
    } finally {
      setIsSavingDraft(false);
    }
  };

  const clearDraft = () => {
    setSavedDraft(null);
    try {
      localStorage.removeItem(draftStorageKey);
    } catch {
      // The ticket is already submitted; draft cleanup is best effort only.
    }
    void writeSupportDraftAttachment(draftStorageKey, []).catch(
      () => undefined,
    );
  };

  const removeDraft = async () => {
    try {
      if (!window.confirm("Remove this ticket draft? This cannot be undone."))
        return;

      setIsRemovingDraft(true);
      await writeSupportDraftAttachment(draftStorageKey, []);
      localStorage.removeItem(draftStorageKey);
      setSavedDraft(null);
      resetCreateForm();
      toast.success("Ticket draft removed.");
    } catch {
      toast.error("Failed to remove the ticket draft.");
    } finally {
      setIsRemovingDraft(false);
    }
  };

  const ALLOWED_ATTACHMENT_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "text/csv",
  ];
  const MAX_ATTACHMENTS = 5;
  const MAX_ATTACHMENT_SIZE_MB = 5;

  const handleAttachmentFilesSelected = (fileList: FileList | null) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;

    const accepted: File[] = [];
    let error = "";

    for (const file of incoming) {
      if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
        error = "Only PNG, JPG, WEBP, PDF or CSV files are allowed.";
        continue;
      }
      if (file.size > MAX_ATTACHMENT_SIZE_MB * 1024 * 1024) {
        error = `Each file must be under ${MAX_ATTACHMENT_SIZE_MB}MB.`;
        continue;
      }
      accepted.push(file);
    }

    setImageFiles((current) => {
      const combined = [...current, ...accepted];
      if (combined.length > MAX_ATTACHMENTS) {
        error = `You can attach up to ${MAX_ATTACHMENTS} files.`;
        return combined.slice(0, MAX_ATTACHMENTS);
      }
      return combined;
    });
    setAttachmentError(error);
  };

  const removeAttachmentFile = (index: number) => {
    setImageFiles((current) => current.filter((_, i) => i !== index));
    setAttachmentError("");
  };

  const submitTicket = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim() || !description.trim()) return;
    if (!isValidPageUrl(pageUrl.trim())) {
      toast.error(PAGE_URL_ERROR);
      return;
    }

    try {
      setIsSubmitting(true);
      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("description", description.trim());
      if (pageUrl.trim()) formData.append("pageUrl", pageUrl.trim());
      if (canSelectUnit && unitScope !== "current" && unitScope !== "all") {
        formData.append("workspaceId", unitScope);
      }
      imageFiles.forEach((file) => formData.append("images", file));

      await axios.post(SUPPORT_TICKETS_API, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      clearDraft();
      toast.success("Support ticket submitted.");
      resetCreateForm();
      setIsCreateModalOpen(false);
      setActiveTab("raised");
      await loadTickets();
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Failed to submit support ticket.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const closeTicket = async (ticket: SupportTicket) => {
    try {
      setIsSubmitting(true);
      await axios.patch(`${SUPPORT_TICKETS_API}/${ticket.id}/close`);
      toast.success(`Ticket ${ticket.ticketId} closed.`);
      await loadTickets();
      setIsDetailsModalOpen(false);
      setSelectedTicket(null);
      setActiveTab("resolved");
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to close ticket.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitFollowUp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedTicket) return;

    try {
      setIsSubmitting(true);
      await axios.post(
        `${SUPPORT_TICKETS_API}/${selectedTicket.id}/follow-up`,
        {
          description: followUpDescription.trim(),
        },
      );
      toast.success("Follow-up issue raised successfully.");
      setIsFollowUpModalOpen(false);
      setIsDetailsModalOpen(false);
      setSelectedTicket(null);
      setFollowUpDescription("");
      await loadTickets();
      setActiveTab("raised");
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Failed to create follow-up ticket.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditModal = (ticket: SupportTicket) => {
    setSelectedTicket(ticket);
    setEditTitle(ticket.title || "");
    setEditDescription(ticket.description || "");
    setEditPageUrl(ticket.pageUrl || "");
    setEditImageFiles([]);
    setEditAttachmentError("");
    setIsEditModalOpen(true);
  };

  const submitEditTicket = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedTicket || !editTitle.trim() || !editDescription.trim()) return;
    // An unchanged legacy URL stays editable (server skips it too).
    if (editPageUrl.trim() !== (selectedTicket.pageUrl || "") && !isValidPageUrl(editPageUrl.trim())) {
      toast.error(PAGE_URL_ERROR);
      return;
    }

    try {
      setIsSubmitting(true);
      const formData = new FormData();
      formData.append("title", editTitle.trim());
      formData.append("description", editDescription.trim());
      formData.append("pageUrl", editPageUrl.trim());
      editImageFiles.forEach((file) => formData.append("images", file));

      await axios.patch(
        `${SUPPORT_TICKETS_API}/${selectedTicket.id}`,
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      toast.success("Support ticket updated.");
      setIsEditModalOpen(false);
      setIsDetailsModalOpen(false);
      setSelectedTicket(null);
      await loadTickets();
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Failed to update support ticket.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditAttachmentFilesSelected = (fileList: FileList | null) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;

    const accepted: File[] = [];
    let error = "";

    for (const file of incoming) {
      if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
        error = "Only PNG, JPG, WEBP, PDF or CSV files are allowed.";
        continue;
      }
      if (file.size > MAX_ATTACHMENT_SIZE_MB * 1024 * 1024) {
        error = `Each file must be under ${MAX_ATTACHMENT_SIZE_MB}MB.`;
        continue;
      }
      accepted.push(file);
    }

    setEditImageFiles((current) => {
      const combined = [...current, ...accepted];
      if (combined.length > MAX_ATTACHMENTS) {
        error = `You can attach up to ${MAX_ATTACHMENTS} files.`;
        return combined.slice(0, MAX_ATTACHMENTS);
      }
      return combined;
    });
    setEditAttachmentError(error);
  };

  const removeEditAttachmentFile = (index: number) => {
    setEditImageFiles((current) => current.filter((_, i) => i !== index));
    setEditAttachmentError("");
  };

  const handleExportIssues = async ({
    format,
    dataWindow,
    period,
    reportMonth,
    dateFrom,
    dateTo,
  }: ExportParams) => {
    const reportFormat = format === "Excel" ? "Excel" : "PDF";
    const exportableList = filteredList
      .filter((ticket) => ticket.status !== "Draft")
      .filter((ticket) =>
        isDateInExportPeriod(
          ticket.requestedAt || ticket.createdAt || ticket.updatedAt,
          { dateFrom, dateTo },
        ),
      );
    if (!exportableList.length) {
      toast.error("There are no submitted issues to export.");
      return;
    }
    setIsExportingReport(reportFormat);
    try {
      const response = await createReport({
        title:
          activeTab === "resolved"
            ? "Customer Support Issue History"
            : "Customer Support Issues Raised",
        department: "Customer Support",
        category: "Other",
        dataWindow,
        reportMonth,
        period:
          period ||
          (activeTab === "resolved" ? "Issue History" : "Issues Raised"),
        generatedBy: "Customer Support",
        format: reportFormat,
        description: `Customer support ${activeTab === "resolved" ? "issue history" : "raised issues"} export.`,
        sourceType: "custom",
        sourceRef:
          activeTab === "resolved"
            ? "customer-support-history"
            : "customer-support-raised",
        reportRows: exportableList.slice(0, 100).map((ticket, index) => ({
          label: `${index + 1}. ${ticket.ticketId || "Ticket"} - ${ticket.title || "Support issue"}`,
          value: [
            ticket.status,
            formatDate(ticket.requestedAt),
            ticket.requestedByName || "Unknown requester",
            ticket.acceptedByName || "Not accepted",
            ticket.resolvedByName || "Not resolved",
          ].join(" | "),
        })),
        monthlyData: [],
      });
      await downloadReportFile(response?.data?.download?.url, {
        openInNewTab: false,
      });
      toast.success(`${reportFormat} support report saved to Reports.`);
      window.dispatchEvent(new Event("reports:refresh"));
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Failed to export support issues.",
      );
    } finally {
      setIsExportingReport("");
    }
  };

  // Drafts live only in this browser and are not sent yet, so they stay out of
  // the totals (matches the Customer Support dashboard).
  const totalRaised = supportData.raised.length;
  const totalHistory = supportData.history.length;
  const shareOf = (value: number, total: number) =>
    total ? Math.round((value / total) * 100) : 0;

  const summaryCards: MetricCard[] =
    activeTab === "raised"
      ? [
          {
            label: "Total Raised",
            value: totalRaised,
            note: `${openCount} open \u00b7 ${inProgressCount} in progress`,
            badge: `${acceptedCount} accepted`,
            progress: shareOf(openCount + acceptedCount + inProgressCount, totalRaised),
            icon: AlertCircle,
            tone: "blue",
          },
          {
            label: "Open (Raised)",
            value: openCount,
            note: `${shareOf(openCount, totalRaised)}% await first action`,
            badge: openCount ? "Waiting" : "Clear",
            progress: shareOf(openCount, totalRaised),
            icon: AlertTriangle,
            tone: "amber",
          },
          {
            label: "Accepted",
            value: acceptedCount,
            note: `${shareOf(acceptedCount, totalRaised)}% acknowledged`,
            badge: acceptedCount ? "Acknowledged" : "None",
            progress: shareOf(acceptedCount, totalRaised),
            icon: UserCheck,
            tone: "violet",
          },
          {
            label: "In Progress",
            value: inProgressCount,
            note: `${shareOf(inProgressCount, totalRaised)}% being resolved`,
            badge: inProgressCount ? "Active work" : "None",
            progress: shareOf(inProgressCount, totalRaised),
            icon: Clock,
            tone: "cyan",
          },
        ]
      : [
          {
            label: "Total Resolved",
            value: totalHistory,
            note: `${resolvedOnlyCount} resolved \u00b7 ${closedOnlyCount} closed`,
            badge: `${resolvedThisMonthCount} this month`,
            progress: shareOf(resolvedOnlyCount, totalHistory),
            icon: AlertCircle,
            tone: "blue",
          },
          {
            label: "Resolved",
            value: resolvedOnlyCount,
            note: `${shareOf(resolvedOnlyCount, totalHistory)}% with a closure note`,
            badge: resolvedOnlyCount ? "Completed" : "None",
            progress: shareOf(resolvedOnlyCount, totalHistory),
            icon: CheckCircle2,
            tone: "emerald",
          },
          {
            label: "Closed",
            value: closedOnlyCount,
            note: `${shareOf(closedOnlyCount, totalHistory)}% closed by you`,
            badge: closedOnlyCount ? "Closed" : "None",
            progress: shareOf(closedOnlyCount, totalHistory),
            icon: FileText,
            tone: "slate",
          },
          {
            label: "Resolved This Month",
            value: resolvedThisMonthCount,
            note: "Closed in the current calendar month",
            badge: "This month",
            progress: shareOf(resolvedThisMonthCount, totalHistory),
            icon: Clock,
            tone: "cyan",
          },
        ];

  if (isLoading) {
    return (
      <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
        <PageFrame>
          <CustomerSupportSkeleton />
        </PageFrame>
      </div>
    );
  }

  return (
    <>
    <PageShell>
      {/* 1. HEADER */}
      <ModuleHeader
        tourId="cs-header"
        icon={Headphones}
        title={
          modulePage
            ? activeTab === "raised"
              ? "Issues Raised"
              : "Resolved Issues"
            : "Customer Support"
        }
        subtitle={
          activeTab === "raised"
            ? "Raise issues to the WoNo Team — every ticket is sent to the WoNo Team for reference and resolution."
            : "Review resolved and closed ticket history."
        }
        actions={
          canSelectUnit || showReportExports ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {canSelectUnit ? (
                <div data-tour="cs-unit-scope">
                  <UnitScopeSelector
                    value={unitScope}
                    onChange={setUnitScope}
                  />
                </div>
              ) : null}
              {showReportExports ? (
                <ReportExportButton
                  onClick={() => setShowExportModal(true)}
                  isExporting={Boolean(isExportingReport)}
                  aria-label="Export support issues"
                />
              ) : null}
            </div>
          ) : undefined
        }
      />

      {/* 2. STAT CARDS */}
      <MetricCardGrid tourId="cs-summary" columns={4} cards={summaryCards} />

      {/* 3. MAIN TABS */}
          {!modulePage ? (
          <div data-tour="cs-tabs" className="mb-3 tab-strip flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setActiveTab("raised")}
              className={`flex-1 rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${
                activeTab === "raised"
                  ? "bg-[#2563EB] text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              Issues Raised
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("resolved")}
              className={`flex-1 rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${
                activeTab === "resolved"
                  ? "bg-[#2563EB] text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              Issue Resolved
            </button>
          </div>
          ) : null}

      {/* 4. DATA PANEL */}
      <DataTable
        tableTourId="cs-table"
        searchTourId="cs-search"
        rows={filteredList}
        rowKey={(ticket) => ticket.id}
        pageSize={15}
        emptyText="No issues found."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search tickets..."
        filters={
          activeTab === "raised" ? (
            <div data-tour="cs-status-filters" className="relative flex items-center">
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter issues by status"
                className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
              >
                {[
                  { value: "All", label: "All statuses" },
                  { value: "Draft", label: "Draft" },
                  { value: "Open", label: "Open" },
                  { value: "Accepted", label: "Accepted" },
                  { value: "In Progress", label: "In Progress" },
                ].map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute right-3 text-slate-400"
              />
            </div>
          ) : undefined
        }
        toolbarActions={
          activeTab === "raised" ? (
            <button
              type="button"
              data-tour="cs-raise"
              onClick={openCreateModal}
              className="bg-[#2563EB] text-white px-4 py-2.5 rounded-2xl font-pmedium text-[10px] flex items-center gap-1.5 shadow-sm hover:bg-primary/95 active:scale-95 transition-all whitespace-nowrap"
            >
              <Plus size={13} strokeWidth={3} /> RAISE ISSUE TO WONO TEAM
            </button>
          ) : undefined
        }
        columns={[
          {
            key: "ticketId",
            header: "Ticket ID",
            render: (ticket) => (
              <span className="whitespace-nowrap font-pmedium text-slate-600">
                {ticket.ticketId || "N/A"}
              </span>
            ),
          },
          {
            key: "title",
            header: "Issue Title",
            render: (ticket) => (
              <div className="max-w-[220px] truncate text-[13px] font-pmedium text-[#0F172A]">
                {ticket.title}
              </div>
            ),
          },
          ...(unitScope !== "current"
            ? [
                {
                  key: "workspaceName",
                  header: "Unit",
                  render: (ticket: SupportTicket) =>
                    ticket.workspaceName || "Current unit",
                },
              ]
            : []),
          {
            key: "requestedAt",
            header: "Requested At",
            render: (ticket) => formatDate(ticket.requestedAt),
          },
          {
            key: "resolvedBy",
            header: "Resolved By",
            render: (ticket) => ticket.resolvedByName || "-",
          },
          {
            key: "status",
            header: "Status",
            render: (ticket) => (
              <span className={statusPillClass(ticket.status)}>{ticket.status}</span>
            ),
          },
          {
            key: "acceptedBy",
            header: "Accepted By",
            render: (ticket) => ticket.acceptedByName || "-",
          },
        ]}
        actions={(ticket) =>
          ticket.status === "Draft" ? (
            <>
              <button
                type="button"
                onClick={openCreateModal}
                title="Edit draft"
                aria-label="Edit ticket draft"
                className="p-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              >
                <Pencil size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => void removeDraft()}
                disabled={isRemovingDraft}
                title="Remove draft"
                aria-label="Remove ticket draft"
                className="p-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setSelectedTicket(ticket);
                  setIsDetailsModalOpen(true);
                }}
                title="View details"
                aria-label={`View details for ${ticket.ticketId || ticket.title}`}
                className="p-1.5 bg-slate-100 text-slate-600 hover:bg-blue-100 hover:text-blue-700 rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              >
                <Eye size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
              {ticket.status === "Open" && (
                <button
                  type="button"
                  onClick={() => openEditModal(ticket)}
                  title="Edit ticket"
                  aria-label={`Edit ticket ${ticket.ticketId || ticket.title}`}
                  className="p-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                >
                  <Pencil size={15} strokeWidth={2.5} aria-hidden="true" />
                </button>
              )}
            </>
          )
        }
      />

      {isCreateModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="cs-raise-title" className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white/95 backdrop-blur-xl w-full sm:max-w-lg h-[92dvh] sm:h-auto sm:max-h-[95dvh] rounded-t-[32px] sm:rounded-[32px] shadow-[0_-8px_40px_rgba(0,0,0,0.12)] sm:shadow-[0_16px_40px_rgba(15,23,42,0.12)] border-t sm:border border-white/80 overflow-hidden flex flex-col animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-300">
            <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mt-3 mb-1 sm:hidden shrink-0"></div>

            <div className="p-5 sm:p-6 md:p-8 bg-white border-b border-slate-100 flex justify-between items-center shrink-0">
              <div>
                <h2 id="cs-raise-title" className="text-lg sm:text-xl font-pmedium text-primary tracking-tight sm:whitespace-nowrap">
                  Raise a Support Issue to WoNo Team
                </h2>
                <p className="text-[10px] sm:text-[9px] font-pmedium text-slate-500 uppercase tracking-widest mt-2">
                  This ticket will be sent to the WoNo Team for resolution.
                </p>
              </div>
              <button aria-label="Close"
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="w-10 h-10 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-full flex items-center justify-center text-slate-500 hover:text-red-500 transition-all shadow-sm"
              >
                <X size={18} strokeWidth={2.5} />
              </button>
            </div>

            <form
              onSubmit={submitTicket}
              className="p-3 sm:p-4 overflow-y-auto flex-1 space-y-4 bg-slate-50/30"
            >
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2">
                  <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0">
                    <AlertCircle size={16} />
                  </span>
                  <span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">
                    Issue Details
                  </span>
                </h4>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="issue-title"
                    className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest"
                  >
                    Title <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="issue-title"
                    type="text"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    maxLength={TITLE_MAX}
                    placeholder="e.g. Platform Issue"
                    className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] placeholder:text-slate-500"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="issue-description"
                    className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest"
                  >
                    Description / Issue <span className="text-red-400">*</span>
                  </label>
                  <textarea
                    id="issue-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    maxLength={DESCRIPTION_MAX}
                    rows={5}
                    placeholder="Describe the issue in detail"
                    className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] resize-none placeholder:text-slate-500"
                    required
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2">
                  <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0">
                    <Upload size={16} />
                  </span>
                  <span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">
                    Attachments
                  </span>
                </h4>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="issue-page-url"
                    className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest"
                  >
                    Page URL
                  </label>
                  <input
                    id="issue-page-url"
                    type="text"
                    value={pageUrl}
                    onChange={(event) => setPageUrl(event.target.value)}
                    maxLength={PAGE_URL_MAX}
                    placeholder="e.g. /extra-common-modules/assets"
                    className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] placeholder:text-slate-500"
                  />
                  <p className="text-[10px] font-medium text-slate-400">
                    Paste the page you were on when the issue happened, so our
                    team can see exactly what you saw.
                  </p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">
                    Attachments
                  </label>
                  {imageFiles.length < MAX_ATTACHMENTS && (
                    <>
                      <input
                        id="issue-image"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf,text/csv"
                        multiple
                        className="hidden"
                        onChange={(event) => {
                          handleAttachmentFilesSelected(event.target.files);
                          event.target.value = "";
                        }}
                      />
                      <label
                        htmlFor="issue-image"
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.preventDefault();
                          handleAttachmentFilesSelected(
                            event.dataTransfer.files,
                          );
                        }}
                        className="border-2 border-dashed border-slate-200 rounded-2xl p-6 flex flex-col items-center justify-center bg-white hover:bg-slate-50 hover:border-[#2563EB] transition-colors cursor-pointer group"
                      >
                        <div className="w-12 h-12 bg-blue-50 rounded-full shadow-sm flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                          <Paperclip className="text-[#2563EB]" size={20} />
                        </div>
                        <p className="text-[12px] sm:text-[13px] font-pmedium text-[#0F172A]">
                          Upload screenshot or document
                        </p>
                        <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1">
                          PNG, JPG, WEBP, PDF or CSV up to{" "}
                          {MAX_ATTACHMENT_SIZE_MB}MB, max {MAX_ATTACHMENTS}{" "}
                          files
                        </p>
                      </label>
                    </>
                  )}
                  {attachmentError ? (
                    <p className="text-[10px] sm:text-[11px] text-red-500 font-pmedium">
                      {attachmentError}
                    </p>
                  ) : null}
                  {imageFiles.length > 0 && (
                    <LocalAttachmentList
                      files={imageFiles}
                      onRemove={removeAttachmentFile}
                    />
                  )}
                </div>
              </div>
            </form>

            <div className="p-3 sm:p-4 bg-white border-t border-slate-100 shrink-0 flex gap-3">
              <button
                type="button"
                disabled={isReadOnly || isSavingDraft || isSubmitting}
                title={readOnlyTooltip}
                onClick={() => void saveDraft()}
                className="flex-1 px-6 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-pmedium text-[10px] uppercase tracking-wider hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {isSavingDraft ? "Saving..." : "Save Draft"}
              </button>
              <button
                type="submit"
                disabled={
                  isReadOnly ||
                  isSubmitting ||
                  isSavingDraft ||
                  !title.trim() ||
                  !description.trim()
                }
                title={readOnlyTooltip}
                onClick={(e) => submitTicket(e)}
                className="flex-1 px-6 py-2.5 bg-[#2563EB] text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {isSubmitting ? "Submitting..." : "Submit Ticket"}
              </button>
            </div>
          </div>
        </div>
      )}

      {isDetailsModalOpen && selectedTicket ? (
        <div role="dialog" aria-modal="true" aria-labelledby="cs-view-title" className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm flex items-center justify-center z-50 p-3">
          <div
            className="bg-white rounded-[2rem] max-w-xl w-full shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 border border-white/70 max-h-[90dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 sm:p-6 border-b border-slate-100 bg-blue-50/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full flex items-center justify-center shadow-sm shrink-0 bg-[#2563EB] text-white">
                  <AlertCircle size={18} />
                </div>
                <div className="min-w-0">
                  <h2 id="cs-view-title" className="text-base lg:text-lg font-pmedium tracking-tight text-slate-800 truncate">
                    {selectedTicket.title || "Ticket Details"}
                  </h2>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className={statusPillClass(selectedTicket.status)}>
                      {selectedTicket.status}
                    </span>
                    <span className="text-[10px] font-pmedium text-slate-500">
                      {selectedTicket.ticketId || "-"}
                    </span>
                  </div>
                </div>
              </div>
              <button aria-label="Close"
                type="button"
                onClick={() => {
                  setIsDetailsModalOpen(false);
                  setSelectedTicket(null);
                }}
                className="w-8 h-8 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 shadow-sm hover:text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 sm:p-6 space-y-5 overflow-y-auto bg-white">
              <div>
                <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                  <AlertCircle size={14} /> Ticket Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">
                      Ticket ID
                    </p>
                    <p className="text-[12px] font-pmedium text-slate-900">
                      {selectedTicket.ticketId || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">
                      Unit
                    </p>
                    <p className="text-[12px] font-pmedium text-slate-900">
                      {selectedTicket.workspaceName || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">
                      Role
                    </p>
                    <p className="text-[12px] font-pmedium text-slate-900">
                      {capitalizeFirst(selectedTicket.role)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">
                      Requested At
                    </p>
                    <p className="text-[12px] font-pmedium text-slate-900">
                      {formatDate(selectedTicket.requestedAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">
                      Accepted By
                    </p>
                    <p className="text-[12px] font-pmedium text-slate-900">
                      {selectedTicket.acceptedByName || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">
                      Resolved By
                    </p>
                    <p className="text-[12px] font-pmedium text-slate-900">
                      {selectedTicket.resolvedByName || "—"}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                  <FileText size={14} /> Issue Details
                </h3>
                <div className="grid grid-cols-1 gap-4 bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">
                      Issue Title
                    </p>
                    <p className="text-[12px] font-pmedium text-slate-900 [overflow-wrap:anywhere]">
                      {selectedTicket.title || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">
                      Issue Description / Follow Up
                    </p>
                    <p className="text-[12px] font-pmedium text-slate-900 whitespace-pre-wrap max-h-24 overflow-y-auto [overflow-wrap:anywhere]">
                      {selectedTicket.description || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">
                      Page URL
                    </p>
                    <p className="text-[12px] font-pmedium text-slate-900 [overflow-wrap:anywhere]">
                      {selectedTicket.pageUrl || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">
                      Issue Attachment
                      {(selectedTicket.images?.length || 0) > 1 ? "s" : ""}
                    </p>
                    <StoredAttachmentList
                      attachments={getTicketAttachments(selectedTicket)}
                      emptyText="No attachment"
                    />
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                  <CheckCircle2 size={14} /> Resolution
                </h3>
                <div className="grid grid-cols-1 gap-4 bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">
                      Resolution Message
                    </p>
                    <p className="text-[12px] font-pmedium text-slate-900 whitespace-pre-wrap max-h-24 overflow-y-auto">
                      {selectedTicket.resolutionMessage || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">
                      Resolution Attachment
                    </p>
                    <StoredAttachmentList
                      attachments={
                        selectedTicket.resolutionAttachment?.url
                          ? [
                              {
                                ...selectedTicket.resolutionAttachment,
                                name: "Resolution File",
                              },
                            ]
                          : []
                      }
                      emptyText="No resolution attachment"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-100 shrink-0 flex gap-2.5">
              {selectedTicket.status === "Resolved" ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setIsFollowUpModalOpen(true);
                    }}
                    disabled={isSubmitting}
                    className="flex-1 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-pmedium text-[12px] hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
                  >
                    Follow Up
                  </button>
                  <button
                    type="button"
                    disabled={isReadOnly || isSubmitting}
                    title={readOnlyTooltip}
                    onClick={() => void closeTicket(selectedTicket)}
                    className="flex-1 py-2.5 bg-[#2563EB] text-white rounded-xl font-pmedium text-[12px] shadow-sm hover:bg-blue-700 disabled:opacity-50 transition-all"
                  >
                    {isSubmitting ? "Closing..." : "Close Ticket"}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsDetailsModalOpen(false);
                    setSelectedTicket(null);
                  }}
                  className="w-full py-2.5 bg-[#2563EB] text-white rounded-xl font-pmedium text-[12px] shadow-sm hover:bg-blue-700 transition-all"
                >
                  Close
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {isFollowUpModalOpen && selectedTicket && (
        <div role="dialog" aria-modal="true" aria-labelledby="cs-followup-title" className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white/95 backdrop-blur-xl w-full sm:max-w-lg h-[92dvh] sm:h-auto sm:max-h-[95dvh] rounded-t-[32px] sm:rounded-[32px] shadow-[0_-8px_40px_rgba(0,0,0,0.12)] sm:shadow-[0_16px_40px_rgba(15,23,42,0.12)] border-t sm:border border-white/80 overflow-hidden flex flex-col animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-300">
            <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mt-3 mb-1 sm:hidden shrink-0"></div>

            <div className="p-5 sm:p-6 md:p-8 bg-white border-b border-slate-100 flex justify-between items-center shrink-0">
              <div>
                <h2 id="cs-followup-title" className="text-xl sm:text-2xl font-pmedium text-primary tracking-tight">
                  Follow Up Issue
                </h2>
                <p className="text-[10px] sm:text-[11px] font-pmedium text-slate-500 uppercase tracking-widest mt-2">
                  {selectedTicket.ticketId || "-"}
                </p>
              </div>
              <button aria-label="Close"
                type="button"
                onClick={() => {
                  setIsFollowUpModalOpen(false);
                  setFollowUpDescription("");
                }}
                className="w-10 h-10 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-full flex items-center justify-center text-slate-500 hover:text-red-500 transition-all shadow-sm"
              >
                <X size={18} strokeWidth={2.5} />
              </button>
            </div>

            <form
              onSubmit={submitFollowUp}
              className="p-3 sm:p-4 overflow-y-auto flex-1 space-y-4 bg-slate-50/30"
            >
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2">
                  <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0">
                    <AlertCircle size={16} />
                  </span>
                  <span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">
                    Follow Up
                  </span>
                </h4>
                <p className="text-[12px] font-semibold text-slate-500">
                  Follow-up for ticket{" "}
                  <span className="text-[#0F172A] font-bold">
                    {selectedTicket.ticketId || "-"}
                  </span>
                  .
                </p>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="followup-description"
                    className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest"
                  >
                    Follow Up Message
                  </label>
                  <textarea
                    id="followup-description"
                    value={followUpDescription}
                    onChange={(event) =>
                      setFollowUpDescription(event.target.value)
                    }
                    rows={4}
                    placeholder="Explain what is still pending or unresolved."
                    className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] resize-none placeholder:text-slate-500"
                  />
                </div>
              </div>
            </form>

            <div className="p-5 sm:p-6 md:p-8 bg-white border-t border-slate-100 shrink-0">
              <button
                type="submit"
                disabled={isReadOnly || isSubmitting}
                title={readOnlyTooltip}
                onClick={(e) => submitFollowUp(e)}
                className="w-full py-3 bg-[#2563EB] text-white rounded-xl font-pmedium text-[12px] uppercase tracking-wider shadow-lg shadow-[#2563EB]/25 disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none hover:bg-blue-600 transition-all active:scale-[0.98]"
              >
                {isSubmitting ? "Submitting..." : "Submit Follow Up"}
              </button>
            </div>
          </div>
        </div>
      )}

      {isEditModalOpen && selectedTicket && (
        <div role="dialog" aria-modal="true" aria-labelledby="cs-edit-title" className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white/95 backdrop-blur-xl w-full sm:max-w-lg h-[92dvh] sm:h-auto sm:max-h-[95dvh] rounded-t-[32px] sm:rounded-[32px] shadow-[0_-8px_40px_rgba(0,0,0,0.12)] sm:shadow-[0_16px_40px_rgba(15,23,42,0.12)] border-t sm:border border-white/80 overflow-hidden flex flex-col animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-300">
            <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mt-3 mb-1 sm:hidden shrink-0"></div>

            <div className="p-5 sm:p-6 md:p-8 bg-white border-b border-slate-100 flex justify-between items-center shrink-0">
              <div>
                <h2 id="cs-edit-title" className="text-xl sm:text-2xl font-pmedium text-primary tracking-tight">
                  Edit Support Issue
                </h2>
                <p className="text-[10px] sm:text-[11px] font-pmedium text-slate-500 uppercase tracking-widest mt-2">
                  {selectedTicket.ticketId || "-"}
                </p>
              </div>
              <button aria-label="Close"
                type="button"
                onClick={() => {
                  setIsEditModalOpen(false);
                  setSelectedTicket(null);
                }}
                className="w-10 h-10 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-full flex items-center justify-center text-slate-500 hover:text-red-500 transition-all shadow-sm"
              >
                <X size={18} strokeWidth={2.5} />
              </button>
            </div>

            <form
              onSubmit={submitEditTicket}
              className="p-3 sm:p-4 overflow-y-auto flex-1 space-y-4 bg-slate-50/30"
            >
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2">
                  <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0">
                    <AlertCircle size={16} />
                  </span>
                  <span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">
                    Issue Details
                  </span>
                </h4>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="edit-issue-title"
                    className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest"
                  >
                    Title <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="edit-issue-title"
                    type="text"
                    value={editTitle}
                    onChange={(event) => setEditTitle(event.target.value)}
                    maxLength={TITLE_MAX}
                    placeholder="e.g. Platform Issue"
                    className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] placeholder:text-slate-500"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="edit-issue-description"
                    className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest"
                  >
                    Description / Issue <span className="text-red-400">*</span>
                  </label>
                  <textarea
                    id="edit-issue-description"
                    value={editDescription}
                    onChange={(event) => setEditDescription(event.target.value)}
                    maxLength={DESCRIPTION_MAX}
                    rows={5}
                    placeholder="Describe the issue in detail"
                    className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] resize-none placeholder:text-slate-500"
                    required
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2">
                  <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0">
                    <Upload size={16} />
                  </span>
                  <span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">
                    Attachments
                  </span>
                </h4>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="edit-issue-page-url"
                    className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest"
                  >
                    Page URL
                  </label>
                  <input
                    id="edit-issue-page-url"
                    type="text"
                    value={editPageUrl}
                    onChange={(event) => setEditPageUrl(event.target.value)}
                    maxLength={PAGE_URL_MAX}
                    placeholder="e.g. /extra-common-modules/assets"
                    className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] placeholder:text-slate-500"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">
                    Existing attachments
                  </label>
                  <StoredAttachmentList
                    attachments={getTicketAttachments(selectedTicket)}
                    emptyText="No existing attachment"
                  />
                </div>
                <div className="flex flex-col gap-1.5 border-t border-slate-100 pt-4">
                  <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">
                    Replace attachments
                  </label>
                  {editImageFiles.length < MAX_ATTACHMENTS && (
                    <>
                      <input
                        id="edit-issue-image"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf,text/csv"
                        multiple
                        className="hidden"
                        onChange={(event) => {
                          handleEditAttachmentFilesSelected(event.target.files);
                          event.target.value = "";
                        }}
                      />
                      <label
                        htmlFor="edit-issue-image"
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.preventDefault();
                          handleEditAttachmentFilesSelected(
                            event.dataTransfer.files,
                          );
                        }}
                        className="border-2 border-dashed border-slate-200 rounded-2xl p-6 flex flex-col items-center justify-center bg-white hover:bg-slate-50 hover:border-[#2563EB] transition-colors cursor-pointer group"
                      >
                        <div className="w-12 h-12 bg-blue-50 rounded-full shadow-sm flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                          <Paperclip className="text-[#2563EB]" size={20} />
                        </div>
                        <p className="text-[12px] sm:text-[13px] font-pmedium text-[#0F172A]">
                          Upload screenshot or document
                        </p>
                        <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1">
                          PNG, JPG, WEBP, PDF or CSV up to{" "}
                          {MAX_ATTACHMENT_SIZE_MB}MB, max {MAX_ATTACHMENTS}{" "}
                          files
                        </p>
                        <p className="mt-1 text-[10px] font-medium text-amber-600">
                          New files replace the existing attachments after you
                          save.
                        </p>
                      </label>
                    </>
                  )}
                  {editAttachmentError ? (
                    <p className="text-[10px] sm:text-[11px] text-red-500 font-pmedium">
                      {editAttachmentError}
                    </p>
                  ) : null}
                  {editImageFiles.length > 0 && (
                    <LocalAttachmentList
                      files={editImageFiles}
                      onRemove={removeEditAttachmentFile}
                    />
                  )}
                </div>
              </div>
            </form>

            <div className="p-3 sm:p-4 bg-white border-t border-slate-100 shrink-0 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsEditModalOpen(false);
                  setSelectedTicket(null);
                }}
                className="flex-1 px-6 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-pmedium text-[10px] uppercase tracking-wider hover:bg-slate-50 transition-all"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  isReadOnly ||
                  isSubmitting ||
                  !editTitle.trim() ||
                  !editDescription.trim()
                }
                title={readOnlyTooltip}
                onClick={(e) => submitEditTicket(e)}
                className="flex-1 px-6 py-2.5 bg-[#2563EB] text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {isSubmitting ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ExportReportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        title="Export Support Issues"
        subtitle="Select format and date range to export."
        department="Customer Support"
        category="Other"
        sourceRef={
          activeTab === "resolved"
            ? "customer-support-history"
            : "customer-support-raised"
        }
        reportTitle={
          activeTab === "resolved"
            ? "Customer Support Issue History"
            : "Customer Support Issues Raised"
        }
        defaultDataWindow="Custom"
        onExport={handleExportIssues}
      />
    </PageShell>
    </>
  );
}
