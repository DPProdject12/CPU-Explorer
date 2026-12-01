'use strict';
window.CPUVisual = (()=>{
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const center=n=>{const[x,y,w,h]=n.rect;return[x+w/2,y+h/2]};
  function path(a,b){
    const[x,y]=center(a),[u,v]=center(b);
    if(Math.abs(y-v)<5)return `M${x},${y}H${u}`;
    if(Math.abs(x-u)<5)return `M${x},${y}V${v}`;
    return `M${x},${y}V${(y+v)/2}H${u}V${v}`;
  }
  function render(svg,state){
    const nodes=CPU.views[state.view],edges=CPU.edges[state.view];
    const active=state.active?.view===state.view?state.active.node:null;
    const done=new Set((state.past||[]).filter(s=>s.view===state.view).map(s=>s.node));
    const route=state.route||[];
    let html=`<defs><pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".8" fill="#46717a" opacity=".35"/></pattern><filter id="glow" x="-30%" y="-40%" width="160%" height="180%"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter><marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0L7 3.5L0 7Z" fill="#ffdc86"/></marker></defs><rect width="960" height="700" fill="#102e38"/><rect x="16" y="16" width="928" height="668" rx="14" fill="url(#grid)" stroke="#31515d"/>`;
    if(state.view==='package'){
      html+='<rect x="33" y="64" width="894" height="570" rx="13" fill="#163843" stroke="#53717b" stroke-width="1.5"/><text x="54" y="46" class="svg-caption">MX–8 / 8 CORES · 16 THREADS</text><text x="905" y="46" text-anchor="end" class="svg-fine">LOGICAL VIEW · NOT TO SCALE</text><text x="55" y="85" class="svg-fine">CPU PACKAGE / MONOLITHIC LOGICAL MODEL</text>';
    }else{
      html+=`<text x="35" y="43" class="svg-caption">CORE ${state.core} / OUT-OF-ORDER ENGINE</text><text x="923" y="43" text-anchor="end" class="svg-fine">2 SMT THREADS · SHARED RESOURCES</text>`;
      html+='<rect x="23" y="61" width="652" height="292" rx="9" fill="#bda1ea" fill-opacity=".035" stroke="#63567c" stroke-dasharray="3 5"/><rect x="23" y="357" width="652" height="200" rx="9" fill="#9adfa9" fill-opacity=".025" stroke="#3e6659" stroke-dasharray="3 5"/><text x="36" y="164" class="svg-fine">FRONT-END / DECODED STREAM</text><text x="36" y="364" class="svg-fine">BACK-END / EXECUTION</text><text x="698" y="164" class="svg-fine">MEMORY SUBSYSTEM</text><text x="36" y="581" class="svg-fine">ARCHITECTURAL COMMIT</text>';
    }
    html+=edges.map(([a,b])=>`<path class="wire" d="${path(nodes[a],nodes[b])}"/>`).join('');
    const seq=active?[...(state.past||[]),state.active].filter(s=>s.view===state.view).slice(-2).map(s=>s.node):route;
    html+=seq.slice(1).map((id,i)=>nodes[id]&&nodes[seq[i]]?`<path class="active-wire" marker-end="url(#arrow)" d="${path(nodes[seq[i]],nodes[id])}"/>`:'').join('');
    Object.values(nodes).forEach(n=>{
      const[x,y,w,h]=n.rect,g=CPU.groups[n.group];
      const selected=state.selected===n.id;
      const cls=['diagram-node',selected?'selected':'',active===n.id?'active':'',done.has(n.id)||route.includes(n.id)?'done':'',state.category&&state.category!==n.group?'dim':''].join(' ');
      html+=`<g class="${cls}" data-node="${n.id}" tabindex="0" role="button" aria-label="${escape(n.label)}" aria-pressed="${selected}"><title>${escape(n.label+' — '+n.subtitle)}</title><rect class="block" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h<30?4:7}" fill="${g.fill}" stroke="${g.color}"/>`;
      if(state.view==='package'&&n.id.startsWith('core')){
        for(let j=0;j<10;j++)html+=`<path d="M${x+13+j*18} ${y-4}v4 M${x+13+j*18} ${y+h}v4" stroke="#71998f" stroke-width="2"/>`;
        html+=`<rect x="${x+12}" y="${y+45}" width="${w-24}" height="45" rx="3" fill="#132f32" stroke="#4b7869"/><rect x="${x+12}" y="${y+101}" width="${(w-29)/2}" height="27" rx="3" fill="#21475d"/><rect x="${x+17+(w-29)/2}" y="${y+101}" width="${(w-29)/2}" height="27" rx="3" fill="#21475d"/>`;
        if(state.labels)html+=`<text x="${x+14}" y="${y+28}" font-size="17" font-weight="700">${n.short}</text><text x="${x+w-14}" y="${y+27}" text-anchor="end" font-size="9" class="sublabel">SMT ×2</text><text x="${x+w/2}" y="${y+72}" text-anchor="middle" font-size="11">EXECUTION ENGINE</text><text x="${x+w/4+4}" y="${y+118}" text-anchor="middle" font-size="9">L1I / L1D</text><text x="${x+w*.75-3}" y="${y+118}" text-anchor="middle" font-size="9">L2 · 1 MiB</text>`;
      }else if(n.id==='l3'){
        for(let j=0;j<8;j++)html+=`<rect x="${x+10+j*(w-20)/8}" y="${y+39}" width="${(w-20)/8-5}" height="17" rx="2" fill="#83c9ef" opacity=".13"/>`;
        if(state.labels)html+=`<text x="${x+14}" y="${y+26}" font-size="14" font-weight="700">${n.short}</text><text x="${x+w-14}" y="${y+26}" text-anchor="end" font-size="11" class="sublabel">32 MiB</text>`;
      }else if(state.labels){
        const size=h<30?10:w<190?11:12;
        html+=`<text x="${x+w/2}" y="${y+h/2+(h>50?-2:4)}" text-anchor="middle" font-size="${size}" font-weight="650">${n.short}</text>`;
        if(h>50){
          const sub=state.view==='package'?({system:'UNCORE / SYSTEM CONTROL',imc:'2 CHANNELS · DDR5',pcie:'24 LANES · GEN 5',power:'DVFS · SENSORS'}[n.id]||''):
            ({l1i:'32 KiB · CODE',l1d:'48 KiB · DATA',l2:'1 MiB · UNIFIED',prf:'INTEGER + VECTOR',rename:'ARCH → PHYS',rob:'IN-ORDER TRACKING',retire:'IN-ORDER ARCHITECTURAL STATE',outside:'SHARED / OUTSIDE THE CORE'}[n.id]||'');
          if(sub)html+=`<text class="sublabel" x="${x+w/2}" y="${y+h/2+17}" text-anchor="middle" font-size="8.5">${sub}</text>`;
        }
      }
      if(!state.labels)html+=`<circle cx="${x+w/2}" cy="${y+h/2}" r="${h<30?3:5}" fill="${g.color}" opacity=".7"/>`;
      html+='</g>';
    });
    if(state.view==='package')html+='<text x="656" y="670" class="svg-fine">EXTERNAL DEVICES →</text>';
    svg.innerHTML=html;
  }
  return{render,escape};
})();
