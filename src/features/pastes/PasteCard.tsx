import {
  ActionIcon,
  Alert,
  Button,
  Group,
  Menu,
  Modal,
  Paper,
  Stack,
  Text,
  UnstyledButton,
} from "@mantine/core";
import {
  CheckIcon,
  CopyIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  FileIcon,
  FileTextIcon,
  KeyIcon,
  PaperclipIcon,
  ShareNetworkIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { lazy, Suspense, useEffect, useState } from "react";

import { requestApi } from "../../effect/runtime";
import { downloadAttachment, type UnlockedAttachment } from "../../lib/attachments";
import { formatBytes, formatDate, formatExpiry, messageOf } from "../../lib/format";
import type { VaultPanel } from "../../lib/routes";
import { NoContentResponse } from "../../../shared/schema/api";
import { itemKindOf } from "../../../shared/protocol/pastes";
import type { ShareSummary } from "./share-state";
import type { UnlockedPaste } from "./types";
import { usePasteShares } from "./usePasteShares";
import { useUnlockedAttachments } from "./useUnlockedAttachments";

const AttachmentList = lazy(() => import("../../components/AttachmentList").then((module) => ({ default: module.AttachmentList })));

export function PasteCard({
  paste,
  panel,
  onPanelChange,
  onShare,
  onDelete,
}: {
  paste: UnlockedPaste;
  panel: VaultPanel | null;
  onPanelChange: (panel: VaultPanel | null) => void;
  onShare: () => Promise<{ share: ShareSummary; url: string }>;
  onDelete: () => void;
}) {
  const [panelError, setPanelError] = useState<string | null>(null);
  const [copiedPaste, setCopiedPaste] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [attachmentRemoveOpened, setAttachmentRemoveOpened] = useState(false);
  const [attachmentToRemove, setAttachmentToRemove] = useState<UnlockedAttachment | null>(null);
  const [removingAttachment, setRemovingAttachment] = useState(false);
  const [revokeOpened, setRevokeOpened] = useState(false);
  const [shareToRevoke, setShareToRevoke] = useState<ShareSummary | null>(null);
  const fileItem = itemKindOf(paste.payload) === "files";
  const {
    attachments,
    close: closeFiles,
    loading: loadingFiles,
    open: openFiles,
    remove: removeAttachment,
  } = useUnlockedAttachments({
    pasteId: paste.stored.id,
    pasteKey: paste.pasteKey,
    loadOnMount: fileItem,
    initialAttachments: paste.attachments,
    initialFailureCount: paste.attachmentFailureCount,
    onFailure: setPanelError,
  });
  const {
    close: closeShares,
    copy: copyShareLink,
    create: createShare,
    generatedShares,
    loading: loadingShares,
    open: openShares,
    revoke: revokeShare,
    revokingId: revokingShareId,
    shares,
    sharing,
  } = usePasteShares({
    pasteId: paste.stored.id,
    createEnvelope: onShare,
    onError: setPanelError,
  });
  const detailsOpen = panel === "details" || (fileItem && panel === "attachments");

  useEffect(() => {
    if (panel === "links") void openShares();
    else closeShares();
  }, [closeShares, openShares, panel]);

  useEffect(() => {
    if (panel === "attachments") void openFiles();
    else closeFiles();
  }, [closeFiles, openFiles, panel]);

  const primaryAttachment = attachments?.length === 1 ? attachments[0] : null;
  const generatedFileTitle = fileItem && (
    paste.payload.title === "File drop" ||
    /^\d+ encrypted files$/.test(paste.payload.title) ||
    primaryAttachment?.metadata.name === paste.payload.title
  );
  const displayTitle = generatedFileTitle && primaryAttachment ? primaryAttachment.metadata.name : paste.payload.title;
  const detailPanelId = `detail-panel-${paste.stored.id}`;
  const sharePanelId = `share-panel-${paste.stored.id}`;
  const filePanelId = `file-panel-${paste.stored.id}`;
  const itemSummary = fileItem
    ? attachments === null
      ? "Decrypting files…"
      : primaryAttachment
        ? `${formatBytes(primaryAttachment.metadata.size)} · File`
        : `${attachments.length} ${attachments.length === 1 ? "file" : "files"}`
    : paste.payload.language;

  async function requestFileRemoval(attachment: UnlockedAttachment) {
    setPanelError(null);
    setAttachmentToRemove(attachment);
    setAttachmentRemoveOpened(true);
  }

  async function removeFile() {
    if (!attachmentToRemove || removingAttachment) return;
    setRemovingAttachment(true);
    setPanelError(null);
    try {
      await requestApi(
        `/api/pastes/${paste.stored.id}/files/${attachmentToRemove.stored.id}`,
        NoContentResponse,
        { method: "DELETE" },
      );
      removeAttachment(attachmentToRemove.stored.id);
      setAttachmentRemoveOpened(false);
    } catch (cause) {
      setPanelError(messageOf(cause));
    } finally {
      setRemovingAttachment(false);
    }
  }

  function requestShareRevoke(share: ShareSummary) {
    setPanelError(null);
    setShareToRevoke(share);
    setRevokeOpened(true);
  }

  async function revokeShareLink() {
    if (!shareToRevoke || revokingShareId === shareToRevoke.id) return;
    if (await revokeShare(shareToRevoke.id)) setRevokeOpened(false);
  }

  async function copyPaste() {
    try {
      await navigator.clipboard.writeText(paste.payload.content);
      setCopiedPaste(true);
    } catch (cause) {
      setPanelError(messageOf(cause));
    }
  }

  async function downloadPrimaryFile() {
    if (!primaryAttachment) return;
    setDownloading(true);
    setPanelError(null);
    try {
      await downloadAttachment(
        `/api/pastes/${paste.stored.id}/files/${primaryAttachment.stored.id}/content`,
        primaryAttachment,
      );
    } catch (cause) {
      setPanelError(messageOf(cause));
    } finally {
      setDownloading(false);
    }
  }

  function openFileDetails() {
    onPanelChange("details");
  }

  async function createShareLink() {
    if (await createShare()) onPanelChange("links");
  }

  const revokingSelectedShare = Boolean(shareToRevoke && revokingShareId === shareToRevoke.id);

  return (
    <>
      <Paper className="vault-item">
      <div className="vault-row">
        <span className="vault-kind-icon" aria-hidden="true">
          {fileItem ? <FileIcon /> : <FileTextIcon />}
        </span>
        <UnstyledButton
          type="button"
          className="vault-summary"
          aria-expanded={detailsOpen}
          aria-controls={detailPanelId}
          onClick={() => onPanelChange(detailsOpen ? null : "details")}
        >
          <strong>{displayTitle}</strong>
          <span>{itemSummary} · Updated {formatDate(paste.stored.updatedAt)} · {formatExpiry(paste.stored.expiresAt)}</span>
        </UnstyledButton>
        <div className="vault-actions">
          {fileItem ? (
            primaryAttachment ? (
              <>
                <Button className="desktop-vault-action" size="sm" leftSection={<DownloadSimpleIcon />} loading={downloading} onClick={downloadPrimaryFile}>Download</Button>
                <ActionIcon
                  className="mobile-vault-action"
                  size="lg"
                  variant="default"
                  loading={downloading}
                  aria-label={`Download ${displayTitle}`}
                  onClick={downloadPrimaryFile}
                >
                  <DownloadSimpleIcon />
                </ActionIcon>
              </>
            ) : (
              <>
                <Button className="desktop-vault-action" size="sm" loading={attachments === null} onClick={openFileDetails}>View files</Button>
                <ActionIcon
                  className="mobile-vault-action"
                  size="lg"
                  variant="default"
                  loading={attachments === null}
                  aria-label={`View files in ${displayTitle}`}
                  onClick={openFileDetails}
                >
                  <FileIcon />
                </ActionIcon>
              </>
            )
          ) : (
            <>
              <Button className="desktop-vault-action" size="sm" leftSection={copiedPaste ? <CheckIcon /> : <CopyIcon />} onClick={copyPaste}>
                {copiedPaste ? "Copied" : "Copy"}
              </Button>
              <ActionIcon
                className="mobile-vault-action"
                size="lg"
                variant="default"
                aria-label={copiedPaste ? `${displayTitle} copied` : `Copy ${displayTitle}`}
                onClick={copyPaste}
              >
                {copiedPaste ? <CheckIcon /> : <CopyIcon />}
              </ActionIcon>
            </>
          )}
          <Button className="desktop-vault-action" size="sm" leftSection={<ShareNetworkIcon />} loading={sharing} onClick={() => void createShareLink()}>Share</Button>
          <ActionIcon
            className="mobile-vault-action"
            size="lg"
            variant="default"
            loading={sharing}
            aria-label={`Share ${displayTitle}`}
            onClick={() => void createShareLink()}
          >
            <ShareNetworkIcon />
          </ActionIcon>
          <Menu width={236} position="bottom-end" offset={8}>
            <Menu.Target>
              <ActionIcon className="vault-more-action" size="md" variant="default" aria-label={`More actions for ${displayTitle}`}>
                <DotsThreeIcon />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown className="vault-actions-menu">
              <Menu.Item
                leftSection={<KeyIcon />}
                disabled={loadingShares}
                onClick={() => onPanelChange(panel === "links" ? null : "links")}
              >
                {loadingShares ? "Loading links…" : panel === "links" ? "Hide links" : "Manage links"}
              </Menu.Item>
              {!fileItem && (
                <Menu.Item
                  leftSection={<PaperclipIcon />}
                  disabled={loadingFiles}
                  onClick={() => onPanelChange(panel === "attachments" ? null : "attachments")}
                >
                  {loadingFiles ? "Loading attachments…" : panel === "attachments" ? "Hide attachments" : "Attachments"}
                </Menu.Item>
              )}
              <Menu.Divider />
              <Menu.Item leftSection={<TrashIcon />} color="red" onClick={onDelete}>
                Delete {fileItem ? "file drop" : "paste"}
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </div>
      </div>

      {panelError && <div className="share-error">{panelError}</div>}

      {panel === "links" && shares !== null && (
        <div className="share-list" id={sharePanelId}>
          <div>
            <strong>Encrypted share links</strong>
            <span>Existing secrets aren’t stored, so links can be revoked but not shown again.</span>
          </div>
          {generatedShares.map((generated) => {
            const inputId = `new-share-${paste.stored.id}-${generated.shareId}`;
            return (
              <div className="new-share-link" key={generated.shareId}>
                <label htmlFor={inputId}>New link — copy it now</label>
                <div>
                  <input
                    id={inputId}
                    readOnly
                    value={generated.url}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <Button
                    size="sm"
                    variant="filled"
                    leftSection={generated.copied ? <CheckIcon /> : <CopyIcon />}
                    onClick={() => copyShareLink(generated)}
                  >
                    {generated.copied ? "Copied" : "Copy link"}
                  </Button>
                </div>
              </div>
            );
          })}
          {shares.length === 0 ? <p>No active links.</p> : shares.map((share) => (
            <div className="share-row" key={share.id}>
              <code>{share.id.slice(0, 10)}…</code>
              <span>{formatExpiry(share.expiresAt)}</span>
              <Button
                size="xs"
                variant="subtle"
                color="rust"
                loading={revokingShareId === share.id}
                onClick={() => requestShareRevoke(share)}
              >
                Revoke
              </Button>
            </div>
          ))}
        </div>
      )}

      {!fileItem && detailsOpen && (
        <pre className="vault-text-detail" id={detailPanelId}><code>{paste.payload.content}</code></pre>
      )}

      {fileItem && detailsOpen && attachments === null && !panelError && (
        <div className="file-item-status" id={detailPanelId}>Decrypting files…</div>
      )}

      {attachments && (fileItem ? detailsOpen : panel === "attachments") && (
        <Suspense fallback={<div className="file-item-status">Opening files…</div>}>
          <AttachmentList
            attachments={attachments}
            className="attachment-list vault-file-detail"
            downloadEndpoint={(attachment) => `/api/pastes/${paste.stored.id}/files/${attachment.stored.id}/content`}
            emptyMessage={fileItem ? "No files remain in this drop." : "No files attached."}
            id={fileItem ? detailPanelId : filePanelId}
            onDelete={fileItem && attachments.length <= 1 ? undefined : requestFileRemoval}
            onError={setPanelError}
            title={fileItem ? null : "Attachments"}
          />
        </Suspense>
      )}
      </Paper>

      <Modal
        centered
        opened={attachmentRemoveOpened}
        onClose={() => {
          if (!removingAttachment) setAttachmentRemoveOpened(false);
        }}
        closeOnClickOutside={!removingAttachment}
        closeOnEscape={!removingAttachment}
        withCloseButton={!removingAttachment}
        title="Remove attachment?"
      >
        <Stack gap="md">
          <Text size="sm">
            Remove “{attachmentToRemove?.metadata.name}” from {fileItem ? "this file drop" : `paste “${displayTitle}”`}? The encrypted file and its stored data will be permanently deleted. This cannot be undone.
          </Text>
          {panelError && <Alert color="rust" title="Could not remove attachment">{panelError}</Alert>}
          <Group justify="flex-end" gap="sm">
            <Button
              data-autofocus
              disabled={removingAttachment}
              onClick={() => setAttachmentRemoveOpened(false)}
            >
              Cancel
            </Button>
            <Button
              color="rust"
              variant="filled"
              loading={removingAttachment}
              onClick={() => void removeFile()}
            >
              Remove attachment
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        centered
        opened={revokeOpened}
        onClose={() => {
          if (!revokingSelectedShare) setRevokeOpened(false);
        }}
        closeOnClickOutside={!revokingSelectedShare}
        closeOnEscape={!revokingSelectedShare}
        withCloseButton={!revokingSelectedShare}
        title="Revoke share link?"
      >
        <Stack gap="md">
          <Text size="sm">
            Revoke encrypted share link {shareToRevoke ? `${shareToRevoke.id.slice(0, 10)}…` : ""}? Anyone using it will immediately lose access. The link cannot be restored.
          </Text>
          {panelError && <Alert color="rust" title="Could not revoke link">{panelError}</Alert>}
          <Group justify="flex-end" gap="sm">
            <Button
              data-autofocus
              disabled={revokingSelectedShare}
              onClick={() => setRevokeOpened(false)}
            >
              Cancel
            </Button>
            <Button
              color="rust"
              variant="filled"
              loading={revokingSelectedShare}
              onClick={() => void revokeShareLink()}
            >
              Revoke link
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
