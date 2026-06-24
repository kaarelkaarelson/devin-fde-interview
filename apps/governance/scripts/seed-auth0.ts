/**
 * Seed three demo users into the Auth0 tenant's database connection via the
 * Management API. Idempotent: re-running skips users that already exist.
 *
 * Run with: `pnpm --filter governance seed:auth0`
 *
 * Requires these env vars (from apps/governance/.env):
 *   - AUTH0_DOMAIN          e.g. dev-xxxx.us.auth0.com
 *   - AUTH0_CLIENT_ID       Auth0 application client id
 *   - AUTH0_CLIENT_SECRET   Auth0 application client secret
 *   - TEST_USER_PASSWORD    local demo password for the seeded users
 *
 * NOTE: the Management API needs a Machine-to-Machine token. The regular Web
 * App credentials only work here if that application is authorized for the
 * Auth0 Management API. If it is not, this script prints actionable guidance
 * instead of crashing.
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

import {
  ManagementClient,
  ManagementApiError,
  type UserCreate,
} from "auth0";

const CONNECTION = "Username-Password-Authentication";

type DemoRole = "agent" | "manager" | "auditor";

interface DemoUser {
  email: string;
  role: DemoRole;
}

const DEMO_USERS: DemoUser[] = [
  { email: "agent@example.com", role: "agent" },
  { email: "manager@example.com", role: "manager" },
  { email: "auditor@example.com", role: "auditor" },
];

/**
 * tsx does not auto-load .env files, so populate process.env from
 * apps/governance/.env for any keys that are not already set. This is a small,
 * forgiving parser (KEY=VALUE, supports quotes and `#` comments).
 */
function loadEnvFile(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const envPath = resolve(here, "..", ".env");

  let raw: string;
  try {
    raw = readFileSync(envPath, "utf8");
  } catch {
    // No .env file — rely on whatever is already in process.env.
    return;
  }

  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;

    const key = trimmed.slice(0, eq).trim();
    if (!key || key in process.env) continue;

    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

/** Extract an HTTP status code from an unknown Auth0 SDK error, if present. */
function statusCodeOf(err: unknown): number | undefined {
  if (err instanceof ManagementApiError) return err.statusCode;
  if (err && typeof err === "object" && "statusCode" in err) {
    const code = (err as { statusCode?: unknown }).statusCode;
    if (typeof code === "number") return code;
  }
  return undefined;
}

function messageOf(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}

/** True when the error means the user is already present in Auth0. */
function isAlreadyExists(err: unknown): boolean {
  if (statusCodeOf(err) === 409) return true;
  return /already exists/i.test(messageOf(err));
}

/** True when the error means we lack permission to call the Management API. */
function isAuthorizationProblem(err: unknown): boolean {
  const code = statusCodeOf(err);
  if (code === 401 || code === 403) return true;
  const msg = messageOf(err).toLowerCase();
  return (
    msg.includes("unauthorized") ||
    msg.includes("access denied") ||
    msg.includes("grant") ||
    msg.includes("audience") ||
    msg.includes("client is not authorized")
  );
}

function printM2MGuidance(domain: string): void {
  console.error(
    [
      "",
      "Could not obtain a Management API token with the provided credentials.",
      "The Auth0 Management API requires a Machine-to-Machine (M2M) grant.",
      "",
      "To fix this, in the Auth0 dashboard:",
      `  1. Go to Applications > APIs > Auth0 Management API (https://${domain}/api/v2/).`,
      "  2. Open the \"Machine to Machine Applications\" tab.",
      "  3. Authorize this application (AUTH0_CLIENT_ID) and grant at least the",
      "     `create:users` and `read:users` scopes.",
      "",
      "Alternatively, create a dedicated M2M application and set AUTH0_CLIENT_ID /",
      "AUTH0_CLIENT_SECRET in apps/governance/.env to its credentials.",
      "",
    ].join("\n"),
  );
}

async function seedUser(
  client: ManagementClient,
  password: string,
  { email, role }: DemoUser,
): Promise<void> {
  const body: UserCreate = {
    connection: CONNECTION,
    email,
    password,
    email_verified: true,
    app_metadata: {
      role,
      is_test_user: true,
    },
  };

  try {
    await client.users.create(body);
    console.log(`created       ${email} (role: ${role})`);
  } catch (err) {
    if (isAlreadyExists(err)) {
      console.log(`already exists ${email} (role: ${role})`);
      return;
    }
    // Re-throw authorization problems so the caller can print M2M guidance once.
    if (isAuthorizationProblem(err)) {
      throw err;
    }
    console.error(`error         ${email} (role: ${role}): ${messageOf(err)}`);
  }
}

async function main(): Promise<void> {
  loadEnvFile();

  const domain = requireEnv("AUTH0_DOMAIN");
  const clientId = requireEnv("AUTH0_CLIENT_ID");
  const clientSecret = requireEnv("AUTH0_CLIENT_SECRET");
  const password = requireEnv("TEST_USER_PASSWORD");

  const client = new ManagementClient({
    domain,
    clientId,
    clientSecret,
  });

  console.log(`Seeding ${DEMO_USERS.length} demo users into "${CONNECTION}"...`);

  for (const user of DEMO_USERS) {
    await seedUser(client, password, user);
  }

  console.log("Done.");
}

main().catch((err) => {
  if (isAuthorizationProblem(err)) {
    printM2MGuidance(process.env.AUTH0_DOMAIN ?? "YOUR_TENANT.us.auth0.com");
    process.exitCode = 1;
    return;
  }
  console.error(`\nSeed failed: ${messageOf(err)}`);
  process.exitCode = 1;
});
