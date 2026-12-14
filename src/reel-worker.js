// Resting views measured from the open flowers. Use the same angles for
// silhouette fitting and the camera so turning a head doesn't clip a petal.
const pitch={rose:.11,hydrangea:.16,mixed:.14,spider:.01,sunflower:.21};
const yaw={rose:-.35,hydrangea:.14,mixed:-.09,spider:-.90,sunflower:-.50};
// Reuse the two large scratch buffers. Keep double precision until shading
// is complete so nearby petals still project into the same shadow texels.
let PTS=new Float64Array(0),FIL=new Float64Array(0),used=0,filUsed=0;
const HAIR=[],CONN=[],surfSamples=[];
function reserve(id){
  const large=id==='mixed'||id==='rose';
  const points=id==='hydrangea'?1100000:large?800000:400000;
  // Leave room for the rose hatching and lily filaments without doubling the buffer.
  const lines=id==='hydrangea'?320000:large?116000:id==='lily'?37000:30000;
  if(PTS.length<points*11)PTS=new Float64Array(points*11);
  if(FIL.length<lines*11)FIL=new Float64Array(lines*11);
}
function put(layer,p,c,v,seed,flag){
  if(layer!==PTS && layer!==FIL){
    layer.push(p[0],p[1],p[2],c[0],c[1],c[2],v[0],v[1],v[2],seed,flag);
    return;
  }
  const point=layer===PTS;
  let i=point?used:filUsed;
  if(i===layer.length){
    const wider=new Float64Array(i*2);
    wider.set(layer);
    layer=wider;
    if(point)PTS=wider;else FIL=wider;
  }
  layer[i++]=p[0];layer[i++]=p[1];layer[i++]=p[2];
  layer[i++]=c[0];layer[i++]=c[1];layer[i++]=c[2];
  layer[i++]=v[0];layer[i++]=v[1];layer[i++]=v[2];
  layer[i++]=seed;layer[i++]=flag;
  if(point)used=i;else filUsed=i;
}
// Measure the projected silhouette once during generation. Include both ends of the
// idle orbit so a tall filament or a cut stem won't slip under the controls.
function frameBounds(id,points,distance){
  const ax=pitch[id]??.09,ay=yaw[id]??0;
  const swing=id==='mixed'||id==='lavender'?.095:.04;
  let low=Infinity,high=-Infinity,width=0;
  for(const angle of [ay-swing,ay,ay+swing]){
    const cx=Math.cos(ax),sx=Math.sin(ax),cy=Math.cos(angle),sy=Math.sin(angle);
    for(let i=0;i<points.length;i+=11*13){
      const x=points[i],y=points[i+1],z=points[i+2];
      const depth=cy*z-sy*x;
      const f=distance/(distance-sx*y-cx*depth);
      const h=(cx*y-sx*depth)*f;
      width=Math.max(width,Math.abs(cy*x+sy*z)*f);
      low=Math.min(low,h);high=Math.max(high,h);
    }
  }
  return {pitch:ax,yaw:ay,swing,camY:-(low+high)*.5,spanY:(high-low)*.52,spanX:width+.16};
}

// The upstream builders share one deterministic stream. Reset for every
// selection so a manual visit and a replay produce the very same particles.
self.onmessage=({data:id})=>{
  const {build,...meta}=FLOWER_META[id==='mixed'?'bouquet':id];
  seedRng();
  used=filUsed=HAIR.length=CONN.length=surfSamples.length=stemNodes.length=0;
  reserve(id);
  build();
  if(id==='sunflower' || id==='mixed'){
    filler(-1,id==='mixed'?-.48:.16,-.26);
    filler(1,-.44,-.09);
  }
  const points=PTS.subarray(0,used),lines=FIL.subarray(0,filUsed);
  if(id!=='lily'){
    // Remove the horizontal web between unrelated flowers. Keep their own
    // filaments and the short strokes attached to each botanical surface.
    CONN.length=0;
    shadeCloud(points,lines);
    Object.assign(meta,frameBounds(id,points,meta.camW));
  }
  const buffers={
    pts:new Float32Array(points),hair:new Float32Array(HAIR),
    fil:new Float32Array(lines),conn:new Float32Array(CONN)
  };
  self.postMessage({id,meta,buffers},Object.values(buffers).map(layer=>layer.buffer));
};
