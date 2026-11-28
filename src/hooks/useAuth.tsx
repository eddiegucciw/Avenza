import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { UserProfile } from "@/types";
import { C } from "@/lib/collections";
import { ensureProfile, isRegistering } from "@/features/auth/auth-service";

interface Ctx { user: User | null; profile: UserProfile | null; loading: boolean }
const AuthCtx = createContext<Ctx>({ user: null, profile: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => onAuthStateChanged(auth, (u) => {
    setUser(u);
    if (u) setLoading(true);
    else { setProfile(null); setLoading(false); }
  }), []);

  useEffect(() => {
    if (!user) return;
    let creating = false;
    return onSnapshot(
      doc(db, C.users, user.uid),
      (snap) => {
        // Signed in with an account from another app in this Firebase project: create the profile.
        if (!snap.exists() && !snap.metadata.fromCache && !isRegistering() && !creating) {
          creating = true;
          ensureProfile(user).catch(() => { setProfile(null); setLoading(false); });
          return; // the snapshot fires again once the profile exists
        }
        setProfile(snap.exists() ? (snap.data() as UserProfile) : null);
        setLoading(false);
      },
      () => { setProfile(null); setLoading(false); }
    );
  }, [user]);

  return <AuthCtx.Provider value={{ user, profile, loading }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
