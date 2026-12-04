const seconds=x=>.002+3*x*x;
export function cycleValue(voice,v,mode,frame){
  const rise=seconds(v.rise),fall=seconds(v.fall),hold=seconds(v.hold);
  if(mode===0){
    const t=voice.tick/48000;
    if(!voice.gate)return Math.max(0,(voice.cycleRelease??0)*(1-(voice.tick-voice.offTick)/48000/fall));
    if(t<rise)return t/rise;
    return Math.max(v.hold,1-(1-v.hold)*(t-rise)/fall);
  }
  const t=((mode===1?frame:voice.tick)/48000)%(rise+hold+fall);
  return t<rise?t/rise:t<rise+hold?1:Math.max(0,1-(t-rise-hold)/fall);
}
const clamp=n=>Math.max(-1,Math.min(1,n));
export function freakAxes(state){
  const pts=state.points?.length?state.points:[{x:state.x,y:state.y}];
  const x=clamp(state.x*2-1),y=clamp(state.y*2-1);
  // Four signed radial distances from the corners, neutral at the centre.
  // The strongest touch on each vector wins, preserving separate vector gestures.
  const corners=[[-1,1],[1,1],[-1,-1],[1,-1]];
  const vectors=corners.map(([cx,cy])=>pts.map(pt=>clamp(1-Math.hypot(pt.x*2-1-cx,pt.y*2-1-cy)/Math.SQRT2)).reduce((a,b)=>Math.abs(b)>Math.abs(a)?b:a,0));
  return {x,y,z:Math.max(0,Math.min(1,state.z||0)),vectors};
}
export function freakOffsets(dst,state){
  if(!state?.active)return;
  const {x,y,z,vectors:v}=state.axes||freakAxes(state);
  const add=(k,d)=>{if(k in dst)dst[k]+=d;};
  if(state.layout===1){add("attack",x*.6);add("rise",x*.4);add("release",y*.6);add("fall",y*.4);add("decay",z*.35);add("hold",z*.35);}
  if(state.layout===2){add("cutoff",x*.6);add("res",y*.5);add("drive",z*.5);}
  if(state.layout===3){add("aH",v[0]*.5);add("aT",v[1]*.5);add("bH",v[2]*.5);add("bT",v[3]*.5);add("aM",z*.5);add("bM",z*.5);}
  if(state.layout===4){
    [0,2,3].forEach((key,i)=>{add(key+"rate",v[i]*.45);add(key+"amount",v[i]*.35);add(key+"level",v[3]*.5+z*.25);});
  }
}
