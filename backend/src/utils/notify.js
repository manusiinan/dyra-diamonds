// Admin order notification placeholder.
// Real email (SMTP) / WhatsApp Business API is connected at launch.
// For now the order response carries a ready WhatsApp link + mailto link,
// and the server logs the notification so nothing is silently lost.
export function adminNotification(order) {
  const lines = [
    `New Dyra Diamonds order ${order.orderNumber}`,
    `${order.customer.name} (${order.customerType}) - ${order.customer.phone}`,
    ...order.items.map(i => `${i.qty} x ${i.name} - AED ${i.price * i.qty}`),
    `Delivery: AED ${order.deliveryFee}`,
    `Total: AED ${order.total} (${order.paymentMethod.toUpperCase()})`,
    `${order.customer.address}, ${order.customer.emirate}`,
  ];
  const text = lines.join('\n');
  const wa = process.env.ADMIN_WHATSAPP
    ? `https://wa.me/${process.env.ADMIN_WHATSAPP.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
    : null;
  const mail = process.env.ADMIN_EMAIL
    ? `mailto:${process.env.ADMIN_EMAIL}?subject=${encodeURIComponent('New order ' + order.orderNumber)}&body=${encodeURIComponent(text)}`
    : null;
  console.log('[admin-notification]\n' + text);
  return { whatsappLink: wa, emailLink: mail, text };
}
