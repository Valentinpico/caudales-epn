import { describe, expect, it } from "vitest";
import { MAINLAND, isGalapagos, monthOfDay, monthTicks, originShares, project } from "./functional";

describe("monthTicks", () => {
  it("gives 12 ascending ticks starting on day 1", () => {
    const t = monthTicks();
    expect(t).toHaveLength(12);
    expect(t[0]).toEqual({ day: 1, label: "Ene" });
    expect(t.map((x) => x.day)).toEqual([...t.map((x) => x.day)].sort((a, b) => a - b));
  });
  it("maps a day of year to its month", () => {
    expect(monthOfDay(31)).toBe("Ene");
    expect(monthOfDay(32)).toBe("Feb");
    expect(monthOfDay(365)).toBe("Dic");
  });
});

describe("project", () => {
  it("puts the north-west corner at the origin and the south-east at the box size", () => {
    expect(project(MAINLAND.lonMin, MAINLAND.latMax, MAINLAND, 100, 200)).toEqual([0, 0]);
    const [x, y] = project(MAINLAND.lonMax, MAINLAND.latMin, MAINLAND, 100, 200);
    expect([x, y]).toEqual([100, 200]);
  });
  it("flags island longitudes", () => {
    expect(isGalapagos(-90.3)).toBe(true);
    expect(isGalapagos(-78.5)).toBe(false);
  });
});

describe("originShares", () => {
  it("orders by the given order, keeps unknown origins and sums to 1", () => {
    const s = originShares({ PDM: 10, H: 70, XX: 20, GR4J: 0 }, ["H", "GR4J", "PDM"]);
    expect(s.map((x) => x.origin)).toEqual(["H", "PDM", "XX"]);
    expect(s.reduce((a, x) => a + x.share, 0)).toBeCloseTo(1);
    expect(s[0].share).toBeCloseTo(0.7);
  });
  it("returns nothing when there is no data", () => {
    expect(originShares({}, ["H"])).toEqual([]);
  });
});
