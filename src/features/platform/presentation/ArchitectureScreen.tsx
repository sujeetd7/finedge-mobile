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
import {
  usePlatformOverview,
  type ArchitectureLevel,
  type PlatformOverview,
  type PlatformOverviewQueryResult,
} from '@finedge/core';
import type { RootStackParamList } from '../../../shared/navigation/RootStackParamList';

type Props = NativeStackScreenProps<RootStackParamList, 'Architecture'>;

const workspaceQuery = { workspaceId: 'ws_demo_01' };

export function ArchitectureScreen({ navigation }: Props) {
  const [selectedLevel, setSelectedLevel] =
    useState<ArchitectureLevel['id']>('context');
  const query: PlatformOverviewQueryResult =
    usePlatformOverview(workspaceQuery);
  const { data, isError, isFetching, isLoading, refetch } = query;
  const overview: PlatformOverview | undefined = data;
  const architectureLevels: ArchitectureLevel[] =
    overview?.architectureLevels ?? [];

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View accessibilityLiveRegion="polite" style={styles.stateCard}>
          <ActivityIndicator accessibilityLabel="Loading architecture maps" />
          <Text style={styles.stateText}>Loading architecture maps…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !overview) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.stateCard}>
          <Text accessibilityRole="alert" style={styles.error}>
            Architecture maps could not be loaded.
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

  if (architectureLevels.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.stateCard}>
          <Text accessibilityRole="header" style={styles.emptyTitle}>
            No architecture maps yet
          </Text>
          <Text style={styles.stateText}>
            Maps will appear when they are published to this workspace.
          </Text>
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

  const activeLevel =
    architectureLevels.find(level => level.id === selectedLevel) ??
    architectureLevels[0];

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
          C4 architecture
        </Text>
        <Text style={styles.subtitle}>
          Explore the platform from system context down to code boundaries.
        </Text>
        <View style={styles.environmentBadge}>
          <Text accessibilityLiveRegion="polite" style={styles.environmentText}>
            {isFetching ? 'REFRESHING · SANDBOX' : 'LOADED · SANDBOX · SYNTHETIC'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isFetching }}
          disabled={isFetching}
          onPress={() => {
            refetch();
          }}
          style={styles.refreshButton}>
          <Text style={styles.refreshText}>
            {isFetching ? 'Refreshing map…' : 'Refresh map'}
          </Text>
        </Pressable>

        <View accessibilityLabel="Choose architecture map" style={styles.levels}>
          {architectureLevels.map(level => (
            <Pressable
              key={level.id}
              accessibilityRole="button"
              accessibilityState={{ selected: activeLevel.id === level.id }}
              onPress={() => setSelectedLevel(level.id)}
              style={[
                styles.levelButton,
                activeLevel.id === level.id ? styles.levelButtonSelected : null,
              ]}>
              <Text
                style={[
                  styles.levelButtonText,
                  activeLevel.id === level.id
                    ? styles.levelButtonTextSelected
                    : null,
                ]}>
                {level.name}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.mapCard}>
          <Text accessibilityRole="header" style={styles.mapTitle}>
            {activeLevel.name}
          </Text>
          <Text style={styles.mapDescription}>{activeLevel.description}</Text>
          <View style={styles.nodeList}>
            {activeLevel.nodes.map(node => (
              <View
                key={node.id}
                accessibilityLabel={`${node.label}. ${node.type}. ${node.description}`}
                style={styles.nodeCard}>
                <View style={styles.nodeHeading}>
                  <Text style={styles.nodeLabel}>{node.label}</Text>
                  <Text style={styles.nodeType}>
                    {node.type.replace('-', ' ')}
                  </Text>
                </View>
                <Text style={styles.nodeDescription}>{node.description}</Text>
              </View>
            ))}
          </View>

          <View style={styles.relationships}>
            <Text style={styles.sectionTitle}>Relationships</Text>
            {activeLevel.relationships.length === 0 ? (
              <Text style={styles.stateText}>No relationships documented.</Text>
            ) : (
              activeLevel.relationships.map((relationship, index) => {
                const source = activeLevel.nodes.find(
                  ({ id }) => id === relationship.from,
                )?.label;
                const target = activeLevel.nodes.find(
                  ({ id }) => id === relationship.to,
                )?.label;
                return (
                  <View
                    key={`${relationship.from}-${relationship.to}-${index}`}
                    style={styles.relationshipRow}>
                    <Text style={styles.relationshipText}>
                      {source} → {target}
                    </Text>
                    <Text style={styles.relationshipLabel}>
                      {relationship.label}
                    </Text>
                  </View>
                );
              })
            )}
          </View>
        </View>
        <Text style={styles.footer}>
          Synthetic architecture only · Partner connections are not live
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
    marginTop: 14,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  environmentText: { color: '#3157C8', fontSize: 10, fontWeight: '700' },
  refreshButton: { alignSelf: 'flex-end', justifyContent: 'center', minHeight: 44, paddingHorizontal: 10 },
  refreshText: { color: '#3157C8', fontSize: 13, fontWeight: '700' },
  levels: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 18 },
  levelButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 13,
  },
  levelButtonSelected: { backgroundColor: '#173A86', borderColor: '#173A86' },
  levelButtonText: { color: '#33445E', fontSize: 12, fontWeight: '600' },
  levelButtonTextSelected: { color: '#FFFFFF' },
  mapCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 18,
  },
  mapTitle: { color: '#17243A', fontSize: 19, fontWeight: '700' },
  mapDescription: { color: '#66758A', fontSize: 13, lineHeight: 19, marginTop: 6 },
  nodeList: { gap: 10, marginTop: 18 },
  nodeCard: {
    backgroundColor: '#F7F9FC',
    borderColor: '#E3E9F2',
    borderRadius: 10,
    borderWidth: 1,
    padding: 13,
  },
  nodeHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  nodeLabel: { color: '#24344D', flexShrink: 1, fontSize: 14, fontWeight: '700' },
  nodeType: {
    color: '#3157C8',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  nodeDescription: { color: '#66758A', fontSize: 12, lineHeight: 17, marginTop: 6 },
  relationships: { borderTopColor: '#E9EDF3', borderTopWidth: 1, marginTop: 18, paddingTop: 16 },
  sectionTitle: { color: '#24344D', fontSize: 15, fontWeight: '700', marginBottom: 8 },
  relationshipRow: {
    borderBottomColor: '#EEF1F5',
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  relationshipText: { color: '#24344D', fontSize: 13, fontWeight: '600' },
  relationshipLabel: { color: '#66758A', fontSize: 12, marginTop: 3 },
  stateCard: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  stateText: { color: '#59677C', fontSize: 14, lineHeight: 20, marginTop: 10, textAlign: 'center' },
  emptyTitle: { color: '#17243A', fontSize: 20, fontWeight: '700' },
  error: { color: '#B4232D', fontSize: 15, textAlign: 'center' },
  actionButton: { alignItems: 'center', justifyContent: 'center', marginTop: 10, minHeight: 44, paddingHorizontal: 12 },
  actionText: { color: '#3157C8', fontSize: 14, fontWeight: '700' },
  footer: { color: '#66758A', fontSize: 12, marginVertical: 16, textAlign: 'center' },
});
