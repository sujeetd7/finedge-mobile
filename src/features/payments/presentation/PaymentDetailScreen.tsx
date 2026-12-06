import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  buildPaymentStatusTimeline,
  formatCurrency,
  useGetPaymentQuery,
} from '@finedge/core';
import type { RootStackParamList } from '../../../shared/navigation/RootStackParamList';

type Props = NativeStackScreenProps<RootStackParamList, 'PaymentDetail'>;

export function PaymentDetailScreen({ navigation, route }: Props) {
  const {
    data: payment,
    error,
    isError,
    isLoading,
    refetch,
  } = useGetPaymentQuery(route.params.paymentId);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View accessibilityLiveRegion="polite" style={styles.stateCard}>
          <ActivityIndicator accessibilityLabel="Loading payment details" />
          <Text style={styles.stateText}>Loading payment details…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !payment) {
    const isNotFound =
      typeof error === 'object' &&
      error !== null &&
      'status' in error &&
      error.status === 404;
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.stateCard}>
          <Text accessibilityRole="alert" style={styles.error}>
            {isNotFound
              ? 'This payment could not be found.'
              : 'Payment details could not be loaded.'}
          </Text>
          {!isNotFound ? (
            <Pressable
              accessibilityRole="button"
              onPress={refetch}
              style={styles.actionButton}>
              <Text style={styles.actionText}>Try again</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.goBack()}
            style={styles.actionButton}>
            <Text style={styles.actionText}>Back to history</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const timeline = buildPaymentStatusTimeline(payment);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={styles.backButton}>
          <Text style={styles.backText}>‹  Payment history</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>
          Payment details
        </Text>
        <View style={styles.amountCard}>
          <Text style={styles.amountLabel}>Amount</Text>
          <Text style={styles.amount}>
            {formatCurrency(payment.amountMinorUnits / 100, payment.currency)}
          </Text>
          <Text style={[styles.status, { color: statusColors[payment.status] }]}>
            {payment.status}
          </Text>
        </View>

        <View style={styles.detailCard}>
          <Text style={styles.sectionTitle}>Transaction</Text>
          <DetailRow label="Payment ID" value={payment.id} />
          <DetailRow label="Date" value={new Date(payment.createdAt).toLocaleString()} />
          <DetailRow
            label="Method"
            value={payment.paymentMethod.replace('_', ' ')}
          />
          <DetailRow label="Customer" value={payment.customer.name} />
          <DetailRow label="Customer email" value={payment.customer.email} />
        </View>

        <View style={styles.detailCard}>
          <Text style={styles.sectionTitle}>Status history</Text>
          {timeline.map((event, index) => {
            const historyEvent = payment.statusHistory[index];
            return (
            <View
              key={`${historyEvent.status}-${historyEvent.occurredAt}`}
              style={styles.timelineRow}>
              <View style={styles.timelineMarkerColumn}>
                <View
                  style={[
                    styles.timelineMarker,
                    event.isCurrent ? styles.timelineMarkerCurrent : null,
                  ]}
                />
                {index < timeline.length - 1 ? (
                  <View style={styles.timelineLine} />
                ) : null}
              </View>
              <View style={styles.timelineDetails}>
                <Text style={styles.timelineLabel}>{event.label}</Text>
                <Text style={styles.timelineDate}>
                  {new Date(historyEvent.occurredAt).toLocaleString()}
                </Text>
              </View>
            </View>
            );
          })}
        </View>
        <Text style={styles.disclaimer}>Demo environment · No real funds</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text selectable style={styles.detailValue}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7FB' },
  content: {
    alignSelf: 'center',
    maxWidth: 640,
    padding: 20,
    width: '100%',
  },
  backButton: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  backText: { color: '#3157C8', fontSize: 15, fontWeight: '600' },
  title: { color: '#17243A', fontSize: 28, fontWeight: '700', marginBottom: 20, marginTop: 8 },
  amountCard: {
    alignItems: 'center',
    backgroundColor: '#173A86',
    borderRadius: 16,
    marginBottom: 16,
    padding: 24,
  },
  amountLabel: { color: '#DDE7FF', fontSize: 13 },
  amount: { color: '#FFFFFF', fontSize: 30, fontWeight: '700', marginTop: 7 },
  status: { fontSize: 13, fontWeight: '600', marginTop: 8, textTransform: 'capitalize' },
  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginBottom: 14,
    padding: 18,
  },
  sectionTitle: { color: '#17243A', fontSize: 17, fontWeight: '700', marginBottom: 8 },
  detailRow: {
    borderBottomColor: '#EEF1F5',
    borderBottomWidth: 1,
    paddingVertical: 12,
  },
  detailLabel: { color: '#66758A', fontSize: 12 },
  detailValue: { color: '#24344D', fontSize: 14, marginTop: 4 },
  timelineRow: { flexDirection: 'row', minHeight: 58 },
  timelineMarkerColumn: { alignItems: 'center', width: 20 },
  timelineMarker: {
    backgroundColor: '#CBD5E1',
    borderRadius: 6,
    height: 12,
    marginTop: 3,
    width: 12,
  },
  timelineMarkerCurrent: { backgroundColor: '#3157C8' },
  timelineLine: { backgroundColor: '#DCE3ED', flex: 1, width: 2 },
  timelineDetails: { flex: 1, paddingBottom: 12, paddingLeft: 10 },
  timelineLabel: { color: '#24344D', fontSize: 14, fontWeight: '600' },
  timelineDate: { color: '#66758A', fontSize: 12, marginTop: 4 },
  stateCard: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  stateText: { color: '#59677C', fontSize: 14, marginTop: 10 },
  error: { color: '#B4232D', fontSize: 15, textAlign: 'center' },
  actionButton: { alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: 12 },
  actionText: { color: '#3157C8', fontSize: 14, fontWeight: '700' },
  disclaimer: { color: '#66758A', fontSize: 12, marginVertical: 10, textAlign: 'center' },
});

const statusColors: Record<
  'created' | 'processing' | 'succeeded' | 'failed' | 'cancelled',
  string
> = {
  created: '#DDE7FF',
  processing: '#FFD18A',
  succeeded: '#9CE2BA',
  failed: '#FFB4B8',
  cancelled: '#DDE7FF',
};
