import { useSyncExternalStore } from "react";

import { vaultLocationFromPath, vaultPath, type VaultLocation } from "./routes";

const navigationEvent = "pastekey:navigation";
const currentPath = () => window.location.pathname;

const subscribe = (listener: () => void) => {
  window.addEventListener("popstate", listener);
  window.addEventListener(navigationEvent, listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener(navigationEvent, listener);
  };
};

export function useVaultLocation(): VaultLocation | null {
  const pathname = useSyncExternalStore(subscribe, currentPath, () => "/");
  return vaultLocationFromPath(pathname);
}

function updateVaultLocation(location: VaultLocation, replace: boolean) {
  const path = vaultPath(location);
  if (path === currentPath()) return;
  window.history[replace ? "replaceState" : "pushState"](null, "", path);
  window.dispatchEvent(new Event(navigationEvent));
}

export function navigateVault(location: VaultLocation) {
  updateVaultLocation(location, false);
}

export function replaceVaultLocation(location: VaultLocation) {
  updateVaultLocation(location, true);
}
