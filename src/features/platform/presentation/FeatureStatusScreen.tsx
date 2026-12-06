import { useState } from 'react';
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
  FeatureStatusFilterSchema,
  usePlatformOverview,
  type FeatureStatus,
  type PlatformOverview,
  type PlatformOverviewQueryResult,
} from '@finedge/core';
import type { RootStackParamList } from '../../../shared/navigation/RootStackParamList';

type Props = NativeStackScreenProps<RootStackParamList, 'FeatureStatus'>;
type StatusFilter = 'all' | FeatureStatus['status'];
const workspaceQuery = { workspaceId: 'ws_demo_01' };

const statuses: Array<{ label: string; value: StatusFilter }> = [
  { label: 'All', value: 'all' },
  { label: 'Planned', value: 'planned' },
  { label: 'In progress', value: 'in-progress' },
  { label: 'Validated', value: 'validated' },
  { label: 'Blocked', value: 'blocked' },
];

const statusLabels: Record<FeatureStatus['status'], string> = {
  planned: 'Planned',
  'in-progress': 'In progress',
  validated: 'Validated',
  blocked: 'Blocked',
};

export function FeatureStatusScreen({ navigation }: Props) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const query: PlatformOverviewQueryResult =
    usePlatformOverview(workspaceQuery);
  const { data, isError, isFetching, isLoading, refetch } = query;
  const overview: PlatformOverview | undefined = data;
  const features: FeatureStatus[] = overview?.features ?? [];
  const filterResult = FeatureStatusFilterSchema.safeParse({ search, status });
  const filterError = filterResult.success
    ? undefined
    : filterResult.error.issues[0]?.message;
  const filteredFeatures =
    !filterResult.success || !overview
      ? []
      : features.filter(feature => {
    const normalizedSearch = filterResult.data.search.toLocaleLowerCase();
          const matchesSearch =
            !normalizedSearch ||
            `${feature.name} ${feature.category} ${feature.summary}`
              .toLocaleLowerCase()
              .includes(normalizedSearch);
          const matchesStatus =
            filterResult.data.status === 'all' ||
            feature.status === filterResult.data.status;
          return matchesSearch && matchesStatus;
        });

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View accessibilityLiveRegion="polite" style={styles.stateCard}>
          <ActivityIndicator accessibilityLabel="Loading feature status" />
          <Text style={styles.stateText}>Loading feature status…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !overview) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.stateCard}>
          <Text accessibilityRole="alert" style={styles.error}>
            Feature status could not be loaded.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              refetch();
            }}
            style={styles.actionButton}>
            <Text style={styles.actionText}>Try again</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.goBack()}
            style={styles.actionButton}>
            <Text style={styles.actionText}>Back to dashboard</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const validatedCount = features.filter(
    feature => feature.status === 'validated',
  ).length;
  const activeCount = features.filter(
    feature => feature.status === 'in-progress',
  ).length;
  const blockedCount = features.filter(
    feature => feature.status === 'blocked',
  ).length;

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
          Feature status
        </Text>
        <Text style={styles.subtitle}>
          Delivery progress and evidence for this synthetic workspace.
        </Text>
        <Text accessibilityLiveRegion="polite" style={styles.environmentBadge}>
          {isFetching ? 'REFRESHING · SANDBOX' : 'LOADED · SANDBOX · SYNTHETIC'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isFetching }}
          disabled={isFetching}
          onPress={() => {
            refetch();
          }}
          style={styles.refreshButton}>
          <Text style={styles.refreshText}>
            {isFetching ? 'Refreshing status…' : 'Refresh status'}
          </Text>
        </Pressable>

        <View accessibilityLabel="Feature delivery summary" style={styles.summaryGrid}>
          <SummaryCard label="Total" value={features.length} />
          <SummaryCard label="Validated" value={validatedCount} tone="success" />
          <SummaryCard label="In progress" value={activeCount} tone="primary" />
          <SummaryCard label="Blocked" value={blockedCount} tone="warning" />
        </View>

        <View style={styles.filterCard}>
          <Text style={styles.label}>Search features</Text>
          <TextInput
            accessibilityLabel="Search features"
            accessibilityHint="Search feature name, category, or summary."
            autoCapitalize="none"
            onChangeText={setSearch}
            placeholder="Search by name or area"
            placeholderTextColor="#7B8798"
            style={[styles.searchInput, filterError ? styles.inputError : null]}
            value={search}
          />
          {filterError ? (
            <Text accessibilityRole="alert" style={styles.fieldError}>
              {filterError}
            </Text>
          ) : null}
          <Text style={styles.label}>Filter by status</Text>
          <View accessibilityLabel="Filter by feature status" style={styles.filters}>
            {statuses.map(option => (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected: status === option.value }}
                onPress={() => setStatus(option.value)}
                style={[
                  styles.filterChip,
                  status === option.value ? styles.filterChipSelected : null,
                ]}>
                <Text
                  style={[
                    styles.filterText,
                    status === option.value ? styles.filterTextSelected : null,
                  ]}>
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {features.length === 0 ? (
          <View style={styles.stateCard}>
            <Text accessibilityRole="header" style={styles.emptyTitle}>
              No feature data yet
            </Text>
            <Text style={styles.stateText}>
              Status updates will appear when features are published.
            </Text>
          </View>
        ) : filterError ? null : filteredFeatures.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateText}>
              No features match these filters.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSearch('');
                setStatus('all');
              }}
              style={styles.actionButton}>
              <Text style={styles.actionText}>Clear filters</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.featureList}>
            {filteredFeatures.map(feature => (
              <View key={feature.id} style={styles.featureCard}>
                <View style={styles.featureHeading}>
                  <View style={styles.featureTitleBlock}>
                    <Text style={styles.featureName}>{feature.name}</Text>
                    <Text style={styles.featureCategory}>{feature.category}</Text>
                  </View>
                  <View
                    accessibilityLabel={`Status: ${statusLabels[feature.status]}`}
                    style={[
                      styles.statusBadge,
                      getStatusStyle(feature.status),
                    ]}>
                    <Text style={styles.statusBadgeText}>
                      {statusLabels[feature.status]}
                    </Text>
                  </View>
                </View>
                <Text style={styles.featureSummary}>{feature.summary}</Text>
                <View
                  accessibilityLabel={`${feature.progressPercent}% complete`}
                  accessibilityRole="progressbar"
                  accessibilityValue={{
                    min: 0,
                    max: 100,
                    now: feature.progressPercent,
                  }}
                  style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressBar,
                      { width: `${feature.progressPercent}%` },
                    ]}
                  />
                </View>
                <Text style={styles.progressLabel}>
                  {feature.progressPercent}% complete
                </Text>
                <View style={styles.evidence}>
                  <Text style={styles.evidenceLabel}>Evidence / next gate</Text>
                  <Text style={styles.evidenceText}>{feature.evidence}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
        <Text style={styles.footer}>
          Demo workspace · Status does not imply production readiness
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function SummaryCard({
  label,
  tone,
  value,
}: {
  label: string;
  tone?: 'primary' | 'success' | 'warning';
  value: number;
}) {
  return (
    <View style={styles.summaryCard}>
      <Text style={[styles.summaryValue, tone ? getToneStyle(tone) : null]}>
        {value}
      </Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7FB' },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    maxWidth: 680,
    padding: 20,
    width: '100%',
  },
  backButton: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  backText: { color: '#3157C8', fontSize: 15, fontWeight: '600' },
  title: { color: '#17243A', fontSize: 28, fontWeight: '700', marginTop: 8 },
  subtitle: { color: '#66758A', fontSize: 14, lineHeight: 20, marginTop: 8 },
  environmentBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#E8EFFD',
    borderRadius: 16,
    color: '#3157C8',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 14,
    overflow: 'hidden',
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  refreshButton: { alignSelf: 'flex-end', justifyContent: 'center', minHeight: 44, paddingHorizontal: 10 },
  refreshText: { color: '#3157C8', fontSize: 13, fontWeight: '700' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 18 },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E7F0',
    borderRadius: 11,
    borderWidth: 1,
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 80,
    padding: 13,
  },
  summaryValue: { color: '#17243A', fontSize: 23, fontWeight: '700' },
  summaryLabel: { color: '#66758A', fontSize: 12, marginTop: 4 },
  tone_primary: { color: '#3157C8' },
  tone_success: { color: '#16804A' },
  tone_warning: { color: '#A15C00' },
  filterCard: { backgroundColor: '#FFFFFF', borderRadius: 12, marginTop: 16, padding: 16 },
  label: { color: '#33445E', fontSize: 13, fontWeight: '600', marginBottom: 7 },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderRadius: 9,
    borderWidth: 1,
    color: '#17243A',
    fontSize: 14,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  inputError: { borderColor: '#B4232D' },
  fieldError: { color: '#B4232D', fontSize: 12, marginTop: 5 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  filterChip: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 37,
    paddingHorizontal: 11,
  },
  filterChipSelected: { backgroundColor: '#173A86', borderColor: '#173A86' },
  filterText: { color: '#33445E', fontSize: 12, fontWeight: '600' },
  filterTextSelected: { color: '#FFFFFF' },
  featureList: { gap: 11, marginTop: 14 },
  featureCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16 },
  featureHeading: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  featureTitleBlock: { flex: 1, paddingRight: 4 },
  featureName: { color: '#17243A', fontSize: 16, fontWeight: '700' },
  featureCategory: { color: '#66758A', fontSize: 12, marginTop: 4 },
  statusBadge: { borderRadius: 14, paddingHorizontal: 9, paddingVertical: 5 },
  status_planned: { backgroundColor: '#EEF1F5' },
  status_in_progress: { backgroundColor: '#E8EFFD' },
  status_validated: { backgroundColor: '#E7F6EE' },
  status_blocked: { backgroundColor: '#FFF2DE' },
  statusBadgeText: { color: '#33445E', fontSize: 10, fontWeight: '700' },
  featureSummary: { color: '#59677C', fontSize: 13, lineHeight: 19, marginTop: 12 },
  progressTrack: {
    backgroundColor: '#E9EDF3',
    borderRadius: 5,
    height: 7,
    marginTop: 14,
    overflow: 'hidden',
  },
  progressBar: { backgroundColor: '#3157C8', borderRadius: 5, height: '100%' },
  progressLabel: { color: '#66758A', fontSize: 11, marginTop: 5, textAlign: 'right' },
  evidence: { borderTopColor: '#EEF1F5', borderTopWidth: 1, marginTop: 12, paddingTop: 10 },
  evidenceLabel: { color: '#33445E', fontSize: 11, fontWeight: '700' },
  evidenceText: { color: '#66758A', fontSize: 12, lineHeight: 18, marginTop: 4 },
  stateCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    justifyContent: 'center',
    marginTop: 14,
    minHeight: 135,
    padding: 20,
  },
  stateText: { color: '#59677C', fontSize: 14, lineHeight: 20, marginTop: 8, textAlign: 'center' },
  emptyTitle: { color: '#17243A', fontSize: 19, fontWeight: '700' },
  error: { color: '#B4232D', fontSize: 15, textAlign: 'center' },
  actionButton: { alignItems: 'center', justifyContent: 'center', marginTop: 8, minHeight: 44, paddingHorizontal: 12 },
  actionText: { color: '#3157C8', fontSize: 14, fontWeight: '700' },
  footer: { color: '#66758A', fontSize: 12, marginVertical: 16, textAlign: 'center' },
});

function getStatusStyle(status: FeatureStatus['status']) {
  switch (status) {
    case 'planned':
      return styles.status_planned;
    case 'in-progress':
      return styles.status_in_progress;
    case 'validated':
      return styles.status_validated;
    case 'blocked':
      return styles.status_blocked;
  }
}

function getToneStyle(tone: 'primary' | 'success' | 'warning') {
  switch (tone) {
    case 'primary':
      return styles.tone_primary;
    case 'success':
      return styles.tone_success;
    case 'warning':
      return styles.tone_warning;
  }
}
