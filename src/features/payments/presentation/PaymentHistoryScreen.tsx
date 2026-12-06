import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  formatCurrency,
  paymentApi,
  useGetPaymentHistoryQuery,
  type PaymentRecord,
} from '@finedge/core';
import { useDispatch } from 'react-redux';
import type { AppDispatch } from '@finedge/core';
import type { RootStackParamList } from '../../../shared/navigation/RootStackParamList';

type Props = NativeStackScreenProps<RootStackParamList, 'PaymentHistory'>;

const PAGE_SIZE = 20;
type PaymentFilterStatus = PaymentRecord['status'];
const statuses: Array<{ label: string; value?: PaymentFilterStatus }> = [
  { label: 'All' },
  { label: 'Created', value: 'created' },
  { label: 'Processing', value: 'processing' },
  { label: 'Succeeded', value: 'succeeded' },
  { label: 'Failed', value: 'failed' },
  { label: 'Cancelled', value: 'cancelled' },
];

const paymentKey = (payment: PaymentRecord) => payment.id;

function mergeUniquePayments(
  existing: PaymentRecord[],
  incoming: PaymentRecord[],
): PaymentRecord[] {
  const seen = new Set(existing.map(({ id }) => id));
  return [...existing, ...incoming.filter(({ id }) => !seen.has(id))];
}

export function PaymentHistoryScreen({ navigation }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<PaymentFilterStatus | undefined>();
  const [page, setPage] = useState(1);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const loadingMoreRef = useRef(false);
  const query = {
    page,
    pageSize: PAGE_SIZE,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(status ? { status } : {}),
  };
  const {
    currentData,
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useGetPaymentHistoryQuery(query);

  useEffect(() => {
    if (!currentData) return;
    setPayments(existing =>
      page === 1
        ? currentData.items
        : mergeUniquePayments(existing, currentData.items),
    );
    loadingMoreRef.current = false;
    setIsLoadingMore(false);
  }, [currentData, page]);

  useEffect(() => {
    if (isError) {
      loadingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  }, [isError]);

  const resetFilters = (nextSearch: string, nextStatus = status) => {
    setPayments([]);
    setPage(1);
    setIsLoadingMore(false);
    loadingMoreRef.current = false;
    setSearch(nextSearch);
    setStatus(nextStatus);
  };

  const loadNextPage = () => {
    if (
      !currentData?.hasNextPage ||
      isFetching ||
      loadingMoreRef.current
    ) {
      return;
    }
    loadingMoreRef.current = true;
    setIsLoadingMore(true);
    setPage(currentPage => currentPage + 1);
  };

  const refreshHistory = () => {
    setPayments([]);
    setPage(1);
    dispatch(paymentApi.util.invalidateTags([{ type: 'Payment', id: 'LIST' }]));
  };

  const renderPayment = useCallback(
    ({ item }: { item: PaymentRecord }) => (
      <Pressable
        accessibilityLabel={`${item.customer.name}, ${formatCurrency(
          item.amountMinorUnits / 100,
          item.currency,
        )}, ${item.status}`}
        accessibilityRole="button"
        onPress={() =>
          navigation.navigate('PaymentDetail', { paymentId: item.id })
        }
        style={({ pressed }) => [
          styles.paymentRow,
          pressed ? styles.paymentRowPressed : null,
        ]}>
        <View style={styles.paymentInfo}>
          <Text numberOfLines={1} style={styles.customerName}>
            {item.customer.name}
          </Text>
          <Text numberOfLines={1} style={styles.paymentMeta}>
            {item.id} · {new Date(item.createdAt).toLocaleDateString()}
          </Text>
        </View>
        <View style={styles.paymentAmount}>
          <Text style={styles.amount}>
            {formatCurrency(item.amountMinorUnits / 100, item.currency)}
          </Text>
          <Text style={[styles.status, { color: statusColors[item.status] }]}>
            {item.status}
          </Text>
        </View>
      </Pressable>
    ),
    [navigation],
  );

  const emptyContent = isLoading || isFetching ? (
    <View style={styles.stateCard}>
      <ActivityIndicator accessibilityLabel="Loading payment history" />
      <Text style={styles.stateText}>Loading payment history…</Text>
    </View>
  ) : isError ? (
    <View style={styles.stateCard}>
      <Text accessibilityRole="alert" style={styles.error}>
        Payment history could not be loaded.
      </Text>
      <Pressable accessibilityRole="button" onPress={refetch} style={styles.actionButton}>
        <Text style={styles.actionText}>Try again</Text>
      </Pressable>
    </View>
  ) : (
    <View style={styles.stateCard}>
      <Text style={styles.stateText}>
        {search.trim() || status
          ? 'No payments match these filters.'
          : 'No payments yet.'}
      </Text>
    </View>
  );

  const footer = isLoadingMore ? (
    <ActivityIndicator
      accessibilityLabel="Loading more payments"
      style={styles.footer}
    />
  ) : isError && payments.length > 0 ? (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        loadingMoreRef.current = false;
        setIsLoadingMore(false);
        refetch();
      }}
      style={[styles.actionButton, styles.footer]}>
      <Text style={styles.actionText}>Retry loading more</Text>
    </Pressable>
  ) : null;

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        contentContainerStyle={styles.content}
        data={payments}
        keyExtractor={paymentKey}
        ListEmptyComponent={emptyContent}
        ListFooterComponent={footer ?? undefined}
        ListHeaderComponent={
          <View>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.goBack()}
              style={styles.backButton}>
              <Text style={styles.backText}>‹  Back</Text>
            </Pressable>
            <Text accessibilityRole="header" style={styles.title}>
              Payment history
            </Text>
            <Text style={styles.subtitle}>
              {currentData?.total ?? payments.length} synthetic transactions
            </Text>
            <TextInput
              accessibilityLabel="Search payments"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={value => resetFilters(value)}
              placeholder="Search name, email or payment ID"
              placeholderTextColor="#7B8798"
              returnKeyType="search"
              style={styles.searchInput}
              value={search}
            />
            <View accessibilityLabel="Filter by payment status" style={styles.filters}>
              {statuses.map(option => {
                const selected = status === option.value;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={option.label}
                    onPress={() => resetFilters(search, option.value)}
                    style={[
                      styles.filterChip,
                      selected ? styles.filterChipSelected : null,
                    ]}>
                    <Text
                      style={[
                        styles.filterText,
                        selected ? styles.filterTextSelected : null,
                      ]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        }
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        onEndReached={loadNextPage}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            onRefresh={refreshHistory}
            refreshing={isFetching && page === 1}
            tintColor="#3157C8"
          />
        }
        renderItem={renderPayment}
        windowSize={7}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7FB' },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    maxWidth: 640,
    padding: 20,
    width: '100%',
  },
  backButton: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  backText: { color: '#3157C8', fontSize: 15, fontWeight: '600' },
  title: { color: '#17243A', fontSize: 28, fontWeight: '700', marginTop: 8 },
  subtitle: { color: '#66758A', fontSize: 13, marginTop: 6 },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderRadius: 10,
    borderWidth: 1,
    color: '#17243A',
    fontSize: 15,
    marginTop: 20,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 16 },
  filterChip: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 38,
    paddingHorizontal: 13,
  },
  filterChipSelected: { backgroundColor: '#173A86', borderColor: '#173A86' },
  filterText: { color: '#33445E', fontSize: 13, fontWeight: '600' },
  filterTextSelected: { color: '#FFFFFF' },
  paymentRow: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    minHeight: 76,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  paymentRowPressed: { opacity: 0.75 },
  paymentInfo: { flex: 1, paddingRight: 12 },
  customerName: { color: '#17243A', fontSize: 15, fontWeight: '600' },
  paymentMeta: { color: '#66758A', fontSize: 12, marginTop: 5 },
  paymentAmount: { alignItems: 'flex-end' },
  amount: { color: '#17243A', fontSize: 15, fontWeight: '700' },
  status: { fontSize: 12, marginTop: 5, textTransform: 'capitalize' },
  stateCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    justifyContent: 'center',
    minHeight: 130,
    padding: 20,
  },
  stateText: { color: '#59677C', fontSize: 14, marginTop: 10, textAlign: 'center' },
  error: { color: '#B4232D', fontSize: 14, textAlign: 'center' },
  actionButton: { alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: 12 },
  actionText: { color: '#3157C8', fontSize: 14, fontWeight: '700' },
  footer: { marginVertical: 12 },
});

const statusColors: Record<PaymentFilterStatus, string> = {
  created: '#59677C',
  processing: '#A15C00',
  succeeded: '#16804A',
  failed: '#B4232D',
  cancelled: '#66758A',
};
