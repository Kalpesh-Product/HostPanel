/** True when a request really failed, not when its module is simply switched off for this company. */
export const isLoadFailure = (result: PromiseSettledResult<unknown>): result is PromiseRejectedResult =>
  result.status === "rejected" && result.reason?.response?.data?.code !== "MODULE_OFF";
