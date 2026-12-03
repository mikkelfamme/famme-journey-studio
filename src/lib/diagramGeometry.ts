import type { JourneyEdge, JourneyNode } from '../types/domain';
import { inferSides, nodeAnchor, nodeSize, sideFromHandle, type FlowSide, type RoutePoint } from './graphGeometry';
import { normalizeJourneyEdgeHandles } from './flowHandles';
import { DIAGRAM, diagramEdgeLabel } from './diagramDesign';

type Rect = { x: number; y: number; w: number; h: number };
export type DiagramRoute = { points: RoutePoint[]; d: string; label: { x:number; y:number; width:number; height:number; lines:string[] }; obstructed:boolean };
const EPS = .01;
const GAP = 12;
const CLEARANCE = 9;
const same = (a:RoutePoint,b:RoutePoint) => Math.abs(a.x-b.x)<EPS && Math.abs(a.y-b.y)<EPS;
const manhattan = (a:RoutePoint,b:RoutePoint) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const vector = (side:FlowSide):RoutePoint => side==='top'?{x:0,y:-1}:side==='bottom'?{x:0,y:1}:side==='left'?{x:-1,y:0}:{x:1,y:0};
const advance = (p:RoutePoint,v:RoutePoint,d:number) => ({x:p.x+v.x*d,y:p.y+v.y*d});
const segmentList = (p:RoutePoint[]) => p.slice(0,-1).map((a,i)=>[a,p[i+1]] as const);
const overlap = (a:number,b:number,c:number,d:number) => Math.max(0,Math.min(Math.max(a,b),Math.max(c,d))-Math.max(Math.min(a,b),Math.min(c,d)));
const rectOverlap = (a:Rect,b:Rect) => overlap(a.x,a.x+a.w,b.x,b.x+b.w)*overlap(a.y,a.y+a.h,b.y,b.y+b.h);
const expanded = (r:Rect,n:number):Rect => ({x:r.x-n,y:r.y-n,w:r.w+2*n,h:r.h+2*n});
function compact(raw:RoutePoint[]) {
  const points:RoutePoint[]=[];
  for (const p of raw) {
    if (points.length && same(points[points.length-1],p)) continue;
    if (points.length>=2) {
      const a=points[points.length-2], b=points[points.length-1];
      if (Math.abs(manhattan(a,b)+manhattan(b,p)-manhattan(a,p))<EPS && ((Math.abs(a.x-b.x)<EPS&&Math.abs(b.x-p.x)<EPS)||(Math.abs(a.y-b.y)<EPS&&Math.abs(b.y-p.y)<EPS))) points.pop();
    }
    points.push(p);
  }
  return points;
}
function segmentRect(a:RoutePoint,b:RoutePoint,r:Rect) {
  if (Math.abs(a.y-b.y)<EPS && a.y>r.y+EPS && a.y<r.y+r.h-EPS) return overlap(a.x,b.x,r.x,r.x+r.w);
  if (Math.abs(a.x-b.x)<EPS && a.x>r.x+EPS && a.x<r.x+r.w-EPS) return overlap(a.y,b.y,r.y,r.y+r.h);
  return 0;
}
function parallelCost(a:RoutePoint,b:RoutePoint,c:RoutePoint,d:RoutePoint) {
  const horizontal = Math.abs(a.y-b.y)<EPS && Math.abs(c.y-d.y)<EPS;
  const vertical = Math.abs(a.x-b.x)<EPS && Math.abs(c.x-d.x)<EPS;
  if (!horizontal && !vertical) return 0;
  const length=horizontal?overlap(a.x,b.x,c.x,d.x):overlap(a.y,b.y,c.y,d.y);
  const gap=horizontal?Math.abs(a.y-c.y):Math.abs(a.x-c.x);
  return gap<GAP ? length*(GAP-gap)*12 : 0;
}
// All bends remain axis-aligned. Each corner is a true quarter circle, with
// radius reduced only when a short segment would otherwise fold onto itself.
export function roundedOrthogonalPath(points:RoutePoint[],radius=8,prior:RoutePoint[][]=[]) {
  if (!points.length) return '';
  let d=`M ${points[0].x} ${points[0].y}`;
  let cursor=points[0];
  const earlier=prior.flatMap(segmentList);
  const lineTo=(end:RoutePoint)=>{
    const start=cursor;
    const h=Math.abs(start.y-end.y)<EPS;
    const dir={x:Math.sign(end.x-start.x),y:Math.sign(end.y-start.y)};
    const crossings:RoutePoint[]=[];
    for(const [a,b] of earlier){
      const otherHorizontal=Math.abs(a.y-b.y)<EPS;
      if(h===otherHorizontal)continue;
      const cross=h?{x:a.x,y:start.y}:{x:start.x,y:a.y};
      if(manhattan(start,cross)+manhattan(cross,end)>manhattan(start,end)+EPS || manhattan(a,cross)+manhattan(cross,b)>manhattan(a,b)+EPS)continue;
      if(manhattan(start,cross)<16||manhattan(end,cross)<16||manhattan(a,cross)<12||manhattan(b,cross)<12)continue;
      if(!crossings.some(p=>manhattan(p,cross)<14))crossings.push(cross);
    }
    crossings.sort((a,b)=>manhattan(start,a)-manhattan(start,b));
    for(const cross of crossings){const a=advance(cross,dir,-5),b=advance(cross,dir,5);d+=` L ${a.x} ${a.y} A 5 5 0 0 1 ${b.x} ${b.y}`;}
    d+=` L ${end.x} ${end.y}`;cursor=end;
  };
  for(let i=1;i<points.length-1;i++) {
    const a=points[i-1], b=points[i], c=points[i+1];
    const u={x:Math.sign(b.x-a.x),y:Math.sign(b.y-a.y)},v={x:Math.sign(c.x-b.x),y:Math.sign(c.y-b.y)};
    const cross=u.x*v.y-u.y*v.x;
    const r=Math.min(radius,manhattan(a,b)/2,manhattan(b,c)/2);
    if (!cross || r<EPS) { lineTo(b); continue; }
    const p=advance(b,u,-r),q=advance(b,v,r);
    lineTo(p);d+=` A ${r} ${r} 0 0 ${cross>0?1:0} ${q.x} ${q.y}`;cursor=q;
  }
  lineTo(points[points.length-1]);return d;
}

// Orthogonal candidates along the clear corridors beside cards. The manually
// chosen endpoints never change. Score obstacles ahead of overlaps, and both
// ahead of length. Bounded candidate sets keep interactive editing responsive.
function routeBetween(s:RoutePoint,t:RoutePoint,ss:FlowSide,ts:FlowSide,rects:Rect[],used:RoutePoint[][]) {
  const sv=vector(ss),tv=vector(ts);
  const facing=sv.x===-tv.x&&sv.y===-tv.y;
  const along=(t.x-s.x)*sv.x+(t.y-s.y)*sv.y;
  // Short, directly facing gaps should not overshoot and turn back.
  const stub=facing&&along>0?Math.min(18,along/3):18;
  const a=advance(s,sv,stub),b=advance(t,tv,stub);
  const midX=(a.x+b.x)/2,midY=(a.y+b.y)/2;
  const bounds = { minX:Math.min(a.x,b.x,...rects.map(r=>r.x)),maxX:Math.max(a.x,b.x,...rects.map(r=>r.x+r.w)),minY:Math.min(a.y,b.y,...rects.map(r=>r.y)),maxY:Math.max(a.y,b.y,...rects.map(r=>r.y+r.h)) };
  const xs=[midX,a.x,b.x,bounds.minX-24,bounds.maxX+24];
  const ys=[midY,a.y,b.y,bounds.minY-24,bounds.maxY+24];
  for(let k=1;k<=5;k++){xs.push(midX-k*GAP,midX+k*GAP,a.x-k*GAP,a.x+k*GAP,b.x-k*GAP,b.x+k*GAP);ys.push(midY-k*GAP,midY+k*GAP,a.y-k*GAP,a.y+k*GAP,b.y-k*GAP,b.y+k*GAP);}
  // Include edges of nearby obstacles, so a connection can pass around a card.
  const near=[...rects].sort((r,q)=>manhattan({x:r.x+r.w/2,y:r.y+r.h/2},{x:midX,y:midY})-manhattan({x:q.x+q.w/2,y:q.y+q.h/2},{x:midX,y:midY})).slice(0,16);
  for(const r of near){xs.push(r.x-CLEARANCE,r.x+r.w+CLEARANCE);ys.push(r.y-CLEARANCE,r.y+r.h+CLEARANCE);}
  const candidates:RoutePoint[][]=[];
  const add=(inside:RoutePoint[])=>candidates.push(compact([s,a,...inside,b,t]));
  if(Math.abs(a.x-b.x)<EPS||Math.abs(a.y-b.y)<EPS)add([]);
  for(const x of new Set(xs)) add([{x,y:a.y},{x,y:b.y}]);
  for(const y of new Set(ys)) add([{x:a.x,y},{x:b.x,y}]);
  // Two extra elbow corridors allow routing around intervening cards, rather
  // than always passing through the same middle lane.
  const xOuter=[bounds.minX-24,bounds.maxX+24,a.x,b.x,midX];
  const yOuter=[bounds.minY-24,bounds.maxY+24,a.y,b.y,midY];
  for(const x of xOuter)for(const y of yOuter){
    add([{x,y:a.y},{x,y},{x:b.x,y}]);
    add([{x:a.x,y},{x,y},{x,y:b.y}]);
  }
  let best=candidates[0],bestScore=Infinity,bestHit=Infinity;
  const prior=used.flatMap(segmentList);
  const expandedRects=rects.map(r=>expanded(r,CLEARANCE-1));
  for(const p of candidates){
    if(p.length<2)continue;
    const first=p[1],last=p[p.length-2];
    if ((first.x-s.x)*sv.x+(first.y-s.y)*sv.y<EPS || (last.x-t.x)*tv.x+(last.y-t.y)*tv.y<EPS)continue;
    const segs=segmentList(p);
    let score=0,hit=0;
    for(let i=0;i<segs.length;i++){
      const [u,v]=segs[i];
      score+=manhattan(u,v)+12;
      for(let j=0;j<rects.length;j++){
        hit+=segmentRect(u,v,rects[j]);
        // Endpoint stubs must necessarily pass through the expanded margins.
        if(i!==0&&i!==segs.length-1)score+=segmentRect(u,v,expandedRects[j])*40;
      }
      for(const [c,d] of prior)score+=parallelCost(u,v,c,d);
      // Reject doubled-back corridors: avoid a path retracing itself.
      for(let j=0;j<i;j++){const [c,d]=segs[j];score+=parallelCost(u,v,c,d)*10;}
    }
    score+=hit*10000;
    if(score<bestScore){best=p;bestScore=score;bestHit=hit;}
  }
  return { points:best, obstructed:bestHit>EPS };
}

function placeLabel(points:RoutePoint[],text:string,rects:Rect[],allRoutes:RoutePoint[][],labels:Rect[]) {
  const {lines,width,height}=diagramEdgeLabel(text);
  if(!lines.length)return {x:0,y:0,width:0,height:0,lines};
  const segments=segmentList(points);
  let best={x:points[0]?.x??0,y:points[0]?.y??0,width,height,lines},cost=Infinity;
  const all=allRoutes.flatMap(segmentList);
  for(const [a,b] of segments){
    const len=manhattan(a,b),h=Math.abs(a.y-b.y)<EPS;
    for(const fraction of [.5,.32,.68])for(const side of [-1,1]){
      const cx=a.x+(b.x-a.x)*fraction+(h?0:side*(width/2+DIAGRAM.labelGap));
      const cy=a.y+(b.y-a.y)*fraction+(h?side*(height/2+DIAGRAM.labelGap):0);
      const rect={x:cx-width/2,y:cy-height/2,w:width,h:height};
      let score=1000/(len+1)+Math.abs(fraction-.5)*8+(side===1?1:0);
      for(const r of rects)score+=rectOverlap(rect,expanded(r,3))*100;
      for(const r of labels)score+=rectOverlap(rect,expanded(r,4))*100;
      for(const [c,d] of all)score+=segmentRect(c,d,expanded(rect,3))*100;
      if(score<cost){best={x:cx,y:cy,width,height,lines};cost=score;}
    }
  }
  return best;
}

// Shared render plan reused by the editor and its hidden print sheet. Inputs
// are immutable arrays in the workspace/editor state.
const planCache=new WeakMap<JourneyNode[],WeakMap<JourneyEdge[],Map<string,DiagramRoute>>>();
export function planDiagram(nodes:JourneyNode[],edges:JourneyEdge[]) {
  const cached=planCache.get(nodes)?.get(edges);if(cached)return cached;
  const normalized=normalizeJourneyEdgeHandles(nodes,edges);
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const rects=nodes.map(n=>({x:n.position.x,y:n.position.y,w:nodeSize(n).width,h:nodeSize(n).height}));
  const routes=new Map<string,DiagramRoute>();
  const used:RoutePoint[][]=[];
  for(const edge of normalized){
    const s=byId.get(edge.source),t=byId.get(edge.target);if(!s||!t)continue;
    const inferred=inferSides(s,t),ss=sideFromHandle(edge.sourceHandle)??inferred[0],ts=sideFromHandle(edge.targetHandle)??inferred[1];
    const a=nodeAnchor(s,ss,edge.sourceHandle),b=nodeAnchor(t,ts,edge.targetHandle);
    const {points,obstructed}=routeBetween(a,b,ss,ts,rects,used);
    routes.set(edge.id,{points,d:roundedOrthogonalPath(points,8,used),obstructed,label:{x:0,y:0,width:0,height:0,lines:[]}});
    used.push(points);
  }
  const labelRects:Rect[]=[];
  for(const edge of normalized){const route=routes.get(edge.id);if(!route)continue;const text=String(edge.data?.label||edge.data?.signal||edge.data?.condition||'');if(!text)continue;route.label=placeLabel(route.points,text,rects,used,labelRects);const l=route.label;labelRects.push({x:l.x-l.width/2,y:l.y-l.height/2,w:l.width,h:l.height});}
  let cache=planCache.get(nodes);if(!cache){cache=new WeakMap();planCache.set(nodes,cache);}cache.set(edges,routes);
  return routes;
}

export function diagramBounds(nodes:JourneyNode[],routes:Map<string,DiagramRoute>) {
  const xs=nodes.flatMap(n=>[n.position.x,n.position.x+nodeSize(n).width]);
  const ys=nodes.flatMap(n=>[n.position.y,n.position.y+nodeSize(n).height]);
  for(const route of routes.values()){
    for(const p of route.points){xs.push(p.x);ys.push(p.y);}
    const l=route.label;if(l.lines.length){xs.push(l.x-l.width/2,l.x+l.width/2);ys.push(l.y-l.height/2,l.y+l.height/2);}
  }
  if(!xs.length)return {x:0,y:0,width:960,height:420};
  const x=Math.floor(Math.min(...xs)-48),y=Math.floor(Math.min(...ys)-68);
  return {x,y,width:Math.ceil(Math.max(...xs)+48-x),height:Math.ceil(Math.max(...ys)+40-y)};
}
