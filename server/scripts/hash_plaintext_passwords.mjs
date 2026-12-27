import '../env.js';
import bcrypt from 'bcryptjs';
import prisma from '../db.js';

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, email: true, password: true },
  });

  let updated = 0;
  for (const user of users) {
    const isBcrypt =
      typeof user.password === 'string' &&
      (user.password.startsWith('$2a$') ||
        user.password.startsWith('$2b$') ||
        user.password.startsWith('$2y$'));

    if (!isBcrypt) {
      const hashedPassword = await bcrypt.hash(user.password, 12);
      await prisma.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      });
      updated++;
      console.log(`Hashed password for: ${user.email}`);
    }
  }

  console.log(`Done. Scanned ${users.length} users, hashed ${updated} plaintext row(s).`);
}

main()
  .catch((err) => {
    console.error('Error hashing passwords:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

