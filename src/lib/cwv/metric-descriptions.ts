import type { MetricId } from "./thresholds";

/** One-line explanations for the tooltip - what each metric actually measures. */
export const METRIC_DESCRIPTION: Record<MetricId, string> = {
  LCP: "Time until the largest visible element (usually a hero image or heading) finishes rendering. The main signal for perceived load speed.",
  INP: "The slowest delay between a user interaction - click, tap, keypress - and the next visual update, sampled across the whole visit. The field measure of responsiveness.",
  CLS: "How much visible content unexpectedly shifts position while the page loads. The measure of visual stability.",
  TBT: "Total time the main thread was blocked for more than 50ms during load, unable to respond to input. Lighthouse's lab stand-in for INP, which needs a real interaction to measure.",
  FCP: "Time until the first piece of content - text, image, or canvas - renders at all. An early signal that the page has started loading, before LCP.",
  TTFB: "Time between requesting the page and receiving the first byte of the response. Server and network latency, before the browser can render anything.",
  SI: "How quickly content visually fills the viewport during load, as a single lab-only score averaged over the whole load rather than one moment.",
};
