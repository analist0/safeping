/**
 * Family Dashboard Screen - Shows safety status of all family members
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { familyAPI, statusAPI, FamilyMember } from '../services/api';
import * as storage from '../services/storageService';

export default function FamilyDashboardScreen() {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [familyName, setFamilyName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [familyId, setFamilyId] = useState<number | null>(null);

  useEffect(() => {
    loadFamilyData();
    // Auto-refresh every 30 seconds
    const interval = setInterval(loadFamilyData, 30000);
    return () => clearInterval(interval);
  }, []);

  async function loadFamilyData() {
    const storedFamilyId = await storage.getFamilyId();
    
    if (!storedFamilyId) {
      setLoading(false);
      return;
    }

    setFamilyId(storedFamilyId);
    await loadFamilyStatus(storedFamilyId);
  }

  async function loadFamilyStatus(id: number) {
    try {
      const result = await statusAPI.getFamilyStatus(id);
      setFamilyName(result.family_name);
      setMembers(result.members);
    } catch (error) {
      console.error('Error loading family status:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function onRefresh() {
    if (familyId) {
      setRefreshing(true);
      loadFamilyStatus(familyId);
    }
  }

  function getStatusInfo(status: string | undefined) {
    switch (status) {
      case 'SAFE':
        return { icon: '✅', color: '#22c55e', label: 'Safe' };
      case 'NEED_HELP':
        return { icon: '🆘', color: '#dc2626', label: 'Need Help' };
      default:
        return { icon: '⏳', color: '#6b7280', label: 'No Response' };
    }
  }

  function formatTime(timestamp: string | undefined): string {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return date.toLocaleDateString();
  }

  function MemberRow({ member }: { member: FamilyMember }) {
    const statusInfo = getStatusInfo(member.current_status);

    return (
      <View style={styles.memberRow}>
        <View style={styles.memberInfo}>
          <View style={styles.memberAvatar}>
            <Text style={styles.avatarText}>
              {member.user_name.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.memberDetails}>
            <Text style={styles.memberName}>{member.user_name}</Text>
            <Text style={styles.memberRole}>{member.role}</Text>
          </View>
        </View>
        <View style={styles.statusContainer}>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusInfo.color + '20' },
            ]}
          >
            <Text style={styles.statusIcon}>{statusInfo.icon}</Text>
            <Text style={[styles.statusText, { color: statusInfo.color }]}>
              {statusInfo.label}
            </Text>
          </View>
          {member.status_timestamp && (
            <Text style={styles.timestamp}>{formatTime(member.status_timestamp)}</Text>
          )}
        </View>
      </View>
    );
  }

  function getStats() {
    const safe = members.filter((m) => m.current_status === 'SAFE').length;
    const needHelp = members.filter((m) => m.current_status === 'NEED_HELP').length;
    const noResponse = members.filter(
      (m) => !m.current_status || m.current_status === 'NO_RESPONSE'
    ).length;

    return { safe, needHelp, noResponse, total: members.length };
  }

  const stats = getStats();

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#dc2626" />
        <Text style={styles.loadingText}>Loading family status...</Text>
      </View>
    );
  }

  if (!familyId) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyIcon}>👨‍👩‍👧‍👦</Text>
        <Text style={styles.emptyTitle}>No Family Connected</Text>
        <Text style={styles.emptyText}>
          Join or create a family to see everyone's safety status.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.header}>
        <Text style={styles.familyName}>{familyName || 'Family'}</Text>
        <Text style={styles.memberCount}>{members.length} members</Text>
      </View>

      {/* Stats Overview */}
      <View style={styles.statsContainer}>
        <View style={[styles.statBox, { backgroundColor: '#22c55e' }]}>
          <Text style={styles.statNumber}>{stats.safe}</Text>
          <Text style={styles.statLabel}>Safe</Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: '#dc2626' }]}>
          <Text style={styles.statNumber}>{stats.needHelp}</Text>
          <Text style={styles.statLabel}>Need Help</Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: '#6b7280' }]}>
          <Text style={styles.statNumber}>{stats.noResponse}</Text>
          <Text style={styles.statLabel}>No Response</Text>
        </View>
      </View>

      {/* Members List */}
      <View style={styles.membersSection}>
        <Text style={styles.sectionTitle}>Family Members</Text>
        {members.length === 0 ? (
          <View style={styles.emptyMembers}>
            <Text style={styles.emptyMembersText}>No members yet</Text>
          </View>
        ) : (
          members.map((member) => (
            <MemberRow key={member.id} member={member} />
          ))
        )}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Pull down to refresh • Updates automatically
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    padding: 20,
  },
  loadingText: {
    marginTop: 16,
    color: '#6b7280',
    fontSize: 16,
  },
  header: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    backgroundColor: 'white',
  },
  familyName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  memberCount: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  statsContainer: {
    flexDirection: 'row',
    padding: 20,
    gap: 12,
  },
  statBox: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
  },
  statLabel: {
    fontSize: 12,
    color: 'white',
    marginTop: 4,
  },
  membersSection: {
    padding: 20,
    paddingTop: 0,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  memberRow: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  memberInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  memberAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#dc2626',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  memberDetails: {
    flex: 1,
  },
  memberName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1f2937',
  },
  memberRole: {
    fontSize: 12,
    color: '#9ca3af',
    textTransform: 'uppercase',
    marginTop: 2,
  },
  statusContainer: {
    alignItems: 'flex-end',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  timestamp: {
    fontSize: 11,
    color: '#9ca3af',
    marginTop: 4,
  },
  emptyMembers: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
  },
  emptyMembersText: {
    color: '#6b7280',
    fontSize: 14,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  footer: {
    padding: 20,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#9ca3af',
  },
});
