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
  DEMO_TENANT_ID,
  formatCurrency,
  useAccountOverview,
  type AccountApi,
} from '@finedge/core';
import type { RootStackParamList } from '../../../shared/navigation/RootStackParamList';

type Props = NativeStackScreenProps<RootStackParamList, 'AccountOverview'> & {
  api?: AccountApi;
};

const overviewQuery = { tenantId: DEMO_TENANT_ID };

export function AccountOverviewScreen({ navigation, api }: Props) {
  const { data, error, isError, isFetching, isLoading, refetch } =
    useAccountOverview(overviewQuery, api);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View accessibilityLiveRegion="polite" style={styles.stateCard}>
          <ActivityIndicator accessibilityLabel="Loading accounts" />
          <Text style={styles.stateText}>Loading account balances…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !data) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.stateCard}>
          <Text accessibilityRole="alert" style={styles.error}>
            {error?.message ?? 'Accounts could not be loaded.'}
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
      </SafeAreaView>
    );
  }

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
          Accounts
        </Text>
        <Text style={styles.subtitle}>
          Synthetic balances are shown separately by currency.
        </Text>
        {data.accounts.length === 0 ? (
          <View style={styles.stateCard} accessibilityLiveRegion="polite">
            <Text style={styles.stateText}>No accounts are available yet.</Text>
          </View>
        ) : (
          <View style={styles.accountList}>
            {data.accounts.map(account => (
              <Pressable
                accessibilityLabel={`${account.displayName}, ${account.currency}, balance ${formatCurrency(
                  account.balanceMinorUnits / 100,
                  account.currency,
                  'en-US',
                )}, available ${formatCurrency(
                  account.availableBalanceMinorUnits / 100,
                  account.currency,
                  'en-US',
                )}, ${account.status}. View transactions`}
                accessibilityRole="button"
                key={account.id}
                onPress={() =>
                  navigation.navigate('AccountTransactions', {
                    accountId: account.id,
                  })
                }
                style={({ pressed }) => [
                  styles.accountCard,
                  pressed ? styles.accountCardPressed : null,
                ]}>
                <View style={styles.accountHeading}>
                  <View style={styles.accountHeadingText}>
                    <Text style={styles.accountType}>
                      {account.accountType}
                    </Text>
                    <Text style={styles.accountName}>
                      {account.displayName}
                    </Text>
                  </View>
                  <Text style={styles.currency}>{account.currency}</Text>
                </View>
                <View style={styles.balanceRow}>
                  <Text style={styles.balanceLabel}>Current balance</Text>
                  <Text style={styles.balance}>
                    {formatCurrency(
                      account.balanceMinorUnits / 100,
                      account.currency,
                      'en-US',
                    )}
                  </Text>
                </View>
                <View style={styles.balanceRow}>
                  <Text style={styles.balanceLabel}>Available</Text>
                  <Text style={styles.availableBalance}>
                    {formatCurrency(
                      account.availableBalanceMinorUnits / 100,
                      account.currency,
                      'en-US',
                    )}
                  </Text>
                </View>
                <Text style={styles.accountFooter}>
                  {account.status} · View transaction history
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        <Text style={styles.disclaimer}>
          Demo environment · Synthetic data only · No real funds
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
    maxWidth: 680,
    padding: 20,
    width: '100%',
  },
  backButton: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  backText: { color: '#3157C8', fontSize: 15, fontWeight: '600' },
  title: { color: '#17243A', fontSize: 28, fontWeight: '700', marginTop: 4 },
  subtitle: { color: '#66758A', fontSize: 13, marginBottom: 8 },
  accountList: { gap: 12 },
  accountCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E7F0',
    borderRadius: 14,
    borderWidth: 1,
    padding: 18,
  },
  accountCardPressed: { opacity: 0.8 },
  accountHeading: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  accountHeadingText: { flex: 1, paddingRight: 12 },
  accountType: {
    color: '#3157C8',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  accountName: {
    color: '#17243A',
    fontSize: 17,
    fontWeight: '700',
    marginTop: 5,
  },
  currency: {
    backgroundColor: '#EDF3FF',
    borderRadius: 14,
    color: '#244C9E',
    fontSize: 12,
    fontWeight: '700',
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  balanceRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 9,
  },
  balanceLabel: { color: '#66758A', fontSize: 13 },
  balance: { color: '#17243A', fontSize: 17, fontWeight: '700' },
  availableBalance: { color: '#3157C8', fontSize: 15, fontWeight: '600' },
  accountFooter: {
    borderTopColor: '#EEF1F5',
    borderTopWidth: 1,
    color: '#66758A',
    fontSize: 12,
    marginTop: 16,
    paddingTop: 12,
    textTransform: 'capitalize',
  },
  stateCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    justifyContent: 'center',
    minHeight: 140,
    padding: 20,
  },
  stateText: { color: '#59677C', fontSize: 14, marginTop: 10, textAlign: 'center' },
  error: { color: '#B4232D', fontSize: 14, textAlign: 'center' },
  actionButton: { alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: 12 },
  actionText: { color: '#3157C8', fontSize: 14, fontWeight: '700' },
  disclaimer: {
    color: '#66758A',
    fontSize: 12,
    marginTop: 10,
    textAlign: 'center',
  },
});
