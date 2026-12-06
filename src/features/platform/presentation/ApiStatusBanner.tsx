import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApiHealth } from '../../../shared/api/useApiHealth';

export function ApiStatusBanner({
  enabled,
  onPress,
}: {
  enabled: boolean;
  onPress(): void;
}) {
  const query = useApiHealth('/health/ready', enabled);
  const isDegraded = query.data?.status === 'degraded';
  if (!query.isError && !isDegraded) return null;

  const requestId = query.data?.requestId ?? query.error?.requestId;
  const message = isDegraded
    ? 'API is not ready. Demo data remains synthetic.'
    : `${query.error?.message ?? 'API request failed.'} Demo data remains synthetic.`;

  return (
    <SafeAreaView
      accessibilityLiveRegion="assertive"
      edges={['bottom']}
      style={styles.banner}>
      <View style={styles.messageBlock}>
        <Text accessibilityRole="alert" style={styles.message}>
          {message}
        </Text>
        {requestId ? (
          <Text style={styles.requestId}>Request ID: {requestId}</Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={styles.action}>
        <Text style={styles.actionText}>API status</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  banner: {
    alignItems: 'center',
    backgroundColor: '#FFF2DE',
    borderTopColor: '#E8C994',
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  messageBlock: { flex: 1 },
  message: { color: '#754300', fontSize: 12, fontWeight: '700' },
  requestId: { color: '#754300', fontSize: 10, marginTop: 3 },
  action: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  actionText: { color: '#3157C8', fontSize: 12, fontWeight: '700' },
});
