import type { components, SellerOrderRequest } from '@telecart/api-client';
import { sellerRequest } from '../api';

/**
 * PROMPT-017 seller after-sales operations (contract operationIds in comments). Every mutation sends
 * the order version as expectedVersion and an Idempotency-Key; the server re-checks state, ownership,
 * the payment gate and the seller's standing, and answers with the whole order.
 */
type S = components['schemas'];
export type CancellationRequest = S['CancellationRequest'];
export type ReturnRequest = S['ReturnRequest'];
export type Refund = S['Refund'];
export type InspectionItem = S['InspectionItem'];
export type ReturnAction = NonNullable<ReturnRequest['allowedActions']>[number];
export type RefundAction = NonNullable<Refund['allowedActions']>[number];
export type CashAdjustmentKind = S['CashAdjustmentRequest']['kind'];
export type RefundMethod = S['RefundCompletion']['method'];

const enc = encodeURIComponent;
const store = (storeId: string) => `/seller/stores/${enc(storeId)}`;
const post = (path: string, body: unknown, key: string) =>
  sellerRequest<SellerOrderRequest>('POST', path, body, key);

export const aftersales = {
  /** approveCancellationRequest */
  approveCancellation: (storeId: string, requestId: string, body: S['OrderActionRequest'], key: string) =>
    post(`${store(storeId)}/cancellation-requests/${enc(requestId)}/approval`, body, key),
  /** declineCancellationRequest */
  declineCancellation: (storeId: string, requestId: string, body: S['OrderNoteRequest'], key: string) =>
    post(`${store(storeId)}/cancellation-requests/${enc(requestId)}/decline`, body, key),
  /** decideReturnRequest */
  decideReturn: (storeId: string, returnId: string, body: S['ReturnDecisionRequest'], key: string) =>
    post(`${store(storeId)}/return-requests/${enc(returnId)}/decision`, body, key),
  /** recordReturnReceipt */
  recordReceipt: (storeId: string, returnId: string, body: S['ReturnReceiptRequest'], key: string) =>
    post(`${store(storeId)}/return-requests/${enc(returnId)}/receipt`, body, key),
  /** recordReturnInspection */
  recordInspection: (storeId: string, returnId: string, body: S['ReturnInspection'], key: string) =>
    post(`${store(storeId)}/return-requests/${enc(returnId)}/inspection`, body, key),
  /** resolveReturnRequest */
  resolveReturn: (storeId: string, returnId: string, body: S['ReturnResolution'], key: string) =>
    post(`${store(storeId)}/return-requests/${enc(returnId)}/resolution`, body, key),
  /** recordUndeliveredInspection */
  undeliveredInspection: (storeId: string, orderId: string, body: S['ReturnInspection'], key: string) =>
    post(`${store(storeId)}/orders/${enc(orderId)}/undelivered-goods-inspection`, body, key),
  /** cancelForMissingStock */
  missingStock: (storeId: string, orderId: string, body: S['MissingStockCancellation'], key: string) =>
    post(`${store(storeId)}/orders/${enc(orderId)}/missing-stock-cancellation`, body, key),
  /** recordCashAdjustment */
  cashAdjustment: (storeId: string, orderId: string, body: S['CashAdjustmentRequest'], key: string) =>
    post(`${store(storeId)}/orders/${enc(orderId)}/payment/cash-adjustments`, body, key),
  /** advanceRefund */
  advanceRefund: (storeId: string, refundId: string, body: S['RefundProgress'], key: string) =>
    post(`${store(storeId)}/refunds/${enc(refundId)}/progress`, body, key),
  /** recordRefundCompletion */
  completeRefund: (storeId: string, refundId: string, body: S['RefundCompletion'], key: string) =>
    post(`${store(storeId)}/refunds/${enc(refundId)}/completion`, body, key),
  /** resolveRefundDispute */
  resolveDispute: (storeId: string, refundId: string, body: S['OrderNoteRequest'], key: string) =>
    post(`${store(storeId)}/refunds/${enc(refundId)}/dispute-resolution`, body, key),
  /** proposeExchange (PROMPT-017.1, RD-V02): replacement items for an inspected exchange or claim */
  proposeExchange: (storeId: string, returnId: string, body: S['ExchangeProposalCreate'], key: string) =>
    post(`${store(storeId)}/return-requests/${enc(returnId)}/proposals`, body, key),
  /** proposeRefundCorrection (PROMPT-017.1, RD-V07): waits for administrator approval */
  proposeRefundCorrection: (
    storeId: string,
    refundId: string,
    body: S['RefundCorrectionCreate'],
    key: string,
  ) => post(`${store(storeId)}/refunds/${enc(refundId)}/corrections`, body, key),
  /** listCancellationRequests (SUBMITTED: waiting for the seller) */
  cancellationQueue: (storeId: string) =>
    sellerRequest<S['CancellationRequestPage']>(
      'GET',
      `${store(storeId)}/cancellation-requests?status=SUBMITTED&limit=50`,
    ),
  /** listReturnRequests (OPEN: not yet declined or resolved) */
  returnQueue: (storeId: string) =>
    sellerRequest<S['ReturnRequestPage']>('GET', `${store(storeId)}/return-requests?status=OPEN&limit=50`),
  /** listRefunds (OPEN: not closed) */
  refundQueue: (storeId: string) =>
    sellerRequest<S['RefundPage']>('GET', `${store(storeId)}/refunds?status=OPEN&limit=50`),
};
