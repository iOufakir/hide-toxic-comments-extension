import { describe, expect, it } from "vitest";
import { VerdictCache } from "../src/offscreen/verdict-cache";

describe("VerdictCache", () => {
  it("evicts the least recently stored text when the limit is exceeded", () => {
    // Given
    const cache = new VerdictCache(2);
    cache.set("first", false);
    cache.set("second", false);
    cache.set("first", true);

    // When
    cache.set("third", false);

    // Then
    expect(cache.get("second")).toBeUndefined();
    expect(cache.get("first")).toBe(true);
    expect(cache.get("third")).toBe(false);
  });
});
