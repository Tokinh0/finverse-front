import type { TransactionSort } from "../types";
import { columnSortState, nextColumnSort, type SortableColumn } from "../utils/transactionFilters";
import { useI18n } from "../i18n/context";

interface Props {
  column: SortableColumn;
  label: string;
  /** the list's current sort; null when it keeps its own order */
  sort: TransactionSort | null;
  onSort: (next: TransactionSort) => void;
  className?: string;
}

/** A table header that sorts by its column: its usual direction first, then the other. */
export default function SortableHeader({ column, label, sort, onSort, className }: Props) {
  const { t } = useI18n();
  const state = columnSortState(column, sort);
  return (
    <th scope="col" className={className} aria-sort={state ?? "none"}>
      <button
        type="button"
        className="btn btn-link p-0 text-reset fw-semibold text-decoration-none text-nowrap"
        title={t.transactions.sortColumn(label)}
        onClick={() => onSort(nextColumnSort(column, sort))}
      >
        {label}{" "}
        <span aria-hidden="true" className={state ? "" : "text-muted opacity-50"}>
          {state === "ascending" ? "▲" : state === "descending" ? "▼" : "↕"}
        </span>
      </button>
    </th>
  );
}
