export type CreditFeeSettings = Record<string, unknown> | null | undefined;

export type CreditCharge = {
  installments: number;
  rate: number;
  isValid: boolean;
  charge: number;
  perInstallment: number;
  feeAmount: number;
};

export const DEFAULT_INSTALLMENT_FOOTER = "Qual opção de parcelamento fica melhor?";

export function buildInstallmentMessage(
  netAmount: number,
  settings: CreditFeeSettings,
  format: (value: number) => string,
  texts: { header?: string | null; footer?: string | null } = {},
): string {
  const lines: string[] = [];
  for (let n = 1; n <= 12; n++) {
    const result = calculateCreditCharge(netAmount, n, settings);
    if (!result.isValid) continue;
    // Valor de cada parcela (não o total cobrado no cartão).
    lines.push(`${n}x de ${format(result.perInstallment)}`);
  }
  if (!lines.length) return "";
  const header = (texts.header ?? "").trim();
  const footer = (texts.footer ?? DEFAULT_INSTALLMENT_FOOTER).trim();
  return [header, lines.join("\n"), footer].filter(Boolean).join("\n\n");
}

export function calculateCreditCharge(
  netAmount: number,
  installments: number,
  settings: CreditFeeSettings,
): CreditCharge {
  const normalizedInstallments = Math.min(12, Math.max(1, Math.trunc(installments || 1)));
  const configuredRate = Number(settings?.[`feeCredit${normalizedInstallments}x`] ?? 0);
  const rate = Number.isFinite(configuredRate) ? configuredRate : 0;
  const isValid = rate >= 0 && rate < 100 && Number.isFinite(netAmount) && netAmount >= 0;
  const charge = isValid ? netAmount / (1 - rate / 100) : netAmount;

  return {
    installments: normalizedInstallments,
    rate,
    isValid,
    charge,
    perInstallment: charge / normalizedInstallments,
    feeAmount: Math.max(0, charge - netAmount),
  };
}
