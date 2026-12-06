import React from 'react';
import { Pressable, Text, TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import {
  DEMO_TENANT_ID,
  useAccountOverview,
  useAccountTransactions,
} from '@finedge/core';
import type {
  AccountOverview,
  AccountTransactionsPage,
} from '@finedge/core';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AccountOverviewScreen,
  AccountTransactionsScreen,
} from '../src/features/accounts';
import type { RootStackParamList } from '../src/shared/navigation/RootStackParamList';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {
  configurable: true,
  value: true,
});

jest.mock('@finedge/core', () => ({
  ...jest.requireActual('@finedge/core'),
  useAccountOverview: jest.fn(),
  useAccountTransactions: jest.fn(),
}));
jest.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator',
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  StyleSheet: { create: (styles: object) => styles },
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
}));

type OverviewProps = NativeStackScreenProps<
  RootStackParamList,
  'AccountOverview'
>;
type TransactionsProps = NativeStackScreenProps<
  RootStackParamList,
  'AccountTransactions'
>;

const mockUseAccountOverview = useAccountOverview as jest.Mock;
const mockUseAccountTransactions = useAccountTransactions as jest.Mock;
const accountId = 'c0000000-0000-4000-8000-000000000001';
const accountOverview: AccountOverview = {
  tenantId: DEMO_TENANT_ID,
  generatedAt: '2026-12-06T10:00:00.000Z',
  accounts: [
    {
      id: accountId,
      tenantId: DEMO_TENANT_ID,
      displayName: 'Operating account',
      accountType: 'operating',
      currency: 'USD',
      balanceMinorUnits: 245890,
      availableBalanceMinorUnits: 238320,
      status: 'active',
      createdAt: '2025-01-15T10:00:00.000Z',
      updatedAt: '2026-12-05T16:30:00.000Z',
    },
  ],
};
const transactions: AccountTransactionsPage = {
  tenantId: DEMO_TENANT_ID,
  accountId,
  page: 1,
  pageSize: 10,
  total: 11,
  hasNextPage: true,
  items: [
    {
      id: 'txn_demo_3001',
      tenantId: DEMO_TENANT_ID,
      accountId,
      reference: 'ref_demo_3001',
      type: 'payment',
      direction: 'debit',
      status: 'posted',
      amountMinorUnits: 4250,
      currency: 'USD',
      description: 'Demo supply purchase',
      counterpartyLabel: 'Sample Supply Co.',
      occurredAt: '2026-12-05T14:18:00.000Z',
    },
  ],
};

function setQueryResults({
  overview = {},
  transactionPage = {},
}: {
  overview?: Record<string, unknown>;
  transactionPage?: Record<string, unknown>;
} = {}) {
  mockUseAccountOverview.mockReturnValue({
    data: accountOverview,
    error: undefined,
    isError: false,
    isFetching: false,
    isLoading: false,
    refetch: jest.fn(),
    ...overview,
  });
  mockUseAccountTransactions.mockReturnValue({
    data: transactions,
    error: undefined,
    isError: false,
    isFetching: false,
    isLoading: false,
    refetch: jest.fn(),
    ...transactionPage,
  });
}

function renderOverview() {
  const navigation = {
    goBack: jest.fn(),
    navigate: jest.fn(),
  } as unknown as OverviewProps['navigation'];
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(
      <AccountOverviewScreen
        navigation={navigation}
        route={{ key: 'AccountOverview', name: 'AccountOverview' }}
      />,
    );
  });
  return { renderer, navigation };
}

function renderTransactions() {
  const navigation = { goBack: jest.fn() } as unknown as TransactionsProps['navigation'];
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(
      <AccountTransactionsScreen
        navigation={navigation}
        route={{
          key: 'AccountTransactions',
          name: 'AccountTransactions',
          params: { accountId },
        }}
      />,
    );
  });
  return { renderer, navigation };
}

function pressText(
  renderer: TestRenderer.ReactTestRenderer,
  label: string,
) {
  const button = renderer.root
    .findAllByType(Pressable)
    .find(candidate =>
      candidate
        .findAllByType(Text)
        .some(text => String(text.props.children) === label),
    );
  if (!button) throw new Error(`Button "${label}" was not found.`);
  button.props.onPress();
}

describe('account screens', () => {
  beforeEach(() => {
    mockUseAccountOverview.mockReset();
    mockUseAccountTransactions.mockReset();
    setQueryResults();
  });

  it('renders account balances and navigates to the selected account history', () => {
    const { renderer, navigation } = renderOverview();

    expect(
      renderer.root.findAllByType(Text).some(text => text.props.children === 'Accounts'),
    ).toBe(true);
    expect(
      renderer.root.findAllByType(Text).some(text => text.props.children === '$2,458.90'),
    ).toBe(true);
    const card = renderer.root
      .findAllByType(Pressable)
      .find(button => String(button.props.accessibilityLabel).includes('Operating account'));
    if (!card) throw new Error('Account card was not found.');
    act(() => card.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('AccountTransactions', {
      accountId,
    });
    act(() => renderer.unmount());
  });

  it('shows loading, failure/retry, and empty account states', () => {
    setQueryResults({ overview: { data: undefined, isLoading: true } });
    const loading = renderOverview();
    expect(
      loading.renderer.root.findAllByType(Text).some(text =>
        String(text.props.children).includes('Loading account balances'),
      ),
    ).toBe(true);
    act(() => loading.renderer.unmount());

    const refetch = jest.fn();
    setQueryResults({
      overview: {
        data: undefined,
        error: { message: 'Synthetic account API unavailable.' },
        isError: true,
        refetch,
      },
    });
    const failed = renderOverview();
    act(() => pressText(failed.renderer, 'Try again'));
    expect(refetch).toHaveBeenCalledTimes(1);
    act(() => failed.renderer.unmount());

    setQueryResults({ overview: { data: { ...accountOverview, accounts: [] } } });
    const empty = renderOverview();
    expect(
      empty.renderer.root.findAllByType(Text).some(text =>
        text.props.children === 'No accounts are available yet.',
      ),
    ).toBe(true);
    act(() => empty.renderer.unmount());
  });

  it('validates filters, renders account transactions, and paginates safely', () => {
    const { renderer } = renderTransactions();
    const search = renderer.root
      .findAllByType(TextInput)
      .find(input => input.props.accessibilityLabel === 'Search transactions');
    if (!search) throw new Error('Transaction search input was not found.');
    act(() => search.props.onChangeText('x'));
    expect(
      renderer.root.findAllByType(Text).some(text =>
        String(text.props.children).includes('Enter at least 2 characters'),
      ),
    ).toBe(true);
    expect(
      mockUseAccountTransactions.mock.calls.at(-1)?.[2],
    ).toBe(false);

    act(() => search.props.onChangeText(''));
    expect(
      renderer.root.findAllByType(Text).some(text =>
        text.props.children === 'Demo supply purchase',
      ),
    ).toBe(true);
    expect(
      renderer.root.findAllByType(Text).some(text =>
        JSON.stringify(text.props.children).includes('$42.50'),
      ),
    ).toBe(true);
    act(() => pressText(renderer, 'Money in'));
    expect(
      mockUseAccountTransactions.mock.calls.at(-1)?.[0].direction,
    ).toBe('credit');
    act(() => pressText(renderer, 'Next'));
    expect(mockUseAccountTransactions.mock.calls.at(-1)?.[0].page).toBe(2);
    act(() => renderer.unmount());
  });

  it('shows transaction loading, retryable failure, and empty states', () => {
    setQueryResults({
      transactionPage: { data: undefined, isLoading: true },
    });
    const loading = renderTransactions();
    expect(
      loading.renderer.root.findAllByType(Text).some(text =>
        String(text.props.children).includes('Loading transaction history'),
      ),
    ).toBe(true);
    act(() => loading.renderer.unmount());

    const refetch = jest.fn();
    setQueryResults({
      transactionPage: {
        data: undefined,
        error: { message: 'Synthetic transaction API unavailable.' },
        isError: true,
        refetch,
      },
    });
    const failed = renderTransactions();
    act(() => pressText(failed.renderer, 'Try again'));
    expect(refetch).toHaveBeenCalledTimes(1);
    act(() => failed.renderer.unmount());

    setQueryResults({
      transactionPage: {
        data: { ...transactions, items: [], total: 0 },
      },
    });
    const empty = renderTransactions();
    expect(
      empty.renderer.root.findAllByType(Text).some(text =>
        text.props.children === 'No transactions found.',
      ),
    ).toBe(true);
    act(() => empty.renderer.unmount());
  });
});
