const configuredDemoMode = import.meta.env.VITE_DEMO_MODE ?? "false";

if (configuredDemoMode !== "true" && configuredDemoMode !== "false") {
  throw new Error("VITE_DEMO_MODE must be true or false.");
}
if (configuredDemoMode === "true" && import.meta.env.PROD) {
  throw new Error("VITE_DEMO_MODE cannot be enabled in a production build.");
}

export const DEMO_MODE = configuredDemoMode === "true";
