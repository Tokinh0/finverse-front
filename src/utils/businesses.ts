import type { BusinessSort } from "../types";

export const BUSINESS_SORTS: BusinessSort[] = ["spent_desc", "count_desc", "recent", "name_asc"];

export const isBusinessSort = (value: string | null | undefined): value is BusinessSort =>
  BUSINESS_SORTS.includes(value as BusinessSort);
