import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../db.js';
import { sendOtpEmail } from '../utils/emailService.js';

import { JWT_SECRET } from '../utils/config.js';
import { passwordProblem } from '../utils/passwordPolicy.js';
import { normalizeBranch } from '../utils/branches.js';
import { DEFAULT_ROADMAP, DEFAULT_ACHIEVEMENTS } from '../data/progress.js';

const signSessionToken = (user) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name, tv: user.tokenVersion ?? 0 },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

/**
 * Compare candidate password against stored bcrypt hash.
 */
async function verifyPassword(inputPassword, storedPassword) {
  if (!storedPassword || !inputPassword) return false;
  if (!storedPassword.startsWith('$2a$') && !storedPassword.startsWith('$2b$') && !storedPassword.startsWith('$2y$')) {
    return false;
  }
  try {
    return await bcrypt.compare(inputPassword, storedPassword);
  } catch {
    return false;
  }
}

export const login = async (req, res) => {
  const { email, password } = req.body;

  if (!isNonEmptyString(email) || typeof password !== 'string' || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const cleanEmail = email.trim().toLowerCase();

  try {
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      include: { studentProfile: { select: { status: true } } },
    });

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isValid = await verifyPassword(password, user.password);
    if (!isValid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (user.role === 'student' && user.studentProfile?.status === 'Inactive') {
      return res.status(403).json({ message: 'This account has been deactivated. Please contact your placement office.' });
    }

    const token = signSessionToken(user);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
        college: user.college,
        branch: user.branch,
        gradYear: user.gradYear,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ message: 'Unable to sign in right now. Please try again.' });
  }
};

export const register = async (req, res) => {
  const { name, email, password, college, branch, gradYear } = req.body;

  if (
    ![name, email, college, branch].every(isNonEmptyString) ||
    typeof password !== 'string' || !password ||
    !(isNonEmptyString(gradYear) || Number.isInteger(gradYear))
  ) {
    return res.status(400).json({ message: 'All fields are required.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleanEmail)) {
    return res.status(400).json({ message: 'Invalid email address.' });
  }

  const registerPwProblem = passwordProblem(password);
  if (registerPwProblem) {
    return res.status(400).json({ message: registerPwProblem });
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // Hash password with bcrypt for new registrations
    const hashedPassword = await bcrypt.hash(password, 12);
    const newUserId = String(Date.now());
    const newUser = await prisma.user.create({
      data: {
        id: newUserId,
        email: cleanEmail,
        password: hashedPassword,
        role: 'student',
        name,
        college,
        branch: normalizeBranch(branch),
        gradYear: String(gradYear).trim(),
      },
    });

    // Link to the student directory. An admin may already have added this student
    // by email: link that row instead of failing on the duplicate email.
    const existingStudent = await prisma.student.findFirst({
      where: { email: { equals: cleanEmail, mode: 'insensitive' }, userId: null },
    });
    if (existingStudent) {
      await prisma.student.update({
        where: { id: existingStudent.id },
        data: { userId: newUser.id, email: cleanEmail },
      });
    } else {
      await prisma.student.create({
        data: {
          userId: newUser.id,
          name: newUser.name,
          email: newUser.email,
          branch: newUser.branch || 'Other',
          gradYear: newUser.gradYear || '2026',
          readiness: 0,
          status: 'Active',
          avatar: newUser.name[0]?.toUpperCase() || 'S',
        },
      });
    }

    // Create initial progress entry
    await prisma.progress.create({
      data: {
        userId: newUser.id,
        readinessScore: 0,
        resumeProgress: 0,
        aptitudeProgress: 0,
        codingProgress: 0,
        interviewProgress: 0,
        roadmap: JSON.stringify(DEFAULT_ROADMAP),
        achievements: JSON.stringify(DEFAULT_ACHIEVEMENTS),
      },
    }).catch(() => {});

    const token = signSessionToken(newUser);

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        role: newUser.role,
        name: newUser.name,
        college: newUser.college,
        branch: newUser.branch,
        gradYear: newUser.gradYear,
      },
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ message: 'Failed to create account.' });
  }
};

/**
 * Step 1: Send a 6-digit OTP to the registered user's email.
 */
export const sendPasswordResetOtp = async (req, res) => {
  const { email } = req.body;
  if (!isNonEmptyString(email)) {
    return res.status(400).json({ message: 'A valid email address is required.' });
  }

  const cleanEmail = email.trim().toLowerCase();

  try {
    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });

    // Same reply whether or not the account exists, so this cannot be used to
    // find out which emails are registered.
    const genericReply = {
      success: true,
      message: 'If an account exists for this email, a verification code has been sent.',
      email: cleanEmail,
    };

    if (!user) {
      return res.json(genericReply);
    }

    // 2. Check rate limit / cooldown (60 seconds between resends)
    const existingOtp = await prisma.passwordResetOtp.findUnique({
      where: { email: cleanEmail },
    });

    if (existingOtp && existingOtp.updatedAt) {
      const msSinceLastSend = Date.now() - new Date(existingOtp.updatedAt).getTime();
      const COOLDOWN_MS = 60 * 1000;
      if (msSinceLastSend < COOLDOWN_MS) {
        // Do not send another code yet; reply as usual so the cooldown does not
        // reveal that the account exists.
        return res.json(genericReply);
      }
    }

    // 3. Generate cryptographically secure 6-digit numeric OTP
    const rawOtp = crypto.randomInt(100000, 1000000).toString();

    // 4. Send OTP via Nodemailer before saving cooldown record
    await sendOtpEmail(cleanEmail, rawOtp);

    // 5. Hash the OTP and save/upsert OTP record in SQLite only after email succeeds
    const otpHash = await bcrypt.hash(rawOtp, 10);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes expiration

    await prisma.passwordResetOtp.upsert({
      where: { email: cleanEmail },
      update: {
        otpHash,
        expiresAt,
        attempts: 0,
        verified: false,
        resetToken: null,
        updatedAt: new Date(),
      },
      create: {
        email: cleanEmail,
        otpHash,
        expiresAt,
        attempts: 0,
        verified: false,
        resetToken: null,
      },
    });

    // 6. Security: never return raw OTP in response
    return res.json(genericReply);
  } catch (err) {
    console.error('Send OTP error:', err);
    return res.status(500).json({
      message: err.message?.includes('Email delivery failed')
        ? 'Failed to deliver verification email. Please check your email address or contact support.'
        : 'Server error processing password recovery. Please try again later.',
    });
  }
};

/**
 * Step 2: Verify the 6-digit OTP.
 */
export const verifyPasswordResetOtp = async (req, res) => {
  const { email, otp } = req.body;

  if (!isNonEmptyString(email) || !(typeof otp === 'string' || typeof otp === 'number')) {
    return res.status(400).json({ message: 'Email and verification code are required.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const cleanOtp = String(otp).trim();

  if (!/^\d{6}$/.test(cleanOtp)) {
    return res.status(400).json({ message: 'Please enter a valid 6-digit numeric code.' });
  }

  try {
    const record = await prisma.passwordResetOtp.findUnique({
      where: { email: cleanEmail },
    });

    if (!record) {
      return res.status(400).json({
        message: 'No active recovery request found. Please request a new verification code.',
      });
    }

    // Check expiration (5 minutes)
    if (new Date() > new Date(record.expiresAt)) {
      return res.status(400).json({
        message: 'Verification code has expired. Please request a new code.',
      });
    }

    // Count this attempt before checking the code, in one atomic step, so parallel
    // guesses cannot get past the limit of 5.
    const claimed = await prisma.passwordResetOtp.updateMany({
      where: { email: cleanEmail, attempts: { lt: 5 } },
      data: { attempts: { increment: 1 } },
    });
    if (claimed.count === 0) {
      return res.status(429).json({
        message: 'Too many incorrect attempts. Please request a new verification code.',
      });
    }

    // Verify OTP against hashed record
    const isMatch = await bcrypt.compare(cleanOtp, record.otpHash);
    if (!isMatch) {
      const current = await prisma.passwordResetOtp.findUnique({
        where: { email: cleanEmail },
        select: { attempts: true },
      });
      const newAttempts = current?.attempts ?? 5;

      const remaining = Math.max(0, 5 - newAttempts);
      return res.status(400).json({
        message:
          remaining > 0
            ? `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Too many incorrect attempts. Please request a new verification code.',
        remainingAttempts: remaining,
      });
    }

    // Verified! Generate single-use signed reset token valid for 15 minutes
    const resetToken = jwt.sign(
      { email: cleanEmail, purpose: 'placepro_password_reset' },
      JWT_SECRET,
      { expiresIn: '15m' }
    );

    await prisma.passwordResetOtp.update({
      where: { email: cleanEmail },
      data: {
        verified: true,
        resetToken,
      },
    });

    return res.json({
      success: true,
      message: 'Code verified successfully.',
      resetToken,
    });
  } catch (err) {
    console.error('Verify OTP error:', err);
    return res.status(500).json({ message: 'Server error verifying code. Please try again.' });
  }
};

/**
 * Step 3: Reset password using the verified reset token.
 */
export const resetPasswordWithOtp = async (req, res) => {
  const { email, resetToken, newPassword, confirmPassword } = req.body;

  if (![email, resetToken, newPassword, confirmPassword].every(isNonEmptyString)) {
    return res.status(400).json({ message: 'All fields are required.' });
  }

  const cleanEmail = email.trim().toLowerCase();

  const resetPwProblem = passwordProblem(newPassword);
  if (resetPwProblem) {
    return res.status(400).json({ message: resetPwProblem });
  }

  if (newPassword !== confirmPassword) {
    return res.status(400).json({ message: 'Passwords do not match.' });
  }

  try {
    // 1. Verify reset token JWT
    let decoded;
    try {
      decoded = jwt.verify(resetToken, JWT_SECRET);
      if (decoded.email !== cleanEmail || decoded.purpose !== 'placepro_password_reset') {
        throw new Error('Token payload mismatch');
      }
    } catch {
      return res.status(401).json({
        message: 'Invalid or expired password reset session. Please request a new verification code.',
      });
    }

    // 2. Verify against database record
    const record = await prisma.passwordResetOtp.findUnique({
      where: { email: cleanEmail },
    });

    if (!record || !record.verified || record.resetToken !== resetToken) {
      return res.status(401).json({
        message: 'Unauthorized password reset request. Please verify your email again.',
      });
    }

    // 3. Hash new password with bcrypt
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // 4. Update in Prisma database
    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (user) {
      await prisma.user.update({
        where: { email: cleanEmail },
        data: { password: hashedPassword, tokenVersion: { increment: 1 } },
      });
    }

    // 5. Delete OTP session so it cannot be reused
    await prisma.passwordResetOtp.delete({
      where: { email: cleanEmail },
    }).catch(() => {});

    return res.json({
      success: true,
      message: 'Your password has been successfully updated.',
    });
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ message: 'Failed to reset password. Please try again.' });
  }
};

/**
 * Legacy alias for /forgot-password
 */
export const forgotPassword = sendPasswordResetOtp;
