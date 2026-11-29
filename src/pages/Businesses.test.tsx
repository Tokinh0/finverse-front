import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { businessesApi } from "../api";
import { business, businessesPage } from "../test/fixtures";
import Businesses from "./Businesses";

vi.mock("../api", async () => (await import("../test/mockApi")).mockApiModule());

function LocationProbe() {
  return <span data-testid="location">{useLocation().search}</span>;
}

const renderPage = (url = "/businesses", showTotals = true) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/businesses" element={<><Businesses showTotals={showTotals} /><LocationProbe /></>} />
      </Routes>
    </MemoryRouter>,
  );

const card = business({ id: 701, name: "PADARIA EXEMPLO", kind: "unknown", locations: [], stats: { ...business().stats, transactions_count: 1 } });

describe("Businesses", () => {
  beforeEach(() => {
    vi.mocked(businessesApi.list).mockResolvedValue(businessesPage([business({ notes: "bread on sundays" })]));
  });

  it("lists businesses with what they add up to", async () => {
    renderPage();

    const row = (await screen.findByRole("link", { name: "Padaria Exemplo" })).closest("tr")!;
    expect(within(row).getByText("Company")).toBeInTheDocument();
    expect(within(row).getByText("bread on sundays")).toBeInTheDocument();
    expect(within(row).getByText("1 name · 1 location")).toBeInTheDocument();
    expect(within(row).getByText(/120,50/)).toBeInTheDocument();
    expect(screen.getByTestId("businesses-count")).toHaveTextContent("1 business");
  });

  it("hides amounts when totals are hidden", async () => {
    renderPage("/businesses", false);

    await screen.findByRole("link", { name: "Padaria Exemplo" });
    expect(screen.queryByText(/120,50/)).not.toBeInTheDocument();
    expect(screen.getByText("R$ •••")).toBeInTheDocument();
  });

  it("searches, filters and sorts through the URL", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("link", { name: "Padaria Exemplo" });

    await user.type(screen.getByLabelText("Search"), "padaria");
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("q=padaria"));
    await user.selectOptions(screen.getByLabelText("Kind"), "person");
    await user.selectOptions(screen.getByLabelText("Sort by"), "recent");

    await waitFor(() =>
      expect(businessesApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ q: "padaria", kind: "person", sort: "recent" })),
    );
  });

  const suggestion = {
    target: business(),
    other: card,
    confidence: 1,
    reason: "same_name" as const,
    alias_keys: ["cnpj:11222333", "name:PADARIA EXEMPLO"] as [string, string],
  };

  it("merges a suggested pair", async () => {
    const user = userEvent.setup();
    vi.mocked(businessesApi.mergeSuggestions).mockResolvedValueOnce([suggestion]).mockResolvedValue([]);
    vi.mocked(businessesApi.merge).mockResolvedValue({ ...business(), monthly: [], subcategories: [] });
    renderPage();

    const item = await screen.findByTestId("merge-suggestion");
    expect(screen.getByText("Possibly the same place (1)")).toBeInTheDocument();
    expect(within(item).getByText(/Same name · “PADARIA EXEMPLO” goes into “Padaria Exemplo”/)).toBeInTheDocument();

    await user.click(within(item).getByRole("button", { name: "Merge" }));

    expect(businessesApi.merge).toHaveBeenCalledWith(700, 701);
    expect(await screen.findByText("Merged “PADARIA EXEMPLO” into “Padaria Exemplo”.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByTestId("merge-suggestion")).not.toBeInTheDocument());
  });

  it("remembers a pair that is not the same place", async () => {
    const user = userEvent.setup();
    vi.mocked(businessesApi.mergeSuggestions).mockResolvedValueOnce([suggestion]).mockResolvedValue([]);
    vi.mocked(businessesApi.rejectMerge).mockResolvedValue(undefined);
    renderPage();

    await user.click(within(await screen.findByTestId("merge-suggestion")).getByRole("button", { name: "Not the same" }));

    expect(businessesApi.rejectMerge).toHaveBeenCalledWith(["cnpj:11222333", "name:PADARIA EXEMPLO"]);
    await waitFor(() => expect(screen.queryByTestId("merge-suggestion")).not.toBeInTheDocument());
  });

  it("explains an empty list", async () => {
    vi.mocked(businessesApi.list).mockResolvedValue(businessesPage([]));
    renderPage("/businesses?q=nothing");

    expect(await screen.findByText("No businesses match these filters.")).toBeInTheDocument();
  });
});
