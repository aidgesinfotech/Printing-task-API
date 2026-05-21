const razorpayService = require('./razorpayService');

/**
 * Wallet-only: skip Razorpay entirely.
 * Mixed / online: require and verify Razorpay payment ids.
 */
async function verifyRazorpayGatewayPayment(
  split,
  { razorpayOrderId, razorpayPaymentId, razorpaySignature }
) {
  const gatewayAmount = Number(split?.gatewayAmount) || 0;
  const walletAmount = Number(split?.walletAmount) || 0;

  if (gatewayAmount <= 0) {
    if (walletAmount <= 0) {
      throw new Error('Invalid payment amount');
    }
    return;
  }

  const orderId = String(razorpayOrderId || '').trim();
  const paymentId = String(razorpayPaymentId || '').trim();
  const signature = String(razorpaySignature || '').trim();

  if (!orderId || !paymentId) {
    throw new Error('Online payment required for remaining amount');
  }

  const isValid = await razorpayService.verifyPayment(paymentId, orderId, signature);
  if (!isValid) {
    throw new Error('Invalid payment signature');
  }
}

module.exports = {
  verifyRazorpayGatewayPayment
};
