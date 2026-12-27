// 明るくツヤのあるアニメ調の質感。標準マテリアルに
//  ・やわらかい 2 段階寄りの陰影（影は灰色でなく色を残す）
//  ・輪郭の光（リム） ・差し色 A/B の境界 ・布の柄 ・髪の天使の輪 ・顔の描画
// を足したもの。
import * as THREE from 'three';

export const PATTERNS = { none: '無地', stripe: 'ボーダー', pin: 'ピンストライプ', check: 'タータン', gingham: 'ギンガム', argyle: 'アーガイル', dot: 'ドット', star: '星', camo: 'もこもこ迷彩', grad: 'グラデーション', heart: 'ハート', flower: '花', sakura: '桜', leaf: 'リーフ', wave: '波', hound: '千鳥格子', leopard: 'ヒョウ柄', diag: 'ななめ縞', wide: '太ボーダー', tri: '三角', cross: 'クロス', drop: 'しずく', half: '左右切り替え', multi: 'マルチ縦縞' };
export const TWO = ['check', 'argyle', 'camo', 'flower', 'sakura', 'leaf', 'leopard', 'tri', 'multi']; // 柄の色を 2 つ使うもの
const PID = Object.fromEntries(Object.keys(PATTERNS).map((k, i) => [k, i]));

export const shared = { env: null, studio: null, uTime: { value: 0 }, uRimColor: { value: new THREE.Color('#dff1ff') } };

const PARS = /* glsl */ `
varying vec3 vZone; varying vec3 vRest; varying vec3 vStrand; varying vec2 vPuv;
uniform vec3 uA; uniform vec3 uB; uniform vec3 uPat; uniform vec3 uPat2; uniform int uPid; uniform float uPscale; uniform float uRim; uniform vec3 uShade; uniform vec3 uRimColor; uniform float uAoAmt;
uniform sampler2D uFace; uniform vec4 uFaceRect; uniform vec4 uArm; uniform vec2 uMetalA; uniform vec4 uJoint; uniform float uNavel; uniform vec2 uGrad; uniform float uBare;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float vn3(vec3 p){ return (vn(p.xy)+vn(p.yz+17.3)+vn(p.zx+41.7))/3.; }
float aa(float d){ float w=max(fwidth(d),1e-5); return 1.-smoothstep(-w,w,d); }
float band(float x,float c,float hw){ return aa(abs(x-c)-hw); }
// 上着の柄は画素ごとに展開し、袖の縫い目で切り替える（uArm: 肩の位置と袖の太さ。骨組みの腕は 50 度下げ）
vec2 clothUv(){ if(uArm.w<=0.) return vPuv; vec2 q=vec2(abs(vRest.x),vRest.y)-uArm.xy; float t=dot(q,vec2(.642788,-.766044)), u=dot(q,vec2(.766044,.642788));
  return t>.012&&u>-uArm.w ? vec2(atan(vRest.z-uArm.z,u)/6.28318*.24,1.2-t) : vec2(atan(vRest.x,vRest.z+.01)/6.28318*.8,vRest.y); }
vec3 fabric(vec3 base, vec2 p){
  if(uPid==0) return base; p/=uPscale; vec2 q=p/.08; vec2 f;
  if(uPid==1){ f=fract(q*2.); return mix(base,uPat,band(f.y,.5,.23)); }
  if(uPid==2){ f=fract(q*4.); return mix(base,uPat,band(f.x,.5,.06)); }
  if(uPid==3){ f=fract(q); float a=max(band(f.x,.5,.17),0.), b=band(f.y,.5,.17); vec3 c=mix(base,uPat,(a+b)*.46); float t=max(band(f.x,.12,.018),band(f.y,.12,.018)); c=mix(c,uPat2,t*.85); float d=max(band(f.x,.5,.02),band(f.y,.5,.02)); return mix(c,uPat2,d*.55); }
  if(uPid==4){ f=fract(q*4.); return mix(base,uPat,(band(f.x,.5,.25)+band(f.y,.5,.25))*.5); }
  if(uPid==5){ vec2 g=q*vec2(1.,.62); f=fract(g)-.5; float d=(abs(f.x)+abs(f.y)-.5); vec2 c=floor(g); vec3 o=mix(base,uPat,aa(d*.08)); vec2 k=fract(g+.5)-.5; float l=min(abs(abs(k.x)-abs(k.y)),1.); return mix(o,uPat2,aa((l-.03)*.05)*step(.0,fract(q.x*8.)-.25)); }
  if(uPid==6){ vec2 g=q*2.5; g.x*=1.; float r=floor(g.y); f=fract(vec2(g.x*0.8+mod(r,2.)*.5,g.y))-.5; f.x/=.8; return mix(base,uPat,aa((length(f)-.2)*.03)); }
  if(uPid==7){ vec2 g=q*1.; float r=floor(g.y); f=fract(vec2(g.x+mod(r,2.)*.5,g.y))-.5; float an=atan(f.x,f.y),s=6.28318/5.; float k=abs(mod(an+s*.5,s)-s*.5); float d=length(f)*(cos(k)+sin(k)*1.376)-.3; return mix(base,uPat,aa(d*.08)); }
  if(uPid==9) return mix(base,uPat,smoothstep(uGrad.x,uGrad.y,vRest.y));
  if(uPid==10){ vec2 g=q*2.; float r=floor(g.y); f=fract(vec2(g.x+mod(r,2.)*.5,g.y))-.5; vec2 h=vec2(abs(f.x),f.y+.02)*vec2(1.,1.)/.27; float a=atan(h.x,h.y)/3.14159; float v=length(h)-mix(.62,1.05,smoothstep(0.,.32,a))*mix(1.,1.12,smoothstep(.6,1.,a)); return mix(base,uPat,aa(v*.04)); }
  if(uPid==11||uPid==12){ vec2 g=q*(uPid==11?1.:2.); float r=floor(g.y); f=fract(vec2(g.x+mod(r,2.)*.5,g.y))-.5; float an=atan(f.x,f.y)+floor(g.x)*.7*float(uPid==11), l=length(f), pk=abs(cos(an*2.5)); float R=uPid==11?.2+.17*pk:.16+.2*pow(pk,.6)-.09*smoothstep(.965,1.,pk); vec3 c=mix(base,uPat,aa((l-R)*.07)); return mix(c,uPat2,aa((l-(uPid==11?.1:.055))*.07)); }
  if(uPid==13){ vec2 g=q*vec2(1.,.8); float r=floor(g.y); vec2 id=floor(vec2(g.x+mod(r,2.)*.5,g.y)); f=fract(vec2(g.x+mod(r,2.)*.5,g.y))-.5; float t=mod(id.x+id.y,2.)>.5?.8:-.7; f=mat2(cos(t),-sin(t),sin(t),cos(t))*f; float w=.17*(1.-pow(abs(f.y)/.46,2.)); float d=abs(f.x)-w; d=max(d,-(abs(fract((f.y+abs(f.x)*.9)*7.)-.5)-.1)*.12*step(.02,abs(f.x))); vec3 c=mix(base,mod(id.x,2.)>.5?uPat:uPat2,aa(d*.07)); return c; }
  if(uPid==14){ float y=q.y*2.+.22*sin(q.x*6.28318); return mix(base,uPat,band(fract(y),.5,.2)); }
  if(uPid==15){ f=fract(q*2.); vec2 k=floor(fract(q*2.)*2.); float s=step(.5,fract((f.x+f.y)*2.)); float v=k.x*k.y+(1.-k.x)*k.y*s+k.x*(1.-k.y)*s; return mix(base,uPat,v); }
  if(uPid==16){ vec2 g=q*3.; vec2 i=floor(g); float d=9.,a=0.; vec2 b; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){ vec2 j=i+vec2(x,y), w=vec2(mod(j.x,uPscale>1.5?15.:uPscale<.8?60.:30.),j.y); vec2 o=j+.5+.32*sin(vec2(dot(w,vec2(12.7,31.1)),dot(w,vec2(26.9,18.3))))-g; float l=length(o); if(l<d){ d=l; b=w; a=atan(o.y,o.x);} } float rg=step(.18,fract(a/6.28318*2.+fract(sin(dot(b,vec2(3.1,7.7)))*43.)) ); vec3 c=mix(base,uPat2,aa((d-.3)*.03)); return mix(c,uPat,aa((abs(d-.33)-.085)*.03)*rg); }
  if(uPid==17){ return mix(base,uPat,band(fract(q.x*2.+q.y*2.),.5,.2)); }
  if(uPid==18){ return mix(base,uPat,band(fract(q.y*.75),.5,.25)); }
  if(uPid==19){ vec2 g=q*2.; f=fract(g); vec2 i=floor(g); float d=abs(f.x-.5)-f.y*.5; return mix(mod(i.x+i.y,2.)>.5?uPat:uPat2,base,step(0.,d)); }
  if(uPid==23){ f=fract(q*1.6); vec3 c=mix(base,uPat,band(f.x,.2,.07)); c=mix(c,uPat2,band(f.x,.42,.035)); c=mix(c,uPat,band(f.x,.62,.025)); return mix(c,uPat2,band(f.x,.82,.08)); }
  if(uPid==20){ vec2 g=q*2.; float r=floor(g.y); f=abs(fract(vec2(g.x+mod(r,2.)*.5,g.y))-.5); return mix(base,uPat,aa(min(max(f.x-.065,f.y-.23),max(f.y-.065,f.x-.23))*.04)); }
  if(uPid==21){ vec2 g=q*2.; float r=floor(g.y); f=fract(vec2(g.x+mod(r,2.)*.5,g.y))-.5; f.y+=.08; float d=length(vec2(f.x*(1.+max(0.,f.y)*3.4),f.y*(f.y>0.?.62:1.)))-.19; return mix(base,uPat,aa(d*.04)); }
  if(uPid==22) return mix(base,uPat,step(0.,vRest.x));
  float n=vn(q*2.2)+.5*vn(q*4.6+7.); vec3 c=mix(base,uPat,smoothstep(.74,.77,n)); return mix(c,uPat2,smoothstep(1.02,1.05,n));
}`;

const LIGHT = (skin) => `
	float rawNL = dot( geometryNormal, directLight.direction );
	float dotNL = saturate( rawNL );
	vec3 ramp = ${skin ? 'vec3( smoothstep(-.02,.42,rawNL), smoothstep(.0,.56,rawNL), smoothstep(.02,.62,rawNL) )' : 'vec3( smoothstep(.0,.6,rawNL) )'};
	vec3 irradiance = mix( vec3(dotNL), ramp, .86 ) * directLight.color;${skin ? '\n\tirradiance += vec3(.09,.022,.008) * exp(-pow((rawNL-.1)/.2,2.)) * directLight.color;' : ''}`;

export function toon({ kind = 'cloth', color = '#ffffff', a = '#ffffff', b = '#ffffff', gloss, metal = 0, double = false, face = null, faceRect = [0, 0, 1, 1], studio = kind === 'metal', metalA = null } = {}) {
  const P = { skin: [0.5, 0.3, '#dda394'], cloth: [0.62, 0.34, '#8b86b8'], hair: [0.42, 0.4, '#7c6a9c'], shoe: [0.3, 0.35, '#8b86b8'], plastic: [0.2, 0.4, '#8b86b8'], metal: [0.22, 0.25, '#7780a0'], fur: [0.9, 0.55, '#b9a6d6'] }[kind];
  const m = new (kind === 'shoe' || kind === 'plastic' ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color, roughness: gloss ?? P[0], metalness: kind === 'metal' ? 0.85 : metal, side: double ? THREE.DoubleSide : THREE.FrontSide });
  if (m.isMeshPhysicalMaterial) { m.clearcoat = 0.7; m.clearcoatRoughness = 0.18; }
  m.envMapIntensity = kind === 'metal' ? 1.1 : kind === 'plastic' || kind === 'shoe' ? 0.5 : 0.22;
  m.envMap = studio ? shared.studio : shared.env; if (studio && kind !== 'metal') m.envMapIntensity = 0.9;
  const u = (m.userData.u = { uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uPat: { value: new THREE.Color('#fff') }, uPat2: { value: new THREE.Color('#fff') }, uPid: { value: 0 }, uPscale: { value: 1 }, uRim: { value: P[1] }, uShade: { value: new THREE.Color(P[2]) }, uAoAmt: { value: 1 }, uFace: { value: face }, uFaceRect: { value: new THREE.Vector4(...faceRect) }, uArm: { value: new THREE.Vector4() }, uMetalA: { value: new THREE.Vector2(...(metalA || [0, 0])) }, uJoint: { value: new THREE.Vector4() }, uNavel: { value: 0 }, uGrad: { value: new THREE.Vector2(0, 1) }, uBare: { value: 0 }, uLift: { value: 0 }, uJig: { value: new THREE.Vector3() }, uJigAt: { value: new THREE.Vector2() }, uFlow: { value: new THREE.Vector3() }, uHem: { value: new THREE.Vector4() }, uHemD: { value: new THREE.Vector3() }, uHemT: { value: new THREE.Vector2() }, uArmO: { value: new THREE.Vector3() }, uSlv: { value: new THREE.Vector4() }, uSlvL: { value: new THREE.Vector3() }, uSlvR: { value: new THREE.Vector3() }, uTime: { value: 0 }, uRimColor: shared.uRimColor });
  m.defines = { ...(m.defines || {}), ['K_' + kind.toUpperCase()]: 1 }; if (kind === 'skin') m.defines.FACE_K = face ? '.35' : '1.'; if (face) m.defines.FACE = 1; if (metalA) m.defines.METAL_A = 1;
  m.customProgramCacheKey = () => kind + (face ? 'F' : '') + (metalA ? 'M' : '');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _zone; attribute vec3 _strand; uniform vec3 uJig; uniform vec2 uJigAt; uniform vec3 uFlow; uniform float uTime; uniform float uLift; uniform vec4 uHem; uniform vec3 uHemD; uniform vec2 uHemT; uniform vec3 uArmO; uniform vec4 uSlv; uniform vec3 uSlvL; uniform vec3 uSlvR;\nfloat lobe(vec2 p){ float r=dot(p,p); return r<1.?(1.-r)*(1.-r):0.; } varying vec3 vZone; varying vec3 vRest; varying vec3 vStrand; varying vec2 vPuv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone=_zone*vec3(.05,.05,1.); vRest=position; vPuv=uv; vStrand=vec3(0.);\n#ifndef K_HAIR\nif(uJigAt.x>0.){ vec2 jy=vec2(position.x,(position.y-uJigAt.y)/.088); transformed+=uJig*(lobe(vec2((jy.x-uJigAt.x)/.088,jy.y))+lobe(vec2((jy.x+uJigAt.x)/.088,jy.y)))*smoothstep(0.,.06,position.z); }\n#ifdef K_CLOTH\n{ vec2 aq=vec2(abs(position.x),position.y)-uArmO.xy; float at=dot(aq,vec2(.642788,-.766044)), arm=smoothstep(-.12,-.08,dot(aq,vec2(.766044,.642788)))*smoothstep(0.,.05,at); vec3 sd=position.x>0.?uSlvL:uSlvR, br=vec3(sin(uTime*1.9+position.y*17.+position.x*5.),0.,sin(uTime*1.5+position.x*13.));\nif(uHem.z>0.){ float w=smoothstep(uHem.x+uHem.y,uHem.x,position.y); w*=w*(1.-arm)*uHem.z; vec3 d=uHem.w>.5?sd:uHemD+vec3(uHemT.x*position.z,0.,-uHemT.x*position.x)+vec3(position.x,0.,position.z)*uHemT.y; d+=br*.0016; d-=normal*min(dot(d,normal),0.)*.85; transformed+=d*w; }\nif(uSlv.w>0.){ float w=arm*smoothstep(uSlv.x,uSlv.y,at)*(1.-smoothstep(uSlv.z-.06,uSlv.z,at))*uSlv.w; vec3 d=sd+br*.001; d-=normal*min(dot(d,normal),0.)*.85; transformed+=d*w; } }\n#endif\n#else\nfloat hw=clamp(_zone.x,0.,1.); transformed+=hw*(uFlow*(.75+.5*sin(uv.x*3.7))+vec3(sin(uTime*2.1+uv.x*5.3),.35*sin(uTime*2.7+uv.x*3.1),.6*sin(uTime*1.7+uv.x*4.1))*.0016);\nvec3 st=_strand;\n#ifdef USE_SKINNING\nst=(skinMatrix*vec4(st,0.)).xyz;\n#endif\nvStrand=(modelViewMatrix*vec4(st,0.)).xyz;\n#endif');
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nif(uLift>0.){ vec4 lz=projectionMatrix*vec4(mvPosition.xy,mvPosition.z+uLift,1.); gl_Position.z=lz.z/lz.w*gl_Position.w; }'); // 重ね着: 外側の服ほど、奥行きだけを少し手前にして、下の服が突き抜けて見えないようにする
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float faceA=0.; vec4 fx=vec4(0.); vec3 c0=diffuseColor.rgb;
#ifdef K_HAIR
  float sn=vn(vec2(vPuv.x*9.,vPuv.y*1.5)), sn2=vn(vec2(vPuv.x*26.+3.,vPuv.y*2.)), sf=clamp(1.5-fwidth(vPuv.x)*60.,0.,1.), sn3=mix(.5,vn(vec2(vPuv.x*70.+9.,vPuv.y*2.5)),sf), sg=clamp(1.4-fwidth(vPuv.x)*150.,0.,1.), sn4=mix(.5,vn(vec2(vPuv.x*170.+5.,vPuv.y*3.)),sg);
  c0=mix(c0*mix(vec3(.66,.6,.74),vec3(1.),.35),c0,smoothstep(.0,.42,vPuv.y)); c0=mix(c0,uA,smoothstep(.45,1.,vPuv.y)*.75); c0*=.81+.13*sn+.07*sn2+.1*sn3+.1*sn4;
#else
  c0=fabric(c0,clothUv());
  c0=mix(c0,uA,aa(vZone.x)); c0=mix(c0,uB,aa(vZone.y));
#ifdef K_CLOTH
  { float wf=clamp(1.5-fwidth(vRest.y)*1500.,0.,1.)*clamp(1.5-fwidth(vRest.x+vRest.z)*1500.,0.,1.); if(wf>0.){ vec2 w=clothUv()*vec2(760.,900.); float r=fract(w.x)-.5, k=fract(w.y+abs(r)*.9)-.5; c0*=1.+wf*(.075*(smoothstep(.42,.12,abs(r))*smoothstep(.5,.1,abs(k))-.45)+.03*(vn(w*.21)-.5)); } } // 寄ったときだけ見える編み目
#endif
#ifdef K_SKIN
  { // 血色のむら・関節の赤み・へそ。遠目にはほとんど見えず、寄ると肌らしく見える強さ
    float fk=FACE_K;
#ifdef FACE
    fk=mix(1.,FACE_K,smoothstep(-.03,.02,vRest.y-uFaceRect.y-.012));
#endif
    float n1=vn3(vRest*24.), n2=vn3(vRest*95.+5.), n3=vn3(vRest*420.); float nf=clamp(1.3-fwidth(vRest.y)*900.,0.,1.);
    vec3 warm=c0*vec3(1.03,.88,.84); float ax=abs(vRest.x); vec2 q=vec2(ax,vRest.y)-uJoint.yz; float at=dot(q,vec2(.642788,-.766044)), au=abs(dot(q,vec2(.766044,.642788)));
    float knee=exp(-pow((vRest.y-uJoint.x)/.032,2.))*smoothstep(.0,.045,vRest.z); float el=step(au,.07)*exp(-pow((at-uJoint.w)/.026,2.))*smoothstep(.0,-.03,vRest.z+.012); float tip=step(au,.12)*smoothstep(.08,.33,at-uJoint.w);
    float amt=fk*(.5*smoothstep(.42,.66,n1)+.25*(n2-.5))+.5*knee+.5*el+.34*tip; c0=mix(c0,warm,clamp(amt,0.,.85)); c0*=1.+fk*(.05*(n1-.5)+.035*(n2-.5))+.05*(n3-.5)*nf;
    float nv=exp(-pow(vRest.x/.0032,2.)-pow((vRest.y-uNavel)/.0055,2.))*uBare*step(.02,vRest.z); c0*=1.-.5*nv*vec3(.7,1.,1.); float ab=exp(-pow(vRest.x/.007,2.))*smoothstep(uNavel,uNavel+.03,vRest.y)*smoothstep(uNavel+.12,uNavel+.05,vRest.y)*uBare*step(.02,vRest.z); c0*=1.-.055*ab;
  }
#endif
#endif
#ifdef FACE
  vec2 fuv=(vRest.xy-uFaceRect.xy)/uFaceRect.zw; if(vRest.z>.02&&fuv.x>0.&&fuv.x<1.&&fuv.y>0.&&fuv.y<1.){ fx=texture2D(uFace,fuv); vec2 ed=min(fuv,1.-fuv); float em=smoothstep(0.,.04,min(ed.x,ed.y))*smoothstep(.02,.03,vRest.z); faceA=em*smoothstep(.12,.5,distance(fx.rgb,c0)); c0=mix(c0,fx.rgb,em); }
#endif
  float ao=mix(1.,vZone.z,uAoAmt); vec3 hue=c0/max(max(c0.r,c0.g),max(c0.b,.02)); c0*=mix(uShade*mix(vec3(1.),hue,.55),vec3(1.),smoothstep(.05,.92,ao));
  diffuseColor.rgb=c0;`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n#ifdef METAL_A\n{ float ma=aa(vZone.x)*(1.-aa(vZone.y)); metalnessFactor=mix(metalnessFactor,uMetalA.x,ma); roughnessFactor=mix(roughnessFactor,uMetalA.y,ma); }\n#endif')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef K_SKIN
  { float hf=clamp(1.2-fwidth(vRest.y)*1100.,0.,1.); if(hf>0.){ float h=(vn3(vRest*520.)+.5*vn3(vRest*1100.))*.00016*hf*FACE_K; vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1); normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(h)*r1+dFdy(h)*r2)); } }
#endif
#ifdef K_HAIR
  { float h=(sn2*.5+sn3*.45*sf+sn4*.22*sg)*.0011; vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1); normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(h)*r1+dFdy(h)*r2)*faceDirection); } // 毛すじの細かい凹凸
#endif`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n#ifdef K_SKIN\nroughnessFactor=mix(.4,.6,vn3(vRest*60.));\n#endif')
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(/float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);\s*vec3 irradiance = dotNL \* directLight\.color;/, LIGHT(kind === 'skin')))
      .replace('#include <opaque_fragment>', `
  vec3 Vv=normalize(vViewPosition); float fr=pow(1.-saturate(dot(normal,Vv)),2.6); vec3 upV=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
  outgoingLight+=mix(diffuseColor.rgb,uRimColor,.55)*fr*uRim*(.55+.45*dot(normal,upV))*ao;
#ifdef K_HAIR
  { vec3 T=normalize(vStrand+normal*(.16*(sn-.5)+.1*(sn2-.5)+.12*(sn3-.5))); vec3 Lh=normalize(upV*1.15+Vv*.8+vec3(-.12,0.,0.)); vec3 H=normalize(Lh+Vv);
    float s1=dot(normalize(T-normal*.1),H), s2=dot(normalize(T+normal*.12),H);
    float k1=pow(max(0.,1.-s1*s1),70.), k2=pow(max(0.,1.-s2*s2),22.); float fc=smoothstep(.0,.5,dot(normal,Lh));
    outgoingLight+=(k1*.62*(.45+.55*sn)*mix(uA,vec3(1.),.72)+k2*.2*uA)*fc*ao; }
#endif
#ifdef FACE
  outgoingLight=mix(outgoingLight,fx.rgb*1.02,faceA*.5);
#endif
#include <opaque_fragment>`);
  };
  return m;
}
export function setPattern(m, id, c1, c2, scale) { const u = m.userData.u; u.uPid.value = PID[id] ?? 0; if (c1) u.uPat.value.set(c1); if (c2) u.uPat2.value.set(c2); if (scale) u.uPscale.value = scale; }
