import { describe, expect, it } from "vitest";
import { isBusinessSort } from "./businesses";

describe("isBusinessSort", () => {
  it("accepts only the sorts the API knows", () => {
    expect(isBusinessSort("recent")).toBe(true);
    expect(isBusinessSort("amount")).toBe(false);
    expect(isBusinessSort(null)).toBe(false);
  });
});
