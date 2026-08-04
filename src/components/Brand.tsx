import { ActionIcon, useComputedColorScheme, useMantineColorScheme } from "@mantine/core";
import { GithubLogoIcon, KeyIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";

export function GitHubLink() {
  return (
    <a
      className="github-link"
      href="https://github.com/angristan/pastekey"
      rel="noreferrer"
      target="_blank"
    >
      <GithubLogoIcon aria-hidden />
      <span>GitHub</span>
    </a>
  );
}

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark"><KeyIcon aria-hidden size={20} weight="fill" /></span>
      <span>pastekey</span>
    </div>
  );
}

export function AppearanceControls() {
  return (
    <div className="appearance-controls">
      <ThemeToggle />
    </div>
  );
}

export function ThemeToggle() {
  const colorScheme = useComputedColorScheme("light");
  const { setColorScheme } = useMantineColorScheme();
  const nextScheme = colorScheme === "dark" ? "light" : "dark";
  const label = `Switch to ${nextScheme} theme`;

  return (
    <ActionIcon
      className="theme-toggle"
      aria-label={label}
      title={label}
      size="lg"
      variant="default"
      onClick={() => setColorScheme(nextScheme)}
    >
      {colorScheme === "dark"
        ? <SunIcon aria-hidden="true" />
        : <MoonIcon aria-hidden="true" />}
    </ActionIcon>
  );
}
