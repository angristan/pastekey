import { Loader } from "@mantine/core";

export function CenteredStatus({ label, compact = false }: { label: string; compact?: boolean }) {
  return (
    <div className={compact ? "status compact" : "status"} role="status" aria-live="polite">
      <Loader color="sage" size="sm" type="dots" />
      {label}
    </div>
  );
}
