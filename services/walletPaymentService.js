const db = require('../config/db');
const { insertWalletTransaction } = require('./walletTransactionService');

function roundMoney(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

async function getCustomerWalletBalance(customerId, executor) {
  const conn = executor || db;
  const [rows] = await conn.execute(
    'SELECT wallet_balance FROM customers WHERE id = ? FOR UPDATE',
    [customerId]
  );
  if (!rows.length) {
    throw new Error('Customer not found');
  }
  return roundMoney(rows[0].wallet_balance);
}

/**
 * Validate and compute wallet vs gateway split.
 * @param {{ customerId: number, totalAmount: number, walletAmountRequested?: number }} params
 */
async function resolvePaymentSplit(params, executor) {
  const customerId = Number(params.customerId);
  const totalAmount = roundMoney(params.totalAmount);
  let walletAmountRequested =
    params.walletAmountRequested !== undefined && params.walletAmountRequested !== null
      ? roundMoney(params.walletAmountRequested)
      : null;

  if (!customerId || totalAmount <= 0) {
    throw new Error('Invalid payment amount');
  }

  const balance = await getCustomerWalletBalance(customerId, executor);

  if (walletAmountRequested === null) {
    // Full wallet if balance covers total, else use all wallet available
    if (balance >= totalAmount) {
      walletAmountRequested = totalAmount;
    } else if (balance > 0) {
      walletAmountRequested = balance;
    } else {
      walletAmountRequested = 0;
    }
  }

  if (walletAmountRequested < 0) {
    throw new Error('Wallet amount cannot be negative');
  }
  if (walletAmountRequested > totalAmount) {
    throw new Error('Wallet amount cannot exceed order total');
  }
  if (walletAmountRequested > balance) {
    throw new Error(`Insufficient wallet balance. Available: ₹${balance}`);
  }

  const walletAmount = walletAmountRequested;
  const gatewayAmount = roundMoney(totalAmount - walletAmount);

  let paymentMethod = 'razorpay';
  if (walletAmount > 0 && gatewayAmount > 0) {
    paymentMethod = 'mixed';
  } else if (walletAmount > 0 && gatewayAmount <= 0) {
    paymentMethod = 'wallet';
  }

  return {
    totalAmount,
    walletAmount,
    gatewayAmount,
    paymentMethod,
    walletBalance: balance
  };
}

/**
 * Same as resolvePaymentSplit but respects UI intent so wallet-only flows never
 * leave a phantom gateway slice (avoids Razorpay verify on pure wallet).
 * @param {{ customerId: number, totalAmount: number, walletAmountRequested?: number|null, clientPaymentMethod?: string }} params
 */
async function resolvePaymentSplitWithIntent(params, executor) {
  const t = roundMoney(params.totalAmount);
  const mode = String(params.clientPaymentMethod || '').toLowerCase();

  let requested = params.walletAmountRequested;
  if (mode === 'wallet') {
    requested = t;
  } else if (mode === 'gateway' || mode === 'razorpay') {
    requested = 0;
  }

  const split = await resolvePaymentSplit(
    {
      customerId: params.customerId,
      totalAmount: t,
      walletAmountRequested:
        requested !== undefined && requested !== null ? roundMoney(requested) : undefined
    },
    executor
  );

  // Absorb sub-paisa gateway remainder when balance can cover the full total from wallet
  if (
    split.gatewayAmount > 0 &&
    split.gatewayAmount < 0.02 &&
    roundMoney(split.walletBalance) >= t - 1e-9
  ) {
    return {
      ...split,
      walletAmount: t,
      gatewayAmount: 0,
      paymentMethod: 'wallet'
    };
  }

  return split;
}

async function debitWalletForPayment(executor, {
  customerId,
  amount,
  referenceLabel,
  orderId = null,
  reason,
  notes
}) {
  const amt = roundMoney(amount);
  if (amt <= 0) return { debited: false, amount: 0 };

  const balance = await getCustomerWalletBalance(customerId, executor);
  if (balance < amt) {
    throw new Error(`Insufficient wallet balance. Available: ₹${balance}`);
  }

  await executor.execute(
    'UPDATE customers SET wallet_balance = wallet_balance - ? WHERE id = ?',
    [amt, customerId]
  );

  await insertWalletTransaction(executor, {
    customerId,
    amount: amt,
    entryType: 'debit',
    transactionType: 'order_payment',
    reason: reason || 'Payment from wallet',
    referenceLabel,
    orderId,
    status: 'completed',
    notes: notes || `Wallet debit ₹${amt}`
  });

  return { debited: true, amount: amt };
}

function getPaymentStatusFromSplit(walletAmount, gatewayAmount, hasRazorpay) {
  if (gatewayAmount > 0 && !hasRazorpay) {
    return null; // needs gateway
  }
  return 'paid';
}

module.exports = {
  roundMoney,
  getCustomerWalletBalance,
  resolvePaymentSplit,
  resolvePaymentSplitWithIntent,
  debitWalletForPayment,
  getPaymentStatusFromSplit
};
