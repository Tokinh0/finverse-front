import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { businessesApi, categoriesApi } from "../api";
import { business, businessDetail, businessesPage, category, subcategory } from "../test/fixtures";
import BusinessDetail from "./BusinessDetail";

vi.mock("../api", async () => (await import("../test/mockApi")).mockApiModule());

const renderPage = (showTotals = true) =>
  render(
    <MemoryRouter initialEntries={["/businesses/700"]}>
      <Routes>
        <Route path="/businesses/:id" element={<BusinessDetail showTotals={showTotals} />} />
        <Route path="/transactions" element={<p>transactions page</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("BusinessDetail", () => {
  beforeEach(() => {
    vi.mocked(businessesApi.get).mockResolvedValue(businessDetail());
    vi.mocked(categoriesApi.list).mockResolvedValue([category({ id: 1, name: "Conforto", subcategories: [subcategory({ id: 10, name: "Food" })] })]);
  });

  it("shows totals, names, CNPJs and where its transactions went", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: /Padaria Exemplo/ })).toBeInTheDocument();
    expect(screen.getByText("R$ 120,50")).toBeInTheDocument();
    expect(screen.getByText(/11222333000181 PADARIA EXEMPLO/)).toBeInTheDocument();
    expect(screen.getByText("CNPJ 11.222.333/0001-81")).toBeInTheDocument();
    expect(screen.getByText("Conforto / Food")).toBeInTheDocument();
    expect(screen.getByText("R$ 80,50")).toBeInTheDocument(); // only months with spending
    expect(screen.getByRole("link", { name: "See its transactions" })).toHaveAttribute("href", "/transactions?business_id=700");
    expect(screen.queryByRole("button", { name: "Split off" })).not.toBeInTheDocument(); // its only name
  });

  it("hides amounts when totals are hidden", async () => {
    renderPage(false);

    await screen.findByRole("heading", { name: /Padaria Exemplo/ });
    expect(screen.queryByText("R$ 120,50")).not.toBeInTheDocument();
  });

  it("saves notes and a default subcategory, and says what moved", async () => {
    const user = userEvent.setup();
    vi.mocked(businessesApi.update).mockResolvedValue({
      business: businessDetail({ notes: "pão de queijo", default_subcategory: { id: 10, name: "Food" } }),
      updated_count: 3,
    });
    renderPage();

    const save = await screen.findByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();
    await user.type(screen.getByLabelText("What do you buy here?"), "pão de queijo");
    await user.selectOptions(screen.getByLabelText("Default subcategory"), "10");
    await user.click(save);

    expect(businessesApi.update).toHaveBeenCalledWith(700, { name: "Padaria Exemplo", notes: "pão de queijo", default_subcategory_id: 10 });
    expect(await screen.findByText("Saved. 3 transactions moved.")).toBeInTheDocument();
  });

  it("splits a name off into its own business", async () => {
    const user = userEvent.setup();
    const twoNames = businessDetail({
      aliases: [...business().aliases, { id: 2, key: "name:OUTRA LOJA", label: "COMPRA DEBITO MASTER OUTRA LOJA", source: "name" }],
    });
    vi.mocked(businessesApi.get).mockResolvedValueOnce(twoNames).mockResolvedValue(businessDetail());
    vi.mocked(businessesApi.splitAlias).mockResolvedValue(businessDetail({ id: 800 }));
    renderPage();

    const buttons = await screen.findAllByRole("button", { name: "Split off" });
    await user.click(buttons[1]);

    expect(businessesApi.splitAlias).toHaveBeenCalledWith(2);
    expect(await screen.findByText("“COMPRA DEBITO MASTER OUTRA LOJA” is its own business now.")).toBeInTheDocument();
  });

  it("finds another business and merges it in after confirming", async () => {
    const user = userEvent.setup();
    vi.mocked(businessesApi.list).mockResolvedValue(businessesPage([business(), business({ id: 701, name: "PADARIA EX" })]));
    vi.mocked(businessesApi.merge).mockResolvedValue(businessDetail());
    renderPage();

    await user.type(await screen.findByLabelText("Search a business to merge in..."), "padaria");
    await user.click(await screen.findByRole("button", { name: "Merge" })); // the page's own business is not offered
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Merge" }));

    await waitFor(() => expect(businessesApi.merge).toHaveBeenCalledWith(700, 701));
    expect(await screen.findByText("Merged “PADARIA EX” into “Padaria Exemplo”.")).toBeInTheDocument();
  });
});
