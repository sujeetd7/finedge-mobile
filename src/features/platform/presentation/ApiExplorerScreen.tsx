import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  getApiBaseDisplayUrl,
  getApiEndpointUrl,
  type ApiHealthEndpoint,
  type ApiHealthResponse,
} from '../../../shared/api/ApiHealthClient';
import { useApiHealth } from '../../../shared/api/useApiHealth';
import type { RootStackParamList } from '../../../shared/navigation/RootStackParamList';

type Props = NativeStackScreenProps<RootStackParamList, 'ApiExplorer'>;

export function ApiExplorerScreen({ navigation }: Props) {
  const live = useApiHealth('/health/live');
  const readiness = useApiHealth('/health/ready');
  const [contractError, setContractError] = useState<string | null>(null);
  let contractUrl: string | undefined;
  try {
    contractUrl = getApiEndpointUrl('/openapi.yaml');
  } catch {
    contractUrl = undefined;
  }

  const openContract = async () => {
    setContractError(null);
    if (!contractUrl) {
      setContractError('Configure a valid HTTP(S) API address to open the contract.');
      return;
    }
    try {
      await Linking.openURL(contractUrl);
    } catch {
      setContractError('The OpenAPI contract could not be opened.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={styles.backButton}>
          <Text style={styles.backText}>‹  Dashboard</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>
          API explorer
        </Text>
        <Text style={styles.subtitle}>
          Service reachability and readiness for the configured FinEdge API.
        </Text>
        <View style={styles.baseCard}>
          <Text style={styles.eyebrow}>API BASE URL</Text>
          <Text selectable style={styles.baseUrl}>
            {getApiBaseDisplayUrl()}
          </Text>
          <Text style={styles.versionBadge}>CONTRACT · V1</Text>
        </View>

        <EndpointCard
          endpoint="/health/live"
          label="Liveness"
          query={live}
        />
        <EndpointCard
          endpoint="/health/ready"
          label="Readiness"
          query={readiness}
        />

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            API contract
          </Text>
          <Text style={styles.bodyText}>
            The OpenAPI document describes implemented health endpoints and
            contract-only business routes.
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={openContract}
            style={styles.contractButton}>
            <Text style={styles.contractButtonText}>Open OpenAPI YAML</Text>
          </Pressable>
          {contractUrl ? (
            <Text selectable style={styles.contractUrl}>
              {contractUrl}
            </Text>
          ) : null}
          {contractError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {contractError}
            </Text>
          ) : null}
        </View>
        <Text style={styles.footer}>
          Health checks use the configured server. Payment activity remains
          synthetic until a live API integration is explicitly enabled.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function EndpointCard({
  endpoint,
  label,
  query,
}: {
  endpoint: ApiHealthEndpoint;
  label: string;
  query: ReturnType<typeof useApiHealth>;
}) {
  const requestId = query.data?.requestId ?? query.error?.requestId;

  return (
    <View style={styles.endpointCard}>
      <View style={styles.endpointHeading}>
        <View style={styles.endpointTitleBlock}>
          <Text accessibilityRole="header" style={styles.endpointTitle}>
            {label}
          </Text>
          <Text style={styles.endpointPath}>GET {endpoint}</Text>
        </View>
        <View
          accessibilityLabel={`${label}: ${getEndpointStatus(query)}`}
          style={[
            styles.statusBadge,
            query.isError || query.data?.status === 'degraded'
              ? styles.statusError
              : query.data
                ? styles.statusSuccess
                : styles.statusPending,
          ]}>
          <Text style={styles.statusText}>{getEndpointStatus(query)}</Text>
        </View>
      </View>

      {query.isLoading ? (
        <View accessibilityLiveRegion="polite" style={styles.state}>
          <ActivityIndicator accessibilityLabel={`Checking API ${label}`} />
          <Text style={styles.bodyText}>Checking endpoint…</Text>
        </View>
      ) : query.isError ? (
        <View accessibilityLiveRegion="assertive" style={styles.state}>
          <Text accessibilityRole="alert" style={styles.error}>
            {query.error.message}
          </Text>
          {query.error.code ? (
            <Text style={styles.errorMeta}>Code: {query.error.code}</Text>
          ) : null}
          {requestId ? (
            <Text selectable style={styles.errorMeta}>
              Request ID: {requestId}
            </Text>
          ) : null}
        </View>
      ) : query.data ? (
        <HealthDetails data={query.data} />
      ) : (
        <View style={styles.state}>
          <Text style={styles.bodyText}>No health result available.</Text>
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: query.isFetching }}
        disabled={query.isFetching}
        onPress={() => {
          query.refetch();
        }}
        style={styles.retryButton}>
        <Text style={styles.retryText}>
          {query.isFetching ? 'Checking…' : 'Check again'}
        </Text>
      </Pressable>
    </View>
  );
}

function HealthDetails({ data }: { data: ApiHealthResponse }) {
  return (
    <View style={styles.healthDetails}>
      <Text style={styles.bodyText}>
        HTTP {data.httpStatus} · {data.status === 'ok' ? 'Operational' : 'Degraded'}
      </Text>
      {data.checks.map(check => (
        <View key={check.name} style={styles.checkRow}>
          <Text style={styles.checkName}>{check.name}</Text>
          <Text
            style={[
              styles.checkStatus,
              check.status === 'ok' ? styles.goodText : styles.error,
            ]}>
            {check.status}
          </Text>
        </View>
      ))}
      {data.checks.length === 0 ? (
        <Text style={styles.bodyText}>No dependency probes are configured.</Text>
      ) : null}
      {data.requestId ? (
        <Text selectable style={styles.errorMeta}>
          Request ID: {data.requestId}
        </Text>
      ) : null}
    </View>
  );
}

function getEndpointStatus(
  query: ReturnType<typeof useApiHealth>,
): string {
  if (query.isLoading) return 'Checking';
  if (query.isError) return 'Unavailable';
  if (query.data?.status === 'degraded') return 'Degraded';
  if (query.data) return 'Healthy';
  return 'Unknown';
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#F4F7FB', flex: 1 },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    maxWidth: 680,
    padding: 20,
    width: '100%',
  },
  backButton: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  backText: { color: '#3157C8', fontSize: 15, fontWeight: '600' },
  title: { color: '#17243A', fontSize: 28, fontWeight: '700', marginTop: 8 },
  subtitle: { color: '#66758A', fontSize: 14, lineHeight: 20, marginTop: 8 },
  baseCard: { backgroundColor: '#FFFFFF', borderRadius: 12, marginTop: 18, padding: 16 },
  eyebrow: { color: '#66758A', fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  baseUrl: { color: '#17243A', fontSize: 13, marginTop: 7 },
  versionBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#E8EFFD',
    borderRadius: 12,
    color: '#3157C8',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 11,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  endpointCard: { backgroundColor: '#FFFFFF', borderRadius: 12, marginTop: 12, padding: 16 },
  endpointHeading: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  endpointTitleBlock: { flex: 1 },
  endpointTitle: { color: '#17243A', fontSize: 17, fontWeight: '700' },
  endpointPath: { color: '#66758A', fontSize: 12, marginTop: 5 },
  statusBadge: { borderRadius: 14, paddingHorizontal: 9, paddingVertical: 6 },
  statusSuccess: { backgroundColor: '#E7F6EE' },
  statusError: { backgroundColor: '#FCE8E8' },
  statusPending: { backgroundColor: '#EEF1F5' },
  statusText: { color: '#33445E', fontSize: 10, fontWeight: '700' },
  state: { alignItems: 'center', marginTop: 14, paddingVertical: 8 },
  healthDetails: { marginTop: 14 },
  bodyText: { color: '#59677C', fontSize: 13, lineHeight: 19, marginTop: 6 },
  checkRow: {
    borderTopColor: '#EEF1F5',
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 9,
    paddingTop: 9,
  },
  checkName: { color: '#33445E', fontSize: 12 },
  checkStatus: { fontSize: 12, fontWeight: '700' },
  goodText: { color: '#16804A' },
  retryButton: { alignSelf: 'flex-end', justifyContent: 'center', minHeight: 44, paddingHorizontal: 8 },
  retryText: { color: '#3157C8', fontSize: 13, fontWeight: '700' },
  section: { backgroundColor: '#FFFFFF', borderRadius: 12, marginTop: 16, padding: 16 },
  sectionTitle: { color: '#17243A', fontSize: 17, fontWeight: '700' },
  contractButton: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  contractButtonText: { color: '#3157C8', fontSize: 13, fontWeight: '700' },
  contractUrl: { color: '#66758A', fontSize: 11, lineHeight: 16 },
  error: { color: '#B4232D', fontSize: 13, textAlign: 'center' },
  errorMeta: { color: '#66758A', fontSize: 11, marginTop: 5 },
  footer: { color: '#66758A', fontSize: 12, lineHeight: 18, marginVertical: 18, textAlign: 'center' },
});
