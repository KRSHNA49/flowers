uniform float uReplay;
uniform float uReelLily;
uniform float uRoseView;
uniform vec3 uRoseAction; // petal position, camera kick, silhouette polarity
varying float vDrop;

void main(){
  if(uReelLily>.5){
    vDrop=0.;
    reelLily();
    if(uAlpha==1.)vC.a=1.;
    return;
  }
  float s=aSF.x;
  bool point=uAlpha==1.;
  vec3 p=aPos;
  vDrop=point ? -aSF.y : 0.;
  float presence=uReplay>.5?1.:smoothstep(0.,.12,uBloom);
  float flex=sin(1.62*uT+p.x*1.7+p.y*.68);

  // Use the lily's stem-first spiral. The other arrangements start at a
  // lower anchor, and their seeds above 1.5 encode petal timing, not noise.
  // Finish the rise before the rose's ink cut so its silhouette stays clear.
  float rise=1.;
  float wave=1.;
  float growth=uBloom*(uRoseView>.5?2.55:1.38);
  if(growth<1.){
    float h=clamp((p.y+3.12)/5.,0.,1.);
    float seed=s<1.5?s:fract(dot(p,vec3(79.1,37.3,61.7)));
    float lag=min(.66,.34*h+.18*length(p.xz)+.12*(point?seed:.5));
    wave=clamp((growth-lag)/(1.-lag),0.,1.);
    float inv=1.-wave;
    rise=1.-inv*inv*inv*(1.-.38*sin(wave*3.14159265));
    // Cull only dormant points. Clipping one end of a line would stretch it.
    if(point && wave==0.){
      gl_Position=vec4(2.,2.,0.,1.);
      gl_PointSize=1.;
      vC=vec4(0.);
      return;
    }
  }

  // Timed vertices describe a displacement to a closed bud in the flower's
  // local frame. Both ends of an attached filament follow the same curve.
  if(s>1.5 && (point || uAlpha>.8)){
    bool rose=s<2.8;
    float start=s-(rose?2.:3.);
    float age=rose && uRoseView>.5?uRoseAction.x:uBloom;
    float open=age>=1.?1.:smoothstep(start,start+(rose?.565:.398),age);
    float arc=sin(open*3.14159265);
    p+=aVec*(1.-open+.008*open*flex);
    if(rose && open<1.){
      // An opening petal unwinds around the throat as the lip turns back.
      vec3 axis=normalize(vec3(.31*aPos.x,.45,1.));
      p+=arc*(.23*cross(axis,aVec)+.16*axis*length(aVec));
    }else{
      p.y+=.13*arc*length(aVec);
    }
  }

  if(growth<1.){
    vec3 anchor=vec3(0.,-3.12,-.20);
    vec3 rel=p-anchor;
    float twist=(1.-rise)*1.35*uDir;
    float ct=cos(twist),st=sin(twist);
    rel.xz=mat2(ct,-st,st,ct)*rel.xz*mix(.06,1.,rise);
    rel.y*=mix(.14,1.,smoothstep(0.,.85,rise));
    p=anchor+rel;
  }

  // Bend the growing canopy, leaving the cut ends and the stem lengths fixed.
  float height=clamp((p.y+3.12)/5.,0.,1.);
  float bend=height*height;
  float settle=1.-smoothstep(0.,.68,uBloom);
  p.x+=bend*(.091*sin(uT*1.19+p.z*.68)+.022*flex-.21*settle*uDir);
  p.z+=bend*(.062*sin(uT*.86+p.x*1.32)-.11*settle);
  p+=height*(.025*flow(p,uT)+.0035*flow(p*3.7+4.,uT*1.9));
  float tip=point?0.:max(0.,aSF.y);
  if(tip>0.)p+=aVec*tip*uHair*(.65+.30*sin(uT*1.4+s*40.));
  vec3 q=uR*p;
  if(uRoseView>.5){
    float kick=uRoseAction.y;
    float roll=.023*kick;
    q.xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*q.xy*(1.+.052*kick);
  }
  float w=uCamW-q.z;
  float bias=vDrop>0.?.0018:uBias;
  gl_Position=vec4(q.x*uF/uAsp,(q.y+uCamY)*uF,(-q.z*.15-bias)*w,w);
  gl_PointSize=uPs*uCamW/w*mix(.35,1.,rise)*max(1.+aSF.y,vDrop);
  // The original lily's fine hairs only become visible after the petals open.
  float detail=uAlpha<.8?smoothstep(.75,.95,uBloom):smoothstep(.28,.68,wave);
  presence*=.45+.55*smoothstep(0.,.35,wave);
  // Opaque point pass, then translucent fine lines over the point depth buffer.
  vC=vec4(aCol*presence,point?1.:uAlpha*detail*(1.-.45*tip));
  if((presence<.99 || rise<.98) && vDrop>0.){
    gl_PointSize=uPs;
    vDrop=0.;
  }
  if(uRoseView>.5){
    // Jade and ochre on the same stems and leaves as the point drawing.
    if(s<1.5 && aCol.g>aCol.r){
      float key=smoothstep(.10,.45,aCol.g);
      vec3 jade=mix(vec3(.027,.047,.104),vec3(.06,.49,.37),key);
      vC.rgb=presence*mix(jade,vec3(.85,.71,.32),smoothstep(.63,.82,aCol.r/aCol.g));
    }
    if(vDrop>4.){
      float flash=.5+.5*sin(2.9*uT+11.*aPos.x+8.*aPos.y);
      gl_PointSize*=.40+.83*flash*flash;
    }
    float cut=uRoseAction.z;
    if(abs(cut)>.5){
      // Preserve the actual petal rims and nib strokes in both key poses.
      vec3 ink=vec3(.037,.009,.054),ruby=vec3(.90,.046,.13),paper=vec3(1.,.86,.63);
      bool rim=aCol.g>.39 && aCol.r>.58;
      if(cut<0.){
        vC.rgb=rim?paper:(!point?ruby:(aCol.r>.80?ruby*.24:ink));
      }else{
        vC.rgb=aCol.r<.25?ink:(rim||aCol.r>.76?paper:ruby);
      }
      // Keep highlights flat for this cut, including the dew.
      if(vDrop>0.)gl_PointSize=uPs;
      vDrop=0.;
    }
  }
}
