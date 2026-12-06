import React from 'react';
import { Pressable, Text, TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import {
  MockPlatformOverviewProvider,
  usePlatformOverview,
} from '@finedge/core';
import type { PlatformOverview } from '@finedge/core';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ArchitectureScreen,
  FeatureStatusScreen,
} from '../src/features/platform';
import type { RootStackParamList } from '../src/shared/navigation/RootStackParamList';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {
  configurable: true,
  value: true,
});

jest.mock('@finedge/core', () => ({
  ...jest.requireActual('@finedge/core'),
  usePlatformOverview: jest.fn(),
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

type ArchitectureProps = NativeStackScreenProps<
  RootStackParamList,
  'Architecture'
>;
type FeatureStatusProps = NativeStackScreenProps<
  RootStackParamList,
  'FeatureStatus'
>;
const mockUsePlatformOverview = usePlatformOverview as jest.Mock;
let overview: PlatformOverview;

function setQueryResult(result: Record<string, unknown> = {}) {
  mockUsePlatformOverview.mockReturnValue({
    data: overview,
    isError: false,
    isLoading: false,
    refetch: jest.fn(),
    ...result,
  });
}

function renderArchitecture() {
  const navigation = { goBack: jest.fn() } as unknown as ArchitectureProps['navigation'];
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(
      <ArchitectureScreen
        navigation={navigation}
        route={{ key: 'Architecture', name: 'Architecture' }}
      />,
    );
  });
  return renderer;
}

function renderFeatureStatus() {
  const navigation = { goBack: jest.fn() } as unknown as FeatureStatusProps['navigation'];
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(
      <FeatureStatusScreen
        navigation={navigation}
        route={{ key: 'FeatureStatus', name: 'FeatureStatus' }}
      />,
    );
  });
  return renderer;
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

describe('platform screens', () => {
  beforeEach(async () => {
    mockUsePlatformOverview.mockReset();
    overview = await new MockPlatformOverviewProvider({
      delayMs: 0,
    }).getOverview({ workspaceId: 'ws_demo_01' });
    setQueryResult();
  });

  it('switches C4 map levels and displays the related components', () => {
    const renderer = renderArchitecture();

    act(() => pressText(renderer, 'Containers'));

    expect(
      renderer.root.findAllByType(Text).some(text => text.props.children === 'React Native'),
    ).toBe(true);
    expect(
      renderer.root.findAllByType(Text).some(text => text.props.children === 'HTTPS · typed API'),
    ).toBe(true);
    act(() => renderer.unmount());
  });

  it('validates feature search and filters the feature list', () => {
    const renderer = renderFeatureStatus();
    const search = renderer.root
      .findAllByType(TextInput)
      .find(input => input.props.accessibilityLabel === 'Search features');
    if (!search) throw new Error('Feature search input was not found.');

    act(() => search.props.onChangeText('p'));
    expect(
      renderer.root.findAllByType(Text).some(text =>
        String(text.props.children).includes('Enter at least 2 characters'),
      ),
    ).toBe(true);

    act(() => search.props.onChangeText('pay'));
    expect(
      renderer.root.findAllByType(Text).some(text => text.props.children === 'Payments'),
    ).toBe(true);
    expect(
      renderer.root.findAllByType(Text).some(text => text.props.children === 'Lending marketplace'),
    ).toBe(false);
    act(() => renderer.unmount());
  });

  it('announces query failures, retries, and renders empty architecture data', () => {
    const refetch = jest.fn();
    setQueryResult({ data: undefined, isError: true, refetch });
    const failed = renderArchitecture();

    act(() => pressText(failed, 'Try again'));
    expect(refetch).toHaveBeenCalledTimes(1);
    act(() => failed.unmount());

    setQueryResult({
      data: { ...overview, architectureLevels: [], features: [] },
    });
    const empty = renderArchitecture();
    expect(
      empty.root.findAllByType(Text).some(text =>
        text.props.children === 'No architecture maps yet',
      ),
    ).toBe(true);
    act(() => empty.unmount());
  });
});
