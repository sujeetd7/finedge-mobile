import React from 'react';
import { Linking, Pressable, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ApiHealthError } from '../src/shared/api/ApiHealthClient';
import { useApiHealth } from '../src/shared/api/useApiHealth';
import type { RootStackParamList } from '../src/shared/navigation/RootStackParamList';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ApiExplorerScreen, ApiStatusBanner } from '../src/features/platform';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {
  configurable: true,
  value: true,
});

jest.mock('../src/shared/api/useApiHealth', () => ({
  useApiHealth: jest.fn(),
}));
jest.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator',
  Linking: { openURL: jest.fn() },
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  StyleSheet: { create: (styles: object) => styles },
  Text: 'Text',
  View: 'View',
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
}));

type Props = NativeStackScreenProps<RootStackParamList, 'ApiExplorer'>;
const mockUseApiHealth = useApiHealth as jest.Mock;

function renderScreen() {
  const navigation = { goBack: jest.fn() } as unknown as Props['navigation'];
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(
      <ApiExplorerScreen
        navigation={navigation}
        route={{ key: 'ApiExplorer', name: 'ApiExplorer' }}
      />,
    );
  });
  return renderer;
}

function pressText(renderer: TestRenderer.ReactTestRenderer, label: string) {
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

function getTextContent(value: unknown): string {
  return Array.isArray(value) ? value.map(getTextContent).join('') : String(value);
}

describe('API explorer screen', () => {
  beforeEach(() => {
    mockUseApiHealth.mockReset();
    jest.mocked(Linking.openURL).mockReset();
    mockUseApiHealth.mockImplementation((endpoint: string) => ({
      data:
        endpoint === '/health/live'
          ? { status: 'ok', httpStatus: 200, checks: [], requestId: 'live-01' }
          : {
              status: 'ok',
              httpStatus: 200,
              checks: [{ name: 'http-server', status: 'ok' }],
              requestId: 'ready-01',
            },
      error: null,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: jest.fn(),
    }));
  });

  it('shows live health, readiness checks, and the OpenAPI contract entry', () => {
    const renderer = renderScreen();
    const text = renderer.root.findAllByType(Text);

    expect(text.some(node => node.props.children === 'API explorer')).toBe(true);
    expect(text.some(node =>
      getTextContent(node.props.children).includes('GET /health/live'),
    )).toBe(true);
    expect(text.some(node => node.props.children === 'http-server')).toBe(true);
    expect(text.some(node => node.props.children === 'Open OpenAPI YAML')).toBe(true);
    act(() => renderer.unmount());
  });

  it('announces endpoint loading while health checks are pending', () => {
    mockUseApiHealth.mockReturnValue({
      data: undefined,
      error: null,
      isError: false,
      isFetching: true,
      isLoading: true,
      refetch: jest.fn(),
    });
    const renderer = renderScreen();

    expect(
      renderer.root.findAllByType(Text).some(node =>
        node.props.children === 'Checking endpoint…',
      ),
    ).toBe(true);
    act(() => renderer.unmount());
  });

  it('shows retryable endpoint errors with their request ID', () => {
    const retry = jest.fn();
    mockUseApiHealth.mockImplementation((endpoint: string) =>
      endpoint === '/health/live'
        ? {
            error: new ApiHealthError('The API could not be reached.', 'NETWORK_ERROR'),
            isError: true,
            isFetching: false,
            isLoading: false,
            refetch: retry,
          }
        : {
            data: {
              status: 'degraded',
              httpStatus: 503,
              checks: [{ name: 'database', status: 'degraded' }],
              requestId: 'ready-failure-9',
            },
            isError: false,
            isFetching: false,
            isLoading: false,
            refetch: jest.fn(),
          },
    );
    const renderer = renderScreen();

    expect(
      renderer.root.findAllByType(Text).some(node =>
        String(node.props.children).includes('The API could not be reached.'),
      ),
    ).toBe(true);
    expect(
      renderer.root.findAllByType(Text).some(node =>
        String(node.props.children).includes('ready-failure-9'),
      ),
    ).toBe(true);
    act(() => pressText(renderer, 'Check again'));
    expect(retry).toHaveBeenCalledTimes(1);
    act(() => renderer.unmount());
  });

  it('reports contract-link failures accessibly', async () => {
    jest.mocked(Linking.openURL).mockRejectedValue(new Error('no handler'));
    const renderer = renderScreen();

    await act(async () => {
      pressText(renderer, 'Open OpenAPI YAML');
      await Promise.resolve();
    });

    expect(
      renderer.root.findAllByType(Text).some(node =>
        node.props.children === 'The OpenAPI contract could not be opened.',
      ),
    ).toBe(true);
    act(() => renderer.unmount());
  });

  it('shows a global readiness error banner with correlation details', () => {
    const openStatus = jest.fn();
    mockUseApiHealth.mockReturnValue({
      data: undefined,
      error: new ApiHealthError(
        'The API could not be reached.',
        'NETWORK_ERROR',
        undefined,
        'shell-request-7',
      ),
      isError: true,
      isFetching: false,
      isLoading: false,
      refetch: jest.fn(),
    });
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <ApiStatusBanner enabled onPress={openStatus} />,
      );
    });

    expect(
      renderer.root.findAllByType(Text).some(node =>
        getTextContent(node.props.children).includes('API could not be reached'),
      ),
    ).toBe(true);
    expect(
      renderer.root.findAllByType(Text).some(node =>
        getTextContent(node.props.children).includes('shell-request-7'),
      ),
    ).toBe(true);
    act(() => pressText(renderer, 'API status'));
    expect(openStatus).toHaveBeenCalledTimes(1);
    act(() => renderer.unmount());
  });

  it('keeps the app shell clear when readiness succeeds', () => {
    mockUseApiHealth.mockReturnValue({
      data: { status: 'ok', httpStatus: 200, checks: [] },
      error: null,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: jest.fn(),
    });
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <ApiStatusBanner enabled onPress={jest.fn()} />,
      );
    });
    expect(renderer.toJSON()).toBeNull();
    act(() => renderer.unmount());
  });

  it('surfaces degraded readiness in the app shell without a transport error', () => {
    mockUseApiHealth.mockReturnValue({
      data: {
        status: 'degraded',
        httpStatus: 503,
        checks: [{ name: 'database', status: 'degraded' }],
        requestId: 'degraded-request-4',
      },
      error: null,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: jest.fn(),
    });
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <ApiStatusBanner enabled onPress={jest.fn()} />,
      );
    });

    expect(
      renderer.root.findAllByType(Text).some(node =>
        node.props.children === 'API is not ready. Demo data remains synthetic.',
      ),
    ).toBe(true);
    act(() => renderer.unmount());
  });
});
