import "@mantine/core/styles.css";
import { MantineProvider, localStorageColorSchemeManager } from "@mantine/core";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./App";
import "./styles.css";
import { cssVariablesResolver, theme } from "./theme/theme";

const colorSchemeManager = localStorageColorSchemeManager({ key: "pastekey-color-scheme" });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MantineProvider
      colorSchemeManager={colorSchemeManager}
      cssVariablesResolver={cssVariablesResolver}
      defaultColorScheme="auto"
      theme={theme}
    >
      <App />
    </MantineProvider>
  </StrictMode>,
);
