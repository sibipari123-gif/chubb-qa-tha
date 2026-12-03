import fs from 'node:fs';
import path from 'node:path';

/**
 * Minimal .env loader so the suite has no extra runtime dependency.
 * Existing environment variables always win over file values.
 */
function loadEnvFile(filePath: string): void {
  if (!fs.existsSync(filePath)) return;

  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;

    const [, key, rawValue] = match;
    if (process.env[key] !== undefined) continue;

    process.env[key] = rawValue.replace(/^['"]|['"]$/g, '');
  }
}

for (const candidate of [
  path.resolve(process.cwd(), '.env.test'),
  path.resolve(process.cwd(), '../../.env.test'),
  path.resolve(process.cwd(), '.env.local'),
]) {
  loadEnvFile(candidate);
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing ${name}. Copy .env.example to .env.test and provide the assessment demo credentials.`,
    );
  }
  return value;
}

export type Role = 'admin' | 'claimant';

export const env = {
  baseURL: process.env.BASE_URL ?? 'http://localhost:3001',
  apiBaseURL: process.env.API_BASE_URL ?? 'http://localhost:8090',
  users: {
    admin: {
      email: required('ADMIN_EMAIL'),
      password: required('ADMIN_PASSWORD'),
    },
    claimant: {
      email: required('CLAIMANT_EMAIL'),
      password: required('CLAIMANT_PASSWORD'),
    },
  },
} as const;
