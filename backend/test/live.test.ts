import { describe, expect, it } from "vitest";
import { formChange } from "../src/live.js";

describe("formChange", () => {
  it("moves 3% for each point of form above average", () => {
    expect(formChange(2, null)).toBeCloseTo(0.06);
  });
  it("gives form twice the weight of this gameweek", () => {
    expect(formChange(3, 0)).toBeCloseTo(0.06);
  });
  it("lowers the value for poor form", () => {
    expect(formChange(-1, null)).toBeCloseTo(-0.03);
  });
  it("never moves more than 15% either way", () => {
    expect(formChange(20, null)).toBe(0.15);
    expect(formChange(-20, -20)).toBe(-0.15);
  });
});
