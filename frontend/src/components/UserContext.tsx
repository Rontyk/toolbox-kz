import { createContext, use, type ReactNode } from "react";
import { useApi } from "../lib/api";
import { keycloak } from "../lib/keycloak";
import type { User } from "../types";

const UserContext = createContext<{ user?: User; loading: boolean; reload: () => void }>({ loading: true, reload: () => {} });

export const useUser = () => use(UserContext);

export function UserProvider({ children }: { children: ReactNode }) {
  const { data, error, reload } = useApi<User>(keycloak.authenticated ? "/me" : null);
  const loading = !!keycloak.authenticated && !data && !error;
  return <UserContext value={{ user: data, loading, reload }}>{children}</UserContext>;
}
