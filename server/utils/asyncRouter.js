import { Router } from 'express';

// Express 4 does not catch rejected promises from async handlers: an error thrown
// in one crashes the process. This Router passes those errors to next() instead,
// so they reach the error handler in server.js.
const wrap = (fn) =>
  typeof fn === 'function' && fn.length < 4
    ? (req, res, next) => {
        try {
          const result = fn(req, res, next);
          if (result && typeof result.catch === 'function') result.catch(next);
        } catch (err) {
          next(err);
        }
      }
    : fn;

export function asyncRouter() {
  const router = Router();
  for (const method of ['get', 'post', 'put', 'patch', 'delete', 'use']) {
    const original = router[method].bind(router);
    router[method] = (...args) => original(...args.map(wrap));
  }
  return router;
}
