// In the demo's 11-float record, points have three unused vector components.
// Store the displacement to the bud there. Each droplet travels with its petal.
const {sin,cos,sqrt,abs,PI,pow}=Math;
const zero=[0,0,0];
const sub=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]];
const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
const lit=(c,k)=>[clamp(c[0]*k),clamp(c[1]*k),clamp(c[2]*k)];
const gold=PI*(3-sqrt(5));
// Only lengthen the main stalks. Pedicels and side branches must still meet
// their parent exactly. The stems cross just above their staggered cut ends.
const stemNodes=[];
function addStem(a,ctrl,b,r,n,dark,light){
  if(b[1]>-2.4)return sampleStem(a,ctrl,b,r,n,dark,light);
  const end=[b[0]-.145*a[0],-3.12+.075*cos(5*a[0]+a[1]),b[2]-.12*a[2]];
  const handle=[ctrl[0]+.06*a[0],ctrl[1]-.23,ctrl[2]];
  const first=used;
  sampleStem(a,handle,end,r,n,dark,light);
  // Distribute the same number of stem samples evenly along the longer curve.
  const count=(used-first)/11;
  for(let j=0;j<count;j++){
    const i=first+j*11,u=(j+.5)/count,m=1-u,theta=gold*j;
    const x=cos(theta),z=sin(theta);
    for(let k=0;k<3;k++)PTS[i+k]=a[k]*m*m+2*handle[k]*u*m+end[k]*u*u;
    if(j%48===0)stemNodes.push(PTS.slice(i,i+3));
    PTS[i]+=r*x;
    PTS[i+2]+=r*z;
    const glint=.48+.45*Math.max(0,.84*z-.54*x)+.32*pow(Math.max(0,.62*z-.78*x),18);
    PTS[i+3]*=glint;PTS[i+4]*=glint;PTS[i+5]*=glint;
    PTS[i+10]=.22;
  }
}

// Attach a closed pose to an existing sample without changing its final
// location. The two vertices of every outline use the same bloom time.
function cup(layer,start,center,axis,delay,depth){
  for(let i=start;i<layer.length;i+=11){
    const d=[layer[i]-center[0],layer[i+1]-center[1],layer[i+2]-center[2]];
    const z=dot(d,axis);
    const radius=sqrt(Math.max(0,dot(d,d)-z*z));
    for(let k=0;k<3;k++)layer[i+6+k]=.78*(axis[k]*z-d[k])+depth*radius*axis[k];
    layer[i+9]=3+delay;
  }
}
function addMixedLily(center,axis,L,opts){
  const first=used,line=filUsed;
  addLily(center,axis,L,opts);
  const start=.24+.11*center[1],direction=norm(axis);
  cup(PTS.subarray(0,used),first,center,direction,start,.49);
  cup(FIL.subarray(0,filUsed),line,center,direction,start,.49);
}

// The two rear buds leave space around the three open flowers.
const roseHeads=[
  {c:[-.28,.77,.43],a:[-.14,.48,.87],L:1.05,petals:29,variant:'ruby'},
  {c:[-1.25,.47,-.15],a:[-.55,.79,.30],L:.61,petals:14,variant:'orchid',aperture:.31},
  {c:[.90,1.04,-.30],a:[.41,.83,.41],L:.70,petals:16,variant:'wine',aperture:.47},
  {c:[-.89,-.66,.12],a:[-.39,.32,.86],L:.80,petals:21,variant:'wine',aperture:.91},
  {c:[.72,-.28,.55],a:[.36,.25,.91],L:.91,petals:25,variant:'orchid'}
];
const sunHeads=[
  {c:[-.25,.91,.33],a:[-.12,.27,.95],L:1.07,rays:30},
  {c:[.99,-.13,-.16],a:[.37,.26,.89],L:.95,rays:27},
  {c:[-.82,-.81,.17],a:[-.32,.03,.94],L:.86,rays:24}
];

function thread(steps,path){
  let a=path(0);
  const seed=rand();
  for(let i=1;i<=steps;i++){
    const b=path(i/steps);
    for(const [p,c,fold=zero,stage=seed] of [a,b])put(FIL,p,c,fold,stage,0);
    a=b;
  }
}

// Sample each sheet in staggered bands. Derivatives give a local normal for
// the grazing light and follow the tiniest waves at the turned lip.
function blade(fr,pos,count,paint,fold,wet,{lip=false,delay,ink,edgeSteps=44}={}){
  function sample(u,v,line=false){
    const p=pos(u,v),w=fr.pt(p);
    const stage=lip?2+delay+.085*u*u:delay==null?undefined:3+delay+.078*u*u;
    // The rose's ink strokes have a fixed pigment, independent of the normal.
    if(ink && line)return [w,pen,fr.dir(fold(p,u,v)),stage];
    const across=pos(u,v+.001),along=pos(u+.001,v);
    const area=cross(sub(along,p),sub(across,p));
    const length=sqrt(dot(area,area));
    const n=length?fr.dir([area[0]/length,area[1]/length,area[2]/length]):zero;
    const light=dot(n,LIGHT)*(n[2]<0?-1:1);
    const rim=smooth(.81,1,Math.max(abs(v),u));
    const transmission=.16*rim+.09*(1-abs(n[2]));
    const shade=.66+.43*Math.max(0,light)+.09*Math.max(0,-light)+transmission;
    const pigment=ink?paint(u,v,light,line):lit(paint(u,v),shade*(line?1.05:rnd(.91,1.08)));
    const delta=fr.dir(fold(p,u,v));
    if(line)return [w,pigment,delta,stage];
    const seed=stage??rand();
    // The last portion of a rolled lip covers much more area per sample.
    // Compensate locally without coarsening the tightly folded inner petals.
    const footprint=lip?clamp(sqrt(length*1e6/count)/.008-1,0,.57):0;
    put(PTS,w,pigment,delta,seed,footprint);
    if(u>.4 && light>.15 && rand()<wet*(.25+rim)){
      const bead=.95+2.25*rand()**3;
      const offset=bead*(n[2]<0?-.004:.004);
      put(PTS,[w[0]+n[0]*offset,w[1]+n[1]*offset,w[2]+n[2]*offset],pigment,delta,seed,-bead);
    }
  }
  for(let i=0;i<count;i++){
    const u=pow((i+rand())/count,lip?.55:.87);
    const v=2*((i*.618033989+rand()*(lip?.008:.032))%1)-1;
    sample(u,v);
  }
  for(const v of [-.998,.998])thread(edgeSteps,t=>sample(.15+.848*t,v,true));
  if(lip)thread(ink?144:64,t=>sample(.999,2*t-1,true));
  if(ink)engrave(sample,ink);
}

// Ink strokes use the petal's own coordinates and unfurl with the sheet.
const pen=[.115,.009,.095],foil=[1,.81,.58];
function engrave(sample,{phase,t,flash}){
  function mark(u,v,c){
    const vertex=sample(u,v,true);
    vertex[1]=c;
    return vertex;
  }
  // Parallel nib strokes fan out of the throat. A shorter set cuts across
  // the tucked shoulder, leaving a clean field of colour on the lit side.
  const strokes=Math.round(9+17*t);
  for(let j=0;j<strokes;j++){
    const v=(j+.5)*1.60/strokes-.80;
    const reach=.67+.099*sin(phase+v*6)+.047*cos(j*17)+.11*v;
    thread(9,s=>mark(.39+s*(reach-.39),v+.095*(s-1)+.031*sin(4*s+phase),pen));
    if(j%3===0)thread(7,s=>mark(.49+.27*j/strokes+.16*s,.94-.31*s,pen));
  }
  for(let j=0;j<3;j++){
    const start=-.89+.61*j+.085*sin(phase+j);
    const length=.17+.13*cos(phase*3+j);
    thread(24,s=>mark(.988-.008*sin(s*PI),start+s*length,foil));
  }
  if(flash){
    const [p,,delta,stage]=mark(.985,.34,foil);
    put(PTS,p,foil,delta,stage,-flash);
  }
}

// Ink shadows, two body pigments, reflected light and a sunlit lip.
const printRose={
  ruby:  [[.16,.009,.09],[.48,.009,.13],[.81,.02,.15],[1,.155,.215],[1,.56,.43]],
  wine:  [[.13,.012,.09],[.38,.012,.13],[.63,.02,.16],[.91,.07,.185],[1,.37,.34]],
  orchid:[[.28,.035,.16],[.62,.09,.26],[.93,.32,.45],[1,.61,.60],[1,.88,.73]]
};
const teaRose={
  blush:{dark:[.48,.095,.12],mid:[1,.49,.48],rim:[1,.85,.75]}
};
function rosePetal(fr,o,t,pal,aperture){
  const phase=o.ph,outer=smooth(.1,1,t);
  const ink=Array.isArray(pal);
  const scale=o.L/(.48+.54*pow(t,.72));
  const sheet=petalSurface({...o,phi0:o.phi0-.53*outer+.092*sin(phase),
    a1:o.a1-.10*outer,a2:o.a2+.38*outer});
  const ca=cos(o.az),sa=sin(o.az);
  const span=1.70-.80*t+.14*cos(phase);
  const tilt=.061*sin(2*phase)+.032;
  const turn=o.az+.16*sin(phase);
  const radialScale=.24+.76*pow(t,.76),phaseLift=.042*sin(phase);
  const delay=.20*(1-t)+.055*(1+sin(fr.pt(zero)[0]*3))+.017*cos(phase);
  function pos(u,v){
    u=clamp(u);
    const shoulder=.092*v*v+.27*pow(v,6);
    const h=u*(1-shoulder);
    const [x,y,z]=sheet.pos(h,0);
    const spine=(x*ca+y*sa)/scale;
    const edge=smooth(.73+.07*sin(phase+4*v),1,u);
    const pleat=.036*sin(phase+5*v)+.019*sin(2*phase+o.fr*v)+.006*cos(29*v+phase);
    const crease=(.029*abs(sin(4*v+phase))-.015)*u*u;
    const roll=edge*(.024+.095*outer+pleat*t+crease)*aperture;
    const az=turn+v*span*(.44+.56*sin(1.83*u))+.54*u+o.tw*u*u;
    const arch=sin(PI*h);
    const r=(.035+.13*t)*arch+spine*(.16+.84*aperture)*radialScale;
    const radius=(r+roll+.024*t*h+pleat*u*t*.65)*(1+.12*v+.069*sin(phase+3*v)*u)*(1-.092*outer);
    const lift=(1-aperture)*t*h*.61+.067*outer*arch;
    const height=z/scale+lift-.91*roll+u*(tilt*v-.40*shoulder+pleat*u+phaseLift)+crease;
    return [scale*radius*cos(az),scale*radius*sin(az),scale*height];
  }
  // An upright bud with shoulders enclosing the centre. Preserve the ridges
  // of the open sheet so they can be followed through the whole movement.
  function fold(p,u,v){
    const a=turn+v*span*(.60+.4*u)+.71*u;
    const r=scale*(.043+.34*t)*(.28+.69*sin(2.72*u))*(1+.1*v);
    const h=scale*u*(.65+.24*t-.28*pow(v,4)+.023*sin(phase+5*v));
    return sub([r*cos(a),r*sin(a),h],p);
  }
  function paint(u,v,light,line){
    if(ink){
      const angle=phase+4*v;
      const value=.75*u+.22*light-.15*v*v+.052*sin(angle)+.042*t;
      const border=Math.min(1-u,.48*(1-abs(v)));
      if(line||border<.005+.003*sin(2*angle))return pen;
      const band=clamp((value-.34)*5.18,0,4);
      const index=Math.min(3,Math.floor(band));
      const pigment=mix3(pal[index],pal[index+1],smooth(.14,.87,band-index));
      const edge=(1-smooth(.007,.047,border))*(.56+.32*sin(angle*2));
      return lit(mix3(pigment,foil,edge),rnd(.95,1.04));
    }
    const exposed=smooth(.20,.95,u)*(.81+.19*t)*(1-.25*v*v);
    const body=mix3(pal.dark,pal.mid,exposed);
    const rim=.31*smooth(.67,1,u)+.35*smooth(.98,1,u);
    const tone=mix3(body,pal.rim,rim*(.74+.24*sin(3*v+phase)));
    return lit(tone,.98+.026*cos(v*53+3*sin(6*v+phase)+u*5)+.067*sin(phase+v*3));
  }
  const flash=t===1?11:t>.56 && t<.61?7:0;
  const area=clamp(scale*scale,.38,1.15)*(.51+.49*aperture);
  blade(fr,pos,Math.round((2200+20200*t*t)*area),paint,fold,.00145*t,
    {lip:true,delay,ink:ink&&{phase,t,flash}});
}

function sunflowerDisc(fr,r,phase){
  // Paired Fibonacci spirals of individual disk florets with raised pollen tips.
  const count=850;
  for(let i=0;i<count;i++){
    const t=sqrt((i+.5)/count),a=phase+i*gold;
    const x=r*t*cos(a),y=r*t*sin(a);
    const open=smooth(.72,.98,t);
    const z=r*(.31-.19*t*t+.075*open)+rnd(-.006,.006);
    const seed=mix3([.16,.059,.024],[.52,.235,.052],.18+.36*t+.29*rand());
    for(let j=0;j<31;j++){
      const q=j*gold,h=rand(),rho=r*.035*(.7+.3*sin(h*PI));
      const petal=.5+.5*cos(q*5);
      const p=fr.pt([x+rho*cos(q),y+rho*sin(q),z+r*h*(.049+.11*open)+.009*petal]);
      const c=mix3(seed,[1,.69,.13],(.17+.78*open)*smooth(.55,.98,h));
      put(PTS,p,lit(c,(.72+.34*petal+.22*h)*rnd(.8,1.16)),zero,rand(),0);
    }
  }
}
function rayPetal(fr,o,layer){
  const sheet=petalSurface({...o,wp1:1.03,wp2:.70,W:o.W*1.09});
  const bend=rnd(-.13,.12),phase=o.ph;
  function pos(u,v){
    const p=sheet.pos(u,v);
    const ridge=(.025*v*v+.008*cos(10*v+sin(4*u+phase)))*sin(PI*u);
    p[2]+=o.L*(ridge+bend*u*u+.08*layer*sin(PI*u));
    return p;
  }
  function paint(u,v){
    const c=mix3([.79,.29,.012],[1,.80,.068],smooth(0,.82,u));
    const vein=.5+.5*cos(15*v+sin(phase+u*3));
    return lit(mix3(c,[1,.94,.53],.42*smooth(.77,1,u)+.20*v*v),.91+.085*vein+.045*layer);
  }
  const delay=.19+.12*fr.pt(zero)[1]+.10*layer+.059*sin(o.az*2);
  blade(fr,pos,3200,paint,([x,y],u)=>[-.53*x*u,-.53*y*u,.91*u*o.L],.0006,{delay});
}

// A Lycoris head carries a ring of trumpet flowers. Give each ring its
// own plane, leaving space above the petals for the arching stamens.
function buildSpiderLilyScene(){
  const heads=[
    {c:[-.12,1.09,-.24],a:[-.11,.89,.44],count:6,L:.86,pedicel:.225},
    {c:[.91,.03,.02],a:[.43,.76,.48],count:5,L:.70,pedicel:.19},
    {c:[-.81,-.41,.36],a:[-.37,.72,.59],count:6,L:.76,pedicel:.20}
  ];
  for(const head of heads){
    const p=head.c;
    addStem(p,[p[0]*.83,-1.39,p[2]-.08],[.03,-2.62,-.18],.028,6300);
    addSpiderUmbel(p,head.a,head);
  }
  addLeaf([.04,-2.55,-.18],[-.52,.77,.24],2.85,1.1,.048);
  addLeaf([.02,-2.54,-.18],[.57,.84,.22],.28,.91,.052);
}

function spiderPetal(fr,o){
  const sheet=petalSurface({...o,phi0:.25+.09*sin(o.ph),a1:1.41,a2:2.72+.25*cos(o.ph),
    W:o.W*1.16,ruf:.43,tw:o.tw*1.28,wp1:1.04,wp2:.77});
  const start=.17+.105*fr.pt(zero)[1]+.048*sin(o.az);
  function paint(u,v){
    const striation=.5+.5*cos(11*v+2*sin(o.ph+u*6));
    const ripple=.5+.5*sin(o.fr*u+o.ph+v);
    const c=mix3([.39,.009,.087],[1,.033,.09],.22+.47*sin(u*PI)+.27*striation);
    const ruffle=smooth(.64,1,abs(v))*(.22+.55*ripple);
    const root=mix3([1,.77,.39],c,smooth(.02,.27,u));
    return mix3(root,[1,.61,.56],ruffle+.12*smooth(.79,1,u));
  }
  blade(fr,sheet.pos,2510,paint,([x,y,z],u)=>[-.84*x,-.84*y,.77*u*o.L-z],.0026,{delay:start});
}

function stamens(fr,L,up){
  const origin=fr.pt(zero),direction=fr.dir([0,0,1]),phase=rand()*TAU;
  for(let k=0;k<6;k++){
    const a=phase+TAU*k/6,fan=fr.dir([cos(a),sin(a),0]);
    const len=L*rnd(1.45,1.86),lift=rnd(.53,.82);
    const delay=.37+.084*origin[1]+.026*cos(a);
    function at(u){
      const reach=len*u*(1-.24*u*u),arch=len*u*(u*u*lift-.27);
      const p=origin.map((x,i)=>x+direction[i]*reach+fan[i]*len*(.16+.18*u)*u+
        arch*((i===1?.86:0)+.14*up[i]));
      const color=mix3([.59,.018,.093],[1,.28,.32],smooth(.03,.9,u));
      const delta=p.map((x,i)=>origin[i]-x+direction[i]*len*.42*u+fan[i]*.08*u);
      return [p,color,delta,3+delay+.095*u*u];
    }
    thread(48,at);
    for(let j=0;j<120;j++){
      const [p,c,d,stage]=at((j+rand())/120);
      put(PTS,p,c,d,stage,0);
      if(j===89 && rand()<.18)put(PTS,p,c,d,stage,-2.25);
    }
    const [tip,,delta,stage]=at(1);
    const axis=norm(sub(tip,at(.96)[0])),side=norm(cross(axis,fan));
    for(let j=0;j<90;j++){
      const s=rnd(-1,1),h=rnd(-1,1);
      const p=tip.map((x,i)=>x+L*(side[i]*s*.04+axis[i]*(.008*h-.012*s*s)+fan[i]*rnd(-.008,.008)));
      put(PTS,p,mix3([.46,.019,.05],[1,.66,.26],smooth(-1,.93,h)),delta,stage,0);
    }
  }
}

function addLavenderSpike(base,tip,ctrl,L){
  // Paired whorls follow the stalk. Lower flowers have open, two-lipped
  // corollas and the newest buds still show the ridges of their calyces.
  const phase=rand()*TAU;
  for(let j=0;j<9;j++){
    const h=(j+rnd(.18,.66))/9;
    const u=sqrt(h),m=1-u;
    const node=base.map((x,i)=>x*m*m+2*ctrl[i]*m*u+tip[i]*u*u);
    const up=norm(base.map((x,i)=>m*(ctrl[i]-x)+u*(tip[i]-ctrl[i])));
    const stalk=frame(node,up);
    const count=j===8?3:6;
    for(let k=0;k<count;k++){
      const a=phase+gold*j+k*TAU/count+rnd(-.15,.15);
      const d=stalk.dir(norm([cos(a),sin(a),.58+.59*h+rnd(-.19,.19)]));
      const root=stalk.pt([.013*cos(a),.013*sin(a),rnd(-.017,.017)]);
      const f=frame(root,d),size=L*(1-.44*h)*rnd(.76,1.02);
      const length=.138*size,rad=.033*size;
      const purple=mix3([.31,.17,.55],[.54,.39,.84],rand());
      const bud=rand()<.10+.59*h*h;
      const light=.79+.30*Math.max(0,dot(d,LIGHT));
      for(let i=0;i<480;i++){
        const q=gold*i,x=rand(),rib=.5+.5*cos(5*q);
        const r=rad*(.36+.69*sin(x*PI))*(.86+.14*rib);
        const p=f.pt([r*cos(q),r*sin(q),length*x]);
        const col=mix3([.25,.32,.17],purple,smooth(0,.6,x));
        const bloom=mix3(col,[.82,.70,1],smooth(.68,1,x)*(bud?.54:.25));
        put(PTS,p,lit(bloom,(.73+.36*rib)*light),zero,rand(),0);
      }
      if(bud)continue;
      const roll=TAU*rand();
      for(let l=0;l<5;l++){
        const angle=roll+TAU*l/5,reach=(l<2?.048:l===3?.075:.059)*size;
        const hue=mix3(purple,[.87,.76,1],rnd(.46,.82));
        for(let i=0;i<116;i++){
          const x=rand(),v=rnd(-1,1),s=.028*size*v*sqrt(sin(PI*x));
          const r=.012*size+x*reach;
          const p=f.pt([r*cos(angle)-s*sin(angle),r*sin(angle)+s*cos(angle),
            length+size*(.059*x-.041*x*x+.007*v*v-.011)]);
          const delta=f.dir([-.74*x*r*cos(angle),-.74*x*r*sin(angle),.04*size*x]);
          const c=mix3(purple,hue,.18+.82*x);
          put(PTS,p,lit(c,light*(.94+.16*v*v)),delta,3.09+.37*h+.041*sin(a),0);
        }
      }
    }
  }
}

// Mopheads are made of small overlapping four-sepal flowers. The recessed
// flowers sit on shorter pedicels and take cooler, indirect light.
function hydrangeaFloret(center,axis,r,tint,furled,inner,delay,back){
  const f=frame(center,axis),turn=rnd(0,TAU);
  const pull=[dot(furled,f.dir([1,0,0])),dot(furled,f.dir([0,1,0])),dot(furled,axis)];
  const throat=lit(tint,.58),lip=mix3(tint,[1,.89,.96],.45);
  const cup=rnd(-.07,.39);
  for(let k=0;k<4;k++){
    const a=turn+k*PI/2+rnd(-.14,.14),ca=cos(a),sa=sin(a);
    const length=r*rnd(.86,1.14),width=length*rnd(.53,.72);
    const tilt=cup+rnd(-.23,.26),skew=rnd(-.19,.19);
    // The cross-petal normal sample shares u with the surface point.
    let lastU=-1,spread,arch;
    function pos(u,v){
      u=clamp(u);
      if(lastU!==u){
        lastU=u;
        spread=pow(Math.max(0,sin(PI*pow(u,1.24))),.63);
        arch=sin(PI*u);
      }
      const s=width*v*spread+skew*length*u*u;
      const reach=length*(.028+u+.036*v*arch);
      const crease=.20*abs(v)-.051*Math.exp(-v*v*36)+.052*sin(6*v+a+u);
      const z=length*((.14+crease)*arch+tilt*u*u+.13*v*spread*ca);
      return [reach*ca-s*sa,reach*sa+s*ca,z];
    }
    function paint(u,v){
      const c=mix3(throat,tint,smooth(.01,.62,u));
      const rim=Math.max(smooth(.82,1,u),.66*smooth(.80,1,abs(v)));
      const vein=.037*cos(22*v+3*u*sin(5*v));
      return lit(mix3(c,lip,.72*rim),.99+vein+.052*sin(a+v*3));
    }
    const density=back?(inner?105:160):(inner?170:245);
    blade(f,pos,Math.round(density+9000*length*width),paint,
      ([x,y,z],u)=>[pull[0]-.63*x,pull[1]-.63*y,pull[2]+u*length*.69-.52*z],.00024,
      {delay,edgeSteps:back?18:44});
  }
  const eye=mix3(tint,[1,.88,.66],.53);
  for(let j=0;j<48;j++){
    const h=rand(),rad=.089*sqrt(1-h*h);
    put(PTS,f.pt([r*rad*cos(j*gold),r*rad*sin(j*gold),r*(.06+.10*h)]),
      lit(eye,.79+.27*h),furled,3+delay,0);
  }
}

const hydrangeaTones={
  pink:[[.61,.39,.67],[.99,.69,.79]],
  blue:[[.32,.34,.66],[.67,.72,.98]],
  lilac:[[.46,.35,.69],[.90,.75,.95]],
  blush:[[.65,.41,.64],[1,.80,.86]],
  periwinkle:[[.36,.32,.67],[.78,.77,1]]
};
function addHydrangeaHead(center,axis,r,tone,count=r<.65?43:56,back=false){
  const fr=frame(center,back?axis.map(v=>-v):axis),phase=rnd(0,TAU);
  const [shade,sun]=hydrangeaTones[tone];
  for(const inner of [true,false]){
    // The front already wraps past the equator. Overlap the last row with
    // a shallower cap, with recessed flowers covering the branching point.
    const coverage=back?.84:inner?1.06:1.26;
    const n=Math.round(count*(inner?.46:1)*(back?.65:1));
    for(let i=0;i<n;i++){
      const z=1-coverage*(i+.5)/n;
      const a=gold*i+phase+(inner?1.1:0)+rnd(-.068,.068);
      const d=sqrt(1-z*z),x=d*cos(a),y=d*sin(a);
      const shell=r*(inner?.73:1)*(back?.94:1)*(.97+.045*sin(3*a+phase)+rnd(-.048,.048));
      const depth=back?.64*z+.04:.78*z+.055;
      const p=fr.pt([x*shell,.94*y*shell,depth*shell]);
      const facing=fr.dir(norm([.85*x+rnd(-.25,.25),.88*y+rnd(-.29,.29),.72*z+.51]));
      const furled=fr.dir([-.42*shell*x,-.42*shell*y,-.23*shell*z]);
      const delay=.21+.095*center[1]+.12*y+.029*cos(a)+(inner?0:.055);
      const branch=fr.pt([.39*r*x,.39*r*y,.08*r]);
      thread(8,u=>{
        const stem=u<.45?mix3(center,branch,u/.45):mix3(branch,p,(u-.45)/.55);
        return [stem,mix3([.15,.24,.11],shade,u),mix3(zero,furled,u),3+delay];
      });
      const light=clamp(.48+.26*y-.11*x+.11*sin(3*x+phase)+rnd(-.19,.19));
      const tint=lit(mix3(shade,sun,light),(inner?.79:1)*(back?.92:1));
      const size=r*sqrt(56/count)*rnd(.238,.288);
      hydrangeaFloret(p,facing,size,tint,furled,inner,delay,back);
    }
  }
}

// Serrated leaves cup along the midrib. Draw lateral veins on that same
// curved sheet, so the pattern stays registered under rotation.
function gardenLeaf(base,tip,width){
  // Snap the petiole to the nearest stalk, including when viewed from behind.
  const distance=p=>Math.hypot(...sub(p,base));
  base=stemNodes.reduce((best,p)=>distance(p)<distance(best)?p:best);
  const axis=sub(tip,base),side=norm(cross(axis,[0,0,1]));
  function pos(u,v){
    const p=mix3(base,tip,u);
    const arc=sin(PI*u);
    const teeth=.96+.04*sin(112*u+v);
    const offset=width*v*pow(arc,.82)*teeth;
    return [p[0]+side[0]*offset,p[1]+side[1]*offset+.21*arc,
      p[2]+width*arc*(.28-.41*abs(v)+.22*v*sin(5*u))];
  }
  const vein=[.39,.49,.23];
  thread(38,u=>[pos(u,0),vein]);
  for(const side of [-1,1])for(let j=1;j<=7;j++){
    thread(12,t=>[pos(j*.105+.21*t*t,side*t),lit(vein,.72)]);
  }
  const n=Math.ceil(34000*width*Math.hypot(...axis));
  for(let i=0;i<n;i++){
    const u=rand(),v=rnd(-1,1);
    const c=mix3([.075,.18,.115],[.34,.48,.21],.45+.35*v+.12*sin(12*u+v*3));
    put(PTS,pos(u,v),lit(c,rnd(.85,1.14)),zero,rand(),0);
  }
}

function roseFoliage(){
  gardenLeaf([-.15,-1.56,-.16],[-1.32,-1.47,.19],.24);
  gardenLeaf([.19,-1.66,-.12],[1.42,-.93,.03],.31);
  gardenLeaf([.08,-2.19,-.20],[.91,-1.99,.17],.19);
  gardenLeaf([-.03,-.78,-.23],[-1.68,-.16,-.27],.27);
  gardenLeaf([.28,-.60,-.38],[1.51,.62,-.46],.26);
}

function buildHydrangeaScene(){
  const root=[.02,-2.55,-.22];
  // Two smaller sprays sit behind the left shoulder and forward of the
  // stems. Fewer florets keep their sepals close to the main heads' scale.
  const heads=[
    [[-.21,1.15,-.26],[-.16,.38,.91],.83,'lilac'],
    [[.99,.12,.03],[.36,.31,.88],.78,'pink'],
    [[-.83,-.36,.28],[-.30,.19,.94],.73,'blue'],
    [[-1.35,.74,-.40],[-.55,.34,.77],.52,'blush',30],
    [[.23,-.86,.58],[.12,.07,.99],.54,'periwinkle',34]
  ];
  for(const [p,n,r,tone,count] of heads){
    addStem(p,[p[0]*.67,-1.4,-.18],root,.033,5200);
    addHydrangeaHead(p,n,r,tone,count);
  }
  gardenLeaf([.36,-1.47,-.16],[1.80,-.83,-.19],.38);
  gardenLeaf([-.26,-1.81,-.14],[-1.38,-1.29,.15],.32);
  gardenLeaf([-.42,-1.22,-.04],[-1.93,.18,-.39],.36);
  gardenLeaf([.13,-2.13,-.17],[1.06,-1.58,.34],.235);
  // Finish the backs last so the original petal and leaf samples stay fixed.
  for(const [p,n,r,tone,count] of heads)addHydrangeaHead(p,n,r,tone,count,true);
}

function buildBouquetScene(){
  const root=[.02,-2.62,-.22];
  const stem=(p,r)=>addStem(p,[p[0]*.63,-1.02,p[2]*.62],root,r,3600);
  const lily=[-.12,.10,.69],sun=[.21,1.29,-.29],spider=[-1.09,.81,.04];
  const blue=[1.15,.40,.16],ruby=[-.85,-.80,.18],blush=[.67,-.79,.31];
  stem(lily,.03);addMixedLily(lily,[-.12,.25,.96],1.02,{n:9700});
  stem(sun,.034);addSunflower(sun,[.18,.38,.93],.93,{rays:26});
  stem(spider,.024);addSpiderUmbel(spider,[-.42,.77,.58],{count:5,L:.62,pedicel:.165});
  stem(blue,.032);addHydrangeaHead(blue,[.38,.34,.89],.62,'blue');
  stem(ruby,.03);addRose(ruby,[-.39,.24,.92],.83,{petals:23,variant:'crimson'});
  stem(blush,.03);addRose(blush,[.31,.21,.94],.80,{petals:21,variant:'blush'});
  for(const side of [-1,1]){
    const base=[side*.92,.26,-.34],tip=[side*(side>0?1.37:.85),side>0?1.97:2.12,-.25];
    const ctrl=[side*1.08,.88,-.28];
    stem(base,.015);addStem(tip,ctrl,base,.014,1600);
    addLavenderSpike(base,tip,ctrl,.95);
    gardenLeaf([side*.21,-1.84,-.14],[side*1.32,-1.35,.12],.22);
  }
}

// A few branched sprays like the baby's breath in the rose and sunflower photos.
// Use warm five-petal florets at the ends of fine, continuous green pedicels.
function filler(side,top,z){
  const root=[.03,-2.55,-.23];
  const stem=u=>[.03+side*1.66*u*(1.42-.42*u),root[1]+(top-root[1])*u,z*u+root[2]*(1-u)];
  thread(34,u=>[stem(u),mix3([.18,.30,.10],[.52,.62,.27],u)]);
  for(let i=0;i<5;i++){
    const from=stem(.61+.09*i);
    const to=[from[0]+side*rnd(.08,.29),from[1]+rnd(.19,.39),from[2]+rnd(-.07,.13)];
    thread(5,u=>[mix3(from,to,u),[.46,.55,.25]]);
    for(let j=0;j<3;j++){
      const a=j*gold+i;
      const p=[to[0]+.112*cos(a),to[1]+.095+.097*sin(a),to[2]+rnd(-.06,.06)];
      thread(4,u=>[mix3(to,p,u),[.63,.63,.35]]);
      const f=frame(p,[cos(a),sin(a),rnd(.48,1.2)]),r=rnd(.031,.053);
      for(let k=0;k<105;k++){
        const theta=k*gold,dist=r*sqrt(rand())*(.82+.18*cos(5*theta));
        const c=mix3([.86,.59,.17],[1,.92,.81],smooth(0,.39,dist/r));
        put(PTS,f.pt([dist*cos(theta),dist*sin(theta),dist**2/r*.45]),lit(c,rnd(.71,1.06)),zero,rand(),0);
      }
    }
  }
}

function shadeCloud(points,lines){
  // Project the actual point samples towards a broad key and skylight.
  // Average neighbouring texels so a thin filament doesn't cast a solid band.
  const size=448,map=new Float32Array(size*size);
  const scale=size/8;
  const shadow=(k,d)=>clamp((map[k]-d-.024)*16);
  for(const direction of [[-.72,1,.94],[-.44,.69,1],[.46,.86,.24]]){
    const z=norm(direction),x=norm(cross([0,1,0],z)),y=cross(z,x);
    map.fill(-10);
    for(const [layer,write] of [[points,true],[points,false],[lines,false]]){
      for(let i=0;i<layer.length;i+=11){
        const a=layer[i],b=layer[i+1],c=layer[i+2];
        const u=(size/2+scale*(a*x[0]+b*x[1]+c*x[2]))|0;
        const v=(size/2+scale*(a*y[0]+b*y[1]+c*y[2]))|0;
        if(u<1||v<1||u>=size-1||v>=size-1)continue;
        const k=v*size+u,d=a*z[0]+b*z[1]+c*z[2];
        if(write){map[k]=Math.max(map[k],d);continue;}
        const cover=shadow(k-size,d)+shadow(k-1,d)+shadow(k,d)+shadow(k+1,d)+shadow(k+size,d);
        const f=cover*.032;
        layer[i+3]*=1-.89*f;layer[i+4]*=1-f;layer[i+5]*=1-.83*f;
      }
    }
  }
}
