import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { category, ruleSuggestion, subcategory } from "../../test/fixtures";
import type { RuleSuggestion } from "../../types";
import RuleSuggestionCard from "./RuleSuggestionCard";

const categories = [category({ subcategories: [subcategory({ id: 10, name: "Food" }), subcategory({ id: 20, name: "Uber" })] })];

const renderCard = (suggestion: RuleSuggestion = ruleSuggestion(), showTotals = true) => {
  const onAccept = vi.fn().mockResolvedValue(undefined);
  const onReject = vi.fn().mockResolvedValue(undefined);
  render(<RuleSuggestionCard suggestion={suggestion} categories={categories} showTotals={showTotals} onAccept={onAccept} onReject={onReject} />);
  return { onAccept, onReject };
};

describe("RuleSuggestionCard", () => {
  it("shows the rule, reason, confidence and impact", () => {
    renderCard();

    const card = screen.getByTestId("rule-suggestion");
    expect(card).toHaveTextContent("New rule");
    expect(card).toHaveTextContent("Descriptions containing UBER TRIP → Transporte / Uber");
    expect(card).toHaveTextContent("93%");
    expect(card).toHaveTextContent("Matches 12 transactions you put in Transport");
    expect(screen.getByTestId("rule-impact")).toHaveTextContent(
      "Matches 4 transactions: 2 uncategorized, 1 from other rules, 1 you categorized yourself (kept as they are)."
    );
  });

  it("lists the matched transactions, marking the ones it keeps", () => {
    renderCard(ruleSuggestion(), false);

    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows[1]).toHaveTextContent("03/02/2025UBER TRIP SPR$ •••Outros / OutrosTransporte / Uber");
    expect(rows[2]).toHaveTextContent("Kept (your choice)");
    expect(screen.queryByText(/25,50/)).not.toBeInTheDocument();
  });

  it("marks transactions already in the rule's subcategory and folds long lists", async () => {
    const base = ruleSuggestion();
    const row = base.preview!.transactions[0];
    const unchanged = Array.from({ length: 6 }, (_, i) => ({
      ...row, id: 100 + i, name: `UBER TRIP ${i}`, kept: false, unchanged: true, from: row.to,
    }));
    renderCard({ ...base, preview: { ...base.preview!, transactions: [row, ...unchanged] } });

    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(1 + 5);
    expect(within(table).getAllByRole("row")[2]).toHaveTextContent("UBER TRIP 0R$ 25,50Transporte / UberAlready here");

    await userEvent.click(screen.getByRole("button", { name: "Show all 7 transactions" }));
    expect(within(table).getAllByRole("row")).toHaveLength(1 + 7);
    await userEvent.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(within(table).getAllByRole("row")).toHaveLength(1 + 5);
  });

  it("sorts the transactions by a column, then the other way", async () => {
    const base = ruleSuggestion();
    const [row] = base.preview!.transactions;
    const rows = [
      { ...row, id: 1, name: "B MIDDLE", amount: 20, transaction_date: "2025-01-10" },
      { ...row, id: 2, name: "a small", amount: 5, transaction_date: "2025-03-10" },
      { ...row, id: 3, name: "C BIG", amount: 90, transaction_date: "2025-02-10" },
    ];
    renderCard({ ...base, preview: { ...base.preview!, transactions: rows } });
    const names = () => within(screen.getByRole("table")).getAllByRole("row").slice(1).map((tr) => tr.children[1].textContent);

    expect(names()).toEqual(["B MIDDLE", "a small", "C BIG"]); // the API's order until a column is picked
    await userEvent.click(screen.getByRole("button", { name: /^Amount/ }));
    expect(names()).toEqual(["C BIG", "B MIDDLE", "a small"]);
    expect(screen.getByRole("columnheader", { name: /^Amount/ })).toHaveAttribute("aria-sort", "descending");
    await userEvent.click(screen.getByRole("button", { name: /^Amount/ }));
    expect(names()).toEqual(["a small", "B MIDDLE", "C BIG"]);
    await userEvent.click(screen.getByRole("button", { name: /^Date/ }));
    expect(names()).toEqual(["a small", "C BIG", "B MIDDLE"]);
    await userEvent.click(screen.getByRole("button", { name: /^Name/ }));
    expect(names()).toEqual(["a small", "B MIDDLE", "C BIG"]);
  });

  it("accepts with the chosen re-apply scope", async () => {
    const { onAccept } = renderCard();

    expect(screen.getByRole("button", { name: "Accept (moves 2)" })).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("Also transactions other rules matched"));
    await userEvent.click(screen.getByRole("button", { name: "Accept (moves 3)" }));

    expect(onAccept).toHaveBeenCalledWith({ reapply: "all" });
  });

  it("edits the rule before accepting", async () => {
    const { onAccept } = renderCard();

    await userEvent.click(screen.getByRole("button", { name: "Edit & accept" }));
    await userEvent.clear(screen.getByLabelText("Keyword"));
    await userEvent.type(screen.getByLabelText("Keyword"), "UBER");
    await userEvent.selectOptions(screen.getByLabelText("Rule subcategory"), "10");
    await userEvent.click(screen.getByRole("button", { name: "Save & accept" }));

    expect(onAccept).toHaveBeenCalledWith({ name: "UBER", subcategory_id: 10, min_amount: null, max_amount: null, reapply: "uncategorized" });
  });

  it("describes removals without re-apply options, and rejects", async () => {
    const { onReject } = renderCard(
      ruleSuggestion({ action: "delete", proposed: null, keyword: { id: 3, name: "PIX", subcategory: { id: 10, name: "Food", category: "Conforto" } } })
    );

    expect(screen.getByTestId("rule-suggestion")).toHaveTextContent("Remove PIX (Conforto / Food)");
    expect(screen.queryByText("Apply to:")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Reject" }));
    expect(onReject).toHaveBeenCalled();
  });

  it("shows an amount range and lets the owner change it before accepting", async () => {
    const { onAccept } = renderCard(
      ruleSuggestion({ proposed: { name: "AMAZON", subcategory: { id: 20, name: "Uber", category: "Transporte" }, min_amount: null, max_amount: 99.99 } })
    );

    expect(screen.getByTestId("rule-suggestion")).toHaveTextContent(/Descriptions containing AMAZON \(only up to R\$\s?99,99\) → Transporte \/ Uber/);
    await userEvent.click(screen.getByRole("button", { name: "Edit & accept" }));
    expect(screen.getByLabelText("Maximum amount")).toHaveValue("99,99");
    await userEvent.clear(screen.getByLabelText("Maximum amount"));
    await userEvent.type(screen.getByLabelText("Maximum amount"), "80");
    await userEvent.click(screen.getByRole("button", { name: "Save & accept" }));

    expect(onAccept).toHaveBeenCalledWith(expect.objectContaining({ min_amount: null, max_amount: 80 }));
  });

  it("refuses an invalid range", async () => {
    const { onAccept } = renderCard();

    await userEvent.click(screen.getByRole("button", { name: "Edit & accept" }));
    await userEvent.type(screen.getByLabelText("Minimum amount"), "abc");
    await userEvent.click(screen.getByRole("button", { name: "Save & accept" }));

    expect(screen.getByText("Amounts must be positive numbers, like 99,90.")).toBeInTheDocument();
    expect(onAccept).not.toHaveBeenCalled();
  });
});
