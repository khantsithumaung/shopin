import { createContext, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  signOut,
} from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db, googleProvider } from "../firebase";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(
    () =>
      onAuthStateChanged(auth, async (u) => {
        setUser(u);
        setLoading(false);
        // admins/{uid} exists → admin. Readable only by that user (see firestore.rules).
        setIsAdmin(u ? await getDoc(doc(db, "admins", u.uid)).then((s) => s.exists(), () => false) : false);
      }),
    []
  );

  const signup = async (name, email, password) => {
    const { user: u } = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(u, { displayName: name });
    await setDoc(doc(db, "users", u.uid), {
      name,
      email,
      phone: "",
      address: "",
      createdAt: serverTimestamp(),
    });
    setUser({ ...u, displayName: name });
  };

  const login = (email, password) => signInWithEmailAndPassword(auth, email, password);

  const loginWithGoogle = async () => {
    const { user: u } = await signInWithPopup(auth, googleProvider);
    // merge: true keeps phone/address if the profile already exists
    await setDoc(
      doc(db, "users", u.uid),
      { name: u.displayName || "", email: u.email || "" },
      { merge: true }
    );
  };

  const logout = () => signOut(auth);

  return (
    <AuthContext.Provider value={{ user, isAdmin, loading, signup, login, loginWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
