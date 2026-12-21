import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User, { publicUser } from '../models/User.js';
import { auth } from '../middleware/auth.js';
import { isEmail, badRequest } from '../utils/validate.js';

const r = express.Router();
const sign = (u) => jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '30d' });

// Public registration is customer-only. Wholesaler accounts are created
// by admin (see /api/admin/wholesalers); any role sent here is ignored.
r.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body || {};
    if (!name?.trim()) return badRequest(res, 'Name is required');
    if (!isEmail(email)) return badRequest(res, 'Valid email is required');
    if (!password || password.length < 6) return badRequest(res, 'Password must be at least 6 characters');
    if (await User.findOne({ email: email.toLowerCase() })) return badRequest(res, 'Email already registered, please login');
    const user = await User.create({
      name: name.trim(), email: email.toLowerCase(), phone: phone || '',
      password: await bcrypt.hash(password, 10), role: 'customer',
    });
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  } catch (e) { next(e); }
});

r.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!isEmail(email) || !password) return badRequest(res, 'Email and password are required');
    const u = await User.findOne({ email: email.toLowerCase() });
    if (!u || !u.active || !(await bcrypt.compare(password, u.password)))
      return res.status(401).json({ message: 'Invalid login' });
    res.json({ token: sign(u), user: publicUser(u) });
  } catch (e) { next(e); }
});

r.get('/me', auth, async (req, res, next) => {
  try {
    const u = await User.findById(req.user.id);
    if (!u || !u.active) return res.status(401).json({ message: 'Login required' });
    res.json(publicUser(u));
  } catch (e) { next(e); }
});

r.put('/profile', auth, async (req, res, next) => {
  try {
    const { name, phone, address, emirate, company } = req.body || {};
    const u = await User.findByIdAndUpdate(req.user.id,
      { name, phone, address, emirate, company }, { new: true, runValidators: true });
    res.json(publicUser(u));
  } catch (e) { next(e); }
});

r.put('/password', auth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!newPassword || newPassword.length < 6) return badRequest(res, 'New password must be at least 6 characters');
    const u = await User.findById(req.user.id);
    if (!(await bcrypt.compare(currentPassword || '', u.password)))
      return res.status(401).json({ message: 'Current password is wrong' });
    u.password = await bcrypt.hash(newPassword, 10);
    await u.save();
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Wishlist (server copy; app also keeps a local copy for guests)
r.get('/wishlist', auth, async (req, res, next) => {
  try { const u = await User.findById(req.user.id); res.json((u.wishlist || []).map(String)); }
  catch (e) { next(e); }
});
r.post('/wishlist/:productId', auth, async (req, res, next) => {
  try {
    const u = await User.findByIdAndUpdate(req.user.id,
      { $addToSet: { wishlist: req.params.productId } }, { new: true });
    res.json((u.wishlist || []).map(String));
  } catch (e) { next(e); }
});
r.delete('/wishlist/:productId', auth, async (req, res, next) => {
  try {
    const u = await User.findByIdAndUpdate(req.user.id,
      { $pull: { wishlist: req.params.productId } }, { new: true });
    res.json((u.wishlist || []).map(String));
  } catch (e) { next(e); }
});

export default r;
