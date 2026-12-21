import express from 'express';
import bcrypt from 'bcryptjs';
import User, { publicUser } from '../models/User.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { auth, adminOnly } from '../middleware/auth.js';
import { isEmail, badRequest } from '../utils/validate.js';

const r = express.Router();
r.use(auth, adminOnly);

r.get('/dashboard', async (req, res, next) => {
  try {
    const [products, wholesalers, customers, orders, revenue] = await Promise.all([
      Product.countDocuments({ active: true }),
      User.countDocuments({ role: 'wholesaler', active: true }),
      User.countDocuments({ role: 'customer' }),
      Order.countDocuments(),
      Order.aggregate([{ $match: { status: { $ne: 'cancelled' } } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
    ]);
    const pending = await Order.countDocuments({ status: 'pending' });
    const recentOrders = await Order.find().sort('-createdAt').limit(5)
      .populate('user', 'name email role');
    res.json({ products, wholesalers, customers, orders, pending,
      revenue: revenue[0]?.total || 0, recentOrders });
  } catch (e) { next(e); }
});

// Wholesalers: admin-created only
r.post('/wholesalers', async (req, res, next) => {
  try {
    const { name, email, password, company, phone } = req.body || {};
    if (!name?.trim()) return badRequest(res, 'Name is required');
    if (!isEmail(email)) return badRequest(res, 'Valid email is required');
    if (!password || password.length < 6) return badRequest(res, 'Temporary password must be at least 6 characters');
    if (await User.findOne({ email: email.toLowerCase() })) return badRequest(res, 'Email already exists');
    const u = await User.create({
      name: name.trim(), email: email.toLowerCase(), company: company || '', phone: phone || '',
      password: await bcrypt.hash(password, 10), role: 'wholesaler',
    });
    res.status(201).json(publicUser(u));
  } catch (e) { next(e); }
});
r.get('/wholesalers', async (req, res, next) => {
  try {
    const list = await User.find({ role: 'wholesaler' }).sort('-createdAt');
    res.json(list.map(publicUser));
  } catch (e) { next(e); }
});
r.put('/wholesalers/:id', async (req, res, next) => {
  try {
    const { name, company, phone, active, password } = req.body || {};
    const update = { name, company, phone };
    if (active !== undefined) update.active = Boolean(active);
    if (password) {
      if (password.length < 6) return badRequest(res, 'Password must be at least 6 characters');
      update.password = await bcrypt.hash(password, 10);
    }
    const u = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'wholesaler' }, update, { new: true });
    if (!u) return res.status(404).json({ message: 'Wholesaler not found' });
    res.json(publicUser(u));
  } catch (e) { next(e); }
});
r.get('/customers', async (req, res, next) => {
  try {
    const list = await User.find({ role: 'customer' }).sort('-createdAt').limit(200);
    res.json(list.map(publicUser));
  } catch (e) { next(e); }
});

export default r;
