import { describe, expect, it } from "vitest";
import { detailParts, formatDocument } from "./transactionDetails";

const labels = {
  online: "Online",
  inPerson: "In person",
  via: (p: string) => `via ${p}`,
  installment: (v: string) => `installment ${v}`,
};

describe("formatDocument", () => {
  it("formats a CNPJ in full and hides a CPF's outer digits", () => {
    expect(formatDocument("11222333000181", "cnpj")).toBe("CNPJ 11.222.333/0001-81");
    expect(formatDocument("52998224725", "cpf")).toBe("CPF ***.982.247-**");
    expect(formatDocument("***.982.247-**", "masked_cpf")).toBe("CPF ***.982.247-**");
  });
});

describe("detailParts", () => {
  it("lists what the statement said in reading order", () => {
    expect(
      detailParts(
        {
          transaction_time: "18:52",
          purchase_mode: "in_person",
          city: "Cidade Exemplo",
          processor: "ifood",
          installment: "02/10",
        },
        labels,
      ),
    ).toEqual(["18:52", "In person", "Cidade Exemplo", "via iFood", "installment 02/10"]);
  });

  it("joins the document and the counterparty name", () => {
    expect(
      detailParts(
        { counterparty_document: "11222333000181", counterparty_document_kind: "cnpj", counterparty_name: "PADARIA EXEMPLO" },
        labels,
      ),
    ).toEqual(["CNPJ 11.222.333/0001-81 — PADARIA EXEMPLO"]);
  });

  it("is empty without details", () => {
    expect(detailParts(undefined, labels)).toEqual([]);
    expect(detailParts({}, labels)).toEqual([]);
  });
});
