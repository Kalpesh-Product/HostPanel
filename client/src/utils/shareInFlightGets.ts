import type { AxiosInstance, AxiosRequestConfig } from "axios";

/**
 * Identical GETs to these urls that overlap share one request. Nothing is kept
 * once it answers, and any write starts afresh, so no page sees old data.
 */
export function shareInFlightGets(client: AxiosInstance, others: AxiosInstance[], urls: string[]) {
  const inFlight = new Map<string, Promise<unknown>>();
  const get = client.get.bind(client);

  client.get = ((url: string, config?: AxiosRequestConfig) => {
    const { params, ...rest } = config || {};
    if (!urls.includes(url) || Object.keys(rest).length) return get(url, config);

    const key = `${url} ${JSON.stringify(params ?? null)}`;
    const running = inFlight.get(key);
    if (running) return running;
    const request = get(url, config).finally(() => {
      if (inFlight.get(key) === request) inFlight.delete(key);
    });
    inFlight.set(key, request);
    return request;
  }) as AxiosInstance["get"];

  // A login, unit switch or save must not be answered with what was loading before it.
  const forgetOnWrite = (method?: string) => {
    if (String(method || "get").toLowerCase() !== "get") inFlight.clear();
  };
  for (const instance of [client, ...others]) {
    instance.interceptors.request.use((config) => {
      forgetOnWrite(config.method);
      return config;
    });
    instance.interceptors.response.use((response) => {
      forgetOnWrite(response.config.method);
      return response;
    });
  }
}
