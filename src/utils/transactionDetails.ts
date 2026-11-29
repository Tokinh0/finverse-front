import type { TransactionDetails } from "../types";

/** Brand names of the payment processors the API recognizes (`Transactions::Details`). */
export const PROCESSOR_NAMES: Record<string, string> = {
  ifood: "iFood",
  mercado_pago: "Mercado Pago",
  pagseguro: "PagSeguro",
  dlocal: "dLocal",
  ebanx: "EBANX",
  sumup: "SumUp",
  stone: "Stone",
  ton: "Ton",
  cielo: "Cielo",
  getnet: "Getnet",
  picpay: "PicPay",
  paypal: "PayPal",
};

/**
 * A document as people read it: a CNPJ in full ("11.222.333/0001-81"), a CPF with its
 * first and last digits hidden like banks print it ("***.982.247-**").
 */
export const formatDocument = (document: string, kind?: TransactionDetails["counterparty_document_kind"]) => {
  if (kind === "cnpj" && /^\d{14}$/.test(document))
    return `CNPJ ${document.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")}`;
  if (kind === "cpf" && /^\d{11}$/.test(document)) return `CPF ***.${document.slice(3, 6)}.${document.slice(6, 9)}-**`;
  return `CPF ${document}`;
};

interface DetailLabels {
  online: string;
  inPerson: string;
  via: (processor: string) => string;
  installment: (value: string) => string;
}

/** The detail pieces in reading order: when, how, where, through whom, which installment, who. */
export const detailParts = (details: TransactionDetails | undefined, labels: DetailLabels): string[] => {
  if (!details) return [];
  const parts: string[] = [];
  if (details.transaction_time) parts.push(details.transaction_time);
  if (details.purchase_mode) parts.push(details.purchase_mode === "online" ? labels.online : labels.inPerson);
  if (details.city) parts.push(details.city);
  if (details.processor) parts.push(labels.via(PROCESSOR_NAMES[details.processor] ?? details.processor));
  if (details.installment) parts.push(labels.installment(details.installment));
  if (details.counterparty_document) {
    const doc = formatDocument(details.counterparty_document, details.counterparty_document_kind);
    parts.push(details.counterparty_name ? `${doc} — ${details.counterparty_name}` : doc);
  }
  return parts;
};
