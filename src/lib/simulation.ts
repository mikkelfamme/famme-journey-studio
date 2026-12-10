import type { Journey, JourneyNode } from '../types/domain';

export interface SimulatedEdge {
  edgeId: string;
  source: string;
  target: string;
  ratePct: number;
  /** The rate was not entered: 100 % for a single path, or an even split of the remaining share. */
  assumed: boolean;
  flow: number;
}

export interface SimulationResult {
  entryVolume: number;
  entryNodeIds: string[];
  volumes: Map<string, number>;
  edges: Map<string, SimulatedEdge>;
  conversions: number;
  conversionValue: number;
  overallRatePct: number;
  /** Connections ignored because they loop back to an earlier step. */
  ignoredEdgeIds: string[];
  /** Explicit rate with the largest absolute loss of people. */
  bottleneck?: SimulatedEdge;
  assumedEdgeCount: number;
}

const PASSIVE_TYPES = new Set(['note']);

function isEntry(node: JourneyNode, incoming: Map<string, number>) {
  return !PASSIVE_TYPES.has(node.data.type) && node.data.type !== 'exclusion' && !(incoming.get(node.id));
}

/** Resolves the share of the source volume that each outgoing connection carries. */
function resolveRates(journey: Journey, usable: Set<string>): Map<string, { rate: number; assumed: boolean }> {
  const result = new Map<string, { rate: number; assumed: boolean }>();
  const bySource = new Map<string, typeof journey.edges>();
  for (const edge of journey.edges) {
    if (!usable.has(edge.id)) continue;
    bySource.set(edge.source, [...(bySource.get(edge.source) ?? []), edge]);
  }
  for (const edges of bySource.values()) {
    const explicit = edges.filter(edge => typeof edge.data?.expectedRatePct === 'number');
    const open = edges.filter(edge => typeof edge.data?.expectedRatePct !== 'number');
    const used = explicit.reduce((sum, edge) => sum + (edge.data!.expectedRatePct as number), 0);
    const remaining = Math.max(0, 100 - used);
    for (const edge of explicit) result.set(edge.id, { rate: edge.data!.expectedRatePct as number, assumed: false });
    for (const edge of open) result.set(edge.id, { rate: open.length ? remaining / open.length : 0, assumed: true });
  }
  return result;
}

/**
 * Expected-volume simulation in the style of funnel planning tools: people enter at the steps
 * without incoming connections and flow along connections at their expected rates.
 */
export function simulateJourney(journey: Journey): SimulationResult {
  const entryVolume = Math.max(0, Number(journey.simulation?.entryVolume) || 0);
  const nodeIds = new Set(journey.nodes.map(node => node.id));
  const edges = journey.edges.filter(edge => nodeIds.has(edge.source) && nodeIds.has(edge.target) && edge.source !== edge.target);

  // Kahn's algorithm; edges that would close a cycle are ignored.
  const indegree = new Map(journey.nodes.map(node => [node.id, 0]));
  for (const edge of edges) indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1);
  const entryNodeIds = journey.nodes.filter(node => isEntry(node, indegree)).map(node => node.id);
  const order: string[] = [];
  const remaining = new Map(indegree);
  const queue = journey.nodes.filter(node => !remaining.get(node.id)).map(node => node.id);
  const usable = new Set<string>();
  const visited = new Set<string>();
  while (queue.length) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    order.push(id);
    for (const edge of edges.filter(item => item.source === id)) {
      if (visited.has(edge.target)) continue;
      usable.add(edge.id);
      remaining.set(edge.target, (remaining.get(edge.target) ?? 1) - 1);
      if (!remaining.get(edge.target)) queue.push(edge.target);
    }
    if (!queue.length && order.length < journey.nodes.length) {
      // Cycle: continue from the unvisited node with the fewest open dependencies.
      const next = journey.nodes.filter(node => !visited.has(node.id)).sort((a, b) => (remaining.get(a.id) ?? 0) - (remaining.get(b.id) ?? 0))[0];
      if (next) queue.push(next.id);
    }
  }
  const ignoredEdgeIds = edges.filter(edge => !usable.has(edge.id)).map(edge => edge.id);
  const rates = resolveRates({ ...journey, edges }, usable);

  const volumes = new Map<string, number>(journey.nodes.map(node => [node.id, 0]));
  const perEntry = entryNodeIds.length ? entryVolume / entryNodeIds.length : 0;
  for (const id of entryNodeIds) volumes.set(id, perEntry);
  const simEdges = new Map<string, SimulatedEdge>();
  for (const id of order) {
    const volume = volumes.get(id) ?? 0;
    for (const edge of edges.filter(item => item.source === id && usable.has(item.id))) {
      const rate = rates.get(edge.id) ?? { rate: 100, assumed: true };
      const flow = volume * rate.rate / 100;
      simEdges.set(edge.id, { edgeId: edge.id, source: edge.source, target: edge.target, ratePct: rate.rate, assumed: rate.assumed, flow });
      volumes.set(edge.target, (volumes.get(edge.target) ?? 0) + flow);
    }
  }

  let conversions = 0;
  let conversionValue = 0;
  for (const node of journey.nodes) {
    if (node.data.type !== 'conversion' || node.data.conversionKind === 'micro') continue;
    const volume = volumes.get(node.id) ?? 0;
    conversions += volume;
    conversionValue += volume * (node.data.conversionValue ?? journey.simulation?.averageValue ?? 0);
  }
  const explicit = [...simEdges.values()].filter(edge => !edge.assumed);
  const bottleneck = explicit.sort((a, b) => {
    const lossA = (volumes.get(a.source) ?? 0) - a.flow;
    const lossB = (volumes.get(b.source) ?? 0) - b.flow;
    return lossB - lossA;
  })[0];
  return {
    entryVolume,
    entryNodeIds,
    volumes,
    edges: simEdges,
    conversions,
    conversionValue,
    overallRatePct: entryVolume ? (conversions / entryVolume) * 100 : 0,
    ignoredEdgeIds,
    bottleneck,
    assumedEdgeCount: [...simEdges.values()].filter(edge => edge.assumed).length
  };
}

export function formatVolume(value: number, language: 'en' | 'da' = 'en'): string {
  return new Intl.NumberFormat(language === 'da' ? 'da-DK' : 'en-GB', { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value);
}
