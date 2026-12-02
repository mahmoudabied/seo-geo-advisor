export interface SiteAuditOptions { maxPages?: number; delayMs?: number; userAgent?: string }
export interface GscOptions { siteUrl?: string; startDate: string; endDate: string; dimensions?: string[]; type?: string; credentialsPath?: string; rowLimit?: number; maxRows?: number; dataState?: string }
export interface Ga4Options { propertyId?: string | number; startDate?: string; endDate?: string; credentialsPath?: string }
export interface PageSpeedOptions { url: string; strategy?: 'mobile' | 'desktop'; apiKey?: string; includeCrux?: boolean; cruxApiKey?: string }
export function runSiteAudit(url: string, options?: SiteAuditOptions): Promise<Record<string, unknown>>;
export function auditKeywordMap(rows: Array<Record<string, unknown>>): Record<string, unknown>;
export function summarizeGeoVisibility(rows: Array<Record<string, unknown>>): Record<string, unknown>;
export function normalizeAiSearchRows(rows: Array<Record<string, unknown>>, mapping?: Record<string, string>): Record<string, unknown>;
export function analyzeGscOpportunities(rows: Array<Record<string, unknown>>, options?: { minImpressions?: number; minPosition?: number; maxPosition?: number; minBucketSize?: number }): Record<string, unknown>;
export function exportSearchConsole(options: GscOptions): Promise<Record<string, unknown>>;
export function runGa4OrganicReport(options?: Ga4Options): Promise<Record<string, unknown>>;
export function runPageSpeedAudit(options: PageSpeedOptions): Promise<Record<string, unknown>>;
export function parseCsv(input: string): Array<Record<string, string>>;
export function stringifyCsv(rows: Array<Record<string, unknown>>, headers?: string[]): string;
export function loadCsvFile(path: string): Promise<Array<Record<string, string>>>;
export function saveJsonReport(data: unknown, outputPath: string): Promise<string>;
export function saveCsvReport(rows: Array<Record<string, unknown>>, outputPath: string, headers?: string[]): Promise<string>;
export function defaultReportPath(prefix: string, extension?: string): string;
