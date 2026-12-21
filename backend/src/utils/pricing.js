// Single source of truth for money rules. The app only displays these;
// the server always recalculates before saving an order.
export const DELIVERY_FEE_AED = 30;
export const FREE_DELIVERY_ABOVE_AED = 1000;

export const deliveryFeeFor = (subtotal) =>
  subtotal >= FREE_DELIVERY_ABOVE_AED ? 0 : DELIVERY_FEE_AED;

export const priceForRole = (product, role) =>
  role === 'wholesaler' ? product.wholesalePrice : product.retailPrice;

// Wholesale price + MOQ are trade-only. Public and customer responses
// must never contain them.
export const shapeProduct = (product, role) => {
  const o = typeof product.toObject === 'function' ? product.toObject() : { ...product };
  if (role !== 'wholesaler' && role !== 'admin') {
    delete o.wholesalePrice;
    delete o.moq;
  }
  return o;
};

export const round2 = (n) => Math.round(Number(n) * 100) / 100;
