export function creditHundredths(value) {
  const text = String(value).trim();
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(text)) throw new Error("Enter credits with at most two decimal places.");
  const [whole, fraction = ""] = text.split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (amount > 100000) throw new Error("Credits must be between 0 and 1000.");
  return amount;
}

export function formatCredits(hundredths) {
  return (hundredths / 100).toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
}
