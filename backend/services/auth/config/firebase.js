import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { cert, initializeApp } from "firebase-admin";

const defaultServiceAccountPath = fileURLToPath(
  new URL("../serviceAccountKey.json", import.meta.url),
);
const serviceAccountPath =
  process.env.FIREBASE_SERVICE_ACCOUNT_PATH || defaultServiceAccountPath;
const serviceAccount = JSON.parse(readFileSync(serviceAccountPath, "utf8"));

const app = initializeApp({
  credential: cert(serviceAccount),
});

export default app;
