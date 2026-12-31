import { useMemo } from "react";
import { useTranslation } from "react-i18next";

export function useDemoCurrency() {
  const { i18n } = useTranslation();
  return useMemo(() => {
    const formatter = new Intl.NumberFormat(i18n.language, {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    });
    return {
      format(amount: number) {
        // Bun and browsers disagree on the space after Rp during hydration.
        return formatter
          .formatToParts(amount)
          .filter(({ type }) => type !== "literal")
          .map(({ type, value }) =>
            type === "currency" ? `${value}\u00a0` : value
          )
          .join("");
      },
    };
  }, [i18n.language]);
}
