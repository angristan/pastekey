import { Button } from "@mantine/core";
import {
  FingerprintIcon,
  KeyIcon,
  LockKeyIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { AppearanceControls, Brand, GitHubLink } from "../../components/Brand";
import type { AppConfig } from "../../../shared/protocol/config";
import { Turnstile } from "./Turnstile";

export function Landing({
  busy,
  config,
  error,
  onRegister,
  onUnlock,
}: {
  busy: "register" | "unlock" | null;
  config: AppConfig;
  error: string | null;
  onRegister: (token?: string) => Promise<void>;
  onUnlock: () => void;
}) {
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [challengeVersion, setChallengeVersion] = useState(0);

  async function register() {
    await onRegister(turnstileToken ?? undefined);
    setTurnstileToken(null);
    setChallengeVersion((value) => value + 1);
  }

  return (
    <main className="landing">
      <div className="landing-frame">
        <header className="brandbar">
          <Brand />
          <div className="header-actions">
            <AppearanceControls />
            <GitHubLink />
          </div>
        </header>

        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">Private sharing. No passwords.</p>
            <h1>Share anything.<br />Keep the key.</h1>
            <p className="hero-description">
              Encrypt text and files in your browser. Unlock your vault with a passkey.
            </p>
            {config.registrationEnabled && config.turnstileSiteKey && (
              <Turnstile key={challengeVersion} siteKey={config.turnstileSiteKey} onToken={setTurnstileToken} />
            )}
            <div className="hero-actions">
              <Button
                className="landing-primary-action"
                variant="filled"
                size="lg"
                leftSection={<PlusIcon />}
                loading={busy === "register"}
                disabled={
                  !config.registrationEnabled
                  || busy !== null
                  || Boolean(config.turnstileSiteKey && !turnstileToken)
                }
                onClick={register}
              >
                {config.registrationEnabled ? "Create a vault" : "Registrations paused"}
              </Button>
              <Button
                className="landing-secondary-action"
                size="lg"
                leftSection={<FingerprintIcon />}
                loading={busy === "unlock"}
                disabled={busy !== null}
                onClick={onUnlock}
              >
                Unlock your vault
              </Button>
            </div>
            {error && (
              <div className="landing-error" role="alert">
                <strong>Could not continue</strong>
                <p>{error}</p>
              </div>
            )}
          </div>

          <aside aria-label="Encryption overview" className="security-card">
            <div className="security-visual">
              <div className="key-orbit"><KeyIcon size={38} weight="duotone" /></div>
              <div className="cipher-lines" aria-hidden="true">
                <span>7f 2a 91 c8 04 e3</span>
                <span>c1 88 4d 3b a0 7e</span>
                <span>09 f6 de 31 55 b2</span>
              </div>
            </div>
            <div className="security-copy">
              <LockKeyIcon size={22} weight="fill" />
              <div>
                <strong>Encrypted before it leaves</strong>
                <p>Share keys stay in the link fragment—not on the server.</p>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
