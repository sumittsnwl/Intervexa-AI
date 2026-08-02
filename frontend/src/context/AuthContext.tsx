import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import { 
  signInWithPopup, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
} from "firebase/auth";
import { auth, googleProvider } from "../services/firebase";
import api from "../services/api";

export interface CustomUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  role: string;
  isMock?: boolean;
}

interface AuthContextType {
  user: CustomUser | null;
  loading: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  registerWithEmail: (email: string, pass: string) => Promise<void>;
  loginAsSandboxUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<CustomUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const isLoggingOutRef = useRef(false);

  const fetchUserProfile = async (
    uid: string,
    defaultEmail: string | null,
    defaultName: string | null,
    defaultPhoto: string | null,
    isMock = false
  ): Promise<CustomUser> => {
    try {
      const response = await api.get("/auth/me");
      const dbUser = response.data;
      return {
        uid,
        email: dbUser.email || defaultEmail,
        displayName: dbUser.name || defaultName,
        photoURL: dbUser.photoURL || defaultPhoto,
        role: dbUser.role || "user",
        isMock
      };
    } catch (error) {
      console.error("Failed to fetch user profile from backend:", error);
      return {
        uid,
        email: defaultEmail,
        displayName: defaultName,
        photoURL: defaultPhoto,
        role: "user",
        isMock
      };
    }
  };

  useEffect(() => {
    // Listen to Firebase Authentication state shifts
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        const profile = await fetchUserProfile(
          currentUser.uid,
          currentUser.email,
          currentUser.displayName,
          currentUser.photoURL
        );
        setUser(profile);
      } else {
        // Prevent clearing local mock session user on external state notifications
        setUser((prevUser) => {
          if (!isLoggingOutRef.current && prevUser && prevUser.isMock) {
            return prevUser;
          }
          return null;
        });
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // NOTE ON SECURITY: previous versions of this function silently logged the
  // person in with a fabricated token whenever real Firebase sign-in failed
  // (wrong password, no account, misconfigured Firebase key, etc). That meant
  // ANY email/password combo would grant access, including access to whatever
  // role the backend happened to assign that email. That fallback has been
  // removed. Real auth failures now propagate as real errors so the login
  // form can show them. See loginAsSandboxUser below for the intentional,
  // developer-only alternative.
  const loginWithGoogle = async () => {
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setLoading(false);
      throw error;
    }
  };

  const loginWithEmail = async (email: string, pass: string) => {
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, pass);
    } catch (error) {
      setLoading(false);
      throw error;
    }
  };

  const registerWithEmail = async (email: string, pass: string) => {
    setLoading(true);
    try {
      await createUserWithEmailAndPassword(auth, email, pass);
    } catch (error) {
      setLoading(false);
      throw error;
    }
  };

  /**
   * Explicit, opt-in sandbox session for local development ONLY. Unlike the
   * old behavior, this is never triggered automatically by a failed login —
   * it must be called deliberately (e.g. from a "Continue in Sandbox Mode"
   * button that only renders when import.meta.env.DEV is true), and it is a
   * no-op outside of Vite's dev build.
   */
  const loginAsSandboxUser = async () => {
    if (!import.meta.env.DEV) {
      throw new Error("Sandbox login is only available in local development builds.");
    }
    setLoading(true);
    const mockToken = "mock-user-token-sandbox-user@intervexa.ai";
    localStorage.setItem("token", mockToken);
    localStorage.setItem("user_id", "mock-firebase-uid-12345");
    const profile = await fetchUserProfile(
      "mock-firebase-uid-12345",
      "sandbox-user@intervexa.ai",
      "Sandbox Tester",
      null,
      true
    );
    setUser(profile);
    setLoading(false);
  };

  const logout = async () => {
    setLoading(true);
    isLoggingOutRef.current = true;
    try {
      await signOut(auth);
    } catch (error) {
      console.warn("Firebase signOut failed:", error);
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("user_id");
      localStorage.removeItem("active_resume_id");
      localStorage.clear();
      sessionStorage.clear();
      setUser(null);
      isLoggingOutRef.current = false;
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider 
      value={{ 
        user, 
        loading, 
        loginWithGoogle, 
        loginWithEmail, 
        registerWithEmail, 
        loginAsSandboxUser,
        logout 
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be consumed within an AuthProvider");
  }
  return context;
};
