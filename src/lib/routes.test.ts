import { describe, expect, it } from "vitest";

import {
  shareIdFromPath,
  shareSecretFromHash,
  vaultLocationFromPath,
  vaultPath,
  type VaultLocation,
} from "./routes";

describe("share locations", () => {
  it("separates the server-visible ID from the fragment secret", () => {
    const location = new URL("https://paste.test/s/share-id-00000000001#local-decryption-secret");
    expect(shareIdFromPath(location.pathname)).toBe("share-id-00000000001");
    expect(shareSecretFromHash(location.hash)).toBe("local-decryption-secret");
    expect(location.pathname).not.toContain("local-decryption-secret");
  });

  it("rejects malformed paths and missing fragments", () => {
    expect(shareIdFromPath("/s/short")).toBeNull();
    expect(shareIdFromPath("/api/shares/share-id-00000000001")).toBeNull();
    expect(shareSecretFromHash("")).toBe("");
    expect(shareSecretFromHash("#")).toBe("");
  });
});

describe("vault locations", () => {
  const itemId = "item-id-0000000000001";
  const locations: readonly VaultLocation[] = [
    { type: "vault" },
    { type: "settings" },
    { type: "create", creator: "choose" },
    { type: "create", creator: "paste" },
    { type: "create", creator: "files" },
    { type: "item", itemId, panel: "details" },
    { type: "item", itemId, panel: "links" },
    { type: "item", itemId, panel: "attachments" },
  ];

  it("round-trips every dashboard page and section", () => {
    for (const location of locations) {
      expect(vaultLocationFromPath(vaultPath(location))).toEqual(location);
    }
  });

  it("rejects unknown states and malformed item IDs", () => {
    expect(vaultLocationFromPath("/create/secret")).toBeNull();
    expect(vaultLocationFromPath("/items/short")).toBeNull();
    expect(vaultLocationFromPath(`/items/${itemId}/secret`)).toBeNull();
    expect(vaultLocationFromPath("/s/share-id-00000000001")).toBeNull();
  });
});
