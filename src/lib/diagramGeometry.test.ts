import { describe, expect, it } from 'vitest';
import type { Journey, JourneyEdge, JourneyNode } from '../types/domain';
import { diagramBounds, planDiagram, roundedOrthogonalPath } from './diagramGeometry';
import { nodeAnchor, nodeSize, sideFromHandle } from './graphGeometry';
import { ALL_HANDLE_IDS } from './flowHandles';
import { journeySvg } from './journeyImageExport';

const node=(id:string,x:number,y:number):JourneyNode=>({id,type:'journey',position:{x,y},data:{label:id,type:'customerStep',stage:'middle',tracking:[],creatives:[],annotations:[]}});
const edge=(id:string,source:string,target:string,sourceHandle:string,targetHandle:string):JourneyEdge=>({id,source,target,sourceHandle,targetHandle,data:{label:'Next step'}});
const axisAligned=(p:{x:number;y:number}[])=>p.slice(1).every((v,i)=>Math.abs(v.x-p[i].x)<.01||Math.abs(v.y-p[i].y)<.01);
function crossesCard(points:{x:number;y:number}[],card:JourneyNode){const {width,height}=nodeSize(card),x=card.position.x,y=card.position.y;return points.slice(1).some((b,i)=>{const a=points[i];if(a.y===b.y)return a.y>y&&a.y<y+height&&Math.max(a.x,b.x)>x&&Math.min(a.x,b.x)<x+width;if(a.x===b.x)return a.x>x&&a.x<x+width&&Math.max(a.y,b.y)>y&&Math.min(a.y,b.y)<y+height;return true;});}

describe('shared editorial diagram geometry',()=>{
  it('retains all ten manually assigned ports, including reverse-role ports',()=>{
    const nodes=[node('a',80,80),node('b',550,310)];
    for(const handle of ALL_HANDLE_IDS){
      const e=edge(handle,'a','b',handle,handle);
      const r=planDiagram(nodes,[e]).get(handle)!;
      const side=sideFromHandle(handle)!;
      expect(r.points[0]).toEqual(nodeAnchor(nodes[0],side,handle));
      expect(r.points.at(-1)).toEqual(nodeAnchor(nodes[1],side,handle));
      expect(axisAligned(r.points)).toBe(true);
      expect(r.obstructed).toBe(false);
    }
  });
  it('avoids a card between the source and destination and keeps paths in export bounds',()=>{
    const nodes=[node('a',80,120),node('blocker',400,120),node('b',720,120)];
    const r=planDiagram(nodes,[edge('ab','a','b','source-right-top','target-left-top')]);
    const route=r.get('ab')!;
    expect(route.obstructed).toBe(false);expect(crossesCard(route.points,nodes[1])).toBe(false);
    const b=diagramBounds(nodes,r);expect(route.points.every(p=>p.x>=b.x&&p.x<=b.x+b.width&&p.y>=b.y&&p.y<=b.y+b.height)).toBe(true);
    expect(route.d).toContain(' A ');
  });
  it('uses a rounded hop at a crossing away from endpoints',()=>{
    expect(roundedOrthogonalPath([{x:0,y:50},{x:100,y:50}],8,[[{x:50,y:0},{x:50,y:100}]])).toContain('A 5 5');
  });
  it('keeps saved endpoint IDs unchanged when rendering and escapes user content',()=>{
    const nodes=[node('a',80,110),node('b',380,110)];nodes[0].data.label='<script>alert(1)</script>';
    const edges=[edge('ab','a','b','target-top-left','source-bottom-right')];
    const j={id:'j',name:'Test & journey',description:'<unsafe>',audience:'',product:'',scope:'B2C',status:'draft',primaryConversion:'',owner:'',createdAt:'',updatedAt:'',nodes,edges,planInputs:{},crossJourneyLinks:[],annotations:[],versions:[]} satisfies Journey;
    const original=JSON.stringify(j);const svg=journeySvg(j,'da');
    expect(svg).toContain('&lt;script&gt;');expect(svg).not.toContain('<script>');expect(svg).toContain('role="img"');expect(JSON.stringify(j)).toBe(original);
    expect(journeySvg({...j,layoutOrientation:'vertical'},'da')).toContain('MIDTE');
  });
});
