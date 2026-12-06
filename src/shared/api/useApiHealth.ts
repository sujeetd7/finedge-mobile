import { useQuery } from '@tanstack/react-query';
import {
  fetchApiHealth,
  type ApiHealthError,
  type ApiHealthEndpoint,
  type ApiHealthResponse,
} from './ApiHealthClient';

export function useApiHealth(
  endpoint: ApiHealthEndpoint,
  enabled = true,
) {
  return useQuery<ApiHealthResponse, ApiHealthError>({
    enabled,
    queryFn: () => fetchApiHealth(endpoint),
    queryKey: ['api-health', endpoint],
    refetchInterval: enabled ? 30_000 : false,
    retry: false,
    staleTime: 10_000,
  });
}
