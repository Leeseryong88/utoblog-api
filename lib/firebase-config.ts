const fallbackConfig = {
  apiKey: "AIzaSyCKnfJ_Q6AwgraAuPzXWsCoYrvqWr8o2aA",
  authDomain: "utoblog-60e3d.firebaseapp.com",
  projectId: "utoblog-60e3d",
  storageBucket: "utoblog-60e3d.firebasestorage.app",
  messagingSenderId: "488503088737",
  appId: "1:488503088737:web:637a84cd14b207c5077c20",
};

export function firebaseConfig() {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || fallbackConfig.apiKey,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || fallbackConfig.authDomain,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || fallbackConfig.projectId,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || fallbackConfig.storageBucket,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || fallbackConfig.messagingSenderId,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || fallbackConfig.appId,
  };
}

export function firebaseApiKey(): string {
  return firebaseConfig().apiKey;
}

export function firebaseProjectId(): string {
  return firebaseConfig().projectId;
}
