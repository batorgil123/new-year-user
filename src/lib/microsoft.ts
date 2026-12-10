// Company Outlook sign-in (GAMES_SPEC §4). The browser signs in with Microsoft (code flow +
// PKCE, no secret) and hands the ID token to our API, which checks it and starts a session.
// The tenant and client IDs come from the API at runtime, so one build fits every environment.
import type { PublicClientApplication } from "@azure/msal-browser";
import { apiGet } from "@/lib/api";

type Config = { configured: false } | { configured: true; tenantId: string; clientId: string };

let app: Promise<PublicClientApplication | null> | null = null;

/** The MSAL app, or null when the API says Outlook sign-in isn't set up. Loaded on demand. */
function msal() {
  app ??= (async () => {
    const config = await apiGet<Config>("/auth/microsoft/config");
    if (!config.configured) return null;
    const { PublicClientApplication } = await import("@azure/msal-browser");
    const pca = new PublicClientApplication({
      auth: {
        clientId: config.clientId,
        authority: `https://login.microsoftonline.com/${config.tenantId}`,
        redirectUri: window.location.origin,
        postLogoutRedirectUri: window.location.origin,
      },
      cache: { cacheLocation: "sessionStorage" },
    });
    await pca.initialize();
    return pca;
  })().catch((e) => { app = null; throw e; });
  return app;
}

export async function microsoftConfigured() {
  return (await msal()) !== null;
}

/** Leaves the page for Microsoft's sign-in; the browser comes back to this origin. */
export async function startMicrosoftLogin() {
  const pca = await msal();
  if (!pca) throw new Error("not configured");
  await pca.loginRedirect({ scopes: ["openid", "profile", "email"], prompt: "select_account" });
}

/** On the way back from Microsoft: the ID token, or null when this load isn't a sign-in return. */
export async function finishMicrosoftLogin(): Promise<string | null> {
  // Skip the network round trip on ordinary loads
  if (!/[#&?](code|error)=/.test(window.location.hash + window.location.search)) return null;
  const pca = await msal();
  if (!pca) return null;
  const result = await pca.handleRedirectPromise();
  return result?.idToken ?? null;
}
