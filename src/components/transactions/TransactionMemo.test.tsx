import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { transactionsApi } from "../../api";
import { transaction } from "../../test/fixtures";
import TransactionMemo from "./TransactionMemo";

vi.mock("../../api", async () => (await import("../../test/mockApi")).mockApiModule());

describe("TransactionMemo", () => {
  it("adds a note and hands back the saved transaction", async () => {
    const user = userEvent.setup();
    const saved = transaction({ memo: "birthday cake" });
    vi.mocked(transactionsApi.updateMemo).mockResolvedValue(saved);
    const onSaved = vi.fn();
    render(<TransactionMemo transaction={transaction()} onSaved={onSaved} />);

    await user.click(screen.getByRole("button", { name: "Add a note" }));
    await user.type(screen.getByLabelText("Your note"), "  birthday cake ");
    await user.click(screen.getByRole("button", { name: "Save note" }));

    expect(transactionsApi.updateMemo).toHaveBeenCalledWith(1000, "birthday cake");
    expect(onSaved).toHaveBeenCalledWith(saved);
  });

  it("shows an existing note, and cancelling keeps it", async () => {
    const user = userEvent.setup();
    render(<TransactionMemo transaction={transaction({ memo: "gift" })} onSaved={vi.fn()} />);

    expect(screen.getByText("“gift”")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit note" }));
    await user.clear(screen.getByLabelText("Your note"));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByText("“gift”")).toBeInTheDocument();
    expect(transactionsApi.updateMemo).not.toHaveBeenCalled();
  });

  it("says when the note could not be saved", async () => {
    const user = userEvent.setup();
    vi.mocked(transactionsApi.updateMemo).mockRejectedValue(new Error("down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<TransactionMemo transaction={transaction()} onSaved={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Add a note" }));
    await user.type(screen.getByLabelText("Your note"), "x");
    await user.click(screen.getByRole("button", { name: "Save note" }));

    expect(await screen.findByText("Could not save the note.")).toBeInTheDocument();
  });
});
