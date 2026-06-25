/** Score every applicable dimension for one rep. */

import type { DimScore } from '../../types';
import type { RepInput, ScoreContext } from '../types';
import { scoreBalance, scoreEffort, scoreFiring } from './muscle';
import { scoreControl, scoreDepth, scorePath, scoreRom, scoreTempo } from './motion';
import { scoreAlignment } from './geometry';

export function scoreDimensions(rep: RepInput, ctx: ScoreContext): DimScore[] {
  const dims: DimScore[] = [
    scoreDepth(rep, ctx),
    scoreRom(rep, ctx),
    scoreTempo(rep, ctx),
    scoreControl(rep, ctx),
    scorePath(rep, ctx),
    scoreEffort(rep, ctx),
    scoreBalance(rep, ctx),
    scoreFiring(rep, ctx),
  ];
  const alignment = scoreAlignment(rep, ctx);
  if (alignment) dims.push(alignment);
  return dims;
}

export * from './muscle';
export * from './motion';
export * from './geometry';
