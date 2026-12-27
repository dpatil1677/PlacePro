import '../env.js';
import bcrypt from 'bcryptjs';
import { createInterface } from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import prisma from '../db.js';

function isStrongPassword(pw) {
  return (
    typeof pw === 'string' &&
    pw.length >= 10 &&
    /[a-z]/.test(pw) &&
    /[A-Z]/.test(pw) &&
    /\d/.test(pw)
  );
}

async function main() {
  const rl = createInterface({ input, output });
  try {
    const emailInput = await rl.question('Admin email: ');
    const nameInput = await rl.question('Admin full name: ');
    const password = await rl.question(
      'Strong password (min 10 chars, upper+lower+number): '
    );

    const email = emailInput.trim().toLowerCase();
    const name = nameInput.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Invalid email address.');
    }
    if (!name) {
      throw new Error('Name is required.');
    }
    if (!isStrongPassword(password)) {
      throw new Error(
        'Password must be at least 10 characters with uppercase, lowercase, and a number.'
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await prisma.user.upsert({
      where: { email },
      update: { name, password: passwordHash, role: 'admin' },
      create: {
        email,
        name,
        password: passwordHash,
        role: 'admin',
        college: 'PlacePro HQ',
        branch: 'Administration',
      },
      select: { id: true, email: true, name: true, role: true },
    });

    console.log('Admin account ready:', admin);
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Failed to create admin:', err.message);
  process.exit(1);
});

