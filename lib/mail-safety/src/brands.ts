import type { BrandDefinition } from "./types.js";

/**
 * Small editable starter list, intentionally limited to well-known services.
 * Domains are compared as registrable domains, so legitimate brand subdomains
 * remain official (for example, login.paypal.com).
 */
export const BRAND_DIRECTORY: readonly BrandDefinition[] = [
  {
    name: "PayPal",
    aliases: ["paypal"],
    officialDomains: ["paypal.com"],
  },
  {
    name: "Amazon",
    aliases: ["amazon"],
    officialDomains: ["amazon.com", "amazon.pl", "amazon.de", "amazon.co.uk"],
  },
  {
    name: "Allegro",
    aliases: ["allegro"],
    officialDomains: ["allegro.pl"],
  },
  {
    name: "InPost",
    aliases: ["inpost", "in post"],
    officialDomains: ["inpost.pl"],
  },
  {
    name: "mBank",
    aliases: ["mbank", "m bank"],
    officialDomains: ["mbank.pl"],
  },
  {
    name: "PKO Bank Polski",
    aliases: ["pko", "pkobp", "pko bp"],
    officialDomains: ["pkobp.pl", "ipko.pl"],
  },
  {
    name: "Poczta Polska",
    aliases: ["poczta polska", "poczta-polska"],
    officialDomains: ["poczta-polska.pl"],
  },
];
