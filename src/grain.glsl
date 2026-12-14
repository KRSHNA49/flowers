precision mediump float;
varying vec4 vC;
varying float vDrop;
void main(){
  gl_FragColor=vC;
  if(vDrop>0.){
    vec2 q=gl_PointCoord*2.-1.;
    float r=dot(q,q);
    if(r>1.)discard;
    if(vDrop>4.){
      // Four tapered rays in the same depth pass as the dew.
      vec2 axis=abs(mat2(.98,.20,-.20,.98)*q);
      float star=sqrt(axis.x*1.36)+sqrt(axis.y);
      if(star>1.)discard;
      gl_FragColor.rgb*=mix(vec3(1.6,1.6,2.4),vec3(1.3,1.,.62),star);
      return;
    }
    float glint=1.-smoothstep(.045,.20,dot(q+vec2(.32,.44),q+vec2(.32,.44)));
    float crescent=smoothstep(.15,.70,q.y)*(1.-smoothstep(.57,.93,r));
    vec3 bead=vC.rgb*(.82-.33*r)+.45*crescent*(sqrt(vC.rgb)+.12);
    gl_FragColor.rgb=bead+vec3(.94,.92,.87)*glint;
  }
}
