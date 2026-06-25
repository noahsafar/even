/**
 * The corrective side of the closed loop: given the weak point EVEN detected,
 * prescribe the specific accessory work that fixes it. A trainer guesses at
 * this; because we measured the cause we can target it — and then verify it
 * closes (see weakpoint.ts). Pure data + a little side-aware text assembly.
 */

export interface Accessory {
  name: string;
  sets: number;
  reps: string;
  note?: string;
}

export interface CorrectiveProtocol {
  faultId: string;
  title: string;
  rationale: string;
  accessories: Accessory[];
  /** The metric whose closing proves the fix worked. */
  metric: 'imbalance' | 'recruitment' | 'depth';
}

function sideWord(side: 'L' | 'R'): string {
  return side === 'L' ? 'left' : 'right';
}

/** The weak side implied by a fault id (the side to bring UP). */
export function weakSideOf(faultId: string): 'L' | 'R' | null {
  if (faultId.startsWith('left_under')) return 'L';
  if (faultId.startsWith('right_under')) return 'R';
  if (faultId.startsWith('right_dominant')) return 'L'; // right dominates → left is weak
  if (faultId.startsWith('left_dominant')) return 'R';
  if (faultId === 'hip_shift_R') return 'L'; // hips flee the weak left
  if (faultId === 'hip_shift_L') return 'R';
  return null;
}

/** The corrective protocol for a weak point, with side filled in where relevant. */
export function correctiveFor(faultId: string): CorrectiveProtocol | null {
  const weak = weakSideOf(faultId);
  if (weak) {
    const w = sideWord(weak);
    return {
      faultId,
      title: `Bring up your ${w} side`,
      rationale: `Your ${w} side is doing less of the work, so the load drifts to the strong side. Unilateral work forces the ${w} side to carry its own share until it catches up.`,
      accessories: [
        { name: `Single-leg / single-arm press`, sets: 3, reps: '8–10 each', note: `Lead with the ${w} side; match the strong side to it, not the other way around.` },
        { name: `${w === 'left' ? 'Left' : 'Right'}-only loaded carry`, sets: 3, reps: '30 s', note: `Resist the lean toward the strong side.` },
        { name: `Tempo eccentric, ${w} emphasis`, sets: 2, reps: '6 @ 3s down' },
      ],
      metric: 'imbalance',
    };
  }

  if (faultId === 'glute_underactive') {
    return {
      faultId,
      title: 'Wake up your glutes',
      rationale: `Your glutes aren't switching on, so your knees cave and your quads take over. Pre-activation teaches them to fire before the heavy work.`,
      accessories: [
        { name: 'Banded glute bridge', sets: 3, reps: '15', note: 'Squeeze hard at the top for 1s.' },
        { name: 'Banded lateral walk', sets: 3, reps: '12 each way' },
        { name: 'Tempo goblet squat', sets: 2, reps: '8 @ 3s down', note: 'Drive knees out off the bottom.' },
      ],
      metric: 'recruitment',
    };
  }

  if (faultId === 'depth_high') {
    return {
      faultId,
      title: 'Own full depth',
      rationale: `You're cutting depth short. Ankle/hip mobility plus practicing the bottom position restores full, safe range.`,
      accessories: [
        { name: 'Goblet squat to box (just below depth)', sets: 3, reps: '8' },
        { name: 'Ankle rock mobilization', sets: 2, reps: '10 each' },
        { name: 'Paused bottom-position squat', sets: 2, reps: '5 @ 2s pause' },
      ],
      metric: 'depth',
    };
  }

  return null;
}
