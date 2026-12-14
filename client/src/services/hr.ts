import { axiosPrivate } from "../utils/axios";

export const updateEmployeeAccess = (
  axiosPrivate: any,
  employeeId: string,
  payload: { accessModules: string[]; accessFeatures?: string[]; addOnModules?: string[] },
) => axiosPrivate.patch(`/api/organization/members/${employeeId}/access`, payload);

export const getEmployeeManagementOverview = async (params?: Record<string, any>) => {
  return axiosPrivate.get("/api/hr/company-management/overview", { params });
};

export const getEmployeeBanks = async (params: { countryCode: string; state?: string; city?: string }) => {
  return axiosPrivate.get("/api/hr/employees/banks", { params });
};

export const verifyEmployeeBankAccount = async (payload: Record<string, unknown>) => {
  return axiosPrivate.post("/api/hr/employees/bank-account/verify", payload);
};

export const createEmployeeRecord = async (payload: Record<string, any>) => {
  return axiosPrivate.post("/api/hr/employees", payload);
};

export const uploadEmployeeDocuments = async (formData: FormData) => {
  return axiosPrivate.post("/api/hr/employees/documents/upload", formData);
};

export const updateEmployeeRecord = async (employeeId: string, payload: Record<string, any>) => {
  return axiosPrivate.patch(`/api/hr/employees/${employeeId}`, payload);
};

export const updateMyEmployeeProfile = async (payload: Record<string, any>) => {
  return axiosPrivate.patch("/api/hr/my-profile", payload);
};

export const updateMyProfilePicture = async (formData: FormData) => {
  return axiosPrivate.patch("/api/hr/my-profile/avatar", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

export const removeMyProfilePicture = async () => {
  return axiosPrivate.delete("/api/hr/my-profile/avatar");
};

export const toggleEmployeeStatus = async (employeeId: string) => {
  return axiosPrivate.patch(`/api/hr/employees/${employeeId}/toggle-status`);
};

export const resendEmployeeInvite = async (employeeId: string) => {
  return axiosPrivate.post(`/api/hr/employees/${employeeId}/resend-invite`);
};

export const updateEmployeeAccessRequest = async (employeeId: string, payload: Record<string, any>) => {
  return axiosPrivate.patch(`/api/organization/members/${employeeId}/access`, payload);
};

export const getEmployeeDocumentsVault = async (params?: Record<string, any>) => {
  return axiosPrivate.get("/api/hr/documents/vault", { params });
};

export const getPayrollSnapshot = async (params?: Record<string, any>) => {
  return axiosPrivate.get("/api/hr/payroll/snapshot", { params });
};

export const preparePayrollCycle = async (payload: Record<string, any>) => {
  return axiosPrivate.post("/api/hr/payroll/prepare", payload);
};

export const updatePayrollCycleStatus = async (cycleId: string, payload: Record<string, any>) => {
  return axiosPrivate.patch(`/api/hr/payroll/cycles/${cycleId}/status`, payload);
};

export const addPayrollAdjustment = async (cycleId: string, profileId: string, payload: Record<string, any>) => {
  return axiosPrivate.post(`/api/hr/payroll/cycles/${cycleId}/employees/${profileId}/adjustments`, payload);
};

export const undoPayrollAdjustment = async (cycleId: string, profileId: string) => {
  return axiosPrivate.post(`/api/hr/payroll/cycles/${cycleId}/employees/${profileId}/adjustments/undo`);
};

export const togglePayrollEmployeeExclusion = async (cycleId: string, profileId: string, excluded: boolean) => {
  return axiosPrivate.patch(`/api/hr/payroll/cycles/${cycleId}/employees/${profileId}/exclude`, { excluded });
};

export const getPayrollPayslipTemplatePreview = async (templateId: string) => {
  return axiosPrivate.get('/api/hr/payroll/payslip-template-preview/' + encodeURIComponent(templateId), {
    responseType: 'blob',
  });
};

export const selectPayrollPayslipTemplate = async (templateId: string) => {
  return axiosPrivate.post('/api/hr/payroll/payslip-template', { templateId });
};

export const updatePayrollStatutorySettings = async (enabled: boolean) => {
  return axiosPrivate.patch('/api/hr/payroll/statutory-settings', { enabled });
};