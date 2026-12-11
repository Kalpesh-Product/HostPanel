import type { AxiosInstance } from "axios";

// Every call accepts an optional `workspaceId` so a founder/super-admin who
// belongs to more than one unit can read or act on the unit they picked in the
// Unit selector. Omit it to use the caller's active unit (the default).
const withUnit = (workspaceId?: string) => (workspaceId ? { workspaceId } : undefined);

// Reads the overview for one unit (a workspace id) or every unit ("all").
export const getOrganizationOverview = (axiosPrivate: AxiosInstance, unitScope?: string) =>
  axiosPrivate.get("/api/organization/overview", { params: unitScope ? { unitScope } : undefined });

export const getDepartments = (axiosPrivate: AxiosInstance, workspaceId?: string) =>
  axiosPrivate.get("/api/organization/departments", { params: withUnit(workspaceId) });

export const saveOrganizationDepartment = (
  axiosPrivate: AxiosInstance,
  payload: {
    departmentId?: string;
    name: string;
    description?: string;
    isActive?: boolean;
    moduleIds?: string[];
    managerUserId?: string;
    adminUserIds?: string[];
    employeeUserIds?: string[];
  },
  workspaceId?: string,
) => {
  const hasDepartmentId = Boolean(payload.departmentId);
  const path = hasDepartmentId
    ? `/api/organization/departments/${payload.departmentId}`
    : "/api/organization/departments";

  return axiosPrivate.request({
    url: path,
    method: hasDepartmentId ? "put" : "post",
    data: { ...payload, ...withUnit(workspaceId) },
  });
};

export const deleteOrganizationDepartment = (
  axiosPrivate: AxiosInstance,
  departmentId: string,
  workspaceId?: string,
) => axiosPrivate.delete(`/api/organization/departments/${departmentId}`, { data: withUnit(workspaceId) });

export const assignOrganizationDepartmentManager = (
  axiosPrivate: AxiosInstance,
  departmentId: string,
  managerUserId: string,
  workspaceId?: string,
) =>
  axiosPrivate.patch(`/api/organization/departments/${departmentId}/manager`, {
    managerUserId,
    ...withUnit(workspaceId),
  });

export const inviteOrganizationMember = (
  axiosPrivate: AxiosInstance,
  payload: {
    fullName: string;
    email: string;
    role: string;
    departments: string[];
  },
  workspaceId?: string,
) => axiosPrivate.post("/api/organization/members/invite", { ...payload, ...withUnit(workspaceId) });

export const toggleOrganizationMemberStatus = (
  axiosPrivate: AxiosInstance,
  memberId: string,
  workspaceId?: string,
) => axiosPrivate.patch(`/api/organization/members/${memberId}/status`, { ...withUnit(workspaceId) });

export const cancelOrganizationInvite = (
  axiosPrivate: AxiosInstance,
  memberId: string,
  workspaceId?: string,
) => axiosPrivate.delete(`/api/organization/members/${memberId}/invite`, { data: withUnit(workspaceId) });

export const assignOrganizationActingManager = (
  axiosPrivate: AxiosInstance,
  departmentId: string,
  payload: { assignedUserId: string; note?: string },
  workspaceId?: string,
) =>
  axiosPrivate.post(`/api/organization/departments/${departmentId}/acting-manager`, {
    ...payload,
    ...withUnit(workspaceId),
  });

export const removeOrganizationActingManager = (
  axiosPrivate: AxiosInstance,
  departmentId: string,
  assignedUserId: string,
  workspaceId?: string,
) =>
  axiosPrivate.delete(
    `/api/organization/departments/${departmentId}/acting-manager/${assignedUserId}`,
    { data: withUnit(workspaceId) },
  );

export const updateOrganizationMemberRole = (
  axiosPrivate: AxiosInstance,
  memberId: string,
  payload: { role: string; departments?: string[] },
  workspaceId?: string,
) => axiosPrivate.patch(`/api/organization/members/${memberId}/role`, { ...payload, ...withUnit(workspaceId) });

export const updateOrganizationMemberAccess = (
  axiosPrivate: AxiosInstance,
  memberId: string,
  payload: { accessModules?: string[]; accessFeatures?: string[]; addOnModules?: string[] },
  workspaceId?: string,
) => axiosPrivate.patch(`/api/organization/members/${memberId}/access`, { ...payload, ...withUnit(workspaceId) });

export const transferOrganizationMember = (
  axiosPrivate: AxiosInstance,
  memberId: string,
  payload: {
    targetWorkspaceId: string;
    role: string;
    departments: string[];
    note?: string;
  },
  workspaceId?: string,
) => axiosPrivate.post(`/api/organization/members/${memberId}/transfer`, { ...payload, ...withUnit(workspaceId) });

export const linkOrganizationMember = (
  axiosPrivate: AxiosInstance,
  memberId: string,
  payload: { targetWorkspaceId: string; note?: string },
  workspaceId?: string,
) => axiosPrivate.post(`/api/organization/members/${memberId}/link-workspace`, { ...payload, ...withUnit(workspaceId) });

export const removeOrganizationMemberWorkspaceAccess = (
  axiosPrivate: AxiosInstance,
  memberId: string,
  targetWorkspaceId: string,
  workspaceId?: string,
) =>
  axiosPrivate.delete(`/api/organization/members/${memberId}/workspace-access`, {
    data: { targetWorkspaceId, ...withUnit(workspaceId) },
  });
export const transferOrganizationOwnership = (
  axiosPrivate: AxiosInstance,
  payload: { memberId: string; workspaceIds: string[] },
  workspaceId?: string,
) => axiosPrivate.post("/api/organization/ownership/transfer", { ...payload, ...withUnit(workspaceId) });
