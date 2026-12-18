export type MailField = "displayName" | "emailAddress" | "subject" | "body";

export interface MailAnalysisInput {
  displayName?: string;
  emailAddress?: string;
  subject?: string;
  body?: string;
  modelScores?: {
    legitimate?: number;
    spam?: number;
    fraud?: number;
  };
}

export interface TextHighlight {
  field: MailField;
  start: number;
  end: number;
  text: string;
}

export type SignalCategory =
  | "sender"
  | "domain"
  | "link"
  | "attachment"
  | "language"
  | "greeting";

export type EvidenceStrength = "indicator" | "strong-indicator";
export type SignalSeverity = "low" | "medium" | "high";

export interface MailSignal {
  id: string;
  category: SignalCategory;
  title: string;
  explanation: string;
  evidence: EvidenceStrength;
  weight: number;
  severity: SignalSeverity;
  highlights: TextHighlight[];
}

export interface DomainDetails {
  /** Host as supplied by the parser; Unicode and punycode IDN forms are supported. */
  host: string;
  /** Public Suffix List result, for example "co.uk". */
  publicSuffix: string | null;
  /** Registrable domain, for example "example.co.uk". */
  registrableDomain: string | null;
  /** Host labels before the registrable domain. */
  subdomain: string | null;
}

export interface RiskAssessment {
  level: SignalSeverity;
  /** Combined score, capped at 100. Model output can raise but never lower it. */
  score: number;
  /** Score from deterministic signals before any model output is considered. */
  ruleScore: number;
  modelFraudLevel?: SignalSeverity;
  rationale: string[];
}

export interface MailAnalysis {
  signals: MailSignal[];
  risk: RiskAssessment;
  domains: DomainObservation[];
}

export interface DomainObservation {
  field: MailField;
  details: DomainDetails;
  highlights: TextHighlight[];
  brandMatch?: {
    brand: string;
    officialDomains: string[];
    kind: "official" | "lookalike" | "brand-in-untrusted-host";
    observed: string;
    expected: string;
  };
}

export interface BrandDefinition {
  name: string;
  /** Common spellings and aliases used in email content or host labels. */
  aliases: string[];
  /** Exact registrable domains used by the brand. Use ASCII IDN form if needed. */
  officialDomains: string[];
}
