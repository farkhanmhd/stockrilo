export function currencyLabel(code: string, names: Intl.DisplayNames) {
  const name = names.of(code);
  return name && name !== code ? `${name} (${code})` : code;
}

export function currencyOptions(locale: string) {
  const names = new Intl.DisplayNames(locale, { type: "currency" });
  const collator = new Intl.Collator(locale);
  return Intl.supportedValuesOf("currency")
    .map((value) => ({ value, label: currencyLabel(value, names) }))
    .sort((a, b) => collator.compare(a.label, b.label));
}
export function filterCurrencyOptions(
  options: ReturnType<typeof currencyOptions>,
  query: string
) {
  const search = query.trim().toLowerCase();
  return options.filter(
    ({ label, value }) =>
      label.toLowerCase().includes(search) ||
      value.toLowerCase().includes(search)
  );
}
