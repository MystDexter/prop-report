const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });
const int = new Intl.NumberFormat("en-GB");

export const money = (v: number) => gbp.format(v);
export const count = (v: number) => int.format(v);
export const pct = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v) + "%";
export const vsLondon = (v: number) =>
  v === 0 ? "Level with London" : `${Math.abs(v)}% ${v > 0 ? "above" : "below"} London`;
