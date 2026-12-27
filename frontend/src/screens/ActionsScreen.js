// Copyright 2026 Zyvor AI Labs
// SPDX-License-Identifier: LicenseRef-Zyvor-Production-2.0

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { FONT, S, CALM_COLUMN } from '../theme';
import { useApp } from '../state/AppContext';
import { Button, Empty, SkeletonCard } from '../components/UI';
import { Panel } from '../components/Calm';
import { PageHeader } from '../components/PageHeader';
import { ReviewQueue } from '../components/ReviewQueue';
import { ago } from '../utils/reliability.mjs';
import { actionKindLabel, countByState, effectiveActionState, isVerifiableAction } from '../utils/events.mjs';

const stateWords = (state) => {
  const words = (state || 'unknown').replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Cross-event list of action intents, with manual verification for operators. */
export function ActionsScreen() {
  const { width } = useWindowDimensions();
  const { C, api, events, openEvent, setError, showToast, confirm, isAdmin } = useApp();
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.actions();
      setItems(d.items || []);
    } catch (e) {
      setError?.(String(e.message || e));
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, [api, setError]);

  useEffect(() => {
    load();
  }, [load]);

  // The action row keeps state `executed`; verification is recorded on its event.
  const eventStates = useMemo(() => Object.fromEntries((events || []).map((e) => [e.id, e.state])), [events]);
  const rows = useMemo(
    () => items.map((a) => ({ ...a, state: effectiveActionState(a, eventStates[a.event_id]) })),
    [items, eventStates],
  );
  const counts = useMemo(() => countByState(rows), [rows]);

  const verify = async (a, state) => {
    const ok = await confirm(
      state === 'verified' ? 'Mark outcome as verified?' : 'Record verification failure?',
      state === 'verified'
        ? `You are confirming that "${a.command}" on ${a.target} had the expected effect. The event will be marked verified.`
        : `You are recording that "${a.command}" on ${a.target} did not have the expected effect.`,
    );
    if (!ok) return;
    setBusyId(a.id);
    try {
      await api.verifyAction(a.id, state, { source: 'operator-console' });
      await load();
      showToast?.(state === 'verified' ? 'Outcome verified' : 'Failure recorded', state === 'verified' ? 'green' : 'amber');
    } catch (e) {
      setError?.(String(e.message || e));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ ...CALM_COLUMN, padding: width > 1000 ? S[6] : S[4] + 2, paddingBottom: 100 }}>
      <PageHeader
        eyebrow="Safe execution"
        title="Actions"
        sub="Every action intent across events. Outcomes are only final once verified."
        right={<Button title={loading ? '…' : 'Refresh'} kind="secondary" compact onPress={load} />}
      />
      <ReviewQueue />
      {items.length ? (
        <Text style={{ color: C.muted, fontSize: 15, textAlign: 'center', marginBottom: S[4], fontFamily: FONT.body }}>
          {[`${items.length} ${items.length === 1 ? 'action' : 'actions'}`, ...Object.entries(counts).map(([state, n]) => `${n} ${state.replaceAll('_', ' ')}`)].join(' · ')}
        </Text>
      ) : null}
      {!loaded ? (
        <SkeletonCard />
      ) : !items.length ? (
        <Empty icon="zap" title="No actions yet" body="Approve and execute an action from an event to see it here." />
      ) : (
        <Panel style={{ paddingVertical: S[2] }}>
          {rows.map((a, i) => (
            <View key={a.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.line, paddingVertical: S[4] }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: S[4] }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: C.text, fontSize: 17, fontFamily: FONT.body }} numberOfLines={2}>
                    {a.command}
                  </Text>
                  {actionKindLabel(a) ? (
                    <Text style={{ color: C.amber, fontSize: 13, marginTop: 2, fontFamily: FONT.body }}>
                      {actionKindLabel(a)} of {a.compensates_action_id}
                    </Text>
                  ) : null}
                  <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19, marginTop: 2, fontFamily: FONT.body }}>
                    {[`Target: ${a.target || '—'}`, a.id, a.created_at ? ago(a.created_at) : ''].filter(Boolean).join(' · ')}
                  </Text>
                  {a.error ? <Text style={{ color: C.red, fontSize: 13, marginTop: 4 }}>{a.error}</Text> : null}
                </View>
                <Text style={{ color: a.state === 'failed' ? C.red : C.muted, fontSize: 15 }}>{stateWords(a.state)}</Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S[2] + 2, marginTop: S[3] }}>
                {a.event_id ? <Button title="Open event" icon="external-link" kind="secondary" compact onPress={() => openEvent(a.event_id)} /> : null}
                {isAdmin && isVerifiableAction(a) ? (
                  <>
                    <Button title="Mark verified" icon="check" compact disabled={busyId === a.id} onPress={() => verify(a, 'verified')} />
                    <Button title="Record failure" icon="x" kind="danger" compact disabled={busyId === a.id} onPress={() => verify(a, 'failed')} />
                  </>
                ) : null}
              </View>
            </View>
          ))}
        </Panel>
      )}
    </ScrollView>
  );
}
