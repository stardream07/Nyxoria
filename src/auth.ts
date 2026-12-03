/**
 * Demo-grade sign-in. Accounts live in this browser's storage, so this protects nothing from someone with access to
 * the device; it exists so judges can sign up, sign in and sign out as real users would. Passwords are never stored:
 * only a random salt and SHA-256(salt + ":" + password).
 */
export interface Credentials {
  salt: string;
  hash: string;
}

export const HANDLE_RE = /^[a-z0-9-]{3,20}$/;
export const PASSWORD_MIN = 8;
export const SESSION_KEY = 'kindly.session.v1';

/** Accounts judges can use straight away. Listed on the sign-in page and in SUBMISSION.md. */
export const DEMO_ACCOUNTS = [
  { handle: 'judge', password: 'kiroween', who: 'A fresh reader and writer, ready to read, leave kudos and post a story.' },
  { handle: 'wren', password: 'lantern', who: 'Wren Lantern, a demo writer whose stories already have readers, kudos and statistics.' },
] as const;

/** Precomputed so the seed works before any async code runs (salt + ":" + password, SHA-256). */
export const SEED_CREDENTIALS: Record<string, Credentials> = {
  judge: { salt: 'nyx-judge-7f3a', hash: 'a872340e876a890edb58d9f764308a249e4005b592cf9ad332fd511b7d00bd14' },
  wren: { salt: 'nyx-wren-2c9d', hash: '6119f1a03f0659a37af5c6a3c1cfdab2926a3cb1caf4bb0b4b692b3f5e0610de' },
};

export const cleanHandle = (s: string) => s.trim().toLowerCase();

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function makeCredentials(password: string): Promise<Credentials> {
  const salt = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { salt, hash: await sha256(`${salt}:${password}`) };
}

export async function checkPassword(c: Credentials | undefined, password: string): Promise<boolean> {
  if (!c) return false;
  return (await sha256(`${c.salt}:${password}`)) === c.hash;
}

/** Problems with a new account's details, in plain words. Empty when it's fine. */
export function signUpErrors(f: { name: string; handle: string; password: string; confirm: string }, taken: (h: string) => boolean): string[] {
  const out: string[] = [];
  const h = cleanHandle(f.handle);
  if (!f.name.trim()) out.push('Write the name readers will see.');
  if (!HANDLE_RE.test(h)) out.push('Choose a username of 3 to 20 letters, digits or dashes.');
  else if (taken(h)) out.push('That username is taken. Try another.');
  if (f.password.length < PASSWORD_MIN) out.push(`Use a password of at least ${PASSWORD_MIN} characters.`);
  else if (f.password !== f.confirm) out.push('The two passwords are different.');
  return out;
}
