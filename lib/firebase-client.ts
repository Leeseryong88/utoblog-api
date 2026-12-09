import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { firebaseConfig } from "./firebase-config";

export function clientApp(): FirebaseApp {
  return getApps()[0] ?? initializeApp(firebaseConfig());
}

export function clientAuth(): Auth {
  return getAuth(clientApp());
}
