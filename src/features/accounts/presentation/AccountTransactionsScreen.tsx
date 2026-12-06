import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  DEMO_TENANT_ID,
  formatCurrency,
  useAccountOverview,
  useAccountTransactions,
  validateAccountTransactionsQuery,
  type AccountApi,
  type AccountTransactionsQuery,
} from '@finedge/core';
import type { RootStackParamList } from '../../../shared/navigation/RootStackParamList';

type Props = NativeStackScreenProps<
  RootStackParamList,
  'AccountTransactions'
> & {
  api?: AccountApi;
};

const PAGE_SIZE = 10;

export function AccountTransactionsScreen({ navigation, route, api }: Props) {
  const [search, setSearch] = useState('');
  const [direction, setDirection] =
    useState<AccountTransactionsQuery['direction']>();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const overview = useAccountOverview({ tenantId: DEMO_TENANT_ID }, api);
  const query = useMemo(
    () => ({
      tenantId: DEMO_TENANT_ID,
      accountId: route.params.accountId,
      search,
      direction,
      from: from || undefined,
      to: to || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [direction, from, page, route.params.accountId, search, to],
  );
  const validationError = validateAccountTransactionsQuery(query);
  const transactions = useAccountTransactions(
    query,
    api,
    validationError === undefined,
  );
  const account = overview.data?.accounts.find(
    ({ id }) => id === route.params.accountId,
  );
  const { data, error, isError, isFetching, isLoading, refetch } = transactions;

  function changeSearch(value: string) {
    setPage(1);
    setSearch(value);
  }

  function changeDirection(value: AccountTransactionsQuery['direction']) {
    setPage(1);
    setDirection(value);
  }

  function changeFrom(value: string) {
    setPage(1);
    setFrom(value);
  }

  function changeTo(value: string) {
    setPage(1);
    setTo(value);
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={styles.backButton}>
          <Text style={styles.backText}>‹  Accounts</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>
          Transaction history
        </Text>
        <Text style={styles.subtitle}>
          {account
            ? `${account.displayName} · ${account.currency}`
            : 'Synthetic account activity'}
        </Text>

        <View style={styles.filterCard}>
          <Text style={styles.filterHeading}>Filter activity</Text>
          <TextInput
            accessibilityLabel="Search transactions"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={changeSearch}
            placeholder="Search reference or description"
            placeholderTextColor="#7B8798"
            returnKeyType="search"
            style={[
              styles.searchInput,
              search.trim().length === 1 ? styles.inputInvalid : null,
            ]}
            value={search}
          />
          <View accessibilityLabel="Filter by transaction direction" style={styles.directionOptions}>
            {[
              { label: 'All', value: undefined },
              { label: 'Money in', value: 'credit' as const },
              { label: 'Money out', value: 'debit' as const },
            ].map(option => {
              const selected = direction === option.value;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={option.label}
                  onPress={() => changeDirection(option.value)}
                  style={[
                    styles.directionButton,
                    selected ? styles.directionButtonSelected : null,
                  ]}>
                  <Text
                    style={[
                      styles.directionText,
                      selected ? styles.directionTextSelected : null,
                    ]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.dateFields}>
            <View style={styles.dateField}>
              <Text style={styles.fieldLabel}>From (YYYY-MM-DD)</Text>
              <TextInput
                accessibilityLabel="From date"
                autoCapitalize="none"
                onChangeText={changeFrom}
                placeholder="2026-12-01"
                placeholderTextColor="#7B8798"
                style={[
                  styles.dateInput,
                  validationError && (from || to) ? styles.inputInvalid : null,
                ]}
                value={from}
              />
            </View>
            <View style={styles.dateField}>
              <Text style={styles.fieldLabel}>To (YYYY-MM-DD)</Text>
              <TextInput
                accessibilityLabel="To date"
                autoCapitalize="none"
                onChangeText={changeTo}
                placeholder="2026-12-06"
                placeholderTextColor="#7B8798"
                style={[
                  styles.dateInput,
                  validationError && (from || to) ? styles.inputInvalid : null,
                ]}
                value={to}
              />
            </View>
          </View>
          {validationError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {validationError}
            </Text>
          ) : null}
        </View>

        {isLoading ? (
          <View accessibilityLiveRegion="polite" style={styles.stateCard}>
            <ActivityIndicator accessibilityLabel="Loading transactions" />
            <Text style={styles.stateText}>Loading transaction history…</Text>
          </View>
        ) : isError ? (
          <View style={styles.stateCard}>
            <Text accessibilityRole="alert" style={styles.error}>
              {error?.message ?? 'Transaction history could not be loaded.'}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: isFetching }}
              disabled={isFetching}
              onPress={() => refetch()}
              style={styles.actionButton}>
              <Text style={styles.actionText}>
                {isFetching ? 'Retrying…' : 'Try again'}
              </Text>
            </Pressable>
          </View>
        ) : data && data.items.length === 0 ? (
          <View accessibilityLiveRegion="polite" style={styles.stateCard}>
            <Text style={styles.stateText}>No transactions found.</Text>
            <Text style={styles.stateHint}>
              {search || from || to || direction
                ? 'Try adjusting the selected filters.'
                : 'New activity will appear here.'}
            </Text>
          </View>
        ) : data ? (
          <View style={styles.transactionList}>
            <Text accessibilityLiveRegion="polite" style={styles.resultSummary}>
              {data.total} synthetic transactions
            </Text>
            {data.items.map(transaction => (
              <View
                accessibilityLabel={`${transaction.description}, ${transaction.direction}, ${formatCurrency(
                  transaction.amountMinorUnits / 100,
                  transaction.currency,
                  'en-US',
                )}, ${transaction.status}`}
                key={transaction.id}
                style={styles.transactionCard}>
                <View style={styles.transactionHeading}>
                  <View style={styles.transactionCopy}>
                    <Text style={styles.transactionDescription}>
                      {transaction.description}
                    </Text>
                    <Text style={styles.counterparty}>
                      {transaction.counterpartyLabel}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.amount,
                      transaction.direction === 'credit'
                        ? styles.credit
                        : styles.debit,
                    ]}>
                    {transaction.direction === 'credit' ? '+' : '−'}
                    {formatCurrency(
                      transaction.amountMinorUnits / 100,
                      transaction.currency,
                      'en-US',
                    )}
                  </Text>
                </View>
                <View style={styles.transactionMeta}>
                  <Text style={styles.reference}>{transaction.reference}</Text>
                  <Text style={styles.transactionStatus}>
                    {transaction.status}
                  </Text>
                </View>
                <Text style={styles.transactionDate}>
                  {new Intl.DateTimeFormat('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  }).format(new Date(transaction.occurredAt))}
                </Text>
              </View>
            ))}
            <View style={styles.pagination}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: page <= 1 || isFetching }}
                disabled={page <= 1 || isFetching}
                onPress={() => setPage(current => current - 1)}
                style={styles.pageButton}>
                <Text style={styles.actionText}>Previous</Text>
              </Pressable>
              <Text accessibilityLiveRegion="polite" style={styles.pageText}>
                Page {data.page}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{
                  disabled: !data.hasNextPage || isFetching,
                }}
                disabled={!data.hasNextPage || isFetching}
                onPress={() => setPage(current => current + 1)}
                style={styles.pageButton}>
                <Text style={styles.actionText}>Next</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
        <Text style={styles.disclaimer}>
          Demo environment · Synthetic activity only · No real funds
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7FB' },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    gap: 12,
    maxWidth: 720,
    padding: 18,
    width: '100%',
  },
  backButton: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  backText: { color: '#3157C8', fontSize: 15, fontWeight: '600' },
  title: { color: '#17243A', fontSize: 27, fontWeight: '700', marginTop: 3 },
  subtitle: { color: '#66758A', fontSize: 13, marginBottom: 5 },
  filterCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E7F0',
    borderRadius: 14,
    borderWidth: 1,
    padding: 15,
  },
  filterHeading: { color: '#17243A', fontSize: 15, fontWeight: '700' },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderRadius: 9,
    borderWidth: 1,
    color: '#17243A',
    fontSize: 14,
    marginTop: 12,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  directionOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  directionButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 38,
    paddingHorizontal: 13,
  },
  directionButtonSelected: { backgroundColor: '#173A86', borderColor: '#173A86' },
  directionText: { color: '#33445E', fontSize: 12, fontWeight: '600' },
  directionTextSelected: { color: '#FFFFFF' },
  dateFields: { flexDirection: 'row', gap: 10, marginTop: 12 },
  dateField: { flex: 1, minWidth: 0 },
  fieldLabel: { color: '#66758A', fontSize: 11, marginBottom: 5 },
  dateInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderRadius: 8,
    borderWidth: 1,
    color: '#17243A',
    fontSize: 12,
    minHeight: 42,
    paddingHorizontal: 8,
  },
  inputInvalid: { borderColor: '#B4232D' },
  stateCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    justifyContent: 'center',
    minHeight: 130,
    padding: 20,
  },
  stateText: { color: '#59677C', fontSize: 14, marginTop: 8, textAlign: 'center' },
  stateHint: { color: '#66758A', fontSize: 12, marginTop: 7, textAlign: 'center' },
  error: { color: '#B4232D', fontSize: 13, textAlign: 'center' },
  actionButton: { alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: 12 },
  actionText: { color: '#3157C8', fontSize: 13, fontWeight: '700' },
  transactionList: { gap: 10 },
  resultSummary: { color: '#66758A', fontSize: 12, marginBottom: 2 },
  transactionCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E7F0',
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  transactionHeading: { alignItems: 'flex-start', flexDirection: 'row', justifyContent: 'space-between' },
  transactionCopy: { flex: 1, paddingRight: 8 },
  transactionDescription: { color: '#17243A', fontSize: 14, fontWeight: '700' },
  counterparty: { color: '#66758A', fontSize: 12, marginTop: 4 },
  amount: { fontSize: 14, fontWeight: '700' },
  credit: { color: '#16804A' },
  debit: { color: '#B4232D' },
  transactionMeta: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  reference: { color: '#66758A', fontFamily: 'monospace', fontSize: 11 },
  transactionStatus: { color: '#59677C', fontSize: 11, textTransform: 'capitalize' },
  transactionDate: { color: '#8D98AA', fontSize: 11, marginTop: 6 },
  pagination: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  pageButton: { alignItems: 'center', justifyContent: 'center', minHeight: 44, minWidth: 88 },
  pageText: { color: '#66758A', fontSize: 12 },
  disclaimer: { color: '#66758A', fontSize: 11, marginTop: 8, textAlign: 'center' },
});
