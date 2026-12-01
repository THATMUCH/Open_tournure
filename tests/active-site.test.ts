import { describe, expect, it } from "vitest";
import { resolveActiveSiteId } from "@/lib/active-site";

const sites = [{ id: "a" }, { id: "b" }, { id: "c" }];

describe("resolveActiveSiteId", () => {
  it("garde le site du cookie s'il existe", () => {
    expect(resolveActiveSiteId("b", sites, "a")).toBe("b");
  });
  it("retombe sur le site de repli si le cookie est inconnu ou absent", () => {
    expect(resolveActiveSiteId("zzz", sites, "c")).toBe("c");
    expect(resolveActiveSiteId(undefined, sites, "c")).toBe("c");
  });
  it("retombe sur le premier site si le repli est lui aussi inconnu", () => {
    expect(resolveActiveSiteId("zzz", sites, "nope")).toBe("a");
    expect(resolveActiveSiteId(undefined, sites)).toBe("a");
  });
  it("renvoie null sans aucun site", () => {
    expect(resolveActiveSiteId("a", [], "a")).toBeNull();
  });
});
