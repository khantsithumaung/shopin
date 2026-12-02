export const STEPS = [
  { key: "placed", label: "Order placed", note: "We've received your order." },
  { key: "packed", label: "Packed", note: "Your items are packed and ready to go." },
  { key: "shipped", label: "Shipped", note: "Your order has left our warehouse." },
  { key: "out", label: "Out for delivery", note: "The courier is on the way to you." },
  { key: "delivered", label: "Delivered", note: "Your order has arrived." },
];

export const stepIndex = (key) => Math.max(0, STEPS.findIndex((s) => s.key === key));
export const stepLabel = (key) => STEPS[stepIndex(key)].label;
