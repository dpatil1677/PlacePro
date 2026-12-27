import rateLimit from 'express-rate-limit';
import { asyncRouter } from '../utils/asyncRouter.js';
import { protect } from '../middleware/authMiddleware.js';
import {
  getDashboard,
  listAptitudeTests, getAptitudeTest, submitAptitudeTest, getAptitudeResults,
  listCodingProblems, getCodingProblem, runCode, submitCode,
  listInterviewTopics, getInterviewQuestions, submitInterview, listInterviewSessions,
  getResume, updateResume, exportResume,
  listCompanies, getCompany,
  getProgress, getAchievements,
  listDrivesForStudent, getDrive, applyToDrive, getMyApplications,
  getStudentNotifications,
  getActivity,
  getProfile, updateProfile, changeStudentPassword,
} from '../controllers/studentController.js';

const router = asyncRouter();

// All student routes require authentication
router.use(protect);

// Code runs in Judge0, never on this server (utils/judge.js). Each sandbox run costs
// money or capacity, so limit runs per student, not per IP.
const perStudent = (limit, windowMinutes, message) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    keyGenerator: (req) => `user:${req.user.id}`,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message },
  });
const runLimiter = perStudent(30, 10, 'Too many runs. Please wait a few minutes and try again.');
const submitLimiter = perStudent(15, 10, 'Too many submissions. Please wait a few minutes and try again.');

// Dashboard
router.get('/dashboard', getDashboard);

// Aptitude
router.get('/aptitude/tests', listAptitudeTests);
router.get('/aptitude/tests/:id', getAptitudeTest);
router.post('/aptitude/tests/:id/submit', submitAptitudeTest);
router.get('/aptitude/results', getAptitudeResults);

// Coding
router.get('/coding/problems', listCodingProblems);
router.get('/coding/problems/:id', getCodingProblem);
router.post('/coding/problems/:id/run', runLimiter, runCode);
router.post('/coding/problems/:id/submit', submitLimiter, submitCode);

// Interview
router.get('/interview/topics', listInterviewTopics);
router.get('/interview/topics/:id/questions', getInterviewQuestions);
router.post('/interview/submit', submitInterview);
router.get('/interview/sessions', listInterviewSessions);

// Resume
router.get('/resume', getResume);
router.put('/resume', updateResume);
router.post('/resume/export', exportResume);

// Companies
router.get('/companies', listCompanies);
router.get('/companies/:id', getCompany);

// Drives (student-facing)
router.get('/drives', listDrivesForStudent);
router.get('/drives/:id', getDrive);
router.post('/drives/apply', applyToDrive);
router.get('/drives/applications', getMyApplications);

// Progress
router.get('/progress', getProgress);
router.get('/achievements', getAchievements);

// Profile
const passwordLimiter = perStudent(10, 15, 'Too many password attempts. Please wait and try again.');
router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.put('/profile/password', passwordLimiter, changeStudentPassword);

// Activity (dashboard chart, streak, coding rank)
router.get('/activity', getActivity);

// Notifications
router.get('/notifications', getStudentNotifications);

export default router;
