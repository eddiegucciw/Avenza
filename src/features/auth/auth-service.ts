import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile, User } from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { C } from "@/lib/collections";

// True while a sign-up is writing its own profile, so useAuth doesn't create a second one.
let registering = false;
export const isRegistering = () => registering;

export async function registerCustomer(fullName: string, email: string, password: string, phone: string) {
  registering = true;
  try {
    return await doRegister(fullName, email, password, phone);
  } finally {
    registering = false;
  }
}

async function doRegister(fullName: string, email: string, password: string, phone: string) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName: fullName });
  await setDoc(doc(db, C.users, cred.user.uid), {
    role: "customer",
    fullName, email, phone,
    suspended: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return cred.user;
}

/**
 * Firebase Auth is shared with the other apps in this project, so someone can sign in
 * to AVENZA with an account made elsewhere. Give them an AVENZA customer profile.
 */
export async function ensureProfile(user: User) {
  await setDoc(doc(db, C.users, user.uid), {
    role: "customer",
    fullName: user.displayName || user.email?.split("@")[0] || "Customer",
    email: user.email ?? "",
    phone: "",
    suspended: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export const login = (email: string, password: string) =>
  signInWithEmailAndPassword(auth, email, password);

export const logout = () => signOut(auth);
