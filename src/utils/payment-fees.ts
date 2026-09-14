export type CreditFeeSettings = Record<string, unknown> | null | undefined;

export type CreditCharge = {
  installments: number;
  rate: number;
  isValid: boolean;
  charge: number;
  perInstallment: number;
  feeAmount: number;
};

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