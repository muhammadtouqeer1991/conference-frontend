export function formatMinorMoney(amount, currency, locale) {
  return new Intl.NumberFormat(locale, {
    style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(amount / 100);
}
