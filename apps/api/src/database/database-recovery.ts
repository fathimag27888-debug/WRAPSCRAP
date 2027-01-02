import { execFile } from 'child_process';
import { existsSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

function findProjectRoot(startDir: string): string | null {
  let dir = resolve(startDir);
  for (let i = 0; i < 8; i += 1) {
    if (existsSync(join(dir, 'docker-compose.yml'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

export function isLocalDatabase(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Try to start the local PostgreSQL container defined in docker-compose.yml.
 * Returns true when the container start command succeeded.
 */
export async function startLocalDatabase(databaseUrl: string): Promise<boolean> {
  if (!isLocalDatabase(databaseUrl)) return false;
  const root = findProjectRoot(process.cwd()) || findProjectRoot(__dirname);
  if (!root) return false;
  try {
    await execFileAsync('docker', ['compose', 'up', '-d', 'postgres'], {
      cwd: root,
      timeout: 60000,
      windowsHide: true,
    });
    return true;
  } catch {
    return false;
  }
}
