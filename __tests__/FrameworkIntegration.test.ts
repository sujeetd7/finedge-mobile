import {
  createFinEdgeStore,
  createMockAuthService,
  CreatePaymentInputSchema,
  MOCK_AUTH_DEMO_EMAIL,
  MOCK_AUTH_DEMO_PASSWORD,
  paymentApi,
  resetMockPayments,
} from '@finedge/core';

describe('shared FinEdge core integration', () => {
  it('authenticates synthetic demo credentials through the core service', async () => {
    const auth = createMockAuthService();

    await expect(
      auth.login({
        email: MOCK_AUTH_DEMO_EMAIL,
        password: MOCK_AUTH_DEMO_PASSWORD,
      }),
    ).resolves.toMatchObject({
      id: 'demo-merchant-01',
      email: MOCK_AUTH_DEMO_EMAIL,
    });
  });

  it('rejects invalid login input using the shared validation contract', async () => {
    const auth = createMockAuthService();

    await expect(
      auth.login({ email: 'not-an-email', password: 'short' }),
    ).rejects.toThrow();
    expect(auth.getSession()).toBeNull();
  });

  it('surfaces shared service failures for incorrect credentials', async () => {
    const auth = createMockAuthService();

    await expect(
      auth.login({
        email: MOCK_AUTH_DEMO_EMAIL,
        password: 'WrongPassword1',
      }),
    ).rejects.toThrow(/incorrect/i);
  });

  it('normalizes email whitespace without trimming password whitespace', async () => {
    const auth = createMockAuthService();

    await expect(
      auth.login({
        email: ` ${MOCK_AUTH_DEMO_EMAIL} `,
        password: MOCK_AUTH_DEMO_PASSWORD,
      }),
    ).resolves.toMatchObject({ email: MOCK_AUTH_DEMO_EMAIL });
    await auth.logout();
    await expect(
      auth.login({
        email: MOCK_AUTH_DEMO_EMAIL,
        password: ` ${MOCK_AUTH_DEMO_PASSWORD} `,
      }),
    ).rejects.toThrow(/incorrect/i);
  });

  it('loads synthetic payment records through the shared RTK Query API', async () => {
    resetMockPayments();
    const store = createFinEdgeStore();
    const request = store.dispatch(
      paymentApi.endpoints.getPayments.initiate(),
    );

    await expect(request.unwrap()).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'pay_demo_1048' }),
        expect.objectContaining({ id: 'pay_demo_1049' }),
      ]),
    );
    request.unsubscribe();
    store.dispatch(paymentApi.util.resetApiState());
  });

  it('loads a filtered payment-history page through the shared API', async () => {
    resetMockPayments();
    const store = createFinEdgeStore();
    const request = store.dispatch(
      paymentApi.endpoints.getPaymentHistory.initiate({
        search: 'taylor',
        status: 'processing',
        page: 1,
        pageSize: 10,
      }),
    );

    await expect(request.unwrap()).resolves.toMatchObject({
      page: 1,
      pageSize: 10,
      total: 1,
      hasNextPage: false,
      items: [expect.objectContaining({ id: 'pay_demo_1048' })],
    });
    request.unsubscribe();
    store.dispatch(paymentApi.util.resetApiState());
  });

  it('creates a validated synthetic payment request through the shared API', async () => {
    resetMockPayments();
    const store = createFinEdgeStore();
    const request = store.dispatch(
      paymentApi.endpoints.createPayment.initiate({
        amount: '0.01',
        currency: 'USD',
        customerId: 'cus_synthetic_01',
        customerName: 'Demo Customer',
        customerEmail: 'demo@example.test',
        paymentMethod: 'wallet',
      }),
    );

    await expect(request.unwrap()).resolves.toMatchObject({
      id: 'pay_demo_1050',
      amountMinorUnits: 1,
      currency: 'USD',
      status: 'created',
      paymentMethod: 'wallet',
    });
    expect(CreatePaymentInputSchema.safeParse({
      amount: '0.01',
      currency: 'USD',
      customerId: 'cus_synthetic_01',
      customerName: 'Demo Customer',
      customerEmail: 'demo@example.test',
      paymentMethod: 'wallet',
    }).success).toBe(true);
    store.dispatch(paymentApi.util.resetApiState());
  });

  it('returns field validation errors for an invalid create request', async () => {
    resetMockPayments();
    const store = createFinEdgeStore();
    const request = store.dispatch(
      paymentApi.endpoints.createPayment.initiate({
        amount: '0',
        currency: 'USD',
        customerId: '',
        customerName: 'Demo Customer',
        customerEmail: 'demo@example.test',
        paymentMethod: 'wallet',
      }),
    );

    await expect(request.unwrap()).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      fieldErrors: expect.objectContaining({
        amount: 'Amount must be greater than zero.',
        customerId: 'Select a customer.',
      }),
    });
    store.dispatch(paymentApi.util.resetApiState());
  });
});
