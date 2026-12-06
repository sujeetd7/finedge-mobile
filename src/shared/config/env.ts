import { API_BASE_URL as configuredApiBaseUrl } from '@env';

export const environment = Object.freeze({
  apiBaseUrl:
    configuredApiBaseUrl?.trim() || 'https://api.dev.finedge.invalid/v1',
});
