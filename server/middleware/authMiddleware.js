import jwt from 'jsonwebtoken';
import prisma from '../db.js';
import { JWT_SECRET } from '../utils/config.js';

export const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Not authorized, no token.' });
  }

  const token = authHeader.split(' ')[1];
  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Token invalid or expired.' });
  }

  // Password-reset tokens share the secret but are not session tokens.
  if (decoded.purpose || !decoded.id) {
    return res.status(401).json({ message: 'Token invalid or expired.' });
  }

  // Check the account still exists, is active, and the token was not revoked
  // by a password change.
  const user = await prisma.user.findUnique({
    where: { id: decoded.id },
    select: {
      id: true, email: true, role: true, name: true, tokenVersion: true,
      studentProfile: { select: { status: true } },
    },
  });
  if (!user || (decoded.tv ?? -1) !== user.tokenVersion) {
    return res.status(401).json({ message: 'Session expired. Please sign in again.' });
  }
  if (user.role === 'student' && user.studentProfile?.status === 'Inactive') {
    return res.status(403).json({ message: 'This account has been deactivated.' });
  }

  req.user = { id: user.id, email: user.email, role: user.role, name: user.name };
  next();
};
