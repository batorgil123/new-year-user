// The 12 boat-race avatars, ported unchanged from references/zavi_uraldaan.html.
// Front portrait for the avatar pick; back view (body, head, arms) for the rower.

export type Avatar = {
  n: string; skin: string; hair: string; hs: string; coat: string;
  hat?: string; hatCol?: string; trim?: string; beard?: "white" | "grey";
  suit?: boolean; glasses?: boolean; earrings?: boolean; lips?: boolean;
  deel?: boolean; sash?: string; scarf?: string; sweater?: boolean; hood?: boolean;
};
type C = CanvasRenderingContext2D;
type Fill = string | CanvasGradient;

export const AVATARS: Avatar[] = [
  {n:'Өвлийн өвгөн',   skin:'#f1c7a5', hair:'#eef0f3', hs:'short',    hat:'santa',     coat:'#c92a2a', trim:'#f8f9fa', beard:'white'},
  {n:'Цасан охин',     skin:'#f3d3bd', hair:'#e2b85a', hs:'braid',    hat:'kokoshnik', coat:'#2563eb', trim:'#f8f9fa'},
  {n:'Захирал',        skin:'#dca983', hair:'#1f1a17', hs:'side',     coat:'#1f2a44', suit:true, glasses:true},
  {n:'Хатагтай',       skin:'#efc6a6', hair:'#4a2c1a', hs:'long',     coat:'#9d174d', earrings:true, lips:true},
  {n:'Дээлтэй эр',     skin:'#d29a6e', hair:'#151210', hs:'short',    hat:'loovuuz',   coat:'#1e40af', deel:true, sash:'#f59e0b'},
  {n:'Дээлтэй бүсгүй', skin:'#e7b48f', hair:'#191412', hs:'bun',      coat:'#db2777', deel:true, sash:'#fcd34d', earrings:true, lips:true},
  {n:'Цанач',          skin:'#d6a07a', hair:'#3b2a20', hs:'short',    hat:'beanie', hatCol:'#0ea5e9', coat:'#f97316'},
  {n:'Элф',            skin:'#f0c8a4', hair:'#b45309', hs:'short',    hat:'elf',       coat:'#15803d', trim:'#dc2626'},
  {n:'Буурал ноён',    skin:'#e2b08b', hair:'#b8bcc6', hs:'side',     coat:'#6b4f3a', glasses:true, scarf:'#b91c1c', beard:'grey'},
  {n:'Улаан үстэй',    skin:'#f5d0b5', hair:'#c2410c', hs:'ponytail', hat:'earmuffs', hatCol:'#f1f3f5', coat:'#047857', lips:true},
  {n:'Эвэртэй залуу',  skin:'#c98d62', hair:'#2a1d15', hs:'curly',    hat:'antlers',   coat:'#b91c1c', sweater:true},
  {n:'Залуу менежер',  skin:'#e0ad86', hair:'#2b211b', hs:'fade',     coat:'#334155', hood:true},
];
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1),16); let R = n>>16, G = n>>8&255, B = n&255;
  const f = amt < 0 ? 0 : 255, t = Math.abs(amt);
  R = Math.round(R+(f-R)*t); G = Math.round(G+(f-G)*t); B = Math.round(B+(f-B)*t);
  return `rgb(${R},${G},${B})`;
}
export function lin(c: C,x0: number,y0: number,x1: number,y1: number,stops: string[]){ const gr = c.createLinearGradient(x0,y0,x1,y1); stops.forEach((s,i) => gr.addColorStop(i/(stops.length-1), s)); return gr; }
export function circ(c: C,x: number,y: number,r: number,col: Fill){ c.fillStyle=col; c.beginPath(); c.arc(x,y,r,0,7); c.fill(); }
export function ell(c: C,x: number,y: number,rx: number,ry: number,col: Fill,rot=0){ c.fillStyle=col; c.beginPath(); c.ellipse(x,y,rx,ry,rot,0,7); c.fill(); }
function poly(c: C,pts: number[],col: Fill){ c.fillStyle=col; c.beginPath(); c.moveTo(pts[0],pts[1]); for(let i=2;i<pts.length;i+=2) c.lineTo(pts[i],pts[i+1]); c.closePath(); c.fill(); }
function rrc(c: C,x: number,y: number,w: number,h: number,r: number,col: Fill){ c.fillStyle=col; c.beginPath(); if(c.roundRect) c.roundRect(x,y,w,h,r); else c.rect(x,y,w,h); c.fill(); }
export function star5(c: C,x: number,y: number,R: number,col: Fill){
  c.fillStyle = col; c.beginPath();
  for(let i=0;i<10;i++){ const a = -Math.PI/2 + i*Math.PI/5, rr = i%2 ? R*0.45 : R; c.lineTo(x+Math.cos(a)*rr, y+Math.sin(a)*rr); }
  c.closePath(); c.fill();
}
const coatGrad = (c: C,a: Avatar,r: number) => lin(c,-1.7*r,0,1.7*r,0,[shade(a.coat,-0.32),shade(a.coat,0.06),shade(a.coat,-0.38)]);
// --- малгай (урд, ар талд хоёуланд нь) ---
function drawHat(c: C,a: Avatar,r: number,back: boolean){
  const hc = a.hatCol ?? "#ffffff";
  switch(a.hat){
    case 'santa':
      c.fillStyle = lin(c,0,-2*r,0,-0.6*r,['#e03131','#9b1c24']);
      c.beginPath(); c.moveTo(-0.92*r,-0.6*r); c.bezierCurveTo(-0.8*r,-1.7*r,0.6*r,-2.0*r,1.25*r,-1.25*r); c.lineTo(0.92*r,-0.6*r); c.closePath(); c.fill();
      rrc(c,-1.0*r,-0.82*r,2.0*r,0.38*r,0.19*r,'#f8f9fa'); circ(c,1.25*r,-1.25*r,0.22*r,'#fff'); break;
    case 'kokoshnik':
      c.fillStyle = lin(c,0,-2*r,0,-0.5*r,['#60a5fa','#1d4ed8']);
      c.beginPath(); c.moveTo(-0.9*r,-0.55*r); c.quadraticCurveTo(-0.95*r,-1.5*r,0,-2.0*r); c.quadraticCurveTo(0.95*r,-1.5*r,0.9*r,-0.55*r); c.quadraticCurveTo(0,-0.85*r,-0.9*r,-0.55*r); c.fill();
      c.strokeStyle = '#e0f2fe'; c.lineWidth = 0.06*r; c.stroke();
      if(!back) for(const [x,y] of [[0,-1.45],[-0.42,-1.05],[0.42,-1.05]]) star5(c,x*r,y*r,0.13*r,'#fff'); break;
    case 'beanie':
      c.fillStyle = lin(c,0,-1.6*r,0,-0.4*r,[shade(hc,0.15),shade(hc,-0.25)]);
      c.beginPath(); c.moveTo(-0.9*r,-0.42*r); c.quadraticCurveTo(-0.95*r,-1.55*r,0,-1.5*r); c.quadraticCurveTo(0.95*r,-1.55*r,0.9*r,-0.42*r); c.closePath(); c.fill();
      rrc(c,-0.96*r,-0.68*r,1.92*r,0.34*r,0.15*r,shade(hc,-0.3)); circ(c,0,-1.55*r,0.26*r,'#f1f5f9'); break;
    case 'elf':
      c.fillStyle = lin(c,0,-2*r,0,-0.6*r,['#22c55e','#14532d']);
      c.beginPath(); c.moveTo(-0.9*r,-0.6*r); c.quadraticCurveTo(-0.2*r,-2.2*r,1.45*r,-1.8*r); c.lineTo(0.9*r,-0.6*r); c.closePath(); c.fill();
      rrc(c,-0.98*r,-0.8*r,1.96*r,0.3*r,0.15*r,'#dc2626'); circ(c,1.45*r,-1.8*r,0.16*r,'#fcd34d'); break;
    case 'loovuuz':
      for(const sx of [-1,1]) ell(c,sx*0.86*r,0.02*r,0.24*r,0.55*r,'#6b4423');
      c.fillStyle = lin(c,0,-1.9*r,0,-0.5*r,['#3b82f6','#1e3a8a']);
      c.beginPath(); c.moveTo(-0.7*r,-0.75*r); c.quadraticCurveTo(-0.6*r,-1.7*r,0,-1.9*r); c.quadraticCurveTo(0.6*r,-1.7*r,0.7*r,-0.75*r); c.closePath(); c.fill();
      c.fillStyle = lin(c,0,-1*r,0,-0.2*r,['#9a6a3a','#5c3a1a']); c.beginPath(); c.ellipse(0,-0.62*r,1.02*r,0.36*r,0,0,7); c.fill();
      c.strokeStyle = '#dc2626'; c.lineWidth = 0.06*r; c.beginPath(); c.moveTo(0,-1.9*r); c.lineTo(0.16*r,-1.45*r); c.moveTo(0,-1.9*r); c.lineTo(-0.16*r,-1.45*r); c.stroke();
      circ(c,0,-1.95*r,0.12*r,'#dc2626'); break;
    case 'earmuffs':
      c.strokeStyle = '#d1d5db'; c.lineWidth = 0.1*r; c.beginPath(); c.arc(0,-0.12*r,0.93*r,Math.PI*1.05,Math.PI*1.95); c.stroke();
      for(const sx of [-1,1]){ circ(c,sx*0.84*r,0.05*r,0.3*r,hc); circ(c,sx*0.84*r,0.05*r,0.18*r,'#fff'); } break;
    case 'antlers':
      c.strokeStyle = '#7c4a21'; c.lineWidth = 0.13*r;
      for(const sx of [-1,1]){ c.beginPath(); c.moveTo(sx*0.45*r,-0.95*r); c.lineTo(sx*0.8*r,-1.75*r); c.moveTo(sx*0.62*r,-1.35*r); c.lineTo(sx*1.05*r,-1.42*r); c.moveTo(sx*0.73*r,-1.6*r); c.lineTo(sx*0.5*r,-1.95*r); c.stroke(); }
      c.strokeStyle = '#dc2626'; c.lineWidth = 0.09*r; c.beginPath(); c.arc(0,-0.1*r,0.95*r,Math.PI*1.12,Math.PI*1.88); c.stroke(); break;
  }
}

// --- урдаас харсан хөрөг (сонгох дэлгэцэнд) ---
function drawFront(c: C,a: Avatar,r: number){
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  const hd = shade(a.hair,-0.3);
  if(a.hs === 'long'){ c.fillStyle = lin(c,0,-r,0,2.3*r,[a.hair,hd]); c.beginPath(); c.moveTo(-0.95*r,-0.3*r); c.quadraticCurveTo(-1.25*r,1.2*r,-1.1*r,2.3*r); c.lineTo(1.1*r,2.3*r); c.quadraticCurveTo(1.25*r,1.2*r,0.95*r,-0.3*r); c.closePath(); c.fill(); }
  if(a.hs === 'bun') circ(c,0,-1.02*r,0.42*r,hd);
  if(a.hs === 'ponytail') ell(c,0.9*r,0.5*r,0.26*r,0.8*r,hd,-0.25);
  // хүзүү, бие
  c.fillStyle = lin(c,0,0.6*r,0,1.15*r,[shade(a.skin,-0.3),shade(a.skin,-0.12)]); c.fillRect(-0.3*r,0.6*r,0.6*r,0.55*r);
  c.beginPath(); c.moveTo(-0.38*r,0.95*r); c.quadraticCurveTo(-1.5*r,1.12*r,-1.65*r,1.8*r); c.lineTo(-1.75*r,3.2*r); c.lineTo(1.75*r,3.2*r); c.lineTo(1.65*r,1.8*r); c.quadraticCurveTo(1.5*r,1.12*r,0.38*r,0.95*r); c.closePath();
  c.fillStyle = coatGrad(c,a,r); c.fill();
  if(a.suit){
    poly(c,[-0.38*r,0.95*r,0.38*r,0.95*r,0,2.1*r],'#f8f9fa');
    poly(c,[-0.08*r,1.03*r,0.08*r,1.03*r,0.13*r,1.9*r,0,2.1*r,-0.13*r,1.9*r],'#b91c1c');
    c.strokeStyle = shade(a.coat,-0.5); c.lineWidth = 0.06*r; c.beginPath(); c.moveTo(-0.4*r,0.97*r); c.lineTo(-0.12*r,2.4*r); c.moveTo(0.4*r,0.97*r); c.lineTo(0.12*r,2.4*r); c.stroke();
  }
  if(a.deel){
    c.strokeStyle = a.sash ?? a.coat; c.lineWidth = 0.12*r;
    c.beginPath(); c.moveTo(-0.42*r,0.98*r); c.quadraticCurveTo(0,1.18*r,0.42*r,0.98*r); c.stroke();
    c.beginPath(); c.moveTo(-0.25*r,1.08*r); c.quadraticCurveTo(0.6*r,1.35*r,1.05*r,2.3*r); c.stroke();
    c.fillStyle = a.sash ?? a.coat; c.fillRect(-1.72*r,2.7*r,3.44*r,0.36*r);
  }
  if(a.trim){ ell(c,0,1.05*r,0.78*r,0.22*r,a.trim); if(a.hat === 'santa'){ c.fillStyle = a.trim; c.fillRect(-0.15*r,1.1*r,0.3*r,2.1*r); } }
  if(a.scarf){ rrc(c,-0.58*r,0.85*r,1.16*r,0.36*r,0.18*r,a.scarf); rrc(c,0.15*r,1.0*r,0.3*r,1.2*r,0.1*r,shade(a.scarf,-0.2)); }
  if(a.sweater){ c.strokeStyle = '#fff'; c.lineWidth = 0.08*r; c.beginPath(); for(let i=0;i<=10;i++){ const x=-1.6*r+i*0.32*r, y=2.1*r+(i%2?0.15*r:-0.15*r); if(i) c.lineTo(x,y); else c.moveTo(x,y); } c.stroke(); }
  if(a.hood){ c.fillStyle = shade(a.coat,-0.4); c.beginPath(); c.ellipse(0,0.98*r,0.9*r,0.32*r,0,0,Math.PI); c.fill();
    c.strokeStyle = '#e2e8f0'; c.lineWidth = 0.05*r; c.beginPath(); c.moveTo(-0.2*r,1.2*r); c.lineTo(-0.22*r,1.95*r); c.moveTo(0.2*r,1.2*r); c.lineTo(0.22*r,1.95*r); c.stroke(); }
  // чих, нүүр
  for(const sx of [-1,1]) ell(c,sx*0.8*r,0.08*r,0.16*r,0.26*r,shade(a.skin,-0.12));
  const fg = c.createRadialGradient(-0.25*r,-0.3*r,0.1*r,0,0,1.1*r);
  fg.addColorStop(0,shade(a.skin,0.12)); fg.addColorStop(1,shade(a.skin,-0.16));
  c.fillStyle = fg; c.beginPath(); c.ellipse(0,0,0.8*r,r,0,0,7); c.fill();
  // хөмсөг, нүд, хамар
  c.strokeStyle = shade(a.hair,-0.25); c.lineWidth = 0.08*r;
  for(const sx of [-1,1]){ c.beginPath(); c.moveTo(sx*0.15*r,-0.29*r); c.quadraticCurveTo(sx*0.32*r,-0.39*r,sx*0.5*r,-0.29*r); c.stroke(); }
  for(const sx of [-1,1]){
    ell(c,sx*0.32*r,-0.08*r,0.15*r,0.085*r,'#fff');
    circ(c,sx*0.32*r,-0.08*r,0.072*r,'#4a2e1a'); circ(c,sx*0.32*r,-0.08*r,0.034*r,'#0b0b0b'); circ(c,sx*0.3*r,-0.1*r,0.02*r,'#fff');
  }
  c.strokeStyle = shade(a.skin,-0.32); c.lineWidth = 0.05*r;
  c.beginPath(); c.moveTo(0.02*r,-0.02*r); c.quadraticCurveTo(0.1*r,0.22*r,0,0.27*r); c.quadraticCurveTo(-0.06*r,0.29*r,-0.1*r,0.25*r); c.stroke();
  circ(c,-0.45*r,0.25*r,0.14*r,'rgba(230,110,110,.18)'); circ(c,0.45*r,0.25*r,0.14*r,'rgba(230,110,110,.18)');
  c.fillStyle = a.lips ? '#b4243c' : shade(a.skin,-0.38);
  c.beginPath(); c.moveTo(-0.2*r,0.48*r); c.quadraticCurveTo(0,0.62*r,0.2*r,0.48*r); c.quadraticCurveTo(0,0.53*r,-0.2*r,0.48*r); c.fill();
  if(a.glasses){ c.strokeStyle = '#111827'; c.lineWidth = 0.05*r; c.beginPath(); c.roundRect(-0.53*r,-0.22*r,0.42*r,0.3*r,0.08*r); c.roundRect(0.11*r,-0.22*r,0.42*r,0.3*r,0.08*r); c.moveTo(-0.11*r,-0.1*r); c.lineTo(0.11*r,-0.1*r); c.stroke(); }
  if(a.beard === 'white'){
    c.fillStyle = lin(c,0,0,0,1.6*r,['#fff','#d9dde2']);
    c.beginPath(); c.moveTo(-0.8*r,0.05*r); c.quadraticCurveTo(-0.85*r,1.3*r,0,1.65*r); c.quadraticCurveTo(0.85*r,1.3*r,0.8*r,0.05*r); c.quadraticCurveTo(0.5*r,0.65*r,0,0.44*r); c.quadraticCurveTo(-0.5*r,0.65*r,-0.8*r,0.05*r); c.fill();
    ell(c,-0.2*r,0.4*r,0.25*r,0.1*r,'#f8f9fa',0.25); ell(c,0.2*r,0.4*r,0.25*r,0.1*r,'#f8f9fa',-0.25);
  }
  if(a.beard === 'grey'){
    c.fillStyle = 'rgba(165,170,180,.9)';
    c.beginPath(); c.moveTo(-0.7*r,0.35*r); c.quadraticCurveTo(-0.5*r,1.05*r,0,1.05*r); c.quadraticCurveTo(0.5*r,1.05*r,0.7*r,0.35*r); c.quadraticCurveTo(0.3*r,0.72*r,0,0.66*r); c.quadraticCurveTo(-0.3*r,0.72*r,-0.7*r,0.35*r); c.fill();
  }
  // үс
  c.fillStyle = lin(c,0,-1.15*r,0,0.3*r,[shade(a.hair,0.15),a.hair,shade(a.hair,-0.25)]);
  c.beginPath();
  switch(a.hs){
    case 'long':
      c.moveTo(0,-1.13*r); c.quadraticCurveTo(-1.0*r,-1.15*r,-0.95*r,0); c.quadraticCurveTo(-1.0*r,1.0*r,-0.75*r,1.5*r); c.quadraticCurveTo(-0.7*r,0.4*r,-0.72*r,-0.2*r);
      c.quadraticCurveTo(-0.5*r,-0.7*r,0,-0.8*r); c.quadraticCurveTo(0.5*r,-0.7*r,0.72*r,-0.2*r); c.quadraticCurveTo(0.7*r,0.4*r,0.75*r,1.5*r); c.quadraticCurveTo(1.0*r,1.0*r,0.95*r,0); c.quadraticCurveTo(1.0*r,-1.15*r,0,-1.13*r); break;
    case 'curly':
      for(let i=0;i<11;i++){ const an = Math.PI*(1.0+i/10), x = Math.cos(an)*0.85*r, y = Math.sin(an)*0.95*r-0.12*r; c.moveTo(x+0.25*r,y); c.arc(x,y,0.25*r,0,7); }
      c.moveTo(0.75*r,-0.6*r); c.ellipse(0,-0.6*r,0.75*r,0.45*r,0,0,7); break;
    case 'fade':
      c.moveTo(-0.8*r,-0.25*r); c.quadraticCurveTo(-0.9*r,-1.15*r,0,-1.1*r); c.quadraticCurveTo(0.9*r,-1.15*r,0.8*r,-0.25*r); c.quadraticCurveTo(0.5*r,-0.8*r,0,-0.82*r); c.quadraticCurveTo(-0.5*r,-0.8*r,-0.8*r,-0.25*r); break;
    default:
      c.moveTo(-0.84*r,0); c.quadraticCurveTo(-0.95*r,-1.2*r,0,-1.13*r); c.quadraticCurveTo(0.95*r,-1.2*r,0.84*r,0);
      if(a.hs === 'side'){ c.quadraticCurveTo(0.75*r,-0.55*r,0.3*r,-0.62*r); c.quadraticCurveTo(-0.4*r,-0.72*r,-0.84*r,0); }
      else if(a.hs === 'short'){ c.quadraticCurveTo(0.7*r,-0.6*r,0,-0.66*r); c.quadraticCurveTo(-0.7*r,-0.6*r,-0.84*r,0); }
      else { c.quadraticCurveTo(0.55*r,-0.75*r,0,-0.78*r); c.quadraticCurveTo(-0.55*r,-0.75*r,-0.84*r,0); }
  }
  c.fill();
  if(a.hs === 'braid') for(let i=0;i<6;i++) ell(c,0.78*r+i*0.04*r,0.5*r+i*0.32*r,0.2*r,0.2*r,i%2?shade(a.hair,-0.18):a.hair);
  drawHat(c,a,r,false);
  if(a.earrings){ circ(c,-0.82*r,0.42*r,0.07*r,'#fcd34d'); circ(c,0.82*r,0.42*r,0.07*r,'#fcd34d'); }
  c.restore();
}

// --- араас харсан, сууж буй бие (завинд) ---
export function drawBackBody(c: C,a: Avatar,r: number){
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  ell(c,0,3.0*r,1.7*r,0.45*r,'rgba(0,0,0,.25)');
  c.beginPath(); c.moveTo(-0.4*r,0.85*r); c.quadraticCurveTo(-1.5*r,0.95*r,-1.6*r,1.6*r); c.lineTo(-1.38*r,3.0*r); c.lineTo(1.38*r,3.0*r); c.lineTo(1.6*r,1.6*r); c.quadraticCurveTo(1.5*r,0.95*r,0.4*r,0.85*r); c.closePath();
  c.fillStyle = coatGrad(c,a,r); c.fill();
  c.strokeStyle = shade(a.coat,-0.45); c.lineWidth = 0.05*r; c.beginPath(); c.moveTo(0,1.15*r); c.lineTo(0,2.95*r); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 0.08*r; c.beginPath(); c.moveTo(-1.1*r,1.1*r); c.quadraticCurveTo(-0.6*r,1.0*r,-0.3*r,1.05*r); c.stroke();
  if(a.deel) { c.fillStyle = a.sash ?? a.coat; c.fillRect(-1.45*r,2.35*r,2.9*r,0.36*r); }
  if(a.trim) rrc(c,-1.42*r,2.72*r,2.84*r,0.3*r,0.1*r,a.trim);
  if(a.sweater){ c.strokeStyle = '#fff'; c.lineWidth = 0.08*r; c.beginPath(); for(let i=0;i<=9;i++){ const x=-1.45*r+i*0.32*r, y=2.0*r+(i%2?0.14*r:-0.14*r); if(i) c.lineTo(x,y); else c.moveTo(x,y); } c.stroke(); }
  c.fillStyle = shade(a.skin,-0.22); c.fillRect(-0.3*r,0.5*r,0.6*r,0.5*r);
  if(a.hood){ ell(c,0,1.3*r,0.85*r,0.6*r,shade(a.coat,-0.18)); c.strokeStyle = shade(a.coat,-0.45); c.lineWidth = 0.05*r; c.beginPath(); c.ellipse(0,1.3*r,0.85*r,0.6*r,0,0,7); c.stroke(); }
  if(a.trim && a.hat !== 'santa') ell(c,0,0.95*r,0.72*r,0.2*r,a.trim);
  if(a.hat === 'santa') ell(c,0,0.95*r,0.72*r,0.2*r,'#f8f9fa');
  if(a.scarf){ rrc(c,-0.62*r,0.78*r,1.24*r,0.36*r,0.18*r,a.scarf); rrc(c,-0.48*r,0.95*r,0.3*r,1.1*r,0.1*r,shade(a.scarf,-0.2)); }
  if(a.deel){ c.strokeStyle = a.sash ?? a.coat; c.lineWidth = 0.12*r; c.beginPath(); c.moveTo(-0.45*r,0.92*r); c.quadraticCurveTo(0,0.8*r,0.45*r,0.92*r); c.stroke(); }
  c.restore();
}
export function drawBackHead(c: C,a: Avatar,r: number){
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  const hd = shade(a.hair,-0.3);
  if(a.hs === 'long'){ c.fillStyle = lin(c,0,0,0,2.2*r,[a.hair,hd]); c.beginPath(); c.moveTo(-0.9*r,0); c.quadraticCurveTo(-1.05*r,1.4*r,-0.85*r,2.2*r); c.quadraticCurveTo(0,2.45*r,0.85*r,2.2*r); c.quadraticCurveTo(1.05*r,1.4*r,0.9*r,0); c.closePath(); c.fill(); }
  if(a.hs === 'braid') for(let i=0;i<7;i++) ell(c,Math.sin(i*0.6)*0.05*r,0.75*r+i*0.3*r,0.2*r,0.19*r,i%2?shade(a.hair,-0.18):a.hair);
  if(a.hs === 'ponytail'){ ell(c,0,1.2*r,0.26*r,0.8*r,hd); circ(c,0,0.55*r,0.12*r,'#047857'); }
  for(const sx of [-1,1]) ell(c,sx*0.8*r,0.1*r,0.15*r,0.25*r,shade(a.skin,-0.12));
  ell(c,0,0,0.8*r,r,shade(a.skin,-0.08));
  const hg = c.createRadialGradient(-0.2*r,-0.5*r,0.1*r,0,0,1.2*r);
  hg.addColorStop(0,shade(a.hair,0.18)); hg.addColorStop(1,shade(a.hair,-0.3));
  c.fillStyle = hg; c.globalAlpha = a.hs === 'fade' ? 0.9 : 1;
  c.beginPath();
  const bottom = a.hs === 'fade' ? 0.55 : (a.hs === 'long' || a.hs === 'braid' ? 0.95 : 0.72);
  c.moveTo(-0.83*r,0.1*r); c.quadraticCurveTo(-0.96*r,-1.2*r,0,-1.13*r); c.quadraticCurveTo(0.96*r,-1.2*r,0.83*r,0.1*r);
  c.quadraticCurveTo(0.7*r,bottom*r,0,(bottom+0.05)*r); c.quadraticCurveTo(-0.7*r,bottom*r,-0.83*r,0.1*r);
  if(a.hs === 'curly') for(let i=0;i<13;i++){ const an = Math.PI*(0.95+i/12*1.1), x = Math.cos(an)*0.85*r, y = Math.sin(an)*0.95*r-0.05*r; c.moveTo(x+0.24*r,y); c.arc(x,y,0.24*r,0,7); }
  c.fill(); c.globalAlpha = 1;
  if(a.hs !== 'fade'){
    c.strokeStyle = shade(a.hair,-0.4); c.lineWidth = 0.035*r; c.globalAlpha = 0.6;
    for(const k of [-0.45,-0.15,0.15,0.45]){ c.beginPath(); c.moveTo(k*0.6*r,-1.0*r); c.quadraticCurveTo(k*r,-0.2*r,k*0.95*r,(bottom-0.05)*r); c.stroke(); }
    c.globalAlpha = 1;
  }
  if(a.hs === 'bun'){ circ(c,0,-0.35*r,0.42*r,hd); c.strokeStyle = shade(a.hair,-0.5); c.lineWidth = 0.04*r; c.beginPath(); c.arc(0,-0.35*r,0.25*r,0,5); c.stroke(); rrc(c,-0.35*r,-0.08*r,0.7*r,0.08*r,0.04*r,'#fcd34d'); }
  drawHat(c,a,r,true);
  c.restore();
}
export function drawArm(c: C,a: Avatar,sx: number,sy: number,hx: number,hy: number,side: number,r: number,glove: string){
  const dx = hx-sx, dy = hy-sy, L = Math.hypot(dx,dy) || 1;
  let px = -dy/L, py = dx/L; if(px*side < 0){ px = -px; py = -py; }
  const ex = (sx+hx)/2 + px*L*0.22, ey = (sy+hy)/2 + py*L*0.22;
  c.lineCap = 'round';
  c.strokeStyle = shade(a.coat,-0.45); c.lineWidth = 0.6*r; c.beginPath(); c.moveTo(sx,sy); c.lineTo(ex,ey); c.lineTo(hx,hy); c.stroke();
  c.strokeStyle = shade(a.coat,-0.1); c.lineWidth = 0.46*r; c.beginPath(); c.moveTo(sx,sy); c.lineTo(ex,ey); c.lineTo(hx,hy); c.stroke();
  if(a.trim){ c.strokeStyle = a.trim; c.lineWidth = 0.5*r; const tx = hx-(hx-ex)*0.25, ty = hy-(hy-ey)*0.25; c.beginPath(); c.moveTo(tx,ty); c.lineTo(tx+(hx-ex)*0.05,ty+(hy-ey)*0.05); c.stroke(); }
  circ(c,hx,hy,0.26*r,shade(glove,-0.3)); circ(c,hx,hy,0.21*r,glove);
}

/** Draws avatar i's portrait into a canvas whose CSS size is `css` pixels. */
export function renderAvatar(cnv: HTMLCanvasElement, i: number, css: number) {
  const c = cnv.getContext("2d");
  if (!c) return;
  const k = cnv.width / css;
  c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, css, css);
  const r = css * 0.165; c.save(); c.translate(css / 2, css * 0.44);
  drawFront(c, AVATARS[i], r); c.restore();
}
