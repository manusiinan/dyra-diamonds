import jwt from 'jsonwebtoken';
const verify = (req) => jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET);
export const auth = (req, res, next) => {
  try { req.user = verify(req); next(); }
  catch { res.status(401).json({ message: 'Login required' }); }
};
export const optionalAuth = (req, res, next) => {
  try { req.user = verify(req); } catch { req.user = null; }
  next();
};
export const adminOnly = (req, res, next) =>
  req.user?.role === 'admin' ? next() : res.status(403).json({ message: 'Admin only' });
