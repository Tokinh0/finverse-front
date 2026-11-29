/** Display names of the banks the API reads statements from (`MonthlyStatement::BANKS`). */
export const BANK_NAMES: Record<string, string> = {
  sicredi: "Sicredi",
  caixa: "Caixa",
};

/** The bank's name, the raw key for one this client doesn't know yet, or null without a bank. */
export function bankName(bank: string | null | undefined): string | null {
  if (!bank) return null;
  return BANK_NAMES[bank] ?? bank;
}
