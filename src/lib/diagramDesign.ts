import type { FunnelStage, JourneyNodeType, NodeBackgroundTone } from '../types/domain';

// Journey Studio's own palette, refined using Diagram Design's editorial rules.
// Keep the app offline: native system fonts, no remote font or icon requests.
export const DIAGRAM = {
  paper: '#f8fafc', ink: '#172438', muted: '#4b5c70', line: '#65778b',
  rule: '#d1dbe5', accent: '#5b47e0', radius: 8, labelGap: 8,
  font: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif'
} as const;
export const STAGE_DESIGN: Record<FunnelStage, { fill: string; ink: string; number: string }> = {
  top: { fill: '#f4f1ff', ink: '#5a3fe0', number: '01' },
  middle: { fill: '#ecf6fc', ink: '#1d6f9f', number: '02' },
  bottom: { fill: '#eaf7f1', ink: '#13724f', number: '03' },
  lifecycle: { fill: '#fdf5e6', ink: '#9a6206', number: '04' }
};
export const NODE_FILL: Record<NodeBackgroundTone, string> = {
  white: '#ffffff', green: '#edf8f2', yellow: '#fff8dc', red: '#fff0ef', blue: '#eef4ff', gray: '#f1f3f5'
};
export function nodeAccent(type: JourneyNodeType): string {
  if (['conversion','lead','booking'].includes(type)) return '#13724f';
  if (['meta','googleAds','chatgpt'].includes(type)) return '#5a3fe0';
  if (['landingPage','shopCheckout','physicalVisit','cta','tracking','trackingPoint'].includes(type)) return '#1d6f9f';
  if (['exclusion','crm','note'].includes(type)) return '#9a6206';
  return '#5e6a82';
}

// Approximate text width conservatively in the SVG renderer and the label
// collision pass; the browser renders using a normal system sans-serif.
export function wrapDiagramText(value: string, chars: number, maxLines: number): string[] {
  const limit = Math.max(4, chars);
  const pieces = String(value).trim().split(/\s+/).filter(Boolean).flatMap(word => {
    const result: string[] = [];
    for (let i=0; i<word.length; i+=limit) result.push(word.slice(i,i+limit));
    return result;
  });
  const lines: string[] = [];
  let line = '';
  for (const word of pieces) {
    if (line && line.length + word.length + 1 > limit) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const last = lines[maxLines-1];
    return [...lines.slice(0,maxLines-1), `${last.slice(0,limit-1).trimEnd()}\u2026`];
  }
  return lines;
}
export function diagramEdgeLabel(value: string) {
  const lines = wrapDiagramText(value, 24, 3);
  return { lines, width: Math.max(32, Math.max(0,...lines.map(s=>s.length))*6.4 + 16), height: lines.length*13 + 8 };
}
