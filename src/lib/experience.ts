import type { BacklogItem, Journey, JourneyNode } from '../types/domain';
import { makeId } from './ids';

const STAGE_RANK = { top: 0, middle: 1, bottom: 2, lifecycle: 3 } as const;
const NOT_A_STEP = new Set(['note', 'trackingPoint', 'exclusion']);

/**
 * Customer-facing steps in reading order: by funnel stage, then by position along the
 * funnel direction. Notes, measurement markers and exclusion rules are left out.
 */
export function journeySteps(journey: Journey): JourneyNode[] {
  const vertical = journey.layoutOrientation === 'vertical';
  return journey.nodes
    .filter(node => !NOT_A_STEP.has(node.data.type))
    .sort((a, b) => STAGE_RANK[a.data.stage] - STAGE_RANK[b.data.stage]
      || (vertical ? a.position.x - b.position.x : a.position.y - b.position.y)
      || (vertical ? a.position.y - b.position.y : a.position.x - b.position.x));
}

export interface EmotionPoint { node: JourneyNode; index: number; emotion: number }

export function emotionCurve(journey: Journey): { steps: JourneyNode[]; points: EmotionPoint[]; average: number | null; lowest?: EmotionPoint } {
  const steps = journeySteps(journey);
  const points = steps.map((node, index) => ({ node, index, emotion: node.data.emotion as number })).filter(point => typeof point.emotion === 'number');
  const average = points.length ? points.reduce((sum, point) => sum + point.emotion, 0) / points.length : null;
  const lowest = [...points].sort((a, b) => a.emotion - b.emotion)[0];
  return { steps, points, average, lowest: lowest && lowest.emotion < 0 ? lowest : undefined };
}

export const EMOTION_SCALE = [-2, -1, 0, 1, 2];

/** ICE score: impact × confidence × ease, each 1–5 (max 125). */
export function iceScore(item: Pick<BacklogItem, 'impact' | 'confidence' | 'ease'>): number {
  return item.impact * item.confidence * item.ease;
}

export function createBacklogItem(input: Partial<BacklogItem> & { title: string }): BacklogItem {
  const timestamp = new Date().toISOString();
  return {
    id: makeId('backlog'),
    detail: '',
    source: 'manual',
    impact: 3,
    confidence: 3,
    ease: 3,
    status: 'idea',
    owner: '',
    ...input,
    createdAt: timestamp,
    updatedAt: timestamp
  };
}

const STATUS_RANK = { doing: 0, planned: 1, idea: 2, done: 3, dropped: 4 } as const;

export function sortBacklog(items: BacklogItem[]): BacklogItem[] {
  return [...items].sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || iceScore(b) - iceScore(a) || b.updatedAt.localeCompare(a.updatedAt));
}
