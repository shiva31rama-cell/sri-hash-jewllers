import { randomBytes, pbkdf2Sync } from "node:crypto";

const password = process.argv[2];
if (!password || password.length < 14) {
  console.error("Usage: node scripts/create-admin-password-hash.mjs \"your-long-admin-password\"");
  console.error("Use a unique password with at least 14 characters.");
  process.exit(1);
}
const iterations = 210000;
const salt = randomBytes(16);
const hash = pbkdf2Sync(password,salt,iterations,32,"sha256");
const b64url = value => value.toString("base64url");
console.log("Set this as the Cloudflare secret ADMIN_PASSWORD_HASH:");
console.log(`pbkdf2$${iterations}$${b64url(salt)}$${b64url(hash)}`);
