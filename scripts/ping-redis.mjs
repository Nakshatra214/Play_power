import fs from "node:fs";
import path from "node:path";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

if (!url || !token) {
  console.error("❌ Error: Missing UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN.");
  process.exit(1);
}

const sanitizedHost = url.replace(/^https?:\/\//, "").split("/")[0];

console.log("==========================================");
console.log("  🔴 Upstash Redis Connectivity Diagnostic ");
console.log("==========================================");
console.log(`Endpoint:   ${sanitizedHost}`);
console.log("Token:      [PRESENT - PROTECTED]");

async function run() {
  const start = Date.now();

  // 1. Ping
  const pingRes = await fetch(`${url}/ping`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const pingData = await pingRes.json();
  const pingLatency = Date.now() - start;

  if (pingData.result !== "PONG") {
    throw new Error(`Unexpected ping response: ${JSON.stringify(pingData)}`);
  }
  console.log(`✓ PING:      Success (${pingData.result}) in ${pingLatency}ms`);

  // 2. Write test key
  const testKey = `test:healthcheck:${Date.now()}`;
  const testVal = JSON.stringify({ ok: true, timestamp: new Date().toISOString() });

  const setRes = await fetch(`${url}/set/${testKey}/${encodeURIComponent(testVal)}?EX=60`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const setData = await setRes.json();
  if (setData.result !== "OK") {
    throw new Error(`Failed to set test key: ${JSON.stringify(setData)}`);
  }
  console.log(`✓ WRITE:     Successfully wrote temporary key with 60s TTL`);

  // 3. Read test key
  const getRes = await fetch(`${url}/get/${testKey}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const getData = await getRes.json();
  const parsed = JSON.parse(getData.result);
  if (!parsed.ok) {
    throw new Error(`Corrupted read value: ${getData.result}`);
  }
  console.log(`✓ READ:      Successfully read & verified test key`);

  // 4. Delete test key
  await fetch(`${url}/del/${testKey}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  console.log(`✓ CLEANUP:   Deleted temporary diagnostic key`);

  console.log("==========================================");
  console.log("  REDIS VERIFICATION COMPLETE: ALL PASS   ");
  console.log("==========================================");
}

run().catch((err) => {
  console.error("❌ Redis verification failed:", err);
  process.exit(1);
});
