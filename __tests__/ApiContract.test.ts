import {
  CreatePaymentInputSchema,
  PaymentHistoryPageSchema,
  PaymentHistoryQuerySchema,
  PaymentRecordSchema,
  createFinEdgeStore,
  paymentApi,
  resetMockPayments,
} from '@finedge/core';

const validCreateInput = {
  amount: '12.34',
  currency: 'USD' as const,
  customerId: 'cus_contract_01',
  customerName: 'Contract Customer',
  customerEmail: 'contract@example.test',
  paymentMethod: 'card' as const,
};

describe('mobile payment API contracts', () => {
  beforeEach(() => resetMockPayments());

  it('accepts valid create requests and rejects invalid amounts and emails', () => {
    expect(CreatePaymentInputSchema.safeParse(validCreateInput).success).toBe(true);
    expect(
      CreatePaymentInputSchema.safeParse({
        ...validCreateInput,
        amount: '0',
        customerEmail: 'not-an-email',
      }).success,
    ).toBe(false);
  });

  it('rejects client-supplied tenant scope in history queries', () => {
    expect(
      PaymentHistoryQuerySchema.safeParse({
        page: 1,
        pageSize: 10,
        tenantId: 'tenant_attacker_supplied',
      }).success,
    ).toBe(false);
  });

  it('returns payment records and history pages matching the shared schemas', async () => {
    const store = createFinEdgeStore();
    const created = await store
      .dispatch(paymentApi.endpoints.createPayment.initiate(validCreateInput))
      .unwrap();
    expect(PaymentRecordSchema.safeParse(created).success).toBe(true);

    const pageRequest = store.dispatch(
      paymentApi.endpoints.getPaymentHistory.initiate({
        search: validCreateInput.customerEmail,
        page: 1,
        pageSize: 10,
      }),
    );
    const page = await pageRequest.unwrap();
    expect(PaymentHistoryPageSchema.safeParse(page).success).toBe(true);
    expect(page.items.map(payment => payment.id)).toContain(created.id);
    pageRequest.unsubscribe();
    store.dispatch(paymentApi.util.resetApiState());
  });

  it('returns a normalized validation error for an invalid create request', async () => {
    const store = createFinEdgeStore();
    const request = store.dispatch(
      paymentApi.endpoints.createPayment.initiate({
        ...validCreateInput,
        amount: '0',
      }),
    );

    await expect(request.unwrap()).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      fieldErrors: expect.objectContaining({ amount: expect.any(String) }),
    });
    store.dispatch(paymentApi.util.resetApiState());
  });
});
