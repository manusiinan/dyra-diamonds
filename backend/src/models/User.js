import mongoose from 'mongoose';
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['customer','wholesaler','admin'], default: 'customer' },
  company: { type: String, trim: true, default: '' },
  phone: { type: String, trim: true, default: '' },
  address: { type: String, trim: true, default: '' },
  emirate: { type: String, trim: true, default: '' },
  wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
  active: { type: Boolean, default: true },
}, { timestamps: true });
export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, company: u.company, phone: u.phone, address: u.address, emirate: u.emirate, wishlist: (u.wishlist||[]).map(String), active: u.active });
export default mongoose.model('User', userSchema);
