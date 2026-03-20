/**
 * EventsScreen — Check-in Events tab.
 * Family members create events (school trips, hikes, meetups) and mark
 * themselves PRESENT / ABSENT / LATE.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { eventsAPI, Event, CheckInStatus } from '../services/api';
import { getFamilyId } from '../services/storageService';

const STATUS_LABELS: Record<CheckInStatus, string> = {
  PRESENT: 'Here',
  ABSENT: 'Absent',
  LATE: 'Late',
};

const STATUS_COLORS: Record<CheckInStatus, string> = {
  PRESENT: '#16a34a',
  ABSENT: '#dc2626',
  LATE: '#d97706',
};

const STATUS_EMOJI: Record<CheckInStatus, string> = {
  PRESENT: '✅',
  ABSENT: '❌',
  LATE: '⏰',
};

// ────────────────────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────────────────────

function ResponseRow({
  userName,
  status,
  notes,
}: {
  userName: string;
  status: CheckInStatus;
  notes?: string;
}) {
  return (
    <View style={styles.responseRow}>
      <Text style={styles.responseEmoji}>{STATUS_EMOJI[status]}</Text>
      <View style={styles.responseInfo}>
        <Text style={styles.responseName}>{userName}</Text>
        {notes ? <Text style={styles.responseNotes}>{notes}</Text> : null}
      </View>
      <Text style={[styles.responseStatus, { color: STATUS_COLORS[status] }]}>
        {STATUS_LABELS[status]}
      </Text>
    </View>
  );
}

function EventCard({
  event,
  onCheckIn,
  onClose,
}: {
  event: Event;
  onCheckIn: (event: Event) => void;
  onClose: (event: Event) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const pending = event.total_members - event.responses.length;

  return (
    <TouchableOpacity
      style={[styles.card, !event.active && styles.cardInactive]}
      onPress={() => setExpanded((v) => !v)}
      activeOpacity={0.85}
    >
      {/* Header */}
      <View style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{event.title}</Text>
          {event.created_by_name ? (
            <Text style={styles.cardMeta}>by {event.created_by_name}</Text>
          ) : null}
        </View>
        {event.active ? (
          <View style={styles.activeBadge}>
            <Text style={styles.activeBadgeText}>Active</Text>
          </View>
        ) : (
          <View style={styles.closedBadge}>
            <Text style={styles.closedBadgeText}>Closed</Text>
          </View>
        )}
      </View>

      {/* Description */}
      {event.description ? (
        <Text style={styles.cardDescription}>{event.description}</Text>
      ) : null}

      {/* Progress */}
      <View style={styles.progressRow}>
        <Text style={styles.progressText}>
          {event.checked_in_count}/{event.total_members} here · {event.completion_percent}%
          {pending > 0 ? ` · ${pending} pending` : ' · all responded'}
        </Text>
        <Text style={styles.expandHint}>{expanded ? '▲' : '▼'}</Text>
      </View>

      {/* Expanded: responses + action buttons */}
      {expanded ? (
        <>
          {event.responses.length > 0 ? (
            <View style={styles.responseList}>
              {event.responses.map((r) => (
                <ResponseRow
                  key={r.user_id}
                  userName={r.user_name}
                  status={r.status}
                  notes={r.notes}
                />
              ))}
            </View>
          ) : (
            <Text style={styles.noResponses}>No responses yet.</Text>
          )}

          {event.active ? (
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.checkInBtn}
                onPress={() => onCheckIn(event)}
              >
                <Text style={styles.checkInBtnText}>Check In</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => onClose(event)}
              >
                <Text style={styles.closeBtnText}>Close Event</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </>
      ) : null}
    </TouchableOpacity>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Create Event Modal
// ────────────────────────────────────────────────────────────────────────────

function CreateEventModal({
  visible,
  onCancel,
  onCreate,
}: {
  visible: boolean;
  onCancel: () => void;
  onCreate: (title: string, description: string) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async () => {
    if (!title.trim()) {
      Alert.alert('Title required', 'Please enter an event title.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreate(title.trim(), description.trim());
      setTitle('');
      setDescription('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCancel}>
      <View style={styles.modalContainer}>
        <Text style={styles.modalTitle}>New Event</Text>

        <Text style={styles.label}>Title *</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. School Trip, Hike, Meetup"
          maxLength={200}
          returnKeyType="next"
        />

        <Text style={styles.label}>Description (optional)</Text>
        <TextInput
          style={[styles.input, styles.inputMultiline]}
          value={description}
          onChangeText={setDescription}
          placeholder="Details, meeting point, notes…"
          maxLength={1000}
          multiline
          numberOfLines={3}
        />

        <TouchableOpacity
          style={[styles.createBtn, submitting && styles.btnDisabled]}
          onPress={handleCreate}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.createBtnText}>Create Event</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelBtn} onPress={onCancel} disabled={submitting}>
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Check-in Modal
// ────────────────────────────────────────────────────────────────────────────

function CheckInModal({
  visible,
  eventTitle,
  onCancel,
  onSubmit,
}: {
  visible: boolean;
  eventTitle: string;
  onCancel: () => void;
  onSubmit: (status: CheckInStatus, notes: string) => Promise<void>;
}) {
  const [selected, setSelected] = useState<CheckInStatus>('PRESENT');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await onSubmit(selected, notes.trim());
      setNotes('');
      setSelected('PRESENT');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCancel}>
      <View style={styles.modalContainer}>
        <Text style={styles.modalTitle}>Check In</Text>
        <Text style={styles.modalSubtitle}>{eventTitle}</Text>

        <View style={styles.statusPicker}>
          {(['PRESENT', 'ABSENT', 'LATE'] as CheckInStatus[]).map((s) => (
            <TouchableOpacity
              key={s}
              style={[
                styles.statusOption,
                selected === s && { backgroundColor: STATUS_COLORS[s] + '22', borderColor: STATUS_COLORS[s] },
              ]}
              onPress={() => setSelected(s)}
            >
              <Text style={styles.statusOptionEmoji}>{STATUS_EMOJI[s]}</Text>
              <Text style={[styles.statusOptionLabel, selected === s && { color: STATUS_COLORS[s], fontWeight: '700' }]}>
                {STATUS_LABELS[s]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Notes (optional)</Text>
        <TextInput
          style={[styles.input, styles.inputMultiline]}
          value={notes}
          onChangeText={setNotes}
          placeholder="Any notes…"
          maxLength={500}
          multiline
          numberOfLines={2}
        />

        <TouchableOpacity
          style={[styles.createBtn, { backgroundColor: STATUS_COLORS[selected] }, submitting && styles.btnDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.createBtnText}>
              {STATUS_EMOJI[selected]} Mark as {STATUS_LABELS[selected]}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelBtn} onPress={onCancel} disabled={submitting}>
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Main Screen
// ────────────────────────────────────────────────────────────────────────────

export default function EventsScreen() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showActiveOnly, setShowActiveOnly] = useState(true);
  const [familyId, setFamilyId] = useState<number | null>(null);

  const [createVisible, setCreateVisible] = useState(false);
  const [checkInEvent, setCheckInEvent] = useState<Event | null>(null);

  const loadEvents = useCallback(
    async (refresh = false) => {
      const fid = familyId ?? (await getFamilyId());
      if (!fid) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (!familyId) setFamilyId(fid);
      if (refresh) setRefreshing(true);
      try {
        const data = await eventsAPI.listForFamily(fid, showActiveOnly);
        setEvents(data.events);
      } catch (e) {
        console.error('[Events] load error', e);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [familyId, showActiveOnly]
  );

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleCreate = async (title: string, description: string) => {
    try {
      const newEvent = await eventsAPI.create({ title, description: description || undefined });
      setCreateVisible(false);
      setEvents((prev) => [newEvent, ...prev]);
    } catch (e: any) {
      const msg = e?.response?.data?.detail || 'Failed to create event';
      Alert.alert('Error', msg);
    }
  };

  const handleCheckIn = async (status: CheckInStatus, notes: string) => {
    if (!checkInEvent) return;
    try {
      const updated = await eventsAPI.checkIn(checkInEvent.id, { status, notes: notes || undefined });
      setCheckInEvent(null);
      setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    } catch (e: any) {
      const msg = e?.response?.data?.detail || 'Failed to check in';
      Alert.alert('Error', msg);
    }
  };

  const handleClose = (event: Event) => {
    Alert.alert(
      'Close Event',
      `Close "${event.title}"? Members won't be able to check in after this.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Close Event',
          style: 'destructive',
          onPress: async () => {
            try {
              await eventsAPI.close(event.id);
              setEvents((prev) =>
                prev.map((e) => (e.id === event.id ? { ...e, active: false } : e))
              );
            } catch (e: any) {
              const msg = e?.response?.data?.detail || 'Failed to close event';
              Alert.alert('Error', msg);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!familyId) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyIcon}>📋</Text>
        <Text style={styles.emptyText}>Join a family to use Events.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Filter toggle */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterBtn, showActiveOnly && styles.filterBtnActive]}
          onPress={() => setShowActiveOnly(true)}
        >
          <Text style={[styles.filterBtnText, showActiveOnly && styles.filterBtnTextActive]}>Active</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterBtn, !showActiveOnly && styles.filterBtnActive]}
          onPress={() => setShowActiveOnly(false)}
        >
          <Text style={[styles.filterBtnText, !showActiveOnly && styles.filterBtnTextActive]}>All</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
        <TouchableOpacity style={styles.newBtn} onPress={() => setCreateVisible(true)}>
          <Text style={styles.newBtnText}>+ New Event</Text>
        </TouchableOpacity>
      </View>

      {events.length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.center}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadEvents(true)} />}
        >
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyText}>No events yet.</Text>
          <Text style={styles.emptyHint}>
            Create an event for a school trip, hike, or daily check-in.
          </Text>
          <TouchableOpacity style={styles.createBtn} onPress={() => setCreateVisible(true)}>
            <Text style={styles.createBtnText}>Create First Event</Text>
          </TouchableOpacity>
        </ScrollView>
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <EventCard
              event={item}
              onCheckIn={(e) => setCheckInEvent(e)}
              onClose={handleClose}
            />
          )}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadEvents(true)} />}
        />
      )}

      <CreateEventModal
        visible={createVisible}
        onCancel={() => setCreateVisible(false)}
        onCreate={handleCreate}
      />

      {checkInEvent ? (
        <CheckInModal
          visible={true}
          eventTitle={checkInEvent.title}
          onCancel={() => setCheckInEvent(null)}
          onSubmit={handleCheckIn}
        />
      ) : null}
    </View>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Styles
// ────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  list: { padding: 12, gap: 12 },

  // Filter row
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    gap: 8,
  },
  filterBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  filterBtnActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  filterBtnText: { fontSize: 14, color: '#6b7280' },
  filterBtnTextActive: { color: '#fff', fontWeight: '600' },
  newBtn: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  newBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },

  // Card
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardInactive: { opacity: 0.65 },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  cardMeta: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  cardDescription: { fontSize: 14, color: '#374151', marginBottom: 8 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressText: { fontSize: 13, color: '#6b7280' },
  expandHint: { fontSize: 12, color: '#9ca3af' },

  activeBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 99,
    marginLeft: 8,
  },
  activeBadgeText: { fontSize: 12, color: '#16a34a', fontWeight: '600' },
  closedBadge: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 99,
    marginLeft: 8,
  },
  closedBadgeText: { fontSize: 12, color: '#6b7280', fontWeight: '600' },

  // Response list
  responseList: { marginTop: 12, borderTopWidth: 1, borderTopColor: '#f3f4f6', paddingTop: 8, gap: 8 },
  responseRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  responseEmoji: { fontSize: 18, width: 24 },
  responseInfo: { flex: 1 },
  responseName: { fontSize: 14, fontWeight: '600', color: '#111827' },
  responseNotes: { fontSize: 12, color: '#6b7280' },
  responseStatus: { fontSize: 13, fontWeight: '600' },
  noResponses: { marginTop: 12, fontSize: 14, color: '#9ca3af', textAlign: 'center' },

  // Action buttons
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  checkInBtn: {
    flex: 1,
    backgroundColor: '#2563eb',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  checkInBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  closeBtn: {
    flex: 1,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  closeBtnText: { color: '#dc2626', fontWeight: '600', fontSize: 15 },

  // Empty state
  emptyIcon: { fontSize: 52, marginBottom: 12 },
  emptyText: { fontSize: 18, fontWeight: '700', color: '#374151', textAlign: 'center' },
  emptyHint: { fontSize: 14, color: '#6b7280', textAlign: 'center', marginTop: 8, marginBottom: 20 },

  // Modals
  modalContainer: {
    flex: 1,
    padding: 24,
    backgroundColor: '#fff',
    paddingTop: 40,
  },
  modalTitle: { fontSize: 24, fontWeight: '800', color: '#111827', marginBottom: 4 },
  modalSubtitle: { fontSize: 15, color: '#6b7280', marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    color: '#111827',
    backgroundColor: '#f9fafb',
    marginBottom: 16,
  },
  inputMultiline: { height: 80, textAlignVertical: 'top' },
  createBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  createBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  cancelBtn: { paddingVertical: 10, alignItems: 'center' },
  cancelBtnText: { color: '#6b7280', fontSize: 16 },
  btnDisabled: { opacity: 0.6 },

  // Status picker
  statusPicker: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statusOption: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#d1d5db',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f9fafb',
  },
  statusOptionEmoji: { fontSize: 22 },
  statusOptionLabel: { fontSize: 13, fontWeight: '500', color: '#374151' },
});
