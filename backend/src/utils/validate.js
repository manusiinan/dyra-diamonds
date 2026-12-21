export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || ''));

export const badRequest = (res, message) => res.status(400).json({ message });

export function validateProductInput(body) {
  if (!body.name?.trim()) return 'Product name is required';
  if (!body.category?.trim()) return 'Category is required';
  if (!(Number(body.retailPrice) >= 0)) return 'Retail price must be 0 or more';
  if (!(Number(body.wholesalePrice) >= 0)) return 'Wholesale price must be 0 or more';
  if (Number(body.wholesalePrice) > Number(body.retailPrice) && Number(body.retailPrice) > 0)
    return 'Wholesale price should not be higher than retail price';
  if (body.moq !== undefined && !(Number(body.moq) >= 1)) return 'MOQ must be at least 1';
  if (body.stock !== undefined && !(Number(body.stock) >= 0)) return 'Stock cannot be negative';
  return null;
}

export const pickProductFields = (body) => ({
  name: String(body.name).trim(),
  category: String(body.category).trim(),
  collection: String(body.collection || '').trim(),
  description: String(body.description || ''),
  images: Array.isArray(body.images)
    ? body.images.filter(Boolean).map(String)
    : String(body.images || '').split('\n').map((s) => s.trim()).filter(Boolean),
  retailPrice: Number(body.retailPrice),
  wholesalePrice: Number(body.wholesalePrice),
  moq: Math.max(1, Number(body.moq) || 1),
  stock: Math.max(0, Number(body.stock) || 0),
  featured: Boolean(body.featured),
  active: body.active === undefined ? true : Boolean(body.active),
});
