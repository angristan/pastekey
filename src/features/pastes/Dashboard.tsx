import {
  Alert,
  Button,
  Group,
  Modal,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  UnstyledButton,
} from "@mantine/core";
import {
  FileTextIcon,
  GithubLogoIcon,
  KeyIcon,
  LockKeyIcon,
  PlusIcon,
  SignOutIcon,
  TrashIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";

import { AppearanceControls, Brand } from "../../components/Brand";
import { CenteredStatus } from "../../components/CenteredStatus";
import { browserRuntime, requestApi } from "../../effect/runtime";
import { jsonBody } from "../../lib/api";
import { createShareEnvelope } from "../../lib/crypto";
import { messageOf } from "../../lib/format";
import type { VaultLocation, VaultPanel } from "../../lib/routes";
import { navigateVault, replaceVaultLocation, useVaultLocation } from "../../lib/useVaultLocation";
import {
  AccountDeletionResponse,
  NoContentResponse,
  ShareCreateResponse,
} from "../../../shared/schema/api";
import type { MeResponse } from "../../../shared/protocol/auth";
import type { AppConfig } from "../../../shared/protocol/config";
import { itemKindOf } from "../../../shared/protocol/pastes";
import { PasteCard } from "./PasteCard";
import type { UnlockedPaste } from "./types";
import { loadOwnedPastesEffect } from "./useUnlockedAttachments";

const PasteComposer = lazy(() => import("./PasteComposer").then((module) => ({ default: module.PasteComposer })));

export function Dashboard({
  accountKey,
  config,
  me,
  onAccountDeleted,
  onLogout,
  onRefreshMe,
}: {
  accountKey: CryptoKey;
  config: AppConfig;
  me: MeResponse;
  onAccountDeleted: () => void;
  onLogout: () => Promise<void>;
  onRefreshMe: () => Promise<void>;
}) {
  const [pastes, setPastes] = useState<UnlockedPaste[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [failedPasteCount, setFailedPasteCount] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const requestedLocation = useVaultLocation();
  const location: VaultLocation = requestedLocation ?? { type: "vault" };
  const creator = location.type === "create" ? location.creator : null;
  const view = location.type === "settings" ? "settings" : "vault";
  const selectedItemId = location.type === "item" ? location.itemId : null;
  const selectedPanel = location.type === "item" ? location.panel : null;
  const [addingPasskey, setAddingPasskey] = useState(false);
  const [accountDeleteOpened, setAccountDeleteOpened] = useState(false);
  const [accountDeleteConfirmation, setAccountDeleteConfirmation] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [pasteDeleteOpened, setPasteDeleteOpened] = useState(false);
  const [pasteToDelete, setPasteToDelete] = useState<UnlockedPaste | null>(null);
  const [deletingPaste, setDeletingPaste] = useState(false);
  const loadController = useRef<AbortController | null>(null);

  const loadPastes = useCallback(async () => {
    loadController.current?.abort();
    const controller = new AbortController();
    loadController.current = controller;
    setLoading(true);
    setError(null);
    setFailedPasteCount(0);
    try {
      const result = await browserRuntime.runPromise(
        loadOwnedPastesEffect(accountKey),
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      setPastes(result.pastes);
      setFailedPasteCount(result.failureCount);
      if (result.failureCount) {
        setError(`${result.failureCount} encrypted ${result.failureCount === 1 ? "item could" : "items could"} not be decrypted.`);
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(messageOf(cause));
    } finally {
      if (loadController.current === controller) loadController.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [accountKey]);

  useEffect(() => {
    if (requestedLocation === null) replaceVaultLocation({ type: "vault" });
  }, [requestedLocation]);

  useEffect(() => {
    void loadPastes();
    return () => loadController.current?.abort();
  }, [loadPastes]);

  useEffect(() => {
    if (loading || selectedItemId === null) return;
    if (!pastes.some((paste) => paste.stored.id === selectedItemId)) {
      replaceVaultLocation({ type: "vault" });
    }
  }, [loading, pastes, selectedItemId]);

  function openPasteDelete(paste: UnlockedPaste) {
    setError(null);
    setPasteToDelete(paste);
    setPasteDeleteOpened(true);
  }

  async function deletePaste() {
    if (!pasteToDelete || deletingPaste) return;
    setDeletingPaste(true);
    setError(null);
    try {
      await requestApi(`/api/pastes/${pasteToDelete.stored.id}`, NoContentResponse, { method: "DELETE" });
      setPastes((current) => current.filter((item) => item.stored.id !== pasteToDelete.stored.id));
      if (selectedItemId === pasteToDelete.stored.id) replaceVaultLocation({ type: "vault" });
      setPasteDeleteOpened(false);
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setDeletingPaste(false);
    }
  }

  async function sharePaste(paste: UnlockedPaste) {
    setError(null);
    const share = await createShareEnvelope(paste.stored.id, paste.pasteKey, paste.stored.expiresAt);
    const created = await requestApi(`/api/pastes/${paste.stored.id}/shares`, ShareCreateResponse, {
      method: "POST",
      ...jsonBody(share.write),
    });
    const url = `${window.location.origin}/s/${share.write.id}#${share.secret}`;
    return {
      share: { id: created.id, createdAt: created.createdAt, expiresAt: share.write.expiresAt },
      url,
    };
  }

  function openAccountDelete() {
    setError(null);
    setAccountDeleteConfirmation("");
    setAccountDeleteOpened(true);
  }

  async function deleteAccount() {
    if (accountDeleteConfirmation !== "DELETE" || deletingAccount) return;
    setDeletingAccount(true);
    setError(null);
    try {
      const { unlockWithPasskey } = await import("../../lib/passkeys");
      const verified = await unlockWithPasskey();
      if (verified.auth.userId !== me.userId) {
        throw new Error("The selected passkey belongs to another account");
      }
      await requestApi("/api/account", AccountDeletionResponse, { method: "DELETE" });
      setAccountDeleteOpened(false);
      onAccountDeleted();
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setDeletingAccount(false);
    }
  }

  async function addPasskey() {
    setAddingPasskey(true);
    setError(null);
    try {
      const { registerPasskey } = await import("../../lib/passkeys");
      await registerPasskey(accountKey);
      await onRefreshMe();
      setNotice("Backup passkey added.");
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setAddingPasskey(false);
    }
  }

  const pasteDeleteNoun = pasteToDelete && itemKindOf(pasteToDelete.payload) === "files" ? "file drop" : "paste";
  const pasteDeleteTitle = pasteToDelete?.payload.title || "Untitled";

  const feedback = (
    <>
      {error && <Alert className="dashboard-banner" color="rust" title="Vault action failed">{error}</Alert>}
      {notice && (
        <Alert
          className="dashboard-banner"
          color="sage"
          title="Vault updated"
          role="status"
          withCloseButton
          closeButtonLabel="Dismiss notification"
          onClose={() => setNotice(null)}
        >
          {notice}
        </Alert>
      )}
    </>
  );

  return (
    <main className="app-shell">
      <header className="app-header">
        <Brand />
        <div className="header-actions">
          <SegmentedControl
            className="dashboard-view-switcher"
            aria-label="Dashboard view"
            size="sm"
            value={view}
            data={[
              { value: "vault", label: "Vault" },
              { value: "settings", label: "Settings", disabled: creator !== null },
            ]}
            onChange={(value) => navigateVault(value === "settings" ? { type: "settings" } : { type: "vault" })}
          />
          <AppearanceControls />
        </div>
      </header>

      {view === "settings" ? (
        <>
          <section className="settings-head">
            <h1>Settings</h1>
            <p>Manage this browser, your passkeys, and your account.</p>
          </section>
          {feedback}
          <SettingsPage
            passkeyCount={me.passkeys?.length ?? 1}
            addingPasskey={addingPasskey}
            deletingAccount={deletingAccount}
            onAddPasskey={addPasskey}
            onDeleteAccount={openAccountDelete}
            onLogout={onLogout}
          />
        </>
      ) : (
        <>
      <section className="dashboard-head">
        <div>
          <h1>Vault</h1>
          <p>{pastes.length} encrypted {pastes.length === 1 ? "item" : "items"} · {me.passkeys?.length ?? 1} passkey</p>
        </div>
        <Button
          variant="filled"
          size="lg"
          leftSection={<PlusIcon />}
          disabled={creator !== null}
          onClick={() => navigateVault({ type: "create", creator: "choose" })}
        >
          Create
        </Button>
      </section>

      {feedback}

      {creator === "choose" && (
        <Paper className="create-picker">
          <div className="create-picker-heading">
            <div>
              <h2>Create something encrypted</h2>
              <p>Choose what you want to share. You can change your mind before saving.</p>
            </div>
            <Button variant="subtle" onClick={() => navigateVault({ type: "vault" })}>Cancel</Button>
          </div>
          <div className="create-choice-grid">
            <UnstyledButton type="button" onClick={() => navigateVault({ type: "create", creator: "paste" })}>
              <FileTextIcon size={28} weight="duotone" />
              <strong>Text paste</strong>
              <span>Share text or code, with optional file attachments.</span>
            </UnstyledButton>
            <UnstyledButton type="button" onClick={() => navigateVault({ type: "create", creator: "files" })}>
              <UploadSimpleIcon size={28} weight="duotone" />
              <strong>File drop</strong>
              <span>Share one or more files without creating a paste.</span>
            </UnstyledButton>
          </div>
        </Paper>
      )}

      {(creator === "paste" || creator === "files") && (
        <Suspense fallback={<CenteredStatus label="Opening encrypted composer…" compact />}>
          <PasteComposer
            key={creator}
            accountKey={accountKey}
            kind={creator}
            limits={config.limits}
            onCreated={async () => {
              navigateVault({ type: "vault" });
              setNotice(creator === "files" ? "File drop encrypted and uploaded." : "Paste encrypted and saved.");
              await loadPastes();
            }}
            onCancel={() => navigateVault({ type: "create", creator: "choose" })}
          />
        </Suspense>
      )}

      <section className="paste-list" aria-live="polite">
        {loading ? (
          <CenteredStatus label="Decrypting your items…" compact />
        ) : pastes.length === 0 ? (
          creator === null ? failedPasteCount > 0 ? (
            <Paper className="empty-card">
              <LockKeyIcon size={32} weight="duotone" />
              <h2>Your items could not be decrypted</h2>
              <p>The encrypted records were left unchanged. Retry in case this was a temporary browser problem.</p>
              <Button variant="filled" onClick={() => void loadPastes()}>Retry decryption</Button>
            </Paper>
          ) : (
            <Paper className="empty-card">
              <LockKeyIcon size={32} weight="duotone" />
              <h2>Your vault is empty</h2>
              <p>Create a text paste or file drop. Everything is encrypted before it leaves your browser.</p>
              <Button variant="filled" leftSection={<PlusIcon />} onClick={() => navigateVault({ type: "create", creator: "choose" })}>Create your first item</Button>
            </Paper>
          ) : null
        ) : (
          pastes.map((paste) => {
            const panel: VaultPanel | null = selectedItemId === paste.stored.id ? selectedPanel : null;
            return (
              <PasteCard
                key={paste.stored.id}
                paste={paste}
                panel={panel}
                onPanelChange={(nextPanel) => navigateVault(nextPanel
                  ? { type: "item", itemId: paste.stored.id, panel: nextPanel }
                  : { type: "vault" })}
                onShare={() => sharePaste(paste)}
                onDelete={() => openPasteDelete(paste)}
              />
            );
          })
        )}
      </section>

        </>
      )}

      <Modal
        centered
        opened={pasteDeleteOpened}
        onClose={() => {
          if (!deletingPaste) setPasteDeleteOpened(false);
        }}
        closeOnClickOutside={!deletingPaste}
        closeOnEscape={!deletingPaste}
        withCloseButton={!deletingPaste}
        title={`Delete ${pasteDeleteNoun}?`}
      >
        <Stack gap="md">
          <Text size="sm">
            Delete {pasteDeleteNoun} “{pasteDeleteTitle}”? The encrypted item, its files, and its share links will be permanently removed. This cannot be undone.
          </Text>
          {error && <Alert color="rust" title="Could not delete item">{error}</Alert>}
          <Group justify="flex-end" gap="sm">
            <Button
              data-autofocus
              disabled={deletingPaste}
              onClick={() => setPasteDeleteOpened(false)}
            >
              Cancel
            </Button>
            <Button
              color="rust"
              variant="filled"
              loading={deletingPaste}
              onClick={() => void deletePaste()}
            >
              Delete {pasteDeleteNoun}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        centered
        opened={accountDeleteOpened}
        onClose={() => {
          if (!deletingAccount) setAccountDeleteOpened(false);
        }}
        closeOnClickOutside={!deletingAccount}
        closeOnEscape={!deletingAccount}
        withCloseButton={!deletingAccount}
        title="Permanently delete account?"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void deleteAccount();
          }}
        >
          <Stack gap="md">
            <Text size="sm">
              This revokes account access and permanently removes every encrypted paste, file drop, attachment, and share link. This cannot be undone.
            </Text>
            <TextInput
              data-autofocus
              label="Type DELETE to confirm"
              description="The confirmation is case-sensitive. Your passkey will be verified next."
              value={accountDeleteConfirmation}
              disabled={deletingAccount}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setAccountDeleteConfirmation(event.currentTarget.value)}
            />
            {error && <Alert color="rust" title="Could not delete account">{error}</Alert>}
            <Group justify="flex-end" gap="sm">
              <Button
                type="button"
                disabled={deletingAccount}
                onClick={() => setAccountDeleteOpened(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                color="rust"
                variant="filled"
                loading={deletingAccount}
                disabled={accountDeleteConfirmation !== "DELETE"}
              >
                Delete account
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      <footer className="dashboard-footer">
        <a href="https://github.com/angristan/pastekey" target="_blank" rel="noreferrer">
          <GithubLogoIcon aria-hidden="true" />
          <span>Source on GitHub</span>
        </a>
      </footer>
    </main>
  );
}

function SettingsPage({
  passkeyCount,
  addingPasskey,
  deletingAccount,
  onAddPasskey,
  onDeleteAccount,
  onLogout,
}: {
  passkeyCount: number;
  addingPasskey: boolean;
  deletingAccount: boolean;
  onAddPasskey: () => Promise<void>;
  onDeleteAccount: () => void;
  onLogout: () => Promise<void>;
}) {
  return (
    <div className="settings-stack">
      <Paper className="settings-panel">
        <section className="settings-group" aria-labelledby="security-settings-heading">
          <div className="settings-section-heading">
            <h2 id="security-settings-heading">Security</h2>
            <p>Passkeys are the only way to unlock this vault.</p>
          </div>
          <div className="settings-section">
            <div className="settings-row">
              <div>
                <strong>Passkeys</strong>
                <span>{passkeyCount} registered · Add a backup before you need it.</span>
              </div>
              <Button className="settings-action" size="sm" leftSection={<KeyIcon />} loading={addingPasskey} onClick={() => void onAddPasskey()}>
                Add backup passkey
              </Button>
            </div>
          </div>
        </section>
      </Paper>

      <Paper className="settings-panel">
        <section className="settings-group" aria-labelledby="account-settings-heading">
          <div className="settings-section-heading">
            <h2 id="account-settings-heading">Account</h2>
            <p>Session and account-level actions.</p>
          </div>
          <div className="settings-section">
            <div className="settings-row">
              <div>
                <strong>Sign out</strong>
                <span>Lock this browser without deleting encrypted data.</span>
              </div>
              <Button className="settings-action" size="sm" leftSection={<SignOutIcon />} onClick={() => void onLogout()}>
                Sign out
              </Button>
            </div>
            <div className="settings-row settings-danger-row">
              <div>
                <strong>Delete account</strong>
                <span>Permanently revoke access and remove all encrypted data.</span>
              </div>
              <Button
                className="settings-action delete-account-button"
                size="sm"
                variant="subtle"
                color="rust"
                leftSection={<TrashIcon />}
                loading={deletingAccount}
                onClick={onDeleteAccount}
              >
                Delete account
              </Button>
            </div>
          </div>
        </section>
      </Paper>
    </div>
  );
}
