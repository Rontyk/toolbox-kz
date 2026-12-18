import Keycloak from "keycloak-js";

export const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL ?? "http://localhost:8180",
  realm: "toolbox",
  clientId: "toolbox-web",
});

export const here = () => location.pathname + location.search;
export const safePath = (path: string | null, fallback: string) =>
  path && /^\/[^/\\]/.test(path) ? path : fallback;
export const login = (path = here(), email?: string) =>
  keycloak.login({ redirectUri: location.origin + path, loginHint: email });
export const logout = () => keycloak.logout({ redirectUri: location.origin + "/" });

async function initAuth() {
  try {
    await keycloak.init({
      onLoad: "check-sso",
      pkceMethod: "S256",
      silentCheckSsoRedirectUri: location.origin + "/silent-check-sso.html",
    });
  } catch (e) {
    console.warn("Keycloak недоступен, сайт открыт без входа", e);
  }
}

export const authReady = initAuth();
