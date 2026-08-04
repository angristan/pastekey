import { Alert, Button, Paper } from "@mantine/core";
import { FingerprintIcon, LockKeyIcon } from "@phosphor-icons/react";

import { AppearanceControls } from "../../components/Brand";

export function LockedVault({
  busy,
  error,
  onUnlock,
  onLogout,
}: {
  busy: boolean;
  error: string | null;
  onUnlock: () => void;
  onLogout: () => void;
}) {
  return (
    <main className="center-page">
      <div className="center-page-toolbar"><AppearanceControls /></div>
      <Paper className="auth-card">
        <div className="auth-icon"><LockKeyIcon size={34} weight="duotone" /></div>
        <h1>Vault locked</h1>
        <p>Your session is active, but your encryption key only exists after passkey verification.</p>
        {error && <Alert color="rust" title="Could not unlock">{error}</Alert>}
        <Button variant="filled" size="lg" leftSection={<FingerprintIcon />} loading={busy} onClick={onUnlock}>
          Unlock with passkey
        </Button>
        <Button variant="subtle" onClick={onLogout}>Sign out instead</Button>
      </Paper>
    </main>
  );
}
