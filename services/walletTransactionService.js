const db = require('../config/db');

/**
 * Record a wallet ledger entry with credit/debit + short reason.
 */
async function insertWalletTransaction(executor, data) {
  const conn = executor || db;
  const {
    customerId,
    amount,
    entryType = 'credit',
    transactionType = 'deposit',
    reason,
    referenceLabel = null,
    orderId = null,
    status = 'completed',
    razorpayOrderId = null,
    razorpayPaymentId = null,
    razorpaySignature = null,
    notes = null
  } = data;

  const fullReason = reason || (transactionType === 'refund' ? 'Order refund' : 'Wallet transaction');

  try {
    const [result] = await conn.execute(
      `INSERT INTO customer_wallet_deposits
       (customer_id, order_id, transaction_type, entry_type, reason, reference_label,
        amount, razorpay_order_id, razorpay_payment_id, razorpay_signature, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        customerId,
        orderId,
        transactionType,
        entryType,
        fullReason,
        referenceLabel,
        amount,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
        status,
        notes
      ]
    );
    return result.insertId;
  } catch (err) {
    if (err.code !== 'ER_BAD_FIELD_ERROR') throw err;

    const [result] = await conn.execute(
      `INSERT INTO customer_wallet_deposits
       (customer_id, amount, razorpay_order_id, razorpay_payment_id, razorpay_signature, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        customerId,
        amount,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
        status,
        notes || fullReason
      ]
    );
    return result.insertId;
  }
}

function mapTransactionRow(row) {
  if (!row) return row;

  const transactionType = row.transaction_type || 'deposit';
  const entryType =
    row.entry_type ||
    (transactionType === 'order_payment' ? 'debit' : 'credit');

  const referenceLabel = row.reference_label || row.order_number || null;
  const productHint = row.product_title
    ? String(row.product_title).slice(0, 48)
    : null;

  let reason = row.reason;
  if (!reason && row.notes) {
    reason = String(row.notes).slice(0, 200);
  }

  let displayType = 'Transaction';
  let displayTitle = entryType === 'debit' ? 'Money deducted' : 'Money added';
  let description = '';
  let icon = entryType === 'debit' ? 'debit' : 'credit';

  if (transactionType === 'deposit') {
    displayType = 'Wallet top-up';
    displayTitle = 'Added to wallet';
    icon = 'topup';
    if (row.status === 'pending') {
      description = 'Payment initiated — completing via Razorpay';
    } else if (row.status === 'failed') {
      description = 'Top-up failed — amount not added';
    } else {
      description = row.razorpay_payment_id
        ? 'Credited via Razorpay / UPI'
        : 'Amount added to your wallet';
    }
    if (!reason) reason = 'Wallet top-up';
  } else if (transactionType === 'refund') {
    displayType = 'Order refund';
    displayTitle = 'Refund received';
    icon = 'refund';
    description = referenceLabel
      ? `Cancelled order refund · ${referenceLabel}`
      : 'Refund for cancelled order';
    if (productHint) description += ` · ${productHint}`;
    if (!reason) {
      reason = referenceLabel
        ? `Refund for order ${referenceLabel}`
        : 'Order cancel refund';
    }
  } else if (transactionType === 'order_payment') {
    displayType = 'Order payment';
    displayTitle = 'Paid from wallet';
    icon = 'order';
    description = referenceLabel
      ? `Order placed · ${referenceLabel}`
      : 'Amount used for order';
    if (productHint) description += ` · ${productHint}`;
    if (!reason) {
      reason = referenceLabel
        ? `Paid for order ${referenceLabel}`
        : 'Order payment from wallet';
    }
  } else if (transactionType === 'adjustment') {
    displayType = 'Adjustment';
    displayTitle = entryType === 'debit' ? 'Balance adjusted (debit)' : 'Balance adjusted (credit)';
    icon = 'adjustment';
    description = 'Manual balance update by admin';
    if (!reason) reason = 'Wallet adjustment';
  } else {
    description = reason || 'Wallet ledger entry';
    if (!reason) reason = 'Wallet transaction';
  }

  return {
    ...row,
    amount: parseFloat(row.amount) || 0,
    entry_type: entryType,
    transaction_type: transactionType,
    reason,
    reference_label: referenceLabel,
    product_title: productHint || row.product_title,
    display_title: displayTitle,
    display_type: displayType,
    description,
    icon,
    payment_method: row.razorpay_payment_id ? 'Razorpay' : transactionType === 'deposit' ? 'Online' : 'Wallet'
  };
}

function buildWalletSummary(transactions) {
  const list = transactions || [];
  let totalCredit = 0;
  let totalDebit = 0;
  let creditCount = 0;
  let debitCount = 0;

  for (const tx of list) {
    if (tx.status !== 'completed') continue;
    const amt = parseFloat(tx.amount) || 0;
    if (tx.entry_type === 'debit') {
      totalDebit += amt;
      debitCount += 1;
    } else {
      totalCredit += amt;
      creditCount += 1;
    }
  }

  return {
    totalCredit: Math.round(totalCredit * 100) / 100,
    totalDebit: Math.round(totalDebit * 100) / 100,
    creditCount,
    debitCount,
    transactionCount: list.length
  };
}

module.exports = {
  insertWalletTransaction,
  mapTransactionRow,
  buildWalletSummary
};
