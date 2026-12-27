import '../env.js';

const secret = process.env.JWT_SECRET?.trim();

// No fallback: a secret written in the code would let anyone forge login tokens.
if (!secret) {
  console.error('JWT_SECRET is not set. Set it in server/.env (local) or the Render environment, then restart.');
  process.exit(1);
}

if (secret.length < 32) {
  console.warn('JWT_SECRET is shorter than 32 characters. Replace it with a long random value.');
}

export const JWT_SECRET = secret;
