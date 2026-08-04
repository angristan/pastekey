import { useCallback, useRef, useState } from "react";

import { requestApi } from "../../effect/runtime";
import { messageOf } from "../../lib/format";
import { NoContentResponse, ShareListResponse } from "../../../shared/schema/api";
import { mergeShares, type GeneratedShare, type ShareSummary } from "./share-state";

export function usePasteShares({
  pasteId,
  createEnvelope,
  onError,
}: {
  pasteId: string;
  createEnvelope: () => Promise<{ share: ShareSummary; url: string }>;
  onError: (message: string | null) => void;
}) {
  const [shares, setShares] = useState<ShareSummary[] | null>(null);
  const sharesRef = useRef<ShareSummary[] | null>(null);
  const loadingRef = useRef(false);
  const [generatedShares, setGeneratedShares] = useState<GeneratedShare[]>([]);
  const [sharing, setSharing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await requestApi(`/api/pastes/${pasteId}/shares`, ShareListResponse);
    return result.shares;
  }, [pasteId]);

  const close = useCallback(() => {
    sharesRef.current = null;
    setShares(null);
  }, []);

  const open = useCallback(async () => {
    if (sharesRef.current !== null || loadingRef.current) return;
    loadingRef.current = true;
    onError(null);
    setLoading(true);
    try {
      const loaded = await load();
      sharesRef.current = loaded;
      setShares(loaded);
    } catch (cause) {
      onError(messageOf(cause));
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [load, onError]);

  async function create() {
    onError(null);
    setSharing(true);
    try {
      const existing = sharesRef.current ?? await load();
      const created = await createEnvelope();
      const merged = mergeShares([created.share], existing);
      sharesRef.current = merged;
      setShares(merged);
      setGeneratedShares((current) => [
        { shareId: created.share.id, url: created.url, copied: false },
        ...current,
      ]);
      return true;
    } catch (cause) {
      onError(messageOf(cause));
      return false;
    } finally {
      setSharing(false);
    }
  }

  async function copy(generated: GeneratedShare) {
    try {
      await navigator.clipboard.writeText(generated.url);
      setGeneratedShares((current) => current.map((share) =>
        share.shareId === generated.shareId ? { ...share, copied: true } : share,
      ));
    } catch (cause) {
      onError(messageOf(cause));
    }
  }

  async function revoke(id: string) {
    onError(null);
    setRevokingId(id);
    try {
      await requestApi(`/api/pastes/${pasteId}/shares/${id}`, NoContentResponse, { method: "DELETE" });
      setShares((current) => {
        const remaining = current?.filter((item) => item.id !== id) ?? [];
        sharesRef.current = remaining;
        return remaining;
      });
      setGeneratedShares((current) => current.filter(({ shareId }) => shareId !== id));
      return true;
    } catch (cause) {
      onError(messageOf(cause));
      return false;
    } finally {
      setRevokingId(null);
    }
  }

  return {
    copy,
    create,
    generatedShares,
    close,
    loading,
    open,
    revoke,
    revokingId,
    shares,
    sharing,
  };
}
