import {
  createRemoteJWKSet,
  jwtVerify,
  type JWTPayload,
  type JWTVerifyGetKey,
} from "jose";

const FIREBASE_SIGNING_KEYS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const firebaseSigningKeys = createRemoteJWKSet(
  new URL(FIREBASE_SIGNING_KEYS_URL),
);

export type FirebaseIdToken = JWTPayload & {
  sub: string;
  iat: number;
  auth_time: number;
  email?: string;
  email_verified?: boolean;
};

export class FirebaseTokenRejectedError extends Error {
  constructor() {
    super("The Firebase ID token is invalid or expired.");
    this.name = "FirebaseTokenRejectedError";
  }
}

function isRejectedTokenError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && (
    code.startsWith("ERR_JWT_")
    || code.startsWith("ERR_JWS_")
    || code === "ERR_JOSE_ALG_NOT_ALLOWED"
    || code === "ERR_JWK_INVALID"
    || code === "ERR_JWKS_NO_MATCHING_KEY"
  );
}

export async function verifyFirebaseIdToken(
  token: string,
  projectId: string,
  keySet: JWTVerifyGetKey = firebaseSigningKeys,
): Promise<FirebaseIdToken> {
  try {
    const { payload } = await jwtVerify(token, keySet, {
      algorithms: ["RS256"],
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
      requiredClaims: ["sub", "iat", "auth_time"],
      typ: "JWT",
      clockTolerance: 5,
    });

    const now = Date.now() / 1000;
    if (
      typeof payload.sub !== "string"
      || payload.sub.length === 0
      || payload.sub.length > 128
      || typeof payload.iat !== "number"
      || payload.iat > now + 60
      || typeof payload.auth_time !== "number"
      || payload.auth_time > now + 60
    ) {
      throw new FirebaseTokenRejectedError();
    }

    return payload as FirebaseIdToken;
  } catch (error) {
    if (error instanceof FirebaseTokenRejectedError) throw error;
    if (isRejectedTokenError(error)) throw new FirebaseTokenRejectedError();
    throw error;
  }
}
