import prisma from '../db.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../utils/config.js';
import { passwordProblem } from '../utils/passwordPolicy.js';
import { isDeadlinePassed } from '../utils/deadline.js';
import { normalizeBranch } from '../utils/branches.js';

// Save Progress and copy the readiness score to the Student row the admin pages read.
function nonEmpty(json, fallback) {
  try {
    const parsed = JSON.parse(json || '[]');
    return Array.isArray(parsed) && parsed.length ? parsed : fallback;
  } catch {
    return fallback;
  }
}

async function saveProgress(args) {
  const progress = await prisma.progress.upsert(args);
  await prisma.student.updateMany({
    where: { userId: progress.userId },
    data: { readiness: progress.readinessScore },
  });
  return progress;
}
import { generateInterviewFeedback } from '../utils/codeRunner.js';
import { gradeCode, SAMPLE_CASES } from '../utils/grader.js';
import { judgeConfigured } from '../utils/judge.js';
import { runnerProblem, LANGUAGES as CODE_LANGUAGES } from '../utils/codeHarness.js';
import {
  getAllTests as getBackupTests,
  getTestById as getBackupTestById,
  getResultsForUser as getBackupResultsForUser,
  saveResult as saveBackupResult,
} from '../data/aptitude.js';
import {
  getAllProblems as getBackupProblems,
  getProblemById as getBackupProblemById,
  getSubmissionsForUser as getBackupSubmissions,
  saveSubmission as saveBackupSubmission,
  markSolved as markBackupSolved,
} from '../data/coding.js';
import {
  getTopicsByCategory as getBackupTopics,
  getTopicById as getBackupTopicById,
  getSessionsForUser as getBackupSessions,
  saveSession as saveBackupSession,
} from '../data/interviews.js';
import {
  getResumeByUserId as getBackupResume,
  updateResumeByUserId as updateBackupResume,
} from '../data/resumes.js';
import {
  getAllCompanies as getBackupCompanies,
  getCompanyById as getBackupCompanyById,
} from '../data/companies.js';
import {
  getProgressByUserId as getBackupProgress,
  getAchievementsByUserId as getBackupAchievements,
  updateProgressByUserId as updateBackupProgress,
  DEFAULT_ROADMAP,
  DEFAULT_ACHIEVEMENTS,
  ACHIEVEMENTS_LIST,
} from '../data/progress.js';

// ── Dashboard ──────────────────────────────────────────────
export async function getDashboard(req, res) {
  const user = req.user;
  try {
    const progress = await prisma.progress.findUnique({
      where: { userId: user.id },
    });
    if (progress) {
      return res.json({
        user: { id: user.id, name: user.name, email: user.email },
        readinessScore: progress.readinessScore,
        codingProgress: progress.codingProgress,
        aptitudeProgress: progress.aptitudeProgress,
        resumeProgress: progress.resumeProgress,
        interviewProgress: progress.interviewProgress,
      });
    }
  } catch (e) {
    console.error('getDashboard error:', e);
  }

  const fallback = getBackupProgress(user.id);
  res.json({
    user: { id: user.id, name: user.name, email: user.email },
    readinessScore: fallback.readinessScore,
    codingProgress: fallback.codingProgress,
    aptitudeProgress: fallback.aptitudeProgress,
    resumeProgress: fallback.resumeProgress,
    interviewProgress: fallback.interviewProgress,
  });
}

// ── Aptitude ──────────────────────────────────────────────
export async function listAptitudeTests(req, res) {
  try {
    const tests = await prisma.aptitudeTest.findMany({ orderBy: { createdAt: 'desc' } });
    if (tests.length > 0) {
      const formatted = tests.map((t) => ({
        id: t.id,
        title: t.title,
        category: t.category,
        difficulty: t.difficulty || 'Medium',
        duration: t.duration,
        questions: t.totalQuestions,
      }));
      return res.json(formatted);
    }
  } catch (e) {
    console.error('listAptitudeTests error:', e);
  }
  res.json(getBackupTests());
}

export async function getAptitudeTest(req, res) {
  try {
    const test = await prisma.aptitudeTest.findUnique({
      where: { id: req.params.id },
    });
    if (test) {
      const questionsData = JSON.parse(test.questionsData || '[]');
      const questionsWithoutAnswers = questionsData.map(({ answer, explanation, ...q }) => q);
      return res.json({
        id: test.id,
        title: test.title,
        category: test.category,
        duration: test.duration,
        questions: questionsWithoutAnswers,
      });
    }
  } catch (e) {
    console.error('getAptitudeTest error:', e);
  }

  const fallback = getBackupTestById(req.params.id);
  if (!fallback) return res.status(404).json({ message: 'Test not found' });
  const { questions_data, ...testMeta } = fallback;
  const questionsWithoutAnswers = questions_data.map(({ answer, explanation, ...q }) => q);
  res.json({ ...testMeta, questions: questionsWithoutAnswers });
}

export async function submitAptitudeTest(req, res) {
  const { id } = req.params;
  const { answers } = req.body;

  let testQuestions = null;
  let testTitle = '';
  try {
    const test = await prisma.aptitudeTest.findUnique({ where: { id } });
    if (test) {
      testQuestions = JSON.parse(test.questionsData || '[]');
      testTitle = test.title;
    }
  } catch (e) {
    console.error('submitAptitudeTest fetch error:', e);
  }

  if (!testQuestions) {
    const fallback = getBackupTestById(id);
    if (!fallback) return res.status(404).json({ message: 'Test not found' });
    testQuestions = fallback.questions_data;
    testTitle = fallback.title;
  }

  let correct = 0;
  const breakdown = testQuestions.map((q) => {
    const selected = answers?.[q.id];
    const isCorrect = selected === q.answer;
    if (isCorrect) correct++;
    return { id: q.id, selected, correctAnswer: q.answer, isCorrect, explanation: q.explanation };
  });

  const score = Math.round((correct / testQuestions.length) * 100);
  const result = {
    testId: id,
    testTitle,
    score,
    correct,
    total: testQuestions.length,
    date: new Date().toISOString(),
    breakdown,
  };

  try {
    await prisma.aptitudeResult.create({
      data: {
        userId: req.user.id,
        testId: id,
        testTitle,
        score,
        correct,
        total: testQuestions.length,
        breakdown: JSON.stringify(breakdown),
      },
    });

    const prevProg = await prisma.progress.findUnique({ where: { userId: req.user.id } });
    const prevApt = prevProg?.aptitudeProgress || 0;
    const newAptProgress = Math.min(100, Math.max(prevApt, score));
    await saveProgress({
      where: { userId: req.user.id },
      update: {
        aptitudeProgress: newAptProgress,
        readinessScore: Math.round(
          (prevProg?.resumeProgress || 0) * 0.2 +
            newAptProgress * 0.3 +
            (prevProg?.codingProgress || 0) * 0.3 +
            (prevProg?.interviewProgress || 0) * 0.2
        ),
      },
      create: {
        userId: req.user.id,
        aptitudeProgress: newAptProgress,
        readinessScore: Math.round(newAptProgress * 0.3),
      },
    });
  } catch (e) {
    console.error('submitAptitudeTest DB save error:', e);
  }

  saveBackupResult(req.user.id, result);
  updateBackupProgress(req.user.id, { aptitudeProgress: score });

  res.json(result);
}

export async function getAptitudeResults(req, res) {
  try {
    const results = await prisma.aptitudeResult.findMany({
      where: { userId: req.user.id },
      orderBy: { date: 'desc' },
    });
    if (results.length > 0) {
      return res.json(
        results.map((r) => ({
          id: r.id,
          testId: r.testId,
          testTitle: r.testTitle || 'Aptitude Test',
          score: r.score,
          correct: r.correct,
          total: r.total,
          date: r.date,
          breakdown: (() => { try { return JSON.parse(r.breakdown || '[]'); } catch { return []; } })(),
        }))
      );
    }
  } catch (e) {
    console.error('getAptitudeResults error:', e);
  }
  res.json(getBackupResultsForUser(req.user.id));
}

// ── Coding ────────────────────────────────────────────────
export async function listCodingProblems(req, res) {
  try {
    const [problems, solvedProblems] = await Promise.all([
      prisma.codingProblem.findMany({ orderBy: { createdAt: 'asc' } }),
      prisma.solvedProblem.findMany({ where: { userId: req.user.id } }),
    ]);
    if (problems.length > 0) {
      const solvedIds = new Set(solvedProblems.map((s) => s.problemId));
      return res.json(
        problems.map((p) => ({
          id: p.id,
          title: p.title,
          difficulty: p.difficulty,
          topic: p.category,
          acceptance: p.acceptance || '—',
          companies: (() => { try { return JSON.parse(p.companies || '[]'); } catch { return []; } })(),
          solved: solvedIds.has(p.id),
        }))
      );
    }
  } catch (e) {
    console.error('listCodingProblems error:', e);
  }
  res.json(getBackupProblems());
}

export async function getCodingProblem(req, res) {
  try {
    const [prob, solved] = await Promise.all([
      prisma.codingProblem.findUnique({ where: { id: req.params.id } }),
      prisma.solvedProblem.findUnique({ where: { userId_problemId: { userId: req.user.id, problemId: req.params.id } } }),
    ]);
    if (prob) {
      return res.json({
        id: prob.id,
        title: prob.title,
        difficulty: prob.difficulty,
        topic: prob.category,
        description: prob.description,
        examples: (() => { try { return JSON.parse(prob.examples || '[]'); } catch { return []; } })(),
        constraints: (() => { try { return JSON.parse(prob.constraints || '[]'); } catch { return []; } })(),
        starterCode: (() => { try { return JSON.parse(prob.starterCode || '{}'); } catch { return {}; } })(),
        companies: (() => { try { return JSON.parse(prob.companies || '[]'); } catch { return []; } })(),
        acceptance: prob.acceptance || '—',
        solved: !!solved,
        canRun: judgeConfigured() && gradingSetup(prob).ready,
      });
    }
  } catch (e) {
    console.error('getCodingProblem error:', e);
  }
  const fallback = getBackupProblemById(req.params.id);
  if (!fallback) return res.status(404).json({ message: 'Problem not found' });
  // Hidden test cases are used for grading only; never send them to the student.
  const { testCases, test_cases, ...publicProblem } = fallback;
  res.json(publicProblem);
}

// ── Code execution (sandboxed in Judge0; see utils/judge.js) ──
const MAX_CODE_CHARS = 50000;
const runningUsers = new Set(); // one run or submit at a time per student

function gradingSetup(prob) {
  let runner = null;
  let testCases = [];
  try { runner = JSON.parse(prob?.runner || 'null'); } catch { runner = null; }
  try { testCases = JSON.parse(prob?.testCases || '[]'); } catch { testCases = []; }
  testCases = Array.isArray(testCases)
    ? testCases.filter((tc) => tc && typeof tc.input === 'string' && typeof tc.expectedOutput === 'string')
    : [];
  const ready = !runnerProblem(runner) && testCases.length > 0;
  return { ready, runner, testCases };
}

// Shared checks for Run and Submit. Returns the problem setup, or sends an error and returns null.
async function prepareExecution(req, res) {
  if (!judgeConfigured()) {
    res.status(503).json({ message: 'Running and submitting code is temporarily unavailable.' });
    return null;
  }
  const { code, language } = req.body || {};
  if (typeof code !== 'string' || !code.trim()) {
    res.status(400).json({ message: 'No code provided.' });
    return null;
  }
  if (code.length > MAX_CODE_CHARS) {
    res.status(400).json({ message: `Code is too long (max ${MAX_CODE_CHARS} characters).` });
    return null;
  }
  if (!CODE_LANGUAGES.includes(language)) {
    res.status(400).json({ message: `Language must be one of: ${CODE_LANGUAGES.join(', ')}.` });
    return null;
  }
  const prob = await prisma.codingProblem.findUnique({ where: { id: req.params.id } });
  if (!prob) {
    res.status(404).json({ message: 'Problem not found' });
    return null;
  }
  const setup = gradingSetup(prob);
  if (!setup.ready) {
    res.status(409).json({ message: 'This problem has no test cases yet, so it cannot be run.' });
    return null;
  }
  if (runningUsers.has(req.user.id)) {
    res.status(429).json({ message: 'Your previous run is still going. Please wait for it to finish.' });
    return null;
  }
  return { prob, code, language, ...setup };
}

const fmtRuntime = (ms) => (ms == null ? null : `${ms} ms`);
const fmtMemory = (kb) => (kb == null ? null : `${(kb / 1024).toFixed(1)} MB`);

async function gradeOrFail(res, userId, args) {
  runningUsers.add(userId);
  try {
    return await gradeCode(args);
  } catch (e) {
    console.error('Code sandbox error:', e.message);
    res.status(502).json({ message: 'The code runner is not responding. Please try again in a minute.' });
    return null;
  } finally {
    runningUsers.delete(userId);
  }
}

// Run: the sample cases only, with full details.
export async function runCode(req, res) {
  const ex = await prepareExecution(req, res);
  if (!ex) return;
  const testCases = ex.testCases.slice(0, SAMPLE_CASES);
  const g = await gradeOrFail(res, req.user.id, { language: ex.language, code: ex.code, runner: ex.runner, testCases });
  if (!g) return;
  res.json({
    status: g.status,
    passed: g.passed,
    total: g.total,
    testResults: g.results,
    stdout: g.stdout,
    compileOutput: g.compileOutput || '',
    errorText: g.errorText || '',
    runtime: fmtRuntime(g.runtimeMs),
    memory: fmtMemory(g.memoryKb),
  });
}

// Submit: every case. Details are shown for sample cases only; hidden cases show pass/fail.
export async function submitCode(req, res) {
  const ex = await prepareExecution(req, res);
  if (!ex) return;
  const { prob, language, code, runner, testCases } = ex;
  const id = prob.id;
  const g = await gradeOrFail(res, req.user.id, { language, code, runner, testCases });
  if (!g) return;

  const accepted = g.status === 'Accepted';
  const sub = {
    problemId: id,
    problemTitle: prob.title,
    language,
    status: g.status,
    runtime: fmtRuntime(g.runtimeMs),
    memory: fmtMemory(g.memoryKb),
    passed: g.passed,
    total: g.total,
    compileOutput: g.compileOutput || '',
    errorText: g.errorText || '',
    testResults: g.results.map((r, i) =>
      i < SAMPLE_CASES ? r : { passed: r.passed, hidden: true, error: r.error ? 'Error on a hidden test' : null }
    ),
    submittedAt: new Date().toISOString(),
  };

  try {
    await prisma.codingSubmission.create({
      data: {
        userId: req.user.id,
        problemId: id,
        problemTitle: prob.title,
        language,
        status: sub.status,
        runtime: sub.runtime,
        memory: sub.memory,
      },
    });

    if (accepted) {
      await prisma.solvedProblem.upsert({
        where: { userId_problemId: { userId: req.user.id, problemId: id } },
        update: { solvedAt: new Date() },
        create: { userId: req.user.id, problemId: id },
      });

      const totalProblems = await prisma.codingProblem.count();
      const solvedCount = await prisma.solvedProblem.count({ where: { userId: req.user.id } });
      const denominator = Math.max(totalProblems, 10);
      const newProgress = Math.min(100, Math.round((solvedCount / denominator) * 100));

      const prevProg = await prisma.progress.findUnique({ where: { userId: req.user.id } });
      await saveProgress({
        where: { userId: req.user.id },
        update: {
          codingProgress: newProgress,
          readinessScore: Math.round(
            (prevProg?.resumeProgress || 0) * 0.2 +
              (prevProg?.aptitudeProgress || 0) * 0.3 +
              newProgress * 0.3 +
              (prevProg?.interviewProgress || 0) * 0.2
          ),
        },
        create: { userId: req.user.id, codingProgress: newProgress, readinessScore: Math.round(newProgress * 0.3) },
      });
    }
  } catch (e) {
    console.error('submitCode DB error:', e);
  }

  res.json(sub);
}

// ── Interview ─────────────────────────────────────────────
export async function listInterviewTopics(req, res) {
  const { category } = req.query;
  try {
    const topics = await prisma.interviewTopic.findMany({
      where: category ? { category } : undefined,
    });
    if (topics.length > 0) {
      return res.json(
        topics.map((t) => ({
          id: t.id,
          title: t.title,
          category: t.category,
          icon: t.icon,
          questions: JSON.parse(t.questions || '[]'),
        }))
      );
    }
  } catch (e) {
    console.error('listInterviewTopics error:', e);
  }
  res.json(getBackupTopics(category));
}

export async function getInterviewQuestions(req, res) {
  try {
    const topic = await prisma.interviewTopic.findUnique({
      where: { id: req.params.id },
    });
    if (topic) {
      return res.json({
        id: topic.id,
        title: topic.title,
        category: topic.category,
        icon: topic.icon,
        questions: JSON.parse(topic.questions || '[]'),
      });
    }
  } catch (e) {
    console.error('getInterviewQuestions error:', e);
  }
  const fallback = getBackupTopicById(req.params.id);
  if (!fallback) return res.status(404).json({ message: 'Topic not found' });
  res.json(fallback);
}

export async function submitInterview(req, res) {
  const { topicId, topicTitle, answers, category } = req.body;
  if (!answers || !Array.isArray(answers)) {
    return res.status(400).json({ message: 'Answers array required.' });
  }

  // Generate real AI-style feedback for each answer
  const scoredAnswers = answers.map((a) => {
    const item = a && typeof a === 'object' ? a : {};
    const question = typeof item.question === 'string' ? item.question : '';
    const answer = typeof item.answer === 'string' ? item.answer : '';
    const fb = generateInterviewFeedback(question, answer, typeof category === 'string' ? category : 'Technical');
    return { ...item, question, answer, feedback: fb };
  });

  const totalScore = scoredAnswers.reduce((sum, a) => sum + (a.feedback?.score || 0), 0);
  const totalMax = scoredAnswers.reduce((sum, a) => sum + (a.feedback?.maxScore || 14), 0);
  const overallPct = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;

  const feedbackSummary = {
    overallScore: overallPct,
    totalScore,
    totalMax,
    questionsAnswered: answers.length,
    strength: overallPct >= 75 ? 'Strong performance overall. Keep it up!'
      : overallPct >= 50 ? 'Good effort. Work on structuring your answers better.'
      : 'Needs improvement. Practice the STAR method and add more examples.',
    topTips: [
      ...new Set(scoredAnswers.flatMap((a) => a.feedback?.tips || []))
    ].slice(0, 3),
  };

  const session = {
    id: 'ses_' + Date.now(),
    topicId,
    topicTitle,
    answers: scoredAnswers,
    score: overallPct,
    feedback: feedbackSummary,
    completedAt: new Date().toISOString(),
  };

  try {
    await prisma.interviewSession.create({
      data: {
        userId: req.user.id,
        topicId: topicId || 'unknown',
        topicTitle: topicTitle || 'Interview Practice',
        answers: JSON.stringify(scoredAnswers),
        score: overallPct,
        feedback: JSON.stringify(feedbackSummary),
      },
    });

    const sessionCount = await prisma.interviewSession.count({ where: { userId: req.user.id } });
    const newProgress = Math.min(100, Math.max(overallPct, Math.round(sessionCount * 10)));
    const prevProg = await prisma.progress.findUnique({ where: { userId: req.user.id } });
    await saveProgress({
      where: { userId: req.user.id },
      update: {
        interviewProgress: newProgress,
        readinessScore: Math.round(
          (prevProg?.resumeProgress || 0) * 0.2 +
            (prevProg?.aptitudeProgress || 0) * 0.3 +
            (prevProg?.codingProgress || 0) * 0.3 +
            newProgress * 0.2
        ),
      },
      create: {
        userId: req.user.id,
        interviewProgress: newProgress,
        readinessScore: Math.round(newProgress * 0.2),
      },
    });
  } catch (e) {
    console.error('submitInterview DB error:', e);
  }

  saveBackupSession(req.user.id, session);
  res.json(session);
}

export async function listInterviewSessions(req, res) {
  try {
    const sessions = await prisma.interviewSession.findMany({
      where: { userId: req.user.id },
      orderBy: { completedAt: 'desc' },
    });
    if (sessions.length > 0) {
      return res.json(
        sessions.map((s) => ({
          ...s,
          answers: JSON.parse(s.answers || '[]'),
          feedback: (() => { try { return JSON.parse(s.feedback || '{}'); } catch { return { overallScore: s.score }; } })(),
        }))
      );
    }
  } catch (e) {
    console.error('listInterviewSessions error:', e);
  }
  res.json(getBackupSessions(req.user.id));
}

// ── Resume ────────────────────────────────────────────────
export async function getResume(req, res) {
  try {
    const resume = await prisma.resume.findUnique({
      where: { userId: req.user.id },
    });

    if (resume) {
      return res.json({
        personal: {
          fullName: resume.fullName || '',
          email: resume.email || '',
          phone: resume.phone || '',
          location: resume.location || '',
          linkedin: resume.linkedin || '',
          github: resume.github || '',
        },
        summary: resume.summary || '',
        education: JSON.parse(resume.education || '[]'),
        projects: JSON.parse(resume.projects || '[]'),
        technicalSkills: JSON.parse(resume.technicalSkills || '{}'),
        skills: JSON.parse(resume.skills || '[]'),
        certifications: JSON.parse(resume.certifications || '[]'),
        experience: JSON.parse(resume.experience || '[]'),
      });
    }
  } catch (e) {
    console.error('getResume error:', e);
    return res.status(500).json({ message: 'Could not load your resume. Please try again.' });
  }

  // No saved resume yet: start empty (never someone else's or sample data).
  res.json({});
}

export async function updateResume(req, res) {
  const data = req.body;
  try {
    await prisma.resume.upsert({
      where: { userId: req.user.id },
      update: {
        fullName: data.personal?.fullName || '',
        email: data.personal?.email || '',
        phone: data.personal?.phone || '',
        location: data.personal?.location || '',
        linkedin: data.personal?.linkedin || '',
        github: data.personal?.github || '',
        summary: data.summary || '',
        education: JSON.stringify(data.education || []),
        projects: JSON.stringify(data.projects || []),
        technicalSkills: JSON.stringify(data.technicalSkills || {}),
        skills: JSON.stringify(data.skills || []),
        certifications: JSON.stringify(data.certifications || []),
        experience: JSON.stringify(data.experience || []),
      },
      create: {
        userId: req.user.id,
        fullName: data.personal?.fullName || '',
        email: data.personal?.email || '',
        phone: data.personal?.phone || '',
        location: data.personal?.location || '',
        linkedin: data.personal?.linkedin || '',
        github: data.personal?.github || '',
        summary: data.summary || '',
        education: JSON.stringify(data.education || []),
        projects: JSON.stringify(data.projects || []),
        technicalSkills: JSON.stringify(data.technicalSkills || {}),
        skills: JSON.stringify(data.skills || []),
        certifications: JSON.stringify(data.certifications || []),
        experience: JSON.stringify(data.experience || []),
      },
    });

    // Compute ATS Score
    let score = 0;
    if (data.personal?.fullName) score += 10;
    if (data.personal?.email) score += 10;
    if (data.personal?.phone) score += 5;
    if (data.personal?.linkedin || data.personal?.github) score += 10;
    if (data.summary?.trim().length > 20) score += 15;
    if (data.experience?.length > 0 || data.projects?.length > 0) score += 20;
    if (data.education?.length > 0) score += 15;
    const hasSkills =
      data.skills?.length >= 5 ||
      (data.technicalSkills && Object.values(data.technicalSkills).some((v) => v && v.trim().length > 0));
    if (hasSkills) score += 15;
    const finalScore = Math.min(100, score);

    const prevProg = await prisma.progress.findUnique({ where: { userId: req.user.id } });
    await saveProgress({
      where: { userId: req.user.id },
      update: {
        resumeProgress: finalScore,
        readinessScore: Math.round(
          finalScore * 0.2 +
            (prevProg?.aptitudeProgress || 0) * 0.3 +
            (prevProg?.codingProgress || 0) * 0.3 +
            (prevProg?.interviewProgress || 0) * 0.2
        ),
      },
      create: {
        userId: req.user.id,
        resumeProgress: finalScore,
        readinessScore: Math.round(finalScore * 0.2),
      },
    });
  } catch (e) {
    console.error('updateResume DB error:', e);
  }

  updateBackupResume(req.user.id, data);
  updateBackupProgress(req.user.id, { resumeProgress: 100 });
  res.json(data);
}

export async function exportResume(req, res) {
  try {
    const resume = await prisma.resume.findUnique({
      where: { userId: req.user.id },
    });
    if (resume) {
      return res.json({
        resume: {
          personal: {
            fullName: resume.fullName,
            email: resume.email,
            phone: resume.phone,
            location: resume.location,
            linkedin: resume.linkedin,
            github: resume.github,
          },
          summary: resume.summary,
          education: JSON.parse(resume.education || '[]'),
          projects: JSON.parse(resume.projects || '[]'),
          technicalSkills: JSON.parse(resume.technicalSkills || '{}'),
          skills: JSON.parse(resume.skills || '[]'),
          certifications: JSON.parse(resume.certifications || '[]'),
          experience: JSON.parse(resume.experience || '[]'),
        },
        exportReady: true,
      });
    }
  } catch (e) {
    console.error('exportResume error:', e);
  }

  const resume = getBackupResume(req.user.id);
  res.json({ resume, exportReady: true });
}

// ── Auto-close expired drives helper ─────────────────────
export async function closeExpiredDrives() {
  try {
    const drives = await prisma.drive.findMany({
      where: {
        status: { in: ['Upcoming', 'Ongoing'] },
        deadline: { not: null },
      },
    });

    const now = new Date();
    for (const d of drives) {
      if (d.deadline && d.deadline.trim()) {
        if (isDeadlinePassed(d.deadline, now)) {
          await prisma.drive.update({
            where: { id: d.id },
            data: { status: 'Closed' },
          });
        }
      }
    }
  } catch (e) {
    console.error('closeExpiredDrives error:', e);
  }
}

// ── Companies ─────────────────────────────────────────────
export async function listCompanies(req, res) {
  try {
    await closeExpiredDrives();
    const companies = await prisma.company.findMany({
      include: {
        drives: true,
      },
      orderBy: { name: 'asc' },
    });
    if (companies.length > 0) {
      return res.json(
        companies.map((c) => ({
          id: c.id,
          name: c.name,
          logo: c.logo,
          category: c.role,
          difficulty: c.type === 'Product' ? 'Hard' : 'Easy',
          package: c.package,
          industry: c.location,
          location: c.location,
          description: c.about,
          hiringProcess: (() => { try { return JSON.parse(c.hiringProcess || '[]'); } catch { return []; } })(),
          interviewQuestions: (() => { try { return JSON.parse(c.rounds || '[]'); } catch { return []; } })(),
          preparationTips: (() => { try { return JSON.parse(c.requirements || '[]'); } catch { return []; } })(),
          activeDrivesCount: (c.drives || []).filter(d => d.status !== 'Completed' && d.status !== 'Closed').length,
          totalDrivesCount: (c.drives || []).length,
        }))
      );
    }
  } catch (e) {
    console.error('listCompanies error:', e);
  }
  res.json(getBackupCompanies());
}

export async function getCompany(req, res) {
  try {
    await closeExpiredDrives();
    const { id } = req.params;
    let company = await prisma.company.findUnique({
      where: { id },
      include: {
        drives: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    // Fallback search by company name if ID didn't match directly
    if (!company) {
      company = await prisma.company.findFirst({
        where: { name: { equals: id } },
        include: {
          drives: {
            orderBy: { createdAt: 'desc' },
          },
        },
      });
    }

    if (company) {
      const myApps = await prisma.application.findMany({
        where: { userId: req.user.id },
        select: { driveId: true, status: true },
      });
      const appMap = Object.fromEntries(myApps.map(a => [a.driveId, a.status]));

      return res.json({
        id: company.id,
        name: company.name,
        logo: company.logo,
        category: company.role,
        role: company.role,
        difficulty: company.type === 'Product' ? 'Hard' : 'Easy',
        package: company.package,
        industry: company.location,
        location: company.location,
        description: company.about,
        about: company.about,
        website: company.website,
        hiringProcess: (() => { try { return JSON.parse(company.hiringProcess || '[]'); } catch { return []; } })(),
        interviewQuestions: (() => { try { return JSON.parse(company.rounds || '[]'); } catch { return []; } })(),
        preparationTips: (() => { try { return JSON.parse(company.requirements || '[]'); } catch { return []; } })(),
        commonTopics: ['Data Structures', 'Algorithms', 'System Design', 'DBMS', 'OOP'],
        drives: (company.drives || []).map(d => ({
          id: d.id,
          title: d.title,
          status: d.status,
          date: d.date,
          deadline: d.deadline,
          eligibility: d.eligibility,
          eligibleBranches: d.eligibleBranches || [],
          eligibleYears: d.eligibleYears || [],
          package: d.package,
          location: d.location,
          registered: d.registered,
          applied: !!appMap[d.id],
          applicationStatus: appMap[d.id] || null,
        })),
      });
    }
  } catch (e) {
    console.error('getCompany error:', e);
  }
  const fallback = getBackupCompanyById(req.params.id);
  if (!fallback) return res.status(404).json({ message: 'Company not found' });
  res.json(fallback);
}

// ── Progress ──────────────────────────────────────────────
export async function getProgress(req, res) {
  try {
    const p = await prisma.progress.findUnique({
      where: { userId: req.user.id },
    });
    if (p) {
      return res.json({
        readinessScore: p.readinessScore,
        resumeProgress: p.resumeProgress,
        aptitudeProgress: p.aptitudeProgress,
        codingProgress: p.codingProgress,
        interviewProgress: p.interviewProgress,
        // New accounts start with no saved roadmap: show the starting one.
        roadmap: nonEmpty(p.roadmap, DEFAULT_ROADMAP),
        achievements: nonEmpty(p.achievements, DEFAULT_ACHIEVEMENTS),
      });
    }
  } catch (e) {
    console.error('getProgress error:', e);
  }
  res.json(getBackupProgress(req.user.id));
}

// Achievements are worked out from the student's real activity every time,
// so they unlock as soon as the work is done. Each one reports its progress.
export async function getAchievements(req, res) {
  const userId = req.user.id;
  const [user, progress, solved, interviews, aptitude, submissions, applications] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { college: true, branch: true, gradYear: true } }),
    prisma.progress.findUnique({ where: { userId }, select: { readinessScore: true, resumeProgress: true } }),
    prisma.solvedProblem.count({ where: { userId } }),
    prisma.interviewSession.findMany({ where: { userId }, select: { completedAt: true } }),
    prisma.aptitudeResult.findMany({ where: { userId }, select: { date: true, score: true } }),
    prisma.codingSubmission.findMany({ where: { userId }, select: { submittedAt: true } }),
    prisma.application.count({ where: { userId } }),
  ]);

  const times = [...aptitude.map((a) => a.date), ...submissions.map((s) => s.submittedAt), ...interviews.map((i) => i.completedAt)];
  const days = [...new Set(times.map(istDay))].sort();
  let longestStreak = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    const gap = i === 0 ? null : (new Date(days[i]) - new Date(days[i - 1])) / 86400000;
    run = gap === 1 ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
  }
  const testsPerDay = {};
  for (const a of aptitude) testsPerDay[istDay(a.date)] = (testsPerDay[istDay(a.date)] || 0) + 1;
  const istHour = (d) => new Date(new Date(d).getTime() + IST_MS).getUTCHours();

  const profileFields = [user?.college, user?.branch, user?.gradYear].filter((v) => String(v || '').trim()).length;
  const measures = {
    first_steps: [profileFields, 3],
    code_warrior: [solved, 10],
    interview_ready: [interviews.length, 5],
    resume_rockstar: [progress?.resumeProgress || 0, 80],
    streak_master: [longestStreak, 7],
    perfect_score: [aptitude.some((a) => a.score >= 100) ? 1 : 0, 1],
    placement_ready: [progress?.readinessScore || 0, 80],
    speed_demon: [Math.max(0, ...Object.values(testsPerDay)), 3],
    company_expert: [applications, 5],
    knowledge_base: [aptitude.length, 20],
    the_grind: [days.length, 30],
    early_bird: [times.some((t) => istHour(t) < 8) ? 1 : 0, 1],
  };

  res.json(
    ACHIEVEMENTS_LIST.map((a) => {
      const [current, target] = measures[a.id] || [0, 1];
      return { ...a, current: Math.min(current, target), target, unlocked: current >= target };
    })
  );
}

// ── Student Drives & Applications ─────────────────────────
export async function listDrivesForStudent(req, res) {
  try {
    await closeExpiredDrives();
    const drives = await prisma.drive.findMany({
      include: { companyRel: true },
      orderBy: { createdAt: 'desc' },
    });
    if (drives.length > 0) {
      const myApps = await prisma.application.findMany({
        where: { userId: req.user.id },
        select: { driveId: true, status: true },
      });
      const appMap = {};
      myApps.forEach(a => { appMap[a.driveId] = a.status; });

      return res.json(drives.map(d => ({
        id: d.id,
        companyId: d.companyId,
        company: d.companyRel?.name || d.company,
        abbr: d.companyRel?.logo || d.abbr,
        title: d.title,
        status: d.status,
        date: d.date,
        deadline: d.deadline,
        eligibility: d.eligibility,
        eligibleBranches: d.eligibleBranches || [],
        eligibleYears: d.eligibleYears || [],
        package: d.package,
        location: d.location,
        description: d.description,
        registered: d.registered,
        applied: !!appMap[d.id],
        applicationStatus: appMap[d.id] || null,
        rounds: d.rounds ? JSON.parse(d.rounds) : [],
      })));
    }
  } catch (e) {
    console.error('listDrivesForStudent error:', e);
  }
  res.json([]);
}

export async function getDrive(req, res) {
  try {
    await closeExpiredDrives();
    const { id } = req.params;
    const drive = await prisma.drive.findUnique({
      where: { id },
      include: {
        companyRel: true,
      },
    });

    if (!drive) {
      return res.status(404).json({ message: 'Placement drive not found' });
    }

    const app = await prisma.application.findUnique({
      where: { userId_driveId: { userId: req.user.id, driveId: id } },
    });

    const student = await prisma.student.findUnique({
      where: { userId: req.user.id },
    });

    res.json({
      id: drive.id,
      companyId: drive.companyId,
      company: drive.companyRel?.name || drive.company,
      companyLogo: drive.companyRel?.logo || drive.abbr || drive.company?.slice(0, 2).toUpperCase(),
      companyAbout: drive.companyRel?.about || drive.description,
      companyLocation: drive.companyRel?.location || drive.location,
      companyRole: drive.companyRel?.role || drive.title,
      title: drive.title,
      status: drive.status,
      date: drive.date,
      deadline: drive.deadline,
      eligibility: drive.eligibility,
      eligibleBranches: drive.eligibleBranches || [],
      eligibleYears: drive.eligibleYears || [],
      package: drive.package,
      location: drive.location,
      description: drive.description,
      rounds: (() => { try { return JSON.parse(drive.rounds || '[]'); } catch { return []; } })(),
      registered: drive.registered,
      applied: !!app,
      applicationStatus: app?.status || null,
      appliedAt: app?.appliedAt || null,
      studentReadiness: student?.readiness || 0,
      studentBranch: student?.branch || '',
    });
  } catch (e) {
    console.error('getDrive error:', e);
    res.status(500).json({ message: 'Failed to fetch drive details' });
  }
}

export async function applyToDrive(req, res) {
  const { driveId } = req.body;
  if (!driveId) return res.status(400).json({ message: 'Drive ID is required.' });

  try {
    await closeExpiredDrives();
    const drive = await prisma.drive.findUnique({
      where: { id: driveId },
      include: { companyRel: true },
    });
    if (!drive) return res.status(404).json({ message: 'Drive not found.' });

    if (drive.status === 'Completed' || drive.status === 'Closed') {
      return res.status(400).json({ message: 'Applications for this drive are closed.' });
    }

    if (drive.deadline && drive.deadline.trim()) {
      if (isDeadlinePassed(drive.deadline)) {
        await prisma.drive.update({ where: { id: driveId }, data: { status: 'Closed' } });
        return res.status(400).json({ message: 'The deadline for this placement drive has passed.' });
      }
    }

    const existing = await prisma.application.findUnique({
      where: { userId_driveId: { userId: req.user.id, driveId } },
    });
    if (existing) {
      return res.status(409).json({ message: 'You have already applied to this drive.' });
    }

    // Structured eligibility: an empty list means open to all.
    const branches = drive.eligibleBranches || [];
    const years = drive.eligibleYears || [];
    if (branches.length || years.length) {
      const profile = await prisma.student.findUnique({
        where: { userId: req.user.id },
        select: { branch: true, gradYear: true },
      });
      const myBranch = normalizeBranch(profile?.branch);
      const myYear = String(profile?.gradYear || '').trim();
      if (branches.length && !branches.includes(myBranch)) {
        return res.status(403).json({ message: `This drive is open to ${branches.join(', ')} students only.` });
      }
      if (years.length && !years.includes(myYear)) {
        return res.status(403).json({ message: `This drive is open to the ${years.join(', ')} batch only.` });
      }
    }

    const application = await prisma.application.create({
      data: { userId: req.user.id, driveId, status: 'Applied' },
    });

    // Increment registered count on drive
    await prisma.drive.update({
      where: { id: driveId },
      data: { registered: { increment: 1 } },
    });

    res.status(201).json({
      application,
      message: `Successfully applied to ${drive.companyRel?.name || drive.company}!`,
    });
  } catch (e) {
    console.error('applyToDrive error:', e);
    res.status(500).json({ message: 'Failed to apply for drive.' });
  }
}

export async function getMyApplications(req, res) {
  try {
    const applications = await prisma.application.findMany({
      where: { userId: req.user.id },
      include: {
        drive: {
          select: {
            id: true, company: true, title: true, date: true,
            deadline: true, package: true, location: true, status: true,
          },
        },
      },
      orderBy: { appliedAt: 'desc' },
    });
    res.json({ applications });
  } catch (e) {
    console.error('getMyApplications error:', e);
    res.json({ applications: [] });
  }
}

// ── Student Notifications ─────────────────────────────────
export async function getStudentNotifications(req, res) {
  try {
    const student = await prisma.student.findUnique({
      where: { userId: req.user.id },
      select: { branch: true, gradYear: true },
    });
    const branch = normalizeBranch(student?.branch);
    const year = String(student?.gradYear || '').trim();

    // Exact matching: a student with no branch or year only gets 'all' notices.
    // Older notices stored a bare branch ('CSE') or year ('2025') as the target.
    const matches = (target) => {
      const t = String(target || '').trim();
      if (t === 'all') return true;
      if (t.startsWith('branch:')) return !!branch && t.slice(7) === branch;
      if (t.startsWith('year:')) return !!year && t.slice(5) === year;
      if (/^\d{4}$/.test(t)) return !!year && t === year;
      return !!branch && normalizeBranch(t) === branch;
    };

    const recent = await prisma.notification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json({ notifications: recent.filter((n) => matches(n.target)).slice(0, 50) });
  } catch (e) {
    console.error('getStudentNotifications error:', e);
    res.json({ notifications: [] });
  }
}

// ── Activity: real counts for the dashboard chart, streak and coding rank ──
const IST_MS = 5.5 * 60 * 60 * 1000;
const istDay = (date) => new Date(new Date(date).getTime() + IST_MS).toISOString().slice(0, 10);

export async function getActivity(req, res) {
  const userId = req.user.id;
  const since = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000); // enough history for a long streak
  const [aptitude, submissions, interviews, solvedCounts, students] = await Promise.all([
    prisma.aptitudeResult.findMany({ where: { userId, date: { gte: since } }, select: { date: true } }),
    prisma.codingSubmission.findMany({ where: { userId, submittedAt: { gte: since } }, select: { submittedAt: true } }),
    prisma.interviewSession.findMany({ where: { userId, completedAt: { gte: since } }, select: { completedAt: true } }),
    prisma.solvedProblem.groupBy({ by: ['userId'], _count: { problemId: true } }),
    prisma.user.count({ where: { role: 'student' } }),
  ]);

  // Activities per IST day: tests taken, code submitted, interviews completed.
  const perDay = {};
  for (const d of [
    ...aptitude.map((a) => a.date),
    ...submissions.map((s) => s.submittedAt),
    ...interviews.map((i) => i.completedAt),
  ]) {
    const k = istDay(d);
    perDay[k] = (perDay[k] || 0) + 1;
  }

  const today = istDay(new Date());
  const dayKey = (offset) => istDay(new Date(`${today}T12:00:00+05:30`).getTime() - offset * 86400000);
  const weekly = Array.from({ length: 7 }, (_, i) => {
    const key = dayKey(6 - i);
    const label = new Date(`${key}T12:00:00+05:30`).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' });
    return { date: key, day: label, activities: perDay[key] || 0 };
  });

  // Streak: consecutive days with activity, ending today (or yesterday, if today has none yet).
  let streak = 0;
  for (let offset = perDay[today] ? 0 : 1; perDay[dayKey(offset)]; offset++) streak++;

  // Coding rank by problems solved; unranked until the first solve.
  const mine = solvedCounts.find((s) => s.userId === userId)?._count.problemId || 0;
  const rank = mine > 0 ? 1 + solvedCounts.filter((s) => s._count.problemId > mine).length : null;

  res.json({ weekly, streak, codingRank: rank, rankedOutOf: students });
}

// ── Profile ──
const profileFor = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, college: true, branch: true, gradYear: true, createdAt: true, role: true },
  });
  const student = await prisma.student.findUnique({ where: { userId }, select: { placed: true, package: true, status: true } });
  return { ...user, placed: !!student?.placed, package: student?.package || null };
};

export async function getProfile(req, res) {
  res.json(await profileFor(req.user.id));
}

// Students can edit their name, college, branch and batch. Email stays fixed (it is the login).
export async function updateProfile(req, res) {
  const { name, college, branch, gradYear } = req.body || {};
  const clean = (v) => (typeof v === 'string' ? v.trim() : '');
  const data = {};
  if (name !== undefined) {
    if (!clean(name) || clean(name).length > 80) return res.status(400).json({ message: 'Name must be 1–80 characters.' });
    data.name = clean(name);
  }
  if (college !== undefined) {
    if (clean(college).length > 120) return res.status(400).json({ message: 'College name is too long.' });
    data.college = clean(college);
  }
  if (branch !== undefined) data.branch = normalizeBranch(clean(branch));
  if (gradYear !== undefined) {
    const y = clean(String(gradYear));
    if (y && !/^\d{4}$/.test(y)) return res.status(400).json({ message: 'Batch must be a 4-digit year.' });
    data.gradYear = y;
  }
  await prisma.user.update({ where: { id: req.user.id }, data });
  // Keep the admin's student list in step.
  const studentData = {};
  if (data.name) studentData.name = data.name;
  if (data.branch) studentData.branch = data.branch;
  if (data.gradYear) studentData.gradYear = data.gradYear;
  if (Object.keys(studentData).length) {
    await prisma.student.updateMany({ where: { userId: req.user.id }, data: studentData });
  }
  res.json({ message: 'Profile saved.', profile: await profileFor(req.user.id) });
}

// Change password: signs out other sessions and returns a fresh token for this one.
export async function changeStudentPassword(req, res) {
  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== 'string' || !currentPassword || typeof newPassword !== 'string') {
    return res.status(400).json({ message: 'Current and new passwords are required.' });
  }
  const problem = passwordProblem(newPassword);
  if (problem) return res.status(400).json({ message: problem });
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
    return res.status(400).json({ message: 'Current password is incorrect.' });
  }
  const updated = await prisma.user.update({
    where: { id: req.user.id },
    data: { password: await bcrypt.hash(newPassword, 12), tokenVersion: { increment: 1 } },
  });
  const token = jwt.sign(
    { id: updated.id, email: updated.email, role: updated.role, name: updated.name, tv: updated.tokenVersion },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
  res.json({ message: 'Password changed.', token });
}
