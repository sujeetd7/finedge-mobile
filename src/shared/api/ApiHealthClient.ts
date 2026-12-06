import { environment } from '../config/env';

export type ApiHealthEndpoint = '/health/live' | '/health/ready';
export type ApiDependencyStatus = 'ok' | 'degraded';

export interface ApiDependencyCheck {
  name: string;
  status: ApiDependencyStatus;
}

export interface ApiHealthResponse {
  status: ApiDependencyStatus;
  checks: ApiDependencyCheck[];
  httpStatus: number;
  requestId?: string;
}

export class ApiHealthError extends Error {
  readonly code: string;
  readonly httpStatus?: number;
  readonly requestId?: string;

  constructor(
    message: string,
    code: string,
    httpStatus?: number,
    requestId?: string,
  ) {
    super(message);
    this.name = 'ApiHealthError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.requestId = requestId;
  }
}

const requestTimeoutMs = 5000;

export function getApiEndpointUrl(
  endpoint: ApiHealthEndpoint | '/openapi.yaml',
  baseUrl = environment.apiBaseUrl,
): string {
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new ApiHealthError(
      'The configured API address is invalid.',
      'INVALID_API_URL',
    );
  }
  if (base.protocol !== 'http:' && base.protocol !== 'https:') {
    throw new ApiHealthError(
      'The configured API address must use HTTP or HTTPS.',
      'INVALID_API_URL',
    );
  }

  const basePath = base.pathname.replace(/\/v1\/?$/i, '').replace(/\/$/, '');
  return new URL(
    `${basePath}/${endpoint.slice(1)}`,
    base.origin,
  ).toString();
}

export function getApiBaseDisplayUrl(baseUrl = environment.apiBaseUrl): string {
  try {
    const url = new URL(baseUrl);
    const basePath = url.pathname.replace(/\/v1\/?$/i, '').replace(/\/$/, '');
    return `${url.origin}${basePath}`;
  } catch {
    return 'Invalid API address';
  }
}

export function isApiBaseConfigured(baseUrl = environment.apiBaseUrl): boolean {
  try {
    const hostname = new URL(baseUrl).hostname.toLowerCase();
    return !hostname.endsWith('.invalid') && !hostname.endsWith('.example.test');
  } catch {
    return true;
  }
}

export async function fetchApiHealth(
  endpoint: ApiHealthEndpoint,
  baseUrl = environment.apiBaseUrl,
  fetcher: typeof fetch = fetch,
): Promise<ApiHealthResponse> {
  const url = getApiEndpointUrl(endpoint, baseUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
  let response: Response;
  let responseBody: string;

  try {
    response = await fetcher(url, {
      headers: { Accept: 'application/json, application/problem+json' },
      method: 'GET',
      signal: controller.signal,
    });
    responseBody = await response.text();
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError';
    throw new ApiHealthError(
      timedOut ? 'The API check timed out.' : 'The API could not be reached.',
      timedOut ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timeout);
  }

  const requestId = response.headers.get('x-request-id') ?? undefined;
  let payload: unknown;
  try {
    payload = JSON.parse(responseBody);
  } catch {
    throw new ApiHealthError(
      'The API returned an invalid response.',
      'INVALID_API_RESPONSE',
      response.status,
      requestId,
    );
  }

  if (
    !response.ok &&
    !(
      endpoint === '/health/ready' &&
      response.status === 503 &&
      isRecord(payload) &&
      payload.status === 'degraded'
    )
  ) {
    const problem = isRecord(payload) ? payload : {};
    throw new ApiHealthError(
      typeof problem.title === 'string'
        ? problem.title
        : `The API returned HTTP ${response.status}.`,
      typeof problem.code === 'string' ? problem.code : 'API_ERROR',
      response.status,
      requestId,
    );
  }

  const health = parseHealthResponse(
    payload,
    endpoint,
    response.status,
    requestId,
  );
  return {
    ...health,
    httpStatus: response.status,
    ...(requestId ? { requestId } : {}),
  };
}

function parseHealthResponse(
  value: unknown,
  endpoint: ApiHealthEndpoint,
  httpStatus: number,
  requestId?: string,
): Pick<ApiHealthResponse, 'status' | 'checks'> {
  if (
    !isRecord(value) ||
    (value.status !== 'ok' && value.status !== 'degraded')
  ) {
    throw new ApiHealthError(
      'The API returned an invalid health status.',
      'INVALID_API_RESPONSE',
      httpStatus,
      requestId,
    );
  }

  const checks = value.checks;
  if (endpoint === '/health/live') {
    if (value.status !== 'ok') {
      throw new ApiHealthError(
        'The API returned an invalid liveness status.',
        'INVALID_API_RESPONSE',
        httpStatus,
        requestId,
      );
    }
    return { status: 'ok', checks: [] };
  }

  if (
    !Array.isArray(checks) ||
    !checks.every(isDependencyCheck)
  ) {
    throw new ApiHealthError(
      'The API returned invalid readiness checks.',
      'INVALID_API_RESPONSE',
      httpStatus,
      requestId,
    );
  }

  return {
    status: value.status,
    checks,
  };
}

function isDependencyCheck(value: unknown): value is ApiDependencyCheck {
  return (
    isRecord(value) &&
    typeof value.name === 'string' &&
    value.name.length > 0 &&
    (value.status === 'ok' || value.status === 'degraded')
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
