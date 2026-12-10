import { describe, expect, it } from "vitest";
import { appendLog, canRetry, nextRunAfter, publishMode, retryDelayMs } from "../lib/queue";

describe("publishing queue", () => {
  it("defaults autopilot to a draft and allows a live publish only when review is off", () => {
    expect(publishMode(true, true)).toBe("draft");
    expect(publishMode(false, false)).toBe("draft");
    expect(publishMode(true, false)).toBe("publish");
  });

  it("backs off and then caps the delay", () => {
    expect(retryDelayMs(1)).toBe(30_000);
    expect(retryDelayMs(2)).toBe(60_000);
    expect(retryDelayMs(3)).toBe(120_000);
    expect(retryDelayMs(20)).toBe(60 * 60 * 1000);
    const at = Date.parse(nextRunAfter(2, Date.parse("2026-12-09T12:00:00.000Z")));
    expect(at - Date.parse("2026-12-09T12:00:00.000Z")).toBe(60_000);
  });

  it("keeps a short run log and allows a manual retry after failure", () => {
    const log = appendLog(Array.from({ length: 40 }, (_, i) => ({ at: String(i), status: "retry" as const, message: "x" })), { at: "last", status: "failed", message: "boom" });
    expect(log).toHaveLength(30);
    expect(log.at(-1)?.message).toBe("boom");
    expect(canRetry("failed")).toBe(true);
    expect(canRetry("running")).toBe(false);
  });
});
