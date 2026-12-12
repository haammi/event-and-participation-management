import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  getMe,
  login as loginRequest,
  logout as logoutRequest,
  type AuthUser,
  type LoginPayload,
} from "../api/auth";
import { ApiError } from "../api/client";
import { AuthContext } from "./authContext";

type AuthProviderProps = {
  children: ReactNode;
};

async function fetchSessionUser(signal?: AbortSignal): Promise<AuthUser | null> {
  try {
    return await getMe(signal);
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    // 401 simply means the user is not logged in yet.
    if (err instanceof ApiError && err.status === 401) {
      return null;
    }
    // On network or unexpected errors during initial check, treat as logged out
    // so the app can still render Login/Register cleanly.
    return null;
  }
}

// Session state lives only in memory (React state).
// The JWT itself lives strictly in the backend's httpOnly cookie.
export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    fetchSessionUser(controller.signal)
      .then((currentUser) => {
        if (!controller.signal.aborted) {
          setUser(currentUser);
        }
      })
      .catch(() => {
        // Request was aborted on unmount; ignore.
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    const loggedInUser = await loginRequest(payload);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutRequest();
    } finally {
      setUser(null);
    }
  }, []);

  const refresh = useCallback(async (): Promise<void> => {
    setLoading(true);
    try {
      const currentUser = await fetchSessionUser();
      setUser(currentUser);
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        refresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
