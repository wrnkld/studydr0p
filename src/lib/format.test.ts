import { describe, expect, it } from "vitest";
import { percentShares, plural } from "@/lib/format";

describe("count wording", () => {
  it("uses the singular for exactly one", () => {
    expect(plural(1, "response")).toBe("1 response");
    expect(plural(0, "response")).toBe("0 responses");
    expect(plural(2, "response")).toBe("2 responses");
  });
});

describe("percentage shares", () => {
  it("makes mutually exclusive outcomes total 100", () => {
    expect(percentShares([1, 1, 1])).toEqual([34, 33, 33]);
    expect(percentShares([1, 1, 1, 1, 1, 1])).toEqual([17, 17, 17, 17, 16, 16]);
    expect(percentShares([101, 99])).toEqual([51, 49]);
    expect(percentShares([2, 1], 3)).toEqual([67, 33]);
  });
  it("rounds overlapping counts independently", () => {
    expect(percentShares([2, 2, 1], 3)).toEqual([67, 67, 33]);
  });
  it("returns zeros when there is nothing to divide", () => {
    expect(percentShares([0, 0])).toEqual([0, 0]);
  });
});
