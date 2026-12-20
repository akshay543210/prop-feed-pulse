export const markets = ["Forex/CFD", "CME Futures", "Perps"] as const;
export const statuses = ["Open", "Firm replied", "Resolved"] as const;
export const findings = [
  "Insufficient evidence",
  "Consistent with published rule",
  "Disputed",
  "Reversed",
] as const;
export interface Firm {
  id: string;
  name: string;
  description: string;
  source: string;
  effective: string;
}
export interface Fields {
  amount: number;
  currency: string;
  date: string;
  market: string;
  plan: string;
  claim: string;
  alias?: string;
  status: string;
  finding: string;
  rule?: string;
  effective?: string;
}
export interface Published extends Fields {
  id: string;
  firm_id: string;
  revision: number;
  photo: boolean;
  votes: number;
  replies: number;
  created: string;
}
export interface Page {
  readOnly?: boolean;
  path: string;
  firms: Firm[];
  cases: Published[];
  history: { correction: string; created: string }[];
  messages: { kind: string; approved_text: string; created: string }[];
}
export interface RecordRow {
  id: string;
  firm_id: string;
  amount: number;
  currency: string;
  market: string;
  plan: string;
  notes: string;
  payout_date: string;
  alias: string;
  stage: string;
  request: string;
  posting: boolean;
  social: boolean;
  revision: number;
  purchase: string;
  influencer_name: string | null;
  influencer_code: string | null;
  proof_text: string | null;
  fields?: Fields;
  files: string[];
  messages: { id: string; body: string; kind: string; state: string }[];
}
export type Session = { token: string; reviewer: boolean; firms: string[] };
export const money = (c: Pick<Fields, "amount" | "currency">) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: c.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(c.amount);
export const day = (s: string) =>
  new Date(s).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
export const currencies = [
  "AED",
  "AFN",
  "ALL",
  "AMD",
  "ANG",
  "AOA",
  "ARS",
  "AUD",
  "AWG",
  "AZN",
  "BAM",
  "BBD",
  "BDT",
  "BGN",
  "BHD",
  "BIF",
  "BMD",
  "BND",
  "BOB",
  "BRL",
  "BSD",
  "BTN",
  "BWP",
  "BYN",
  "BZD",
  "CAD",
  "CDF",
  "CHF",
  "CLP",
  "CNY",
  "COP",
  "CRC",
  "CUC",
  "CUP",
  "CVE",
  "CZK",
  "DJF",
  "DKK",
  "DOP",
  "DZD",
  "EGP",
  "ERN",
  "ETB",
  "EUR",
  "FJD",
  "FKP",
  "GBP",
  "GEL",
  "GHS",
  "GIP",
  "GMD",
  "GNF",
  "GTQ",
  "GYD",
  "HKD",
  "HNL",
  "HRK",
  "HTG",
  "HUF",
  "IDR",
  "ILS",
  "INR",
  "IQD",
  "IRR",
  "ISK",
  "JMD",
  "JOD",
  "JPY",
  "KES",
  "KGS",
  "KHR",
  "KMF",
  "KPW",
  "KRW",
  "KWD",
  "KYD",
  "KZT",
  "LAK",
  "LBP",
  "LKR",
  "LRD",
  "LSL",
  "LYD",
  "MAD",
  "MDL",
  "MGA",
  "MKD",
  "MMK",
  "MNT",
  "MOP",
  "MRU",
  "MUR",
  "MVR",
  "MWK",
  "MXN",
  "MYR",
  "MZN",
  "NAD",
  "NGN",
  "NIO",
  "NOK",
  "NPR",
  "NZD",
  "OMR",
  "PAB",
  "PEN",
  "PGK",
  "PHP",
  "PKR",
  "PLN",
  "PYG",
  "QAR",
  "RON",
  "RSD",
  "RUB",
  "RWF",
  "SAR",
  "SBD",
  "SCR",
  "SDG",
  "SEK",
  "SGD",
  "SHP",
  "SLE",
  "SLL",
  "SOS",
  "SRD",
  "SSP",
  "STN",
  "SVC",
  "SYP",
  "SZL",
  "THB",
  "TJS",
  "TMT",
  "TND",
  "TOP",
  "TRY",
  "TTD",
  "TWD",
  "TZS",
  "UAH",
  "UGX",
  "USD",
  "UYU",
  "UZS",
  "VES",
  "VND",
  "VUV",
  "WST",
  "XAF",
  "XCD",
  "XCG",
  "XDR",
  "XOF",
  "XPF",
  "XSU",
  "YER",
  "ZAR",
  "ZMW",
  "ZWG",
  "ZWL",
];
