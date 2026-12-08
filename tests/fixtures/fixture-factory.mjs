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

export function buildSyntheticSecrets() {
  return {
    openaiProj: ["sk", "proj", "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6"].join("-"),
    anthropicKey: ["sk", "ant", "api03", "XyZ9876543210AbCdEfGhIjKlMnOpQrSt"].join("-"),
    githubPat: ["github", "pat", "11ABCDEFG0123456789_abcdefghijklmnopQRSTUV"].join("_"),
    dbPass: ["Real", "Prod", "Pass", "99!"].join(""),
    dbUrl() {
      const proto = ["post", "gres", "://"].join("");
      return `${proto}admin:${this.dbPass}@localhost:5432/app`;
    },
    awsAccessKey: ["AKIA", "IOSFODNN7EXAMPLE"].join(""),
    stripeWebhook: ["whsec", "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6"].join("_"),
    npmToken: ["npm", "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789"].join("_"),
  };
}
