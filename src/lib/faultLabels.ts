/** Human-readable labels + short coaching focuses for fault ids (no RN deps). */

export const FAULT_LABEL: Record<string, string> = {
  left_underactive: 'Left side under-active',
  right_underactive: 'Right side under-active',
  right_dominant: 'Right side dominant',
  left_dominant: 'Left side dominant',
  glute_underactive: 'Glutes under-active',
  fatigue: 'Fatigue',
  rom_collapse: 'Range collapsing',
  tempo_runaway: 'Tempo running away',
  control_breakdown: 'Loss of control',
  depth_high: 'Cutting depth short',
  hip_shift_R: 'Hips shifting right',
  hip_shift_L: 'Hips shifting left',
  bar_tilt: 'Bar tilting',
  knee_valgus: 'Knees caving',
  spine_flexion: 'Back rounding',
  low_contact_L: 'Left sensor weak',
  low_contact_R: 'Right sensor weak',
  clean: 'Clean',
};

/** Short imperative focus, for "your focus area" framing. */
export const FAULT_FOCUS: Record<string, string> = {
  left_underactive: 'Wake up your left side',
  right_underactive: 'Wake up your right side',
  right_dominant: 'Stop the right side taking over',
  left_dominant: 'Stop the left side taking over',
  glute_underactive: 'Fire your glutes',
  fatigue: 'Manage fatigue — stop a rep earlier',
  rom_collapse: 'Hold full range as you tire',
  tempo_runaway: 'Keep your tempo honest',
  control_breakdown: 'Own the bar — control every rep',
  depth_high: 'Hit full depth every rep',
  hip_shift_R: 'Stay centered over both feet',
  hip_shift_L: 'Stay centered over both feet',
  bar_tilt: 'Press the bar level',
  knee_valgus: 'Drive your knees out',
  spine_flexion: 'Keep your back flat',
};

export function faultLabel(id: string): string {
  return FAULT_LABEL[id] ?? id;
}
