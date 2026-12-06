import {
  ApiHealthError,
  fetchApiHealth,
  getApiEndpointUrl,
  isApiBaseConfigured,
} from '../src/shared/api/ApiHealthClient';

function mockResponse(
  status: number,
  body: unknown,
  requestId = 'api-test-01',
): Response {
  return {
    headers: { get: (name: string) => name === 'x-request-id' ? requestId : null },
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  } as Response;
}

describe('API health client', () => {
  it('resolves health and OpenAPI URLs from the versioned API base', () => {
    expect(
      getApiEndpointUrl('/health/live', 'https://api.example.test/v1/'),
    ).toBe('https://api.example.test/health/live');
    expect(
      getApiEndpointUrl('/openapi.yaml', 'https://api.example.test/v1'),
    ).toBe('https://api.example.test/openapi.yaml');
    expect(isApiBaseConfigured('https://api.example.test/v1')).toBe(false);
    expect(isApiBaseConfigured('https://api.finedge.com/v1')).toBe(true);
  });

  it('rejects non-HTTP API base addresses', () => {
    expect(() =>
      getApiEndpointUrl('/health/live', 'file://api.example.test/v1'),
    ).toThrow(
      expect.objectContaining({ code: 'INVALID_API_URL' }),
    );
  });

  it('validates a readiness response and preserves its correlation ID', async () => {
    const fetcher = jest.fn().mockResolvedValue(
      mockResponse(200, {
        status: 'ok',
        checks: [{ name: 'http-server', status: 'ok' }],
      }),
    );

    await expect(
      fetchApiHealth('/health/ready', 'https://api.example.test/v1', fetcher),
    ).resolves.toMatchObject({
      status: 'ok',
      httpStatus: 200,
      requestId: 'api-test-01',
      checks: [{ name: 'http-server', status: 'ok' }],
    });
    expect(fetcher).toHaveBeenCalledWith(
      'https://api.example.test/health/ready',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('treats a degraded readiness response as an explicit service state', async () => {
    const fetcher = jest.fn().mockResolvedValue(
      mockResponse(503, {
        status: 'degraded',
        checks: [{ name: 'database', status: 'degraded' }],
      }),
    );

    await expect(
      fetchApiHealth('/health/ready', 'https://api.example.test/v1', fetcher),
    ).resolves.toMatchObject({
      status: 'degraded',
      httpStatus: 503,
      checks: [{ name: 'database', status: 'degraded' }],
    });
  });

  it('normalizes readiness errors that are not a degraded health payload', async () => {
    const fetcher = jest.fn().mockResolvedValue(
      mockResponse(503, {
        status: 503,
        title: 'Readiness check failed.',
        code: 'READINESS_FAILED',
      }),
    );

    await expect(
      fetchApiHealth('/health/ready', 'https://api.example.test/v1', fetcher),
    ).rejects.toMatchObject({
      code: 'READINESS_FAILED',
      httpStatus: 503,
      requestId: 'api-test-01',
    });
  });

  it('surfaces normalized HTTP errors and correlation IDs', async () => {
    const fetcher = jest.fn().mockResolvedValue(
      mockResponse(503, {
        status: 503,
        title: 'The service is starting.',
        code: 'SERVICE_STARTING',
      }),
    );

    await expect(
      fetchApiHealth('/health/live', 'https://api.example.test/v1', fetcher),
    ).rejects.toMatchObject({
      code: 'SERVICE_STARTING',
      httpStatus: 503,
      requestId: 'api-test-01',
    });
  });

  it('rejects malformed health responses instead of rendering success', async () => {
    const fetcher = jest.fn().mockResolvedValue(
      mockResponse(200, { status: 'ok', checks: [{ name: '', status: 'ok' }] }),
    );

    await expect(
      fetchApiHealth('/health/ready', 'https://api.example.test/v1', fetcher),
    ).rejects.toMatchObject({
      code: 'INVALID_API_RESPONSE',
      httpStatus: 200,
      requestId: 'api-test-01',
    } satisfies Partial<ApiHealthError>);
  });

  it('normalizes transport failures without leaking low-level details', async () => {
    const fetcher = jest.fn().mockRejectedValue(new Error('socket detail'));

    await expect(
      fetchApiHealth('/health/live', 'https://api.example.test/v1', fetcher),
    ).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      message: 'The API could not be reached.',
    });
  });
});
