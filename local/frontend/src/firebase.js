import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { getFirestore, collection, addDoc, getDocs, setDoc, doc, deleteDoc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
};

let app, auth, db, provider, enabled = false;
try {
  if (firebaseConfig.apiKey) {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    provider = new GoogleAuthProvider();
    enabled = true;
  }
} catch (e) { enabled = false; }

export const firebaseEnabled = enabled;
export const firebaseAuth = auth;

export async function loginWithGoogle() {
  if (!enabled) return null;
  const res = await signInWithPopup(auth, provider);
  return res.user;
}
export async function logoutFirebase() {
  if (!enabled) return;
  await signOut(auth);
}

export async function cloudAddClient(uid, client) {
  if (!enabled) return null;
  return addDoc(collection(db, "users", uid, "clients"), client);
}
export async function cloudListClients(uid) {
  if (!enabled) return [];
  const snap = await getDocs(collection(db, "users", uid, "clients"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
export async function cloudSaveProfile(uid, profile) {
  if (!enabled) return;
  await setDoc(doc(db, "users", uid, "profile"), profile, { merge: true });
}
export async function cloudDeleteClient(uid, id) {
  if (!enabled) return;
  await deleteDoc(doc(db, "users", uid, "clients", id));
}
