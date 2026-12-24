import { resultStore } from "../storage/json-store";
import type { CruxResult, FormFactor, PageSpeedResult, Strategy } from "../cwv/types";

export interface PageStatus {
  url: string;
  strategy: Strategy;
  crux: CruxResult | null;
  lab: PageSpeedResult | null;
}

export function strategyToFormFactor(strategy: Strategy): FormFactor {
  return strategy === "mobile" ? "PHONE" : "DESKTOP";
}

export async function getPageStatus(url: string, strategy: Strategy): Promise<PageStatus> {
  const formFactor = strategyToFormFactor(strategy);
  const [crux, lab] = await Promise.all([
    resultStore.get<CruxResult>("crux", `${formFactor}:${url}`),
    resultStore.get<PageSpeedResult>("pagespeed", `${strategy}:${url}`),
  ]);
  return { url, strategy, crux, lab };
}

export async function getPageStatuses(urls: string[], strategy: Strategy): Promise<PageStatus[]> {
  return Promise.all(urls.map((url) => getPageStatus(url, strategy)));
}
