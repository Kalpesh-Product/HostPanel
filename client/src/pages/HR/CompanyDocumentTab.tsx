import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Controller, useForm } from "react-hook-form";
import { CheckCircle2, Edit3, FileText, Loader2, Lock, Plus, Trash2, Upload, X, XCircle } from "lucide-react";
import useAxiosPrivate from "@/hooks/useAxiosPrivate";
import useManagedDepartment from "@/hooks/useManagedDepartment";
import { noOnlyWhitespace, isAlphanumeric } from "@/utils/validators";
import humanDate from "@/utils/humanDateForamt";
import MetricCardGrid, { type MetricCard } from "@/components/page/MetricCardGrid";
import DataTable, { type DataColumn } from "@/components/page/DataTable";
import FilterSelect from "@/components/page/FilterSelect";
import {
  getCompanyDocuments,
  uploadCompanyDocument,
  updateDepartmentDocument,
  toggleDepartmentDocumentStatus,
  type DepartmentDocumentType,
} from "@/services/departmentDocuments";

interface CompanyDocumentTabProps {
  kind: DepartmentDocumentType;
}

export default function CompanyDocumentTab({ kind }: CompanyDocumentTabProps): React.ReactElement {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  const title = kind === "sop" ? "SOP" : "Policy";
  const titlePlural = kind === "sop" ? "Company SOPs" : "Company Policies";

  // Company-wide docs can be managed by founder/super admin (unrestricted)
  // or the HR department manager — mirrors the backend's
  // assertCompanyDocumentWriteAccess in departmentDocumentControllers.ts.
  const { isOwnerOrSuperAdmin, isManager, managedDepartment } = useManagedDepartment();
  const isHrManager = isManager && String(managedDepartment?.name || "").trim().toUpperCase() === "HR";
  const canManageCompanyDocs = isOwnerOrSuperAdmin || isHrManager;

  const [openModal, setOpenModal] = useState(false);
  const [modalType, setModalType] = useState<"add" | "edit" | "delete" | "">("");
  const [selectedDoc, setSelectedDoc] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const queryKey = ["company-documents", kind];

  const { data = [], isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const response = await getCompanyDocuments(axiosPrivate, kind);
      return response?.data?.data?.documents || [];
    },
  });

  const {
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm({
    mode: "onChange",
    defaultValues: { documentName: "", file: null as File | null },
  });

  const {
    handleSubmit: handleEditSubmit,
    control: editControl,
    setValue: setEditValue,
    formState: { errors: editErrors },
  } = useForm({
    mode: "onChange",
    defaultValues: { newName: "", file: null as File | null },
  });

  const { mutate: uploadDoc, isPending: isUploading } = useMutation({
    mutationFn: async (values: { documentName: string; file: File }) => {
      const formData = new FormData();
      formData.append("file", values.file);
      formData.append("scope", "company");
      formData.append("docType", kind);
      formData.append("name", values.documentName);
      return uploadCompanyDocument(axiosPrivate, formData);
    },
    onSuccess: () => {
      toast.success(`${title} uploaded successfully!`);
      reset();
      setOpenModal(false);
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || `Failed to upload ${title.toLowerCase()}.`);
    },
  });

  const { mutate: editDoc, isPending: isEditing } = useMutation({
    mutationFn: async (values: { documentId: string; name: string; file: File | null }) => {
      const formData = new FormData();
      formData.append("name", values.name);
      if (values.file) formData.append("file", values.file);
      return updateDepartmentDocument(axiosPrivate, values.documentId, formData);
    },
    onSuccess: () => {
      toast.success(`${title} updated successfully!`);
      setOpenModal(false);
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || `Failed to update ${title.toLowerCase()}.`);
    },
  });

  const { mutate: toggleStatus, isPending: isTogglingStatus } = useMutation({
    mutationFn: async (payload: { documentId: string; nextActive: boolean }) =>
      toggleDepartmentDocumentStatus(axiosPrivate, payload.documentId, payload.nextActive),
    onSuccess: (_data, payload) => {
      toast.success(`${title} marked as ${payload.nextActive ? "active" : "inactive"} successfully!`);
      setOpenModal(false);
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || `Failed to update ${title.toLowerCase()}.`);
    },
  });

  const documents = Array.isArray(data) ? data : [];

  const stats = useMemo(() => {
    const total = documents.length;
    const active = documents.filter((item: any) => item.isActive !== false).length;
    const inactive = total - active;
    return { total, active, inactive };
  }, [documents]);

  const share = (value: number) => (stats.total ? Math.round((value / stats.total) * 100) : 0);
  const statCards: MetricCard[] = [
    { label: `Total ${title}s`, value: stats.total, note: "Company-wide documents", icon: FileText, tone: "blue", progress: stats.total ? 100 : 0 },
    { label: "Active", value: stats.active, note: "Currently in use", icon: CheckCircle2, tone: "emerald", badge: `${share(stats.active)}%`, progress: share(stats.active) },
    { label: "Inactive", value: stats.inactive, note: "Archived documents", icon: XCircle, tone: "rose", badge: stats.inactive ? "Review" : "Clear", progress: share(stats.inactive) },
  ];

  const visible = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return documents
      .filter((item: any) => {
        const isActive = item.isActive !== false;
        if (statusFilter === "active" && !isActive) return false;
        if (statusFilter === "inactive" && isActive) return false;
        if (!query) return true;
        return String(item.name || "").toLowerCase().includes(query);
      })
      .sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }, [documents, statusFilter, searchQuery]);

  const columns: DataColumn<any>[] = [
    {
      key: "name",
      header: `${title} Name`,
      render: (item) => (
        <a className="cursor-pointer text-[#2563EB] underline" href={item.fileUrl || "#"} target="_blank" rel="noopener noreferrer">
          {item.name || "Untitled"}
        </a>
      ),
    },
    { key: "createdAt", header: "Upload Date", render: (item) => humanDate(item.createdAt) },
    { key: "updatedAt", header: "Modified Date", render: (item) => humanDate(item.updatedAt) },
    {
      key: "status",
      header: "Status",
      className: "text-center",
      render: (item) => {
        const isActive = item.isActive !== false;
        return (
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[10px] uppercase tracking-wider ${
              isActive ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-rose-50 text-rose-600"
            }`}
          >
            {isActive ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
            {isActive ? "Active" : "Inactive"}
          </span>
        );
      },
    },
  ];

  return (
    <>
      <MetricCardGrid tourId="hr-company-doc-summary" cards={statCards} columns={3} />
      <DataTable
        tableTourId="hr-company-doc-table"
        searchTourId="hr-company-doc-search"
        rowActionsTourId="hr-company-doc-row-actions"
        loading={isLoading}
        columns={columns}
        rows={visible}
        rowKey={(item) => String(item._id)}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={`Search ${title.toLowerCase()}s...`}
        emptyText={`No ${titlePlural.toLowerCase()} found.`}
        emptyIcon={FileText}
        filters={
          <FilterSelect
            data-tour="hr-company-doc-status-filters"
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </FilterSelect>
        }
        toolbarActions={
          canManageCompanyDocs ? (
            <button
              type="button"
              data-tour="hr-company-doc-add-btn"
              onClick={() => {
                setModalType("add");
                setOpenModal(true);
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95"
            >
              <Plus size={13} strokeWidth={3} /> Add {title}
            </button>
          ) : (
            <span data-tour="hr-company-doc-managed" className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[10px] font-pmedium text-slate-500">
              <Lock size={12} /> Founder / HR managed
            </span>
          )
        }
        actions={
          canManageCompanyDocs
            ? (item) => (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setModalType("edit");
                      setSelectedDoc(item);
                      setEditValue("newName", item.name || "");
                      setEditValue("file", null);
                      setOpenModal(true);
                    }}
                    className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-blue-100 hover:text-blue-700"
                    title={`Edit ${title.toLowerCase()}`}
                  >
                    <Edit3 size={14} strokeWidth={2.5} />
                  </button>
                  {item.isActive !== false ? (
                    <button
                      type="button"
                      onClick={() => {
                        setModalType("delete");
                        setSelectedDoc(item);
                        setOpenModal(true);
                      }}
                      className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-rose-100 hover:text-rose-600"
                      title="Mark as inactive"
                    >
                      <Trash2 size={14} strokeWidth={2.5} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleStatus({ documentId: item._id, nextActive: true })}
                      disabled={isTogglingStatus}
                      className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-emerald-100 hover:text-emerald-700 disabled:opacity-50"
                      title="Mark as active"
                    >
                      <CheckCircle2 size={14} strokeWidth={2.5} />
                    </button>
                  )}
                </>
              )
            : undefined
        }
      />

      {openModal && (
        <div
          className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm flex items-center justify-center z-50 p-3"
        >
          <div
            className="bg-white rounded-[2rem] max-w-lg w-full shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 border border-white/70 max-h-[90dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 sm:p-6 border-b border-slate-100 bg-blue-50/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full flex items-center justify-center shadow-sm shrink-0 bg-[#2563EB] text-white">
                  <FileText size={18} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-pmedium text-slate-800 truncate">
                    {modalType === "add" ? `Add ${title}` : modalType === "edit" ? `Edit ${title}` : `Mark ${title} As Inactive`}
                  </h2>
                  <p className="text-[11px] font-pmedium text-slate-500 mt-0.5">
                    {modalType === "add"
                      ? `Upload a new company ${title.toLowerCase()} PDF`
                      : modalType === "edit"
                        ? `Renaming ${selectedDoc?.name || "document"}`
                        : "Hides it from employees without deleting it"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="w-8 h-8 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 shadow-sm hover:text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto flex-1 bg-white">
              {modalType === "add" && (
                <form onSubmit={handleSubmit((values: any) => uploadDoc(values))} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">
                      Document Name <span className="text-red-400">*</span>
                    </label>
                    <Controller
                      name="documentName"
                      control={control}
                      rules={{ required: "Document Name is required", validate: { noOnlyWhitespace, isAlphanumeric } }}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="text"
                          placeholder={title === "SOP" ? "e.g. Client Onboarding SOP" : "e.g. Code of Conduct"}
                          className={`w-full rounded-lg border px-3 py-2.5 text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] ${
                            errors.documentName ? "border-red-300 bg-red-50" : "border-slate-200/60 bg-white"
                          }`}
                        />
                      )}
                    />
                    {errors.documentName && (
                      <span className="text-[10px] font-pmedium text-red-500">{String(errors.documentName.message)}</span>
                    )}
                  </div>

                  <Controller
                    name="file"
                    control={control}
                    rules={{ required: `${title} PDF is required` }}
                    render={({ field }) => (
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">
                          {title} PDF <span className="text-red-400">*</span>
                        </label>
                        <label
                          htmlFor="company-doc-file"
                          className={`flex items-center gap-3 rounded-xl border border-dashed px-4 py-3 cursor-pointer transition-all hover:border-blue-300 hover:bg-blue-50/40 ${
                            errors.file ? "border-red-300 bg-red-50" : "border-slate-300 bg-slate-50/60"
                          }`}
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                            <Upload size={16} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12px] font-pmedium text-slate-700">
                              {(field.value as File | null)?.name || "Click to upload PDF"}
                            </p>
                            <p className="text-[10px] font-pmedium text-slate-400">PDF only, up to 5MB</p>
                          </div>
                        </label>
                        <input
                          id="company-doc-file"
                          type="file"
                          accept=".pdf"
                          className="hidden"
                          onChange={(e) => field.onChange(e.target.files?.[0] || null)}
                        />
                        {errors.file && (
                          <span className="text-[10px] font-pmedium text-red-500">{String(errors.file.message)}</span>
                        )}
                      </div>
                    )}
                  />

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setOpenModal(false)}
                      className="px-5 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-pmedium text-[10px] uppercase tracking-wider hover:bg-slate-50 transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isUploading}
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#2563EB] text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                      {isUploading ? "Uploading..." : `Upload ${title}`}
                    </button>
                  </div>
                </form>
              )}

              {modalType === "edit" && (
                <form
                  onSubmit={handleEditSubmit((values: any) =>
                    editDoc({ documentId: selectedDoc?._id, name: values.newName, file: values.file }),
                  )}
                  className="flex flex-col gap-4"
                >
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">
                      Document Name <span className="text-red-400">*</span>
                    </label>
                    <Controller
                      name="newName"
                      control={editControl}
                      rules={{ required: "Document Name is required", validate: { noOnlyWhitespace, isAlphanumeric } }}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="text"
                          className={`w-full rounded-lg border px-3 py-2.5 text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] ${
                            editErrors.newName ? "border-red-300 bg-red-50" : "border-slate-200/60 bg-white"
                          }`}
                        />
                      )}
                    />
                    {editErrors.newName && (
                      <span className="text-[10px] font-pmedium text-red-500">{String(editErrors.newName.message)}</span>
                    )}
                  </div>

                  <Controller
                    name="file"
                    control={editControl}
                    render={({ field }) => (
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">
                          Replace {title} PDF <span className="text-slate-400 normal-case">(optional)</span>
                        </label>
                        <label
                          htmlFor="company-doc-edit-file"
                          className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-3 cursor-pointer transition-all hover:border-blue-300 hover:bg-blue-50/40"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                            <Upload size={16} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12px] font-pmedium text-slate-700">
                              {(field.value as File | null)?.name || "Keep current PDF"}
                            </p>
                            <p className="text-[10px] font-pmedium text-slate-400">PDF only, up to 5MB</p>
                          </div>
                        </label>
                        <input
                          id="company-doc-edit-file"
                          type="file"
                          accept=".pdf"
                          className="hidden"
                          onChange={(e) => field.onChange(e.target.files?.[0] || null)}
                        />
                      </div>
                    )}
                  />

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setOpenModal(false)}
                      className="px-5 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-pmedium text-[10px] uppercase tracking-wider hover:bg-slate-50 transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isEditing}
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#2563EB] text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      {isEditing ? <Loader2 size={14} className="animate-spin" /> : <Edit3 size={14} />}
                      {isEditing ? "Saving..." : `Update ${title}`}
                    </button>
                  </div>
                </form>
              )}

              {modalType === "delete" && (
                <div className="flex flex-col items-center gap-4 text-center py-2">
                  <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                    <Trash2 size={20} />
                  </div>
                  <div>
                    <p className="text-[13px] font-pmedium text-slate-800">Mark "{selectedDoc?.name}" as inactive?</p>
                    <p className="text-[11px] font-pmedium text-slate-500 mt-1">
                      It will stop showing to employees but stays in your records.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 w-full pt-2">
                    <button
                      type="button"
                      onClick={() => setOpenModal(false)}
                      className="flex-1 px-5 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-pmedium text-[10px] uppercase tracking-wider hover:bg-slate-50 transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStatus({ documentId: selectedDoc?._id, nextActive: false })}
                      disabled={isTogglingStatus}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-rose-600 text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-rose-700 disabled:opacity-50 transition-all"
                    >
                      {isTogglingStatus ? <Loader2 size={14} className="animate-spin" /> : null} Confirm
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
