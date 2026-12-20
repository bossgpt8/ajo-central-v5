import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
} from "jose";
import {
  FirebaseTokenRejectedError,
  verifyFirebaseIdToken,
} from "../src/lib/firebase-token";

const projectId = "ajo-central-test-project";

test("verifies Firebase ID token signature and required claims", async () => {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk = await exportJWK(publicKey);
  jwk.kid = "firebase-test-key";
  jwk.alg = "RS256";
  jwk.use = "sig";
  const keySet = createLocalJWKSet({ keys: [jwk] });
  const now = Math.floor(Date.now() / 1000);

  async function signToken(options: {
    audience?: string;
    issuer?: string;
    expiresAt?: number;
    signer?: typeof privateKey;
  } = {}) {
    return new SignJWT({
      email: "owner@example.test",
      email_verified: true,
      auth_time: now,
    })
      .setProtectedHeader({ alg: "RS256", kid: "firebase-test-key", typ: "JWT" })
      .setIssuer(options.issuer ?? `https://securetoken.google.com/${projectId}`)
      .setAudience(options.audience ?? projectId)
      .setSubject("firebase-user-123")
      .setIssuedAt(now)
      .setExpirationTime(options.expiresAt ?? now + 300)
      .sign(options.signer ?? privateKey);
  }

  const token = await signToken();
  const verified = await verifyFirebaseIdToken(token, projectId, keySet);
  assert.equal(verified.sub, "firebase-user-123");
  assert.equal(verified.email, "owner@example.test");
  assert.equal(verified.email_verified, true);

  await assert.rejects(
    verifyFirebaseIdToken(token, "another-project", keySet),
    FirebaseTokenRejectedError,
  );
  await assert.rejects(
    verifyFirebaseIdToken(
      await signToken({ issuer: "https://example.test" }),
      projectId,
      keySet,
    ),
    FirebaseTokenRejectedError,
  );
  await assert.rejects(
    verifyFirebaseIdToken(
      await signToken({ expiresAt: now - 10 }),
      projectId,
      keySet,
    ),
    FirebaseTokenRejectedError,
  );

  const wrongKey = await generateKeyPair("RS256");
  await assert.rejects(
    verifyFirebaseIdToken(
      await signToken({ signer: wrongKey.privateKey }),
      projectId,
      keySet,
    ),
    FirebaseTokenRejectedError,
  );
});
