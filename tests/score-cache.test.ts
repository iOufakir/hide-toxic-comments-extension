import { describe, expect, it } from "vitest";
import { ScoreCache } from "../src/offscreen/score-cache";

describe("ScoreCache", () => {
  it("evicts the least recently stored text when the limit is exceeded", () => {
    // Given
    const cache = new ScoreCache(2);
    cache.set("first", 0.1);
    cache.set("second", 0.2);
    cache.set("first", 0.3);

    // When
    cache.set("third", 0.4);

    // Then
    expect(cache.get("second")).toBeUndefined();
    expect(cache.get("first")).toBe(0.3);
    expect(cache.get("third")).toBe(0.4);
  });
});
