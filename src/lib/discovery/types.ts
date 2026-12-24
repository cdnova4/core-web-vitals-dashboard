export type Template = "home" | "category" | "product" | "cart" | "other";

export const TEMPLATES: Template[] = ["home", "category", "product", "cart", "other"];

export interface TemplatePatternOverrides {
  product?: string[];
  category?: string[];
  cart?: string[];
}

export interface ManualUrl {
  url: string;
  template: Template;
}

export interface SiteConfig {
  domain: string;
  sampleSize: number;
  templatePatterns: TemplatePatternOverrides;
  manualUrls: ManualUrl[];
  excludedUrls: string[];
  updatedAt: string;
}

export interface ClassifiedUrl {
  url: string;
  template: Template;
  sourceSitemap: string | null;
}

export interface TemplateSample {
  template: Template;
  totalFound: number;
  sample: string[];
}

export interface DiscoveryResult {
  domain: string;
  origin: string;
  fetchedAt: string;
  userAgent: string;
  sitemapsFetched: string[];
  totalUrlsFound: number;
  disallowedCount: number;
  truncated: boolean;
  warnings: string[];
  templates: Record<Template, TemplateSample>;
}
