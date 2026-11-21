/* Preloaded only into the isolated Playwright server. No test provider or override is shipped in EDEN auth. */
import { generateKeyPairSync, createHash, sign } from "node:crypto";
if (
  process.env.AUTH_GOOGLE_ID !== "eden-oidc-fixture" ||
  process.env.AUTH_URL !== "http://127.0.0.1:3215" ||
  new URL(process.env.DATABASE_URL).hostname !== "127.0.0.1" ||
  new URL(process.env.DATABASE_URL).pathname !== "/eden_test"
)
  throw Error("Invalid OIDC test environment");
const issuer = "https://accounts.google.com";
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const key = {
  ...publicKey.export({ format: "jwk" }),
  kid: "eden-qa",
  use: "sig",
  alg: "RS256",
};
const enc = (data) => Buffer.from(JSON.stringify(data)).toString("base64url");
const nativeFetch = globalThis.fetch,
  redeemed = new Set();
globalThis.fetch = async function testFetch(input, init) {
  const url = new URL(
    typeof input === "string" ? input : input.url || input.href,
  );
  if (
    ![
      "accounts.google.com",
      "oauth2.googleapis.com",
      "www.googleapis.com",
      "openidconnect.googleapis.com",
    ].includes(url.hostname)
  )
    return nativeFetch(input, init);
  if (url.pathname.includes(".well-known"))
    return Response.json({
      issuer,
      authorization_endpoint: issuer + "/o/oauth2/v2/auth",
      token_endpoint: "https://oauth2.googleapis.com/token",
      jwks_uri: "https://www.googleapis.com/oauth2/v3/certs",
      userinfo_endpoint: "https://openidconnect.googleapis.com/v1/userinfo",
      response_types_supported: ["code"],
      subject_types_supported: ["public"],
      id_token_signing_alg_values_supported: ["RS256"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: [
        "client_secret_post",
        "client_secret_basic",
      ],
    });
  if (url.pathname.includes("certs")) return Response.json({ keys: [key] });
  if (url.pathname === "/token") {
    const form = new URLSearchParams(
      init?.body || (input instanceof Request ? await input.text() : ""),
    );
    const code = form.get("code");
    if (!code || redeemed.has(code))
      return Response.json({ error: "invalid_grant" }, { status: 400 });
    const claims = JSON.parse(Buffer.from(code, "base64url").toString());
    const challenge = createHash("sha256")
      .update(form.get("code_verifier") || "")
      .digest("base64url");
    if (challenge !== claims.challenge)
      return Response.json({ error: "invalid_grant" }, { status: 400 });
    redeemed.add(code);
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      iss: issuer,
      aud: "eden-oidc-fixture",
      sub: claims.sub,
      email: claims.email,
      email_verified: claims.verified !== false,
      nonce: claims.nonce,
      iat: now,
      exp: now + 300,
    };
    const data = enc({ alg: "RS256", kid: key.kid }) + "." + enc(payload);
    return Response.json({
      token_type: "Bearer",
      access_token: "qa-only",
      expires_in: 300,
      id_token:
        data +
        "." +
        sign("RSA-SHA256", Buffer.from(data), privateKey).toString("base64url"),
    });
  }
  throw Error("Unexpected Google fixture request: " + url.pathname);
};
