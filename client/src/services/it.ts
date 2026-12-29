import { axiosPrivate } from "../utils/axios";

const unwrap = <T = any>(response: any): T => response?.data?.data ?? response?.data ?? response;

export const getITOverview = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get("/api/it/overview", { params });
  return unwrap(response);
};

export const getITRepairLogs = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get("/api/it/repair-logs", { params });
  return unwrap(response);
};

export const createITRepairLog = async (payload: Record<string, any>) => {
  const response = await axiosPrivate.post("/api/it/repair-logs", payload);
  return unwrap(response);
};

export const updateITRepairLog = async (repairLogId: string, payload: Record<string, any>) => {
  const response = await axiosPrivate.patch(`/api/it/repair-logs/${repairLogId}`, payload);
  return unwrap(response);
};
