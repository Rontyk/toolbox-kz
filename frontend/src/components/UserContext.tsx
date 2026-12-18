import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { useApi } from "../lib/api";
import { authReady, keycloak } from "../lib/keycloak";
import type { User } from "../types";

const UserContext = createContext<{ user?: User; ready: boolean; loading: boolean; reload: () => void }>({
  ready: false,
  loading: true,
  reload: () => {},
});

export const useUser = () => use(UserContext);

export function UserProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    authReady.then(() => setReady(true));
  }, []);
  const { data, error, reload } = useApi<User>(ready && keycloak.authenticated ? "/me" : null);
  const loading = !ready || (!!keycloak.authenticated && !data && !error);
  return <UserContext value={{ user: data, ready, loading, reload }}>{children}</UserContext>;
}
