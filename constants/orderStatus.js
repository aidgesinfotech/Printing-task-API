/**
 * Order lifecycle (printing flow)
 * 1 Pending Payment → 2 Order Created → … → 10 Delivered
 * 11 Cancel Request → 12 Cancellation Review → 13 Refunded
 */
const OrderStatus = {
  PENDING_PAYMENT: 1,
  ORDER_CREATED: 2,
  UNDER_REVIEW: 3,
  ACCEPTED: 4,
  PROCESSING: 5,
  READY_TO_SHIP: 6,
  SHIPMENT_CREATED: 7,
  SHIPPED: 8,
  OUT_FOR_DELIVERY: 9,
  DELIVERED: 10,
  CANCEL_REQUEST: 11,
  CANCELLATION_REVIEW: 12,
  REFUNDED: 13
};

const OrderStatusLabels = {
  [OrderStatus.PENDING_PAYMENT]: 'Pending Payment',
  [OrderStatus.ORDER_CREATED]: 'Order Created',
  [OrderStatus.UNDER_REVIEW]: 'Under Review',
  [OrderStatus.ACCEPTED]: 'Accepted',
  [OrderStatus.PROCESSING]: 'Processing',
  [OrderStatus.READY_TO_SHIP]: 'Ready To Ship',
  [OrderStatus.SHIPMENT_CREATED]: 'Shipment Created',
  [OrderStatus.SHIPPED]: 'Shipped',
  [OrderStatus.OUT_FOR_DELIVERY]: 'Out For Delivery',
  [OrderStatus.DELIVERED]: 'Delivered',
  [OrderStatus.CANCEL_REQUEST]: 'Cancel Request',
  [OrderStatus.CANCELLATION_REVIEW]: 'Cancellation Review',
  [OrderStatus.REFUNDED]: 'Refunded'
};

/** Admin may only move to the next step in the main chain (or cancel-review steps). */
const ADMIN_STATUS_TRANSITIONS = {
  [OrderStatus.PENDING_PAYMENT]: [OrderStatus.ORDER_CREATED],
  [OrderStatus.ORDER_CREATED]: [OrderStatus.UNDER_REVIEW],
  [OrderStatus.UNDER_REVIEW]: [OrderStatus.ACCEPTED],
  [OrderStatus.ACCEPTED]: [OrderStatus.PROCESSING],
  [OrderStatus.PROCESSING]: [OrderStatus.READY_TO_SHIP],
  [OrderStatus.READY_TO_SHIP]: [OrderStatus.SHIPMENT_CREATED],
  [OrderStatus.SHIPMENT_CREATED]: [OrderStatus.SHIPPED],
  [OrderStatus.SHIPPED]: [OrderStatus.OUT_FOR_DELIVERY],
  [OrderStatus.OUT_FOR_DELIVERY]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCEL_REQUEST]: [OrderStatus.CANCELLATION_REVIEW],
  [OrderStatus.CANCELLATION_REVIEW]: [OrderStatus.REFUNDED],
  [OrderStatus.REFUNDED]: []
};

const CANCELLABLE_BY_CUSTOMER = [
  OrderStatus.ORDER_CREATED,
  OrderStatus.UNDER_REVIEW,
  OrderStatus.ACCEPTED,
  OrderStatus.PROCESSING,
  OrderStatus.READY_TO_SHIP
];

const CANCEL_PENDING_STATUSES = [
  OrderStatus.CANCEL_REQUEST,
  OrderStatus.CANCELLATION_REVIEW
];

function getNextStatus(current) {
  const allowed = ADMIN_STATUS_TRANSITIONS[Number(current)] || [];
  return allowed.length === 1 ? allowed[0] : null;
}

function getStatusLabel(status) {
  return OrderStatusLabels[Number(status)] || `Status ${status}`;
}

module.exports = {
  OrderStatus,
  OrderStatusLabels,
  ADMIN_STATUS_TRANSITIONS,
  CANCELLABLE_BY_CUSTOMER,
  CANCEL_PENDING_STATUSES,
  getNextStatus,
  getStatusLabel
};
