import express from 'express';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { auth, adminOnly } from '../middleware/auth.js';
import { deliveryFeeFor, priceForRole, round2 } from '../utils/pricing.js';
import { badRequest, isEmail } from '../utils/validate.js';
import { adminNotification } from '../utils/notify.js';

const r = express.Router();
const STATUSES = ['pending','confirmed','processing','shipped','delivered','cancelled'];

// Create order. Login required (guest browse, login checkout).
// Prices, MOQ, stock, delivery and total are ALL calculated on the server.
r.post('/', auth, async (req, res, next) => {
  try {
    if (req.user.role === 'admin') return badRequest(res, 'Admin cannot place orders');
    const { items: lines, customer = {}, paymentMethod = 'cod' } = req.body || {};
    if (!Array.isArray(lines) || !lines.length) return badRequest(res, 'Cart is empty');
    if (!customer.name?.trim() || !customer.phone?.trim() || !customer.address?.trim() || !customer.emirate?.trim())
      return badRequest(res, 'Name, phone, address and emirate are required for UAE delivery');
    if (customer.email && !isEmail(customer.email)) return badRequest(res, 'Valid email is required');
    if (!['cod','online'].includes(paymentMethod)) return badRequest(res, 'Invalid payment method');

    const items = [];
    let subtotal = 0;
    const reserved = [];
    for (const line of lines) {
      const qty = Math.floor(Number(line.qty));
      if (!qty || qty < 1) return badRequest(res, 'Invalid quantity');
      const p = await Product.findById(line.product).catch(() => null);
      if (!p || !p.active) return badRequest(res, 'A product in your cart is not available');
      if (req.user.role === 'wholesaler' && qty < (p.moq || 1))
        return badRequest(res, `Minimum order for ${p.name} is ${p.moq} pieces (wholesale)`);
      if (qty > p.stock) return badRequest(res, `Only ${p.stock} left for ${p.name}`);
      const price = priceForRole(p, req.user.role);
      items.push({ product: p.id, name: p.name, image: p.images?.[0] || '', qty, price });
      subtotal += price * qty;
      reserved.push({ id: p.id, qty });
    }
    subtotal = round2(subtotal);
    const deliveryFee = deliveryFeeFor(subtotal);
    const total = round2(subtotal + deliveryFee);

    // Reserve stock atomically per product; roll back if any fails.
    const done = [];
    for (const { id, qty } of reserved) {
      const updated = await Product.findOneAndUpdate(
        { _id: id, stock: { $gte: qty } }, { $inc: { stock: -qty } }, { new: true });
      if (!updated) {
        for (const d of done) await Product.findByIdAndUpdate(d.id, { $inc: { stock: d.qty } });
        return badRequest(res, 'Stock changed, please review your cart');
      }
      done.push({ id, qty });
    }

    const order = await Order.create({
      orderNumber: 'DYRA-' + Date.now().toString(36).toUpperCase(),
      user: req.user.id,
      customerType: req.user.role,
      items, subtotal, deliveryFee, total,
      paymentMethod,
      paymentStatus: 'unpaid',
      customer: {
        name: customer.name.trim(), email: customer.email || '', phone: customer.phone.trim(),
        address: customer.address.trim(), emirate: customer.emirate.trim(), notes: customer.notes || '',
      },
    });

    const notification = adminNotification(order);
    order.adminNotified = true;
    await order.save();

    // Online gateway is connected last; COD orders are complete now.
    res.status(201).json({
      order,
      payment: paymentMethod === 'online'
        ? { status: 'gateway_pending', message: 'Online payment gateway is being connected. Your order is saved; the store will contact you to complete payment, or pay cash on delivery.' }
        : { status: 'cod', message: 'Pay cash on delivery.' },
      notification: { whatsappLink: notification.whatsappLink, emailLink: notification.emailLink },
    });
  } catch (e) { next(e); }
});

r.get('/my', auth, async (req, res, next) => {
  try { res.json(await Order.find({ user: req.user.id }).sort('-createdAt')); }
  catch (e) { next(e); }
});

r.get('/my/:id', auth, async (req, res, next) => {
  try {
    const o = await Order.findOne({ _id: req.params.id, user: req.user.id }).catch(() => null);
    if (!o) return res.status(404).json({ message: 'Order not found' });
    res.json(o);
  } catch (e) { next(e); }
});

// Admin
r.get('/', auth, adminOnly, async (req, res, next) => {
  try {
    const q = req.query.status ? { status: req.query.status } : {};
    res.json(await Order.find(q).populate('user', 'name email role company phone').sort('-createdAt'));
  } catch (e) { next(e); }
});

r.put('/:id/status', auth, adminOnly, async (req, res, next) => {
  try {
    const { status, paymentStatus } = req.body || {};
    if (status && !STATUSES.includes(status)) return badRequest(res, 'Invalid status');
    const before = await Order.findById(req.params.id).catch(() => null);
    if (!before) return res.status(404).json({ message: 'Order not found' });
    // Cancelling returns stock once.
    if (status === 'cancelled' && before.status !== 'cancelled') {
      for (const i of before.items) await Product.findByIdAndUpdate(i.product, { $inc: { stock: i.qty } });
    }
    const update = {};
    if (status) update.status = status;
    if (paymentStatus) update.paymentStatus = paymentStatus;
    if (status === 'delivered' && before.paymentMethod === 'cod' && !paymentStatus) update.paymentStatus = 'paid';
    res.json(await Order.findByIdAndUpdate(req.params.id, update, { new: true }));
  } catch (e) { next(e); }
});

export default r;
