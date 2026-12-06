import React from 'react';
import { Pressable, Text, TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { useCreatePaymentMutation } from '@finedge/core';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CreatePaymentScreen } from '../src/features/payments';
import type { RootStackParamList } from '../src/shared/navigation/RootStackParamList';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {
  configurable: true,
  value: true,
});

jest.mock('@finedge/core', () => ({
  ...jest.requireActual('@finedge/core'),
  useCreatePaymentMutation: jest.fn(),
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

type Props = NativeStackScreenProps<RootStackParamList, 'CreatePayment'>;
const mockCreatePayment = jest.fn();
const mockUseCreatePaymentMutation = useCreatePaymentMutation as jest.Mock;
const requestInput = {
  amount: '0.01',
  currency: 'USD' as const,
  customerId: 'cus_synthetic_01',
  customerName: 'Demo Customer',
  customerEmail: 'demo@example.test',
  paymentMethod: 'card' as const,
};
const createdPayment = {
  id: 'pay_demo_1050',
  amountMinorUnits: 1,
  currency: 'USD',
  customer: {
    id: 'cus_synthetic_01',
    name: 'Demo Customer',
    email: 'demo@example.test',
  },
  paymentMethod: 'card',
  status: 'created',
  createdAt: '2026-12-03T00:00:00.000Z',
  statusHistory: [
    { status: 'created', occurredAt: '2026-12-03T00:00:00.000Z' },
  ],
};

function renderScreen() {
  const navigation = { goBack: jest.fn() } as unknown as Props['navigation'];
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(
      <CreatePaymentScreen
        navigation={navigation}
        route={{ key: 'CreatePayment', name: 'CreatePayment' }}
      />,
    );
  });
  return renderer;
}

function pressButton(
  renderer: TestRenderer.ReactTestRenderer,
  label: string,
): Promise<void> | void {
  const button = renderer.root
    .findAllByType(Pressable)
    .find(candidate =>
      candidate
        .findAllByType(Text)
        .some(text => text.props.children === label),
    );
  if (!button) throw new Error(`Button "${label}" was not found.`);
  return button.props.onPress();
}

function fillRequest(renderer: TestRenderer.ReactTestRenderer) {
  const fields: Record<string, string> = {
    Amount: requestInput.amount,
    'Customer ID': requestInput.customerId,
    'Customer name': requestInput.customerName,
    'Customer email': requestInput.customerEmail,
  };
  for (const [label, value] of Object.entries(fields)) {
    const input = renderer.root
      .findAllByType(TextInput)
      .find(candidate => candidate.props.accessibilityLabel === label);
    if (!input) throw new Error(`Input "${label}" was not found.`);
    act(() => input.props.onChangeText(value));
  }
}

describe('CreatePaymentScreen', () => {
  beforeEach(() => {
    mockCreatePayment.mockReset().mockReturnValue({
      unwrap: () => Promise.resolve(createdPayment),
    });
    mockUseCreatePaymentMutation.mockReturnValue([
      mockCreatePayment,
      { isLoading: false },
    ]);
  });

  it('shows field validation errors and does not advance with empty customer data', () => {
    const renderer = renderScreen();

    act(() => {
      pressButton(renderer, 'Review payment');
    });

    expect(renderer.root.findAllByProps({ accessibilityRole: 'alert' }).length)
      .toBeGreaterThan(0);
    expect(
      renderer.root.findAllByType(Text).some(text =>
        String(text.props.children).includes('Select a customer.'),
      ),
    ).toBe(true);
    expect(
      renderer.root.findAllByType(Text).some(text =>
        text.props.children === 'Confirm request',
      ),
    ).toBe(false);

    act(() => renderer.unmount());
  });

  it('shows a failure result and retry action when request creation rejects', async () => {
    mockCreatePayment.mockReturnValue({
      unwrap: () => Promise.reject(new Error('Service unavailable')),
    });
    const renderer = renderScreen();
    fillRequest(renderer);
    act(() => {
      pressButton(renderer, 'Review payment');
    });

    await act(async () => {
      await pressButton(renderer, 'Confirm request');
    });
    expect(
      renderer.root.findAllByType(Text).some(text => text.props.children === 'Request not created'),
    ).toBe(true);
    expect(
      renderer.root.findAllByType(Text).some(text => text.props.children === 'Service unavailable'),
    ).toBe(true);
    expect(
      renderer.root.findAllByType(Text).some(text => text.props.children === 'Try again'),
    ).toBe(true);

    act(() => renderer.unmount());
  });

  it('creates one request after confirmation, even when confirm is tapped twice', async () => {
    const renderer = renderScreen();
    fillRequest(renderer);

    act(() => {
      pressButton(renderer, 'Review payment');
    });
    expect(
      renderer.root.findAllByType(Text).some(text => text.props.children === 'Review payment'),
    ).toBe(true);

    await act(async () => {
      const firstTap = pressButton(renderer, 'Confirm request');
      const secondTap = pressButton(renderer, 'Confirm request');
      await Promise.all([firstTap, secondTap]);
    });
    expect(
      renderer.root.findAllByType(Text).some(text => text.props.children === 'Request created'),
    ).toBe(true);
    expect(
      renderer.root.findAllByType(Text).some(text =>
        String(text.props.children).includes('pay_demo_1050'),
      ),
    ).toBe(true);
    expect(mockCreatePayment).toHaveBeenCalledTimes(1);
    expect(mockCreatePayment).toHaveBeenCalledWith(requestInput);
    act(() => renderer.unmount());
  });
});
