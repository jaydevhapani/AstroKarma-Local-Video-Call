export const DEFAULT_PORT = 8787;

/** Accepts "192.168.1.24" or "192.168.1.24:8787". Returns null if it is not a valid address. */
export function parseAddress(input: string): {host: string; port: number} | null {
  const match = /^(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{1,5}))?$/.exec(input.trim());
  if (!match) {
    return null;
  }
  const host = match[1]!;
  const port = match[2] ? Number(match[2]) : DEFAULT_PORT;
  const validHost = host.split('.').every(part => Number(part) <= 255);
  return validHost && port >= 1 && port <= 65535 ? {host, port} : null;
}

/** "k7m2qx" → "K7M-2QX", as it is typed. */
export function formatRoomCode(input: string): string {
  const raw = input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  return raw.length > 3 ? `${raw.slice(0, 3)}-${raw.slice(3)}` : raw;
}

export const isRoomCode = (code: string): boolean => /^[A-Z0-9]{3}-[A-Z0-9]{3}$/.test(code);
