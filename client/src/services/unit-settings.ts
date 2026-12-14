import type { AxiosInstance } from "axios";

export const getWorkspaceSettings = (axiosPrivate: AxiosInstance, workspaceId?: string) =>
  axiosPrivate.get("/api/workspaces/settings", {
    params: workspaceId ? { workspaceId } : undefined,
  });

export const updateWorkspaceSettings = (
  axiosPrivate: AxiosInstance,
  payload: {
    profile?: {
      workspaceName?: string;
      businessName?: string;
      location?: string;
      industry?: string;
      businessType?: string;
      country?: string;
      state?: string;
      city?: string;
      address?: string;
    };
    preferences?: {
      timezone?: string;
      currency?: string;
      dateFormat?: string;
      timeFormat?: "12h" | "24h";
      weekStartsOn?: "monday" | "sunday";
      fiscalYearStartMonth?: number;
      businessHours?: { start?: string; end?: string; is24Hours?: boolean };
      billing?: WorkspaceBillingConfig;
    };
    branding?: { primaryColor: string };
  },
  workspaceId?: string,
) =>
  axiosPrivate.patch(
    "/api/workspaces/settings",
    workspaceId ? { ...payload, workspaceId } : payload,
  );

type WorkspaceBillingConfig = {
  tax: {
    enabled: boolean;
    priceIncludesTax: boolean;
    label: string;
    ratePercent: number;
  };
  paymentMethods: { code: string; label: string }[];
};
