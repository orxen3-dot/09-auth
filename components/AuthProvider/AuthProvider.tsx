"use client";

import { useEffect, type ReactNode } from "react";
import { checkSession, getMe } from "@/lib/api/clientApi";
import { useAuthStore } from "@/lib/store/authStore";

interface AuthProviderProps {
  children: ReactNode;
}

export default function AuthProvider({ children }: AuthProviderProps) {
  const setUser = useAuthStore((state) => state.setUser);
  const clearIsAuthenticated = useAuthStore(
    (state) => state.clearIsAuthenticated,
  );
  const setIsLoading = useAuthStore((state) => state.setIsLoading);

  useEffect(() => {
    const refreshUser = async () => {
      try {
        const isSessionValid = await checkSession();

        if (!isSessionValid) {
          clearIsAuthenticated();
          return;
        }

        const user = await getMe();
        setUser(user);
      } catch {
        clearIsAuthenticated();
      } finally {
        setIsLoading(false);
      }
    };

    refreshUser();
  }, [setUser, clearIsAuthenticated, setIsLoading]);

  return <>{children}</>;
}
