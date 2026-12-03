import type { AppLanguage, Journey, JourneyNode } from '../types/domain';
import { STAGE_ORDER, STAGE_WORLD_BOUNDARIES, STAGE_WORLD_BOUNDARIES_VERTICAL } from './stageGeometry';
import { nodeSize } from './graphGeometry';
import { diagramBounds, planDiagram } from './diagramGeometry';
import { DIAGRAM, NODE_FILL, STAGE_DESIGN, nodeAccent, wrapDiagramText } from './diagramDesign';
import en from '../i18n/locales/en.json';
import da from '../i18n/locales/da.json';

const dictionaries: Record<AppLanguage, Record<string,string>> = { en, da };
const tr=(language:AppLanguage,key:string,fallback='')=>dictionaries[language]?.[key]??dictionaries.en[key]??fallback;
function esc(value:unknown) { return String(value??'').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[ch]!)); }
const num=(v:number)=>Number.isFinite(v)?Math.round(v*100)/100:0;
function text(x:number,y:number,value:string,size:number,weight:number,fill:string=DIAGRAM.ink,extra='') {
  return `<text x="${num(x)}" y="${num(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" ${extra}>${esc(value)}</text>`;
}
function iconMarkup(type:JourneyNode['data']['type']) {
  if(type==='trackingPoint'||type==='tracking')return '<path d="M3 16V4 M3 16H17 M7 12V8 M11 12V5 M15 12V9"/>';
  if(type==='conversion'||type==='booking'||type==='lead')return '<circle cx="10" cy="10" r="7"/><path d="m6 10 3 3 5-6"/>';
  if(type==='meta')return '<path d="m3 8 11-4v12L3 12z M6 13l2 4 M17 8v4"/>';
  if(type==='googleAds')return '<circle cx="8" cy="8" r="5"/><path d="m12 12 5 5"/>';
  if(type==='chatgpt')return '<rect x="3" y="5" width="14" height="12" rx="3"/><path d="M10 5V2 M6 10h1 M13 10h1 M7 14h6"/>';
  if(type==='shopCheckout')return '<path d="M2 3h3l2 10h8l2-7H6"/><circle cx="8" cy="16" r="1"/><circle cx="14" cy="16" r="1"/>';
  if(type==='crm')return '<rect x="2" y="4" width="16" height="12" rx="2"/><path d="m3 6 7 6 7-6"/>';
  if(type==='trigger')return '<path d="m11 2-7 9h6l-1 7 7-10h-6z"/>';
  if(type==='decision')return '<path d="M10 18V10 M10 10 4 4 M10 10l6-6 M4 8V4h4 M12 4h4v4"/>';
  if(type==='need'||type==='audienceSegment')return '<circle cx="10" cy="6" r="3"/><path d="M4 17v-2a6 6 0 0 1 12 0v2"/>';
  return '<rect x="4" y="2" width="12" height="16" rx="2"/><path d="M7 7h6 M7 10h6 M7 13h4"/>';
}
function nodeSvg(node:JourneyNode,language:AppLanguage) {
  const d=node.data, {width:w,height:h}=nodeSize(node);
  const compact=d.type==='trackingPoint',accent=nodeAccent(d.type),fill=NODE_FILL[d.backgroundTone??'white']??NODE_FILL.white;
  const start=`<g transform="translate(${num(node.position.x)},${num(node.position.y)})"><title>${esc(d.label)}${d.description?' — '+esc(d.description):''}</title><rect width="${num(w)}" height="${num(h)}" rx="8" fill="${fill}" stroke="${DIAGRAM.rule}" stroke-width="1.2"/>`;
  const glyph=(x:number,y:number)=>`<g transform="translate(${x},${y})" stroke="${accent}" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${iconMarkup(d.type)}</g>`;
  if(compact){
    const title=wrapDiagramText(d.label,Math.max(8,Math.floor((w-43)/6)),2);
    return `${start}<rect x="1" y="8" width="3" height="${num(Math.max(0,h-16))}" rx="1.5" fill="${accent}"/>${glyph(12,h/2-10)}${title.map((v,i)=>text(38,h/2+4+(i-(title.length-1)/2)*13,v,11,650)).join('')}</g>`;
  }
  const stage=STAGE_DESIGN[d.stage]??STAGE_DESIGN.middle;
  const stageName=tr(language,`stage.${d.stage}`,d.stage).toUpperCase();
  const tag=tr(language,`node.${d.type}`,d.type).toUpperCase();
  const title=wrapDiagramText(d.label,Math.floor((w-66)/7.6),3);
  const signals=[d.tracking.length?`${d.tracking.length} tracking`:'',d.creatives.length?`${d.creatives.length} creative`:'',d.annotations.filter(a=>a.kind==='todo'&&!a.done).length?`${d.annotations.filter(a=>a.kind==='todo'&&!a.done).length} TODO`:'',d.componentId?'LIB':''].filter(Boolean).join(' · ');
  const baseY=50, titleBottom=baseY+(title.length-1)*17;
  const descStart=titleBottom+18;
  const remaining=Math.max(0,Math.floor((h-descStart-(signals?25:10))/14)+1);
  const desc=d.description&&remaining>0?wrapDiagramText(d.description,Math.floor((w-32)/5.8),remaining):[];
  const signalY=h-11;
  return `${start}<rect x="1" y="1" width="${num(w-2)}" height="3" rx="1.5" fill="${accent}"/><rect x="14" y="15" width="28" height="28" rx="5" fill="${accent}" fill-opacity=".09"/>${glyph(18,19)}${text(52,25,tag,9.5,700,DIAGRAM.muted,'letter-spacing=".45"')}${text(w-12,25,stageName,9,700,stage.ink,'text-anchor="end"')}${title.map((v,i)=>text(52,baseY+i*17,v,15,650)).join('')}${desc.map((v,i)=>text(16,descStart+i*14,v,11,400,DIAGRAM.muted)).join('')}${signals&&signalY>titleBottom+8?`<line x1="14" x2="${num(w-14)}" y1="${num(h-25)}" y2="${num(h-25)}" stroke="${DIAGRAM.rule}"/>${text(16,signalY,signals,9.5,600,DIAGRAM.muted)}`:''}</g>`;
}

/** Single static rendering source for SVG, PNG and Print/PDF. No layout or
 * handle changes are performed during export. All user-provided strings are escaped. */
export function journeySvg(journey:Journey, language:AppLanguage='en') {
  const routes=planDiagram(journey.nodes,journey.edges),b=diagramBounds(journey.nodes,routes);
  const vertical=(journey.layoutOrientation??'horizontal')==='vertical';
  const from=vertical?b.y:b.x,to=from+(vertical?b.height:b.width);
  const boundaries=[from,...(vertical?STAGE_WORLD_BOUNDARIES_VERTICAL:STAGE_WORLD_BOUNDARIES),to];
  const stages=STAGE_ORDER.map((id,i)=>{
    const begin=Math.max(from,boundaries[i]),end=Math.min(to,boundaries[i+1]);if(end<=begin)return'';
    const x=vertical?b.x:begin,y=vertical?begin:b.y,w=vertical?b.width:end-begin,h=vertical?end-begin:b.height;
    const theme=STAGE_DESIGN[id];
    const label=tr(language,`stage.${id}Long`,id.toUpperCase());
    return `<g><rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" fill="${theme.fill}"/>${i>0?`<line x1="${num(x)}" y1="${num(y)}" x2="${num(vertical?x+w:x)}" y2="${num(vertical?y:y+h)}" stroke="${DIAGRAM.rule}"/>`:''}${text(x+15,y+25,theme.number,10,700,theme.ink)}${text(x+36,y+25,label,10.5,700,theme.ink,'letter-spacing=".5"')}</g>`;
  }).join('');
  const paths=journey.edges.map(edge=>{const r=routes.get(edge.id);if(!r)return'';const attached=edge.data?.connectionStyle==='attached';return `<g><path d="${esc(r.d)}" fill="none" stroke="${DIAGRAM.line}" stroke-width="${attached?2.5:1.9}" stroke-linecap="round" stroke-linejoin="round" ${r.obstructed?'stroke-dasharray="5 4"':''} ${attached?'':'marker-end="url(#fjs-diagram-arrow)"'}/></g>`;}).join('');
  const labels=journey.edges.map(edge=>{const l=routes.get(edge.id)?.label;if(!l?.lines.length)return'';return `<g><rect x="${num(l.x-l.width/2)}" y="${num(l.y-l.height/2)}" width="${num(l.width)}" height="${num(l.height)}" rx="4" fill="#ffffff" stroke="${DIAGRAM.rule}"/>${l.lines.map((s,i)=>text(l.x,l.y-(l.lines.length-1)*6.5+3.5+i*13,s,10,600,DIAGRAM.muted,'text-anchor="middle"')).join('')}</g>`;}).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="print-graph" role="img" aria-labelledby="fjs-diagram-title fjs-diagram-desc" viewBox="${b.x} ${b.y} ${b.width} ${b.height}" width="${b.width}" height="${b.height}" preserveAspectRatio="xMidYMid meet" font-family="${esc(DIAGRAM.font)}"><title id="fjs-diagram-title">${esc(journey.name)}</title><desc id="fjs-diagram-desc">${journey.nodes.length} components; ${journey.edges.length} connections. ${esc(journey.description)}</desc><defs><marker id="fjs-diagram-arrow" viewBox="0 0 10 8" refX="10" refY="4" markerWidth="10" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 L10 4 L0 8 Z" fill="${DIAGRAM.line}"/></marker></defs><rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" fill="${DIAGRAM.paper}"/>${stages}${paths}${labels}${journey.nodes.map(n=>nodeSvg(n,language)).join('')}</svg>`;
}
function safeName(value:string){return value.trim().replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'')||'journey';}
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function downloadJourneySvg(journey:Journey,language:AppLanguage='en') {download(new Blob([journeySvg(journey,language)],{type:'image/svg+xml;charset=utf-8'}),`${safeName(journey.name)}.svg`);}
export async function downloadJourneyPng(journey:Journey,language:AppLanguage='en') {
  const blob=new Blob([journeySvg(journey,language)],{type:'image/svg+xml;charset=utf-8'});const url=URL.createObjectURL(blob);
  try {
    const img=await new Promise<HTMLImageElement>((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('Could not render image.'));i.src=url;});
    const scale=Math.min(3,4800/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas unavailable.');ctx.fillStyle=DIAGRAM.paper;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('PNG export failed.')),'image/png'));download(png,`${safeName(journey.name)}.png`);
  } finally {URL.revokeObjectURL(url);}
}
