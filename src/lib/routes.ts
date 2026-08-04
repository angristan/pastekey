const OPAQUE_ID = "[A-Za-z0-9_-]{20,64}";
const SHARE_PATH = new RegExp(`^/s/(${OPAQUE_ID})$`);
const ITEM_PATH = new RegExp(`^/items/(${OPAQUE_ID})(?:/(links|attachments))?$`);

export type VaultPanel = "details" | "links" | "attachments";
export type VaultLocation =
  | { readonly type: "vault" }
  | { readonly type: "settings" }
  | { readonly type: "create"; readonly creator: "choose" | "paste" | "files" }
  | { readonly type: "item"; readonly itemId: string; readonly panel: VaultPanel };

export function shareIdFromPath(pathname: string) {
  return pathname.match(SHARE_PATH)?.[1] ?? null;
}

export function shareSecretFromHash(hash: string) {
  return hash.startsWith("#") && hash.length > 1 ? hash.slice(1) : "";
}

export function vaultLocationFromPath(pathname: string): VaultLocation | null {
  if (pathname === "/") return { type: "vault" };
  if (pathname === "/settings") return { type: "settings" };
  if (pathname === "/create") return { type: "create", creator: "choose" };
  if (pathname === "/create/paste") return { type: "create", creator: "paste" };
  if (pathname === "/create/files") return { type: "create", creator: "files" };

  const item = pathname.match(ITEM_PATH);
  if (!item) return null;
  return {
    type: "item",
    itemId: item[1],
    panel: (item[2] as VaultPanel | undefined) ?? "details",
  };
}

export function vaultPath(location: VaultLocation): string {
  if (location.type === "settings") return "/settings";
  if (location.type === "create") {
    return location.creator === "choose" ? "/create" : `/create/${location.creator}`;
  }
  if (location.type === "item") {
    const itemPath = `/items/${location.itemId}`;
    return location.panel === "details" ? itemPath : `${itemPath}/${location.panel}`;
  }
  return "/";
}
