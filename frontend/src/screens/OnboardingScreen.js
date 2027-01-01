// Copyright 2027 Zyvor AI Labs
// SPDX-License-Identifier: LicenseRef-Zyvor-Production-2.0

import React, { useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { FONT, S, CALM_COLUMN } from '../theme';
import { useApp } from '../state/AppContext';
import { Button } from '../components/UI';
import { Panel, PanelTitle } from '../components/Calm';
import { PageHeader } from '../components/PageHeader';
import { PolicyForm } from './PoliciesScreen';
import { NewScenarioForm } from './SimulatorScreen';

// Admin-only guided setup, shown automatically when a tenant has no
// policies/scenarios yet (see needsOnboarding in AppContext).
export function OnboardingScreen() {
  const { width } = useWindowDimensions();
  return (
    <ScrollView contentContainerStyle={{ ...CALM_COLUMN, padding: width > 1000 ? S[6] : S[4] + 2, paddingBottom: 100 }}>
      <OnboardingConsole />
    </ScrollView>
  );
}

export function OnboardingConsole() {
  const { C, policies, scenarios, putPolicy, putScenario, loading, setScreen } = useApp();
  const [policyDone, setPolicyDone] = useState(policies.length > 0);
  const [scenarioDone, setScenarioDone] = useState(scenarios.length > 0);

  return (
    <>
      <PageHeader
        eyebrow="Setup"
        title="Onboarding"
        sub="Define the event types you care about and the reliability contract that governs them."
      />

      <View style={{ gap: S[7] }}>
        <View>
          <Step n={1} name="Policy" done={policyDone} title="What reliability contract should govern your events?" />
          {policyDone ? (
            <Panel>
              <Text style={{ color: C.text, fontSize: 17, fontFamily: FONT.body }}>✓ Policy configured</Text>
            </Panel>
          ) : (
            <>
              <Panel>
                <PanelTitle>Fastest path: pick a category</PanelTitle>
                <Text style={{ color: C.muted, fontSize: 16, lineHeight: 24, fontFamily: FONT.body }}>
                  Farm, Firewater, Remote-Edge, and Fleet are generic templates you can apply in one step — they create the
                  policy, wire the action target, and seed the matching relay-edge simulator for you.
                </Text>
                <View style={{ marginTop: S[4], alignItems: 'flex-start' }}>
                  <Button title="Go to Categories" kind="secondary" compact onPress={() => setScreen('categories')} />
                </View>
              </Panel>
              <Text style={{ color: C.muted, fontSize: 15, textAlign: 'center', marginBottom: S[4] + 4, fontFamily: FONT.body }}>
                — or build a custom policy from scratch —
              </Text>
              <PolicyForm policy={{}} putPolicy={putPolicy} loading={loading} onSaved={() => setPolicyDone(true)} />
            </>
          )}
        </View>

        <View>
          <Step n={2} name="Scenario" done={scenarioDone} title="Add a sample event you can run from the Simulator" />
          {scenarioDone ? (
            <Panel>
              <Text style={{ color: C.text, fontSize: 17, fontFamily: FONT.body }}>✓ Scenario configured</Text>
            </Panel>
          ) : (
            <NewScenarioForm putScenario={putScenario} loading={loading} onSaved={() => setScenarioDone(true)} />
          )}
        </View>

        {policyDone && scenarioDone ? (
          <Panel>
            <PanelTitle>You're set up.</PanelTitle>
            <Text style={{ color: C.muted, fontSize: 16, lineHeight: 24, fontFamily: FONT.body }}>
              Next: open Settings to configure OIDC, action targets, verify probe, and notify channels remotely — no on-site visit required for Revati config.
            </Text>
            <View style={{ marginTop: S[4], flexDirection: 'row', flexWrap: 'wrap', gap: S[4] }}>
              <PressableLink label="Go to Settings" onPress={() => setScreen('settings')} />
              <PressableLink label="Go to Simulator" onPress={() => setScreen('simulator')} />
              <PressableLink label="Go to Dashboard" onPress={() => setScreen('dashboard')} />
            </View>
          </Panel>
        ) : null}
      </View>
    </>
  );
}

// Centred like the page header above it: where you are, then the question.
function Step({ n, name, done, title }) {
  const { C } = useApp();
  return (
    <View style={{ alignItems: 'center', gap: S[2], marginBottom: S[5] }}>
      <Text style={{ color: done ? C.green : C.muted, fontSize: 15, fontWeight: '600', fontFamily: FONT.body }}>
        Step {n} · {name}
      </Text>
      <Text accessibilityRole="header" style={{ color: C.text, fontSize: 24, fontWeight: '600', letterSpacing: -0.4, textAlign: 'center', fontFamily: FONT.display }}>
        {title}
      </Text>
    </View>
  );
}

function PressableLink({ label, onPress }) {
  const { C } = useApp();
  return (
    <Text onPress={onPress} accessibilityRole="link" style={{ color: C.accent, fontSize: 16, fontFamily: FONT.body }}>
      {label} →
    </Text>
  );
}
