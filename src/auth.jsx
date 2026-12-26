import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, getAdminRole, getUserProfile, saveUserProfile } from "./firebase.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return undefined;
    }

    let requestNumber = 0;
    const unsubscribeAuth = onAuthStateChanged(auth, async (nextUser) => {
      const currentRequest = ++requestNumber;
      setUser(nextUser);
      setError("");

      if (!nextUser) {
        setProfile(null);
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const [nextProfile, nextAdmin] = await Promise.all([
          getUserProfile(nextUser.uid),
          getAdminRole(nextUser.uid),
        ]);
        if (currentRequest === requestNumber) {
          setProfile(nextProfile);
          setIsAdmin(nextAdmin);
        }
      } catch (authError) {
        console.error("Could not load the customer account.", authError);
        if (currentRequest === requestNumber) {
          setError("We couldn't load your account details. Please refresh and try again.");
          setIsAdmin(false);
        }
      } finally {
        if (currentRequest === requestNumber) setLoading(false);
      }
    });

    return () => {
      requestNumber += 1;
      unsubscribeAuth();
    };
  }, []);

  async function refreshAccount() {
    const currentUser = auth?.currentUser;
    if (!currentUser) return;
    await currentUser.reload();
    const [nextProfile, nextAdmin] = await Promise.all([
      getUserProfile(currentUser.uid),
      getAdminRole(currentUser.uid),
    ]);
    setUser(currentUser);
    setProfile(nextProfile);
    setIsAdmin(nextAdmin);
  }

  async function updateAccountProfile(nextProfile) {
    if (!user) throw new Error("Sign in to update your profile.");
    await saveUserProfile(user.uid, nextProfile);
    await refreshAccount();
  }

  const contextValue = useMemo(
    () => ({
      user,
      profile,
      isAdmin,
      loading,
      error,
      refreshAccount,
      updateAccountProfile,
    }),
    [user, profile, isAdmin, loading, error],
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
