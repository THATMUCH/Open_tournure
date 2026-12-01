import { describe, expect, it } from "vitest";
import { isBlockedAddress } from "@/lib/net-guard";

describe("isBlockedAddress", () => {
  it.each([
    "127.0.0.1", "10.1.2.3", "169.254.169.254", "100.64.0.1", "172.16.0.1", "172.31.255.1", "192.168.1.1",
    "198.18.0.5", "0.0.0.0", "224.0.0.1", "::1", "::", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1",
    "::ffff:a00:1", "64:ff9b::7f00:1", "2002:7f00:1::", "not-an-ip", "",
  ])("refuse %s", (ip) => expect(isBlockedAddress(ip)).toBe(true));

  it.each(["8.8.8.8", "93.184.216.34", "172.32.0.1", "::ffff:8.8.8.8", "2001:4860:4860::8888"])("accepte %s", (ip) =>
    expect(isBlockedAddress(ip)).toBe(false));
});
