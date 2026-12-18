import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Create an isolated temporary directory populated with relative files.
 * Synthetic secret/slop tokens are composed dynamically at runtime so no
 * raw secret patterns or self-scan triggers exist on disk inside tests/.
 */
export function createTempRepo(prefix, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `prodseal-${prefix}-`));
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = path.join(dir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    if (Buffer.isBuffer(content)) {
      fs.writeFileSync(fullPath, content);
    } else {
      fs.writeFileSync(fullPath, String(content), "utf8");
    }
  }
  return dir;
}

export function removeTempDir(dir) {
  if (!dir) return;
  fs.rmSync(dir, { recursive: true, force: true });
}

function deterministicHex64(label) {
  return crypto.createHash("sha256").update(`prodseal-synthetic-${label}`).digest("hex");
}

function deterministicBech32(len, label) {
  const alphabet = "QPZRY9X8GF2TVDW0S3JN54KHCE6MUA7L";
  const b1 = crypto.createHash("sha256").update(`prodseal-bech32-a-${label}`).digest();
  const b2 = crypto.createHash("sha256").update(`prodseal-bech32-b-${label}`).digest();
  const buf = Buffer.concat([b1, b2]);
  let out = "";
  for (let i = 0; i < len; i += 1) {
    out += alphabet[buf[i] % alphabet.length];
  }
  return out;
}

export function buildSyntheticSecrets() {
  const host = ["local", "host"].join("");
  const port = ["54", "32"].join("");
  const discordHost = ["discord", "com"].join(".");
  return {
    openaiProj: ["sk", "proj", "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6"].join("-"),
    anthropicKey: ["sk", "ant", "api03", "XyZ9876543210AbCdEfGhIjKlMnOpQrSt"].join("-"),
    githubPat: ["github", "pat", "11ABCDEFG0123456789_abcdefghijklmnopQRSTUV"].join("_"),
    dbPass: ["Real", "Prod", "Pass", "99!"].join(""),
    dbUrl() {
      const proto = ["post", "gres", "://"].join("");
      return `${proto}admin:${this.dbPass}@${host}:${port}/app`;
    },
    awsAccessKey: ["AKIA", "IOSFODNN7EXAMPLE"].join(""),
    stripeWebhook: ["whsec", "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6"].join("_"),
    npmToken: ["npm", "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789"].join("_"),
    telegramBotToken: ["741852963", ["AA", "H8kL2mN9pQ4", "rS7tU1vW3xY", "5zA6bC8dE0f"].join("")].join(":"),
    discordWebhookUrl: [
      `https://${discordHost}`,
      "api",
      "webhooks",
      "1189456723019485210",
      ["K9mP2xQ7vN4w", "R8tL3yZ6cB1f", "G5hJ0nM2pW9s", "X4dV7kT3bN8q", "Y1mL6zP9aC4r", "V8wE2nQ5"].join(""),
    ].join("/"),
    openrouterKey: ["sk", "or", "v1", deterministicHex64("openrouter")].join("-"),
    cloudflareToken: ["cfut", ["A9kL3mP7qR2s", "T5vW8xY1zB4c", "D6fG0hJ2nM9p", "Q4rS7tU1vW3x"].join("")].join("_"),
    digitaloceanToken: ["dop", "v1", deterministicHex64("digitalocean")].join("_"),
    vaultToken: ["hvs", ["K7mN2pQ9rS4t", "U6vW1xY3zA5b", "C8dE0fG2hJ4k"].join("")].join("."),
    ageSecretKey: ["AGE", "SECRET", "KEY", `1${deterministicBech32(58, "age-secret-key")}`].join("-"),
    evmHexPrivateKey: `0x${deterministicHex64("evm-priv-key")}`,
  };
}

export function buildPublicCryptoTestFixtures() {
  const joinHex = (parts) => `0x${parts.join("")}`;
  return {
    secp256k1P: joinHex(["ffffffff", "ffffffff", "ffffffff", "ffffffff", "ffffffff", "ffffffff", "fffffffe", "fffffc2f"]),
    secp256k1N: joinHex(["ffffffff", "ffffffff", "ffffffff", "fffffffe", "baaedce6", "af48a03b", "bfd25e8c", "d0364141"]),
    secp256k1Gx: joinHex(["79be667e", "f9dcbbac", "55a06295", "ce870b07", "029bfcdb", "2dce28d9", "59f2815b", "16f81798"]),
    secp256k1Gy: joinHex(["483ada77", "26a3c465", "5da4fbfc", "0e1108a8", "fd17b448", "a6855419", "9c47d08f", "fb10d4b8"]),
    eip1967ImplSlot: joinHex(["360894a1", "3ba1a321", "0667c828", "492db98d", "ca3e2076", "cc3735a9", "20a3ca50", "5d382bbc"]),
    eip1967AdminSlot: joinHex(["b5312768", "4a568b31", "73ae13b9", "f8a6016e", "243e63b6", "e8ee1178", "d6a71785", "0b5d6103"]),
    hardhatDevKey0: joinHex(["ac0974be", "c39a17e3", "6ba4a6b4", "d238ff94", "4bacb478", "cbed5efc", "ae784d7b", "f4f2ff80"]),
    sampleTxHash: `0x${deterministicHex64("sample-tx-hash")}`,
  };
}
