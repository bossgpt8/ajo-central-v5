import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";

export class FirebaseAdminConfigurationError extends Error {
  constructor() {
    super("Firebase Admin credentials are not configured for this deployment.");
    this.name = "FirebaseAdminConfigurationError";
  }
}

let cachedAuth: Auth | undefined;

export function getFirebaseAdminAuth(): Auth {
  if (cachedAuth) return cachedAuth;

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    throw new FirebaseAdminConfigurationError();
  }

  const existing = getApps().find((app) => app.name === "ajo-central-firebase");
  const app = existing ?? initializeApp(
    {
      credential: cert({ projectId, clientEmail, privateKey }),
      projectId,
    },
    "ajo-central-firebase",
  );
  cachedAuth = getAuth(app);
  return cachedAuth;
}
