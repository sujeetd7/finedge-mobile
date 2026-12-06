import { useState } from 'react';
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
import { formatCurrency, useGetPaymentsQuery } from '@finedge/core';
import type { RootStackParamList } from '../../../shared/navigation/RootStackParamList';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'> & {
  logout(): Promise<void>;
};

export function HomeScreen({ navigation, route, logout }: Props) {
  const { data: payments, isError, isLoading, refetch } = useGetPaymentsQuery();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const signOut = async () => {
    setLogoutError(null);
    setIsSigningOut(true);
    try {
      await logout();
      navigation.replace('Login');
    } catch {
      setLogoutError('Unable to sign out. Please try again.');
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>FINEDGE MERCHANT</Text>
            <Text accessibilityRole="header" style={styles.title}>
              Welcome, {route.params.displayName}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isSigningOut }}
            disabled={isSigningOut}
            onPress={signOut}
            style={styles.signOutButton}>
            <Text style={styles.signOutText}>
              {isSigningOut ? 'Signing out…' : 'Sign out'}
            </Text>
          </Pressable>
        </View>

        {logoutError ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {logoutError}
          </Text>
        ) : null}

        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Recent payments</Text>
          <Text style={styles.summaryDescription}>
            Synthetic sandbox activity. No real funds.
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('AccountOverview')}
          style={styles.historyButton}>
          <Text style={styles.historyButtonText}>Accounts</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('CreatePayment')}
          style={styles.createPaymentButton}>
          <Text style={styles.createPaymentButtonText}>
            Create payment request
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('PaymentHistory')}
          style={styles.historyButton}>
          <Text style={styles.historyButtonText}>View payment history</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('ApiExplorer')}
          style={styles.historyButton}>
          <Text style={styles.historyButtonText}>API explorer & health</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Architecture')}
          style={styles.historyButton}>
          <Text style={styles.historyButtonText}>C4 architecture maps</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('FeatureStatus')}
          style={styles.historyButton}>
          <Text style={styles.historyButtonText}>Feature status</Text>
        </Pressable>

        {isLoading ? (
          <View accessibilityLiveRegion="polite" style={styles.stateCard}>
            <ActivityIndicator accessibilityLabel="Loading payments" />
            <Text style={styles.stateText}>Loading payments…</Text>
          </View>
        ) : isError ? (
          <View accessibilityLiveRegion="polite" style={styles.stateCard}>
            <Text accessibilityRole="alert" style={styles.error}>
              Payments could not be loaded.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={refetch}
              style={styles.retryButton}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : payments?.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateText}>No payments yet.</Text>
          </View>
        ) : (
          <View style={styles.paymentList}>
            {(payments ?? []).map(payment => (
              <View
                key={payment.id}
                accessibilityLabel={`${payment.customer.name}, ${formatCurrency(
                  payment.amountMinorUnits / 100,
                  payment.currency,
                )}, ${payment.status}`}
                style={styles.paymentRow}>
                <View style={styles.paymentDetails}>
                  <Text style={styles.customerName}>
                    {payment.customer.name}
                  </Text>
                  <Text style={styles.paymentMeta}>
                    {payment.id} · {payment.status}
                  </Text>
                </View>
                <Text style={styles.amount}>
                  {formatCurrency(
                    payment.amountMinorUnits / 100,
                    payment.currency,
                  )}
                </Text>
              </View>
            ))}
          </View>
        )}
        <Text style={styles.disclaimer}>Demo environment · No real funds</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7FB',
  },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    maxWidth: 640,
    padding: 24,
    width: '100%',
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  eyebrow: {
    color: '#3157C8',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  signOutButton: {
    alignItems: 'center',
    borderColor: '#CBD5E1',
    borderRadius: 9,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 14,
  },
  signOutText: { color: '#24344D', fontSize: 14, fontWeight: '600' },
  title: {
    color: '#17243A',
    fontSize: 24,
    fontWeight: '700',
    marginTop: 12,
  },
  summaryCard: {
    backgroundColor: '#173A86',
    borderRadius: 16,
    marginBottom: 20,
    padding: 22,
  },
  summaryLabel: { color: '#FFFFFF', fontSize: 19, fontWeight: '700' },
  summaryDescription: { color: '#DDE7FF', fontSize: 13, marginTop: 8 },
  historyButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    marginBottom: 16,
    minHeight: 48,
  },
  historyButtonText: { color: '#3157C8', fontSize: 14, fontWeight: '700' },
  createPaymentButton: {
    alignItems: 'center',
    backgroundColor: '#3157C8',
    borderRadius: 10,
    justifyContent: 'center',
    marginBottom: 10,
    minHeight: 48,
  },
  createPaymentButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  stateCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    justifyContent: 'center',
    minHeight: 110,
    padding: 20,
  },
  stateText: { color: '#59677C', fontSize: 14, marginTop: 10 },
  paymentList: { gap: 10 },
  paymentRow: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 74,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  paymentDetails: { flex: 1, paddingRight: 12 },
  customerName: { color: '#17243A', fontSize: 15, fontWeight: '600' },
  paymentMeta: { color: '#66758A', fontSize: 12, marginTop: 5 },
  amount: { color: '#17243A', fontSize: 15, fontWeight: '700' },
  error: { color: '#B4232D', fontSize: 14, textAlign: 'center' },
  retryButton: { justifyContent: 'center', marginTop: 10, minHeight: 40 },
  retryText: { color: '#3157C8', fontSize: 14, fontWeight: '700' },
  disclaimer: {
    color: '#66758A',
    fontSize: 12,
    marginTop: 24,
    textAlign: 'center',
  },
});
