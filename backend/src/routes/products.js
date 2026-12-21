import express from 'express';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import { auth, adminOnly, optionalAuth } from '../middleware/auth.js';
import { shapeProduct } from '../utils/pricing.js';
import { validateProductInput, pickProductFields, badRequest } from '../utils/validate.js';

const r = express.Router();

// Public list: guest browse. ?search=&category=&featured=1&sort=priceAsc|priceDesc|newest
r.get('/', optionalAuth, async (req, res, next) => {
  try {
    const q = { active: true };
    if (req.query.category && req.query.category !== 'All') q.category = req.query.category;
    if (req.query.featured) q.featured = true;
    if (req.query.search) q.name = { $regex: String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    const sort = { priceAsc: { retailPrice: 1 }, priceDesc: { retailPrice: -1 }, newest: { createdAt: -1 } }[req.query.sort] || { featured: -1, createdAt: -1 };
    const list = await Product.find(q).sort(sort);
    res.json(list.map(p => shapeProduct(p, req.user?.role)));
  } catch (e) { next(e); }
});

r.get('/categories', async (req, res, next) => {
  try {
    const cats = await Category.find({ active: true }).sort({ sortOrder: 1, name: 1 });
    if (cats.length) return res.json(cats);
    const names = await Product.distinct('category', { active: true });
    res.json(names.sort().map(name => ({ name })));
  } catch (e) { next(e); }
});

// Admin list includes inactive + wholesale fields
r.get('/admin/all', auth, adminOnly, async (req, res, next) => {
  try { res.json(await Product.find().sort('-createdAt')); } catch (e) { next(e); }
});

r.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const p = await Product.findById(req.params.id).catch(() => null);
    if (!p || !p.active) return res.status(404).json({ message: 'Product not found' });
    res.json(shapeProduct(p, req.user?.role));
  } catch (e) { next(e); }
});

r.post('/', auth, adminOnly, async (req, res, next) => {
  try {
    const err = validateProductInput(req.body || {});
    if (err) return badRequest(res, err);
    res.status(201).json(await Product.create(pickProductFields(req.body)));
  } catch (e) { next(e); }
});

r.put('/:id', auth, adminOnly, async (req, res, next) => {
  try {
    const err = validateProductInput(req.body || {});
    if (err) return badRequest(res, err);
    const p = await Product.findByIdAndUpdate(req.params.id, pickProductFields(req.body), { new: true, runValidators: true });
    if (!p) return res.status(404).json({ message: 'Product not found' });
    res.json(p);
  } catch (e) { next(e); }
});

r.delete('/:id', auth, adminOnly, async (req, res, next) => {
  try {
    await Product.findByIdAndUpdate(req.params.id, { active: false });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default r;
