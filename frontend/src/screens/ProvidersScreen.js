// Copyright 2026 Zyvor AI Labs
// SPDX-License-Identifier: LicenseRef-Zyvor-Production-2.0

import React from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { FONT, S, CALM_COLUMN } from '../theme';
import { useApp } from '../state/AppContext';
import { Dot, Empty } from '../components/UI';
import { Panel } from '../components/Calm';
import { PageHeader } from '../components/PageHeader';

export function ProvidersScreen() {
  const { width } = useWindowDimensions();
  const { C, providers } = useApp();
  const healthy = providers.filter((p) => p.state === 'healthy').length;
  const unconfigured = providers.filter((p) => p.state === 'unconfigured').length;
  const degraded = providers.length - healthy - unconfigured;

  return (
    <ScrollView contentContainerStyle={{ ...CALM_COLUMN, padding: width > 1000 ? S[6] : S[4] + 2, paddingBottom: 100 }}>
      <PageHeader
        eyebrow="Delivery health"
        title="Providers"
        sub="Notification and delivery dependencies — provider health is separate from verified action state."
      />
      {providers.length ? (
        <>
          <Text style={{ color: C.muted, fontSize: 15, textAlign: 'center', marginBottom: S[4] }}>
            {[`${providers.length} providers`, healthy ? `${healthy} healthy` : null, unconfigured ? `${unconfigured} unconfigured` : null, degraded ? `${degraded} degraded` : null]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <Panel style={{ paddingVertical: S[2] }}>
            {providers.map((p, i) => (
              <View key={`${p.id}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: S[3], paddingVertical: S[4], borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <Dot tone={p.state === 'healthy' ? 'green' : p.state === 'unconfigured' ? 'amber' : 'red'} size={10} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: C.text, fontSize: 17, fontFamily: FONT.body }} numberOfLines={1}>{p.id}</Text>
                  <Text style={{ color: C.muted, fontSize: 13, marginTop: 2, fontFamily: FONT.body }}>
                    {p.type} · {Number(p.success_rate || 0).toFixed(1)}% uptime
                  </Text>
                </View>
                <Text style={{ color: p.state === 'healthy' || p.state === 'unconfigured' ? C.muted : C.red, fontSize: 15, textTransform: 'capitalize' }}>{p.state}</Text>
              </View>
            ))}
          </Panel>
        </>
      ) : (
        <Empty icon="share-2" title="No providers reported" body="Provider health appears after the dashboard refresh completes." />
      )}
    </ScrollView>
  );
}
