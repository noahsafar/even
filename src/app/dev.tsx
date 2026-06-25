import React, { useEffect, useState } from 'react';
import Slider from '@react-native-community/slider';
import { Switch, Text, View } from 'react-native';

import { Card, CardLabel } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import type { SimConfig } from '@/core/sensors/SimController';
import { SCENARIOS } from '@/core/sim/scenarios';
import { useSensorsStore } from '@/store/sensors';
import { colors } from '@/theme/colors';

function Knob({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <View className="mb-3">
      <View className="flex-row justify-between">
        <Text className="text-[13px] text-muted">{label}</Text>
        <Text className="text-[13px] font-bold text-text">{display}</Text>
      </View>
      <Slider
        value={value}
        minimumValue={min}
        maximumValue={max}
        step={step}
        onValueChange={onChange}
        minimumTrackTintColor={colors.accent}
        maximumTrackTintColor={colors.line}
        thumbTintColor={colors.text}
      />
    </View>
  );
}

export default function DevPanel() {
  const sim = useSensorsStore((s) => s.sim);
  const cameraOn = useSensorsStore((s) => s.cameraOn);
  const setCamera = useSensorsStore((s) => s.setCamera);
  const [cfg, setCfg] = useState<SimConfig | null>(sim?.getConfig() ?? null);
  const [scenarioId, setScenarioId] = useState<string | null>(sim?.getScenarioId() ?? null);

  useEffect(() => {
    if (!sim) return;
    return sim.onConfigChange((c) => {
      setCfg(c);
      setScenarioId(sim.getScenarioId());
    });
  }, [sim]);

  if (!sim || !cfg) {
    return (
      <Screen>
        <Text className="mt-10 text-center text-muted">
          Dev panel is only available with simulated hardware.
        </Text>
      </Screen>
    );
  }

  return (
    <Screen scroll header>
      {/* Camera tier */}
      <Card className="mb-4 mt-1 flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <Text className="text-[15px] font-semibold text-text">Camera (geometry)</Text>
          <Text className="mt-0.5 text-xs text-muted">
            On = Pods + Camera tier (knee/hip/spine faults). Off = pods-only.
          </Text>
        </View>
        <Switch
          value={cameraOn}
          onValueChange={(v) => void setCamera(v)}
          trackColor={{ false: colors.line, true: colors.accent }}
          thumbColor={colors.text}
        />
      </Card>

      {/* Scenario presets */}
      <Card className="mb-4">
        <CardLabel>Scenarios</CardLabel>
        <View className="flex-row flex-wrap gap-y-2">
          {SCENARIOS.map((sc) => (
            <Chip
              key={sc.id}
              label={sc.name}
              selected={scenarioId === sc.id}
              onPress={() => {
                sim.loadScenario(sc.id);
                sim.setExercise(sc.exerciseId);
                if (sc.needsCamera && !cameraOn) void setCamera(true);
                setScenarioId(sc.id);
              }}
            />
          ))}
        </View>
        {scenarioId ? (
          <Text className="mt-2 text-xs text-muted">
            {SCENARIOS.find((s) => s.id === scenarioId)?.description}
          </Text>
        ) : null}
      </Card>

      {/* Muscle knobs */}
      <Card className="mb-4">
        <CardLabel>Muscle</CardLabel>
        <Knob
          label="Left activation"
          value={cfg.activationLevel.L}
          display={cfg.activationLevel.L.toFixed(2)}
          min={0.3}
          max={1.3}
          step={0.05}
          onChange={(v) => sim.setActivation('L', v)}
        />
        <Knob
          label="Right activation"
          value={cfg.activationLevel.R}
          display={cfg.activationLevel.R.toFixed(2)}
          min={0.3}
          max={1.3}
          step={0.05}
          onChange={(v) => sim.setActivation('R', v)}
        />
        <Knob
          label="Asymmetry (+ right)"
          value={cfg.asymmetryPct}
          display={`${cfg.asymmetryPct > 0 ? '+' : ''}${cfg.asymmetryPct.toFixed(0)}%`}
          min={-20}
          max={20}
          step={1}
          onChange={(v) => sim.setAsymmetry(v)}
        />
        <Knob
          label="Fatigue rate / rep"
          value={cfg.fatigueRate}
          display={`${(cfg.fatigueRate * 100).toFixed(1)}%`}
          min={0}
          max={0.08}
          step={0.005}
          onChange={(v) => sim.setFatigueRate(v)}
        />
        <Knob
          label="Left contact quality"
          value={cfg.contactQuality.L}
          display={cfg.contactQuality.L.toFixed(2)}
          min={0.1}
          max={1}
          step={0.05}
          onChange={(v) => sim.setContactQuality('L', v)}
        />
      </Card>

      {/* Motion knobs */}
      <Card className="mb-4">
        <CardLabel>Motion</CardLabel>
        <Knob
          label="Depth target"
          value={cfg.depthTarget}
          display={`${Math.round(cfg.depthTarget * 100)}%`}
          min={0.3}
          max={1.1}
          step={0.05}
          onChange={(v) => sim.setDepth(v)}
        />
        <Knob
          label="ROM decay / rep"
          value={cfg.romDecay}
          display={`${(cfg.romDecay * 100).toFixed(1)}%`}
          min={0}
          max={0.1}
          step={0.005}
          onChange={(v) => sim.setRomDecay(v)}
        />
        <Knob
          label="Eccentric speed"
          value={cfg.eccentricSpeed}
          display={`${cfg.eccentricSpeed.toFixed(1)}×`}
          min={0.6}
          max={2.5}
          step={0.1}
          onChange={(v) => sim.setEccentricSpeed(v)}
        />
        <Knob
          label="Drift"
          value={cfg.drift}
          display={cfg.drift.toFixed(2)}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => sim.setDrift(v)}
        />
        <Knob
          label="Tremor"
          value={cfg.tremor}
          display={cfg.tremor.toFixed(2)}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => sim.setTremor(v)}
        />
        <Knob
          label="Reps"
          value={cfg.reps}
          display={`${cfg.reps}`}
          min={4}
          max={15}
          step={1}
          onChange={(v) => sim.setReps(v)}
        />
      </Card>

      {/* Geometry knobs */}
      <Card className="mb-4">
        <CardLabel>Geometry {cameraOn ? '' : '(needs camera)'}</CardLabel>
        <Knob
          label="Hip shift (+ right)"
          value={cfg.hipShiftDeg}
          display={`${cfg.hipShiftDeg.toFixed(0)}°`}
          min={-20}
          max={20}
          step={1}
          onChange={(v) => sim.setHipShift(v)}
        />
        <Knob
          label="Knee valgus"
          value={cfg.kneeValgusDeg}
          display={`${cfg.kneeValgusDeg.toFixed(0)}°`}
          min={0}
          max={20}
          step={1}
          onChange={(v) => sim.setKneeValgus(v)}
        />
        <Knob
          label="Spine flexion"
          value={cfg.spineFlexionDeg}
          display={`${cfg.spineFlexionDeg.toFixed(0)}°`}
          min={0}
          max={20}
          step={1}
          onChange={(v) => sim.setSpineFlexion(v)}
        />
        <Knob
          label="Bar path deviation"
          value={cfg.barPathDev}
          display={cfg.barPathDev.toFixed(1)}
          min={0}
          max={2}
          step={0.1}
          onChange={(v) => sim.setBarPath(v)}
        />
      </Card>

      <Text className="mb-4 text-xs leading-5 text-muted">
        Noise, contact, drift and tremor apply immediately. Activation, asymmetry,
        fatigue, depth, ROM decay, tempo and geometry shape the NEXT set (each rep
        schedule is built when the set begins).
      </Text>
    </Screen>
  );
}
