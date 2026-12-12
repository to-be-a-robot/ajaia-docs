// The mock-auth users. No imports on purpose: the client imports this file too
// (for the login page), so it must stay free of server runtime code.
export const SEED_USERS = [
  { email: 'alice@ajaia.test', name: 'Alice' },
  { email: 'bob@ajaia.test', name: 'Bob' },
  { email: 'carol@ajaia.test', name: 'Carol' },
] as const;
