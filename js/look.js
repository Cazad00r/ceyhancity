// Light and atmosphere. Three things live here:
// 1. small changes to the shaders of three.js that every material shares (haze towards the sun, moving cloud shadows,
//    glass reflections, darker corners near the ground, wind in the leaves, lit windows and headlights at night),
// 2. the sky dome and the times of day,
// 3. the picture after drawing: depth of field, glow, colour and soft corners.
// A material opts in with defines: GLASS (map alpha .5 is glass, .8 keeps its own colour on a tinted wall), GLOSS (amount), GROUNDED, WIND (metres), MACRO.
import * as T from '../vendor/three.module.min.js';
import { reborn } from './textures.js'; import { hook, TINY } from './pack.js';

const V = (x, y, z) => new T.Vector3(x, y, z), C = h => new T.Color(h);
export const U = {
  uTime: { value: 0 }, uSun: { value: V(-.55, .8, .5).normalize() }, uSunCol: { value: C('#fff0d2') }, uTop: { value: C('#3f8fd0') }, uMid: { value: C('#8cc0e2') }, uHor: { value: C('#d6e4ea') }, uGlow: { value: C('#fff1d0') }, uGround: { value: C('#8b8574') },
  uNight: { value: 0 }, uCloud: { value: .5 }, uPart: { value: 0 }, uEve: { value: 0 }, uHeadP: { value: V(0, 0, 0) }, uHeadD: { value: V(0, 0, -1) }, uHeadI: { value: 0 }, uBias: { value: 0 }, uRain: { value: 0 }, uWet: { value: 0 }, tNoise: { value: null },
  tField: { value: null }, uField: { value: new T.Vector4(0, 0, 1, 1) }, uHub: { value: V(0, 0, 0) }, uFocus: { value: new T.Vector4(3, 120, 520, 1) },   // field.js, and where the picture starts to blur
};
// every material sees the same values
T.Material.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, U, this.own); };

const S = T.ShaderChunk, DECL = `
uniform float uTime, uNight, uEve, uCloud, uPart, uHeadI, uBias, uRain, uWet; uniform vec3 uSun, uSunCol, uTop, uMid, uHor, uGlow, uGround, uHeadP, uHeadD, uHub; uniform vec4 uField, uFocus; uniform sampler2D tNoise, tField; vec4 gField;
vec3 grain(){ return 1.+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*vec3(.011,.011,.02); }   // hides the steps of the 32 bit picture
vec2 six(float s){ s*=s; s*=s*s; float t=s*s; t*=t; return vec2(s,t*t); }   // s to the 6th and to the 48th
vec3 skyAt(vec3 d){ float h=max(d.y,0.); vec3 c=mix(uHor,uMid,smoothstep(0.,.22,h)); c=mix(c,uTop,smoothstep(.12,.8,h)); vec2 s=six(max(dot(d,uSun),0.)); return c+uGlow*(s.x*.16+s.y*.3)*(1.-uNight); }
`;
S.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth; varying vec3 vRay;\n#ifdef LEAF\nvarying float vGive; uniform vec4 uFocus; uniform vec3 uHeadP, uHeadD;\n#endif\n#endif\n#ifdef LAYERS\nvarying vec2 vKind; const float LM[9]=float[9](1.15,.6,.3,.34,.72,0.,0.,.34,.4), LW[9]=float[9](0.,0.,.6,1.,0.,0.,0.,1.,2.);\n#endif\n#ifdef WIND\nuniform float uTime;\n#endif\n#ifdef DUSK\nuniform float uEve;\n#endif';
// a tree or a lamp between the eye and the vehicle gives way as a whole: a crown with a hole of dots in it, or half a trunk, looks worse than none
S.fog_vertex = `#if defined(USE_FOG) && defined(LEAF)
vGive=0.;
#ifdef GIVE
if(uFocus.w>0.){ vec2 k=(GIVE)[int(grp+.5)%KINDS]*length(herdM[0].xyz), o=herdM[3].xz-cameraPosition.xz, l=uHeadP.xz-uHeadD.xz*3.5-cameraPosition.xz; float t=clamp(dot(o,l)/dot(l,l),0.,.8); vGive=(1.-smoothstep(0.,.2,length(o-l*t)-k.x-.9))*step(mix(cameraPosition.y,uHeadP.y,t),herdM[3].y+k.y+.4); if(vGive>=1.) gl_Position=vec4(2.,2.,2.,1.); }
#endif
#endif
` + '#ifdef USE_FOG\nvFogDepth=-mvPosition.z; vRay=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif\n#ifdef LAYERS\n{ int la=int(vColor.a*255.+.5); vKind=vec2(LM[la],LW[la]); if(la==3) vKind.y+=.45*max(0.,1.-length(normal)); }   // a puddle at the kerb is a piece of road with shorter normals (city.js, puddles); above 1.5 it would be a stream\n#endif\n#ifdef DUSK\nif(uEve<.3) gl_Position=vec4(2.,2.,2.,1.);   // only there in the evening\n#endif\n#ifdef FLOOR\ngl_Position.z=gl_Position.w*.999999;\n#endif';   // FLOOR: painted ground, behind everything solid
S.normal_fragment_begin = S.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', '#ifdef LEAF\nfloat faceDirection = 1.0;\n#else\nfloat faceDirection = gl_FrontFacing ? 1.0 : - 1.0;\n#endif');
S.normal_fragment_begin = S.normal_fragment_begin.replace('vec3 normal = normalize( vNormal );', 'vec3 normal = normalize( vNormal + vec3(0.,0.,1e-6) );');   // never of length 0
S.begin_vertex += `
#ifdef WIND
{ float ph=0.; 
#if defined(USE_INSTANCING)
ph=instanceMatrix[3].x*.37+instanceMatrix[3].z*.23;
#elif defined(HERD)
ph=herdM[3].x*.37+herdM[3].z*.23;
#endif
float w=(.25+smoothstep(.8,6.,transformed.y))*float(WIND)*step(.01,uv.x+uv.y); transformed.x+=(sin(uTime*1.3+ph)*.6+sin(uTime*3.1+ph*2.+position.y*1.7+position.z)*.28)*w; transformed.z+=(cos(uTime*1.1+ph)*.45+sin(uTime*3.7+ph+position.x*1.9)*.25)*w; transformed.y+=sin(uTime*2.7+ph+position.x*2.1+position.z*1.3)*.1*w; }
#endif`;
S.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; varying float vFogDepth; varying vec3 vRay;\n#ifdef LEAF\nvarying float vGive;\n#endif\n#ifdef FOG_EXP2\nuniform float fogDensity;\n#else\nuniform float fogNear, fogFar;\n#endif\n' + DECL + '\n#endif\nfloat gGlass=0., gOwn=0.;';
S.map_pars_fragment = `#ifdef USE_MAP
#ifdef LAYERS
uniform highp sampler2DArray map; varying vec2 vKind;
#define gMac vKind.x
#define gWet vKind.y
#else
uniform sampler2D map;
#endif
#endif`;
S.map_fragment = `#ifdef USE_MAP
#if defined(LAYERS)
int la=int(vColor.a*255.+.5); vec4 sampledDiffuseColor = texture( map, vec3(vMapUv,float(la)), uBias ); if(la==8) sampledDiffuseColor=vec4(1.);
#elif defined(USE_FOG)
vec4 sampledDiffuseColor = texture2D( map, vMapUv, uBias );
#else
vec4 sampledDiffuseColor = texture2D( map, vMapUv );
#endif
#ifdef GLASS
gGlass = 1.-smoothstep(.52,.72,sampledDiffuseColor.a); gOwn = 1.-smoothstep(.82,.94,sampledDiffuseColor.a); sampledDiffuseColor.a = 1.;
#if defined(SHOP) && defined(USE_FOG)
// the room stands half a metre behind the glass: what is seen of it moves with the eye. 8 x 4 pictures, the window from .06 to .66 of one, the door from .715 to .92
if(gGlass>.3){ vec3 rv=normalize(vRay), nv=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz); vec2 cl=vec2(8.,4.), c0=floor(vMapUv*cl), lc=vMapUv*cl-c0; float pr=max(-dot(rv,nv),.35); vec2 sh=vec2(dot(rv,vec3(nv.z,0.,-nv.x)),rv.y)/pr*vec2(.055,.05); vec2 lo=lc.x<.69?vec2(.06,.10):vec2(.718,.13), hi=lc.x<.69?vec2(.66,.70):vec2(.918,.69); if(lc.y<.72) sampledDiffuseColor.rgb=texture2DGradEXT(map,(c0+clamp(lc+clamp(sh,-.09,.09),lo,hi))/cl,dFdx(vMapUv),dFdy(vMapUv)).rgb*mix(vec3(.80,.76,.71),vec3(.95),uNight); }
#endif
#endif
diffuseColor *= sampledDiffuseColor;
#endif
#if defined(MACRO) && defined(USE_FOG)
{ vec3 w0=cameraPosition+vRay; gField=texture2D(tField,(w0.xz-uField.xy)*uField.zw); float ma=(gField.a-.5)*float(MACRO); diffuseColor.rgb*=vec3(1.+ma*1.3,1.+ma*.85,1.+ma*1.1); }   // damp hollows are darker and greener
#endif`;
// the light that stands still (field.js): less sky and a little warm light from the walls between the houses, and the shadows of houses beyond the shadow picture
S.aomap_fragment = `#if defined(USE_FOG) && (defined(MACRO) || defined(FIELD))
{ vec3 w1=cameraPosition+vRay;
#ifdef FIELD
vec3 n1=(vec4(normal,0.)*viewMatrix).xyz; gField=texture2D(tField,(w1.xz+n1.xz*1.9-uField.xy)*uField.zw); float op=mix(min(1.,gField.r*1.5),1.,smoothstep(-1.,15.,w1.y));
float age=(gField.a-.5)*(1.-gGlass); reflectedLight.indirectDiffuse*=1.+age*.55; reflectedLight.directDiffuse*=1.+age*.55; reflectedLight.directDiffuse*=mix(vec3(.84,.79,.72),vec3(1.),smoothstep(-.1,1.5+age*3.,w1.y));   // sun and rain bleach one wall more than the other, mud splashes up its foot
#else
float op=gField.r;
#endif
reflectedLight.indirectDiffuse*=mix(vec3(.27,.27,.29)+uSunCol*vec3(.24,.2,.15)*(1.-uNight),vec3(1.),op);
reflectedLight.directDiffuse*=1.-smoothstep(66.,76.,distance(w1.xz,uHub.xz))*smoothstep(-.9,.9,gField.b*40.-1.1-w1.y);
}
#endif
` + S.aomap_fragment;
// colours of the packed city are kept as square roots
S.color_vertex = S.color_vertex.replace('vColor *= color;', 'vColor *= color;\n#ifdef PACKED\nvColor.rgb*=vColor.rgb*float(PACKED);\n#endif');
// frames, curtains and air conditioners keep their own colour on a painted wall
S.color_fragment = '#ifdef GLASS\ndiffuseColor.rgb*=mix(vColor.rgb,vec3(1.),gOwn);\n#else\n' + S.color_fragment + '\n#endif';
S.opaque_fragment = `#ifdef USE_FOG
{ vec3 wp=cameraPosition+vRay, rd=normalize(vRay);
#ifdef GROUNDED
outgoingLight*=mix(.62,1.,smoothstep(-.2,3.6,wp.y))*mix(.94,1.05,smoothstep(2.,24.,wp.y));
#endif
#ifdef LEAF
// a leaf picture seen from its edge is only a row of dark dots: leave it out. At night the town's glow keeps the crowns from being black holes
if(abs(dot(normalize(cross(dFdx(vRay),dFdy(vRay))),rd))<.09) discard;
if(vGive>0.&&vGive>fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))) discard;   // giving way, see fog_vertex
outgoingLight+=diffuseColor.rgb*(uSunCol*vec3(1.05,1.08,.5)*pow(max(dot(rd,uSun),0.),2.)*.55*(1.-uNight)+vec3(.1,.085,.07)*uNight);
#endif
#ifndef BARE
{ float cl=texture2D(tNoise,wp.xz*.0026+uTime*vec2(.0115,.0048)).r; outgoingLight*=1.-vec3(1.,.92,.78)*((uCloud*.3+uPart*(.36-.24*uNight))*(1.-uRain)*smoothstep(.52-.07*uPart,.64-.12*uPart,cl)); }   // the shadows of the clouds wander over the town, larger and deeper when it is partly cloudy (uPart)
#endif
#ifdef WETS
// a wet road is darker and mirrors the sky, most of all in the puddles and far away
if(float(WETS)>1.5){ vec2 q=wp.xz+uTime*vec2(.25,.1), wv=texture2D(tNoise,q*.11).gb+texture2D(tNoise,q.yx*.37-uTime*.03).gb-1.; vec3 nn=normalize(vec3(wv.x*.16,1.,wv.y*.16)), rf=reflect(rd,nn); rf.y=abs(rf.y); float fr=.06+.94*pow(1.-clamp(dot(-rd,nn),0.,1.),3.); outgoingLight=mix(outgoingLight,skyAt(rf)*vec3(.62,.82,.66),fr*.62); outgoingLight+=uSunCol*pow(max(dot(rf,uSun),0.),220.)*(1.-uNight)*2.; }   // water of streams and canals
else if(uWet>0.&&float(WETS)>0.){ float sm=texture2D(tNoise,wp.zx*.21).g, pk=max(0.,gWet-1.)*2.2, ke=pk>0.?smoothstep(.3,.42,pk+(sm-.5)*.5)*smoothstep(.0,.3,uWet):0., pu=max(ke,smoothstep(.5,.6,texture2D(tNoise,wp.xz*.043).r*.7+sm*.3)), wt=max(uWet,ke), rn=uRain*smoothstep(40.,8.,vFogDepth); vec2 rp=(texture2D(tNoise,wp.xz*.9+uTime*vec2(.31,.17)).gb+texture2D(tNoise,wp.zx*1.3-uTime*vec2(.23,.29)).gb-1.)*rn*.16; vec3 rf=normalize(reflect(rd,normalize(vec3(rp.x,1.,rp.y)))); float fr=pow(1.-clamp(-rd.y,0.,1.),4.), m=wt*min(1.,float(WETS))*(.1+.34*ke+.8*fr)*(.22+.78*pu); outgoingLight*=1.-wt*(.24+.16*pu); outgoingLight=mix(outgoingLight,skyAt(rf),m); }
#endif
#if defined(GLASS) || defined(GLOSS)
#ifdef GLASS
if(gGlass>.004)   // most of a wall is plaster: nothing below is worked out for it
#endif
{ vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 rf=reflect(rd,nw); float fr=pow(1.-clamp(dot(-rd,nw),0.,1.),4.);
vec3 sk=mix(uGround*(1.-uNight*.9),skyAt(normalize(rf+vec3(0.,.04,0.))),smoothstep(-.12,.1,rf.y)); float sp=pow(max(dot(rf,uSun),0.),180.)*(1.-uNight);
#ifdef GLASS

#ifndef CELL
#define CELL vec2(2.,1.)
#endif
vec2 cell=floor(vMapUv*CELL); float hs=fract(sin(dot(cell,vec2(12.98,78.23))+dot(floor((diffuse+vColor.rgb)*24.+.37),vec3(.917,.473,.631)))*43758.5);
float pn=textureLod(tNoise,rf.xz*.35+cell*.37,0.).g; outgoingLight=mix(outgoingLight,sk*(.72+.5*pn),gGlass*float(GLASS)*(.34+.5*fr)); outgoingLight+=uGlow*sp*gGlass*float(GLASS)*1.5;
#ifdef SHOP
outgoingLight+=diffuseColor.rgb*vec3(1.,.84,.6)*gGlass*uNight*1.15;
#else
// one window after the other: each has its own hour to light up and to go dark again. Behind the curtain somebody walks past now and then, a lamp hangs in the middle of the room
float on=step(fract(uTime/(230.+320.*fract(hs*31.))+hs*7.),uEve*(.24+.42*fract(hs*53.)))*gGlass, kd=fract(hs*17.), tv=step(.86,kd); vec3 lc=mix(mix(vec3(1.,.56,.2),vec3(1.,.82,.55),fract(hs*7.)),mix(vec3(.8,.92,1.),vec3(1.,.5,.42),step(.72,kd)),step(.6,kd)); lc=mix(lc,vec3(.34,.52,1.)*(.75+.25*sin(uTime*7.+hs*90.)*sin(uTime*2.3+hs*40.)),tv);   // warm lamps, white ones, a red curtain, a television
if(on>0.){ vec2 lw=fract(vMapUv*CELL)*vec2(3.3,3.1), pa=lw-vec2(1.55+.75*sin(uTime*(.11+.17*kd)+hs*60.),0.); lc*=(.4+.7*fract(hs*13.))*(.78+(1.-tv)*.8*exp(-dot(lw-vec2(1.5,2.3),lw-vec2(1.5,2.3))*2.2)); if(fract(hs*41.)<.34) lc*=1.-.8*max(smoothstep(.16,.12,length((pa-vec2(0.,1.62))*vec2(1.,.82))),smoothstep(.27,.23,abs(pa.x)+.16*smoothstep(1.2,1.46,pa.y))*smoothstep(1.47,1.42,pa.y)); outgoingLight=mix(outgoingLight,lc,on*mix(.72,.9,uNight)); }
#endif
#else
outgoingLight=mix(outgoingLight,sk*.8,min(.92,float(GLOSS)*(.14+.7*fr))); outgoingLight+=uGlow*sp*min(1.4,float(GLOSS))*2.;
#endif
}
#endif
#ifndef BARE
if(uHeadI>0.){ vec3 hv=wp-uHeadP; float hd=length(hv); hv/=hd; float cn=smoothstep(.5,1.,dot(hv,uHeadD)); cn*=cn*(1.6-.6*cn);
#ifdef LEAF
cn*=.42;
#endif
outgoingLight+=diffuseColor.rgb*vec3(1.,.93,.78)*cn*uHeadI*26./(18.+hd*hd*.1)*smoothstep(.2,5.,hd); }
#endif
}
#endif
` + S.opaque_fragment;
// Shadow edges: four looks at the shadow picture, each already mixed from four by the chip, weighted as a smooth curve (cubic B-spline). No turning dot pattern,
// and cheaper than the five turned looks of three.js. A surface that leans away from the sun gets more distance to its own shadow.
S.shadowmap_pars_fragment = S.shadowmap_pars_fragment.replace(/vec2 texelSize = vec2\( 1\.0 \) \/ shadowMapSize;[\s\S]*?\) \* 0\.2;/, `
#ifdef LEAF
				shadow=texture(shadowMap,shadowCoord.xyz);   // among leaves nobody sees a soft edge: one look, for the one thing the chip cannot hide behind another
#else
				vec2 q=shadowCoord.xy*shadowMapSize-.5, m=floor(q), f=q-m, e=1.-f, w0=e*e*e/6., w1=(4.-3.*f*f*(2.-f))/6., w3=f*f*f/6., w2=1.-w0-w1-w3, g0=w0+w1, g1=w2+w3, a=(m-.5+w1/g0)/shadowMapSize, b=(m+1.5+w3/g1)/shadowMapSize;
				float z=shadowCoord.z; shadow=(texture(shadowMap,vec3(a,z))*g0.x+texture(shadowMap,vec3(b.x,a.y,z))*g1.x)*g0.y+(texture(shadowMap,vec3(a.x,b.y,z))*g0.x+texture(shadowMap,vec3(b,z))*g1.x)*g1.y;
#endif
`);
S.lights_fragment_begin = S.lights_fragment_begin.replaceAll('( directLight.visible && receiveShadow )', '( receiveShadow && dot(geometryNormal,directLight.direction) > 0. )');   // what is turned away from the sun needs no look at the shadow picture
S.lights_fragment_begin = S.lights_fragment_begin.replaceAll('directionalLightShadow.shadowBias', 'directionalLightShadow.shadowBias-min(sqrt(max(1.-pow(dot(geometryNormal,directLight.direction),2.),0.))/max(dot(geometryNormal,directLight.direction),.05),5.)*.8/directionalLightShadow.shadowMapSize.x');S.lights_fragment_begin = S.lights_fragment_begin.replace('directionalLightShadow = directionalLightShadows[ i ];', 'directionalLightShadow = directionalLightShadows[ i ]; directLight.color *= smoothstep(0.,.2,dot(geometryNormal,directLight.direction));');   // light that only grazes a wall fades out, it showed as stripes
// haze: pale far away, warm in the direction of the sun
S.fog_fragment = `#ifdef USE_FOG
#ifdef FOG_EXP2
float fogFactor=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
#else
float fogFactor=smoothstep(fogNear,fogFar,vFogDepth); fogFactor=max(fogFactor,(1.-exp(-vFogDepth*.0005))*.72);
#endif
{ vec3 d=normalize(vRay); vec3 fc=mix(uHor,uMid,.12); vec2 s=six(max(dot(d,uSun),0.)); fc+=uGlow*(s.x*.16+s.y*.2)*(1.-uNight); gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,fogFactor)*grain(); }
#ifdef OPAQUE
gl_FragColor.a=min(1.-smoothstep(uFocus.y,uFocus.z,vFogDepth),smoothstep(uFocus.x*.35,uFocus.x,vFogDepth));   // how sharp this dot stays: no picture of distances is needed for the blur
#endif
#endif`;

// dark soft patches that multiply what lies under them. Flat things have one side to the eye: three.js would otherwise draw them twice, back and front, and look its shaders up again each time
export const SOFT = new T.MeshBasicMaterial({ forceSinglePass: true, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, side: T.DoubleSide });
let disc; export function blob() {
  if (!disc) { const p = [0, 0, 0], c = [.42, .42, .42], i = [], N = 18; for (const [r, k] of [[.55, .6], [1, 1]]) for (let j = 0; j < N; j++) { const a = j / N * 6.2832; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); c.push(k, k, k); } for (let j = 0; j < N; j++) { const q = 1 + j, r = 1 + (j + 1) % N; i.push(0, r, q, q, r, q + N, r, r + N, q + N); } disc = new T.BufferGeometry(); disc.setAttribute('position', new T.Float32BufferAttribute(p, 3)); disc.setAttribute('color', new T.Float32BufferAttribute(c, 3)); disc.setIndex(i); disc.computeBoundingSphere(); }
  return disc;
}

// light of street lamps and cars: round patches that brighten what is painted under them, and the bright lamp itself. Only there at night.
export const POOL = new T.MeshBasicMaterial({ forceSinglePass: true, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.OneFactor, side: T.DoubleSide }), BULB = new T.MeshBasicMaterial({ forceSinglePass: true, color: '#fff', fog: false, vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
let ring; export function pool() {
  if (!ring) { const p = [0, 0, 0], c = [1, .72, .38], i = [], N = 20; for (const [r, k] of [[.3, .62], [.6, .24], [1, 0]]) for (let j = 0; j < N; j++) { const a = j / N * 6.2832; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); c.push(k, k * .72, k * .38); } for (let j = 0; j < N; j++) { const q = 1 + j, r = 1 + (j + 1) % N; i.push(0, r, q); for (const o of [0, N]) i.push(q + o, r + o, q + o + N, r + o, r + o + N, q + o + N); } ring = new T.BufferGeometry(); ring.setAttribute('position', new T.Float32BufferAttribute(p, 3)); ring.setAttribute('color', new T.Float32BufferAttribute(c, 3)); ring.setIndex(i); ring.computeBoundingSphere(); }
  return ring;
}
POOL.twins = []; BULB.twins = [];   // herd.js draws with copies of them

// tiling noise: r soft clouds, g finer detail
function noise(n = 256) {
  const px = new Uint8Array(n * n * 4), lat = [4, 8, 16, 32, 64].map((f, k) => { let s = 11 + k * 97; return Float32Array.from({ length: f * f }, () => (s = s * 16807 % 2147483647) / 2147483647); });
  const at = (k, f, x, y) => { const g = lat[k], X = x * f, Y = y * f, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (p, r) => g[(r % f) * f + p % f]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, o = (y * n + x) * 4, a = at(0, 4, u, v) * .5 + at(1, 8, u, v) * .27 + at(2, 16, u, v) * .15 + at(3, 32, u, v) * .08, b = at(2, 16, u, v) * .45 + at(3, 32, u, v) * .3 + at(4, 64, u, v) * .25; px[o] = a * 255; px[o + 1] = b * 255; px[o + 2] = at(4, 64, u, v) * 255; px[o + 3] = 255; }
  const t = new T.DataTexture(px, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// sun height and direction (compass), then colours; the night is moonlight
const TIMES = {
  gunduz: { alt: 44, az: 236, sun: '#ffe2b2', si: 4.45, sky: '#93c2f4', soil: '#bd9f70', hi: 1.5, top: '#0f62bd', mid: '#58a9e6', hor: '#e2edee', glow: '#ffecbc', ground: '#9c907a', night: 0, cloud: .55, exp: 1.4 },
  aksam: { alt: 12, az: 262, sun: '#ffb470', si: 4.5, sky: '#b3c2da', soil: '#bd9f7c', hi: 1.52, top: '#2565c4', mid: '#b4cbdc', hor: '#ffb768', glow: '#ff9d3e', ground: '#8f7a63', night: 0, eve: .55, cloud: .45, exp: 1.38 },
  gece: { alt: 42, az: 150, sun: '#9db8ff', si: .95, sky: '#7486b4', soil: '#5a565c', hi: 1.5, top: '#060d22', mid: '#111f40', hor: '#2c3a5c', glow: '#9fb4e8', ground: '#20242e', night: 1, eve: 1, cloud: .2, exp: 1.7 },
};

// pictures of signs, screens and dashboards that were painted again since the last frame
const PAINT = new Set(), NEW = Object.getOwnPropertyDescriptor(T.Texture.prototype, 'needsUpdate').set; Object.defineProperty(T.CanvasTexture.prototype, 'needsUpdate', { set(v) { NEW.call(this, v); if (v) PAINT.add(this); } });
const WALLS = 3, HERDS = 6;   // in how many frames the standing shadows are drawn again
const SIDE = 78;   // half the width of the square with shadows, metres
const GREY = new T.Color(), quadGeo = new T.BufferGeometry(); quadGeo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const pass = (frag, uniforms, defines = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms, defines, vertexShader: 'in vec3 position; out vec2 uv; void main(){ uv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; precision highp sampler2D; in vec2 uv; out vec4 o;\n' + frag });
// Can this chip draw into 32 bit floating point pixels (11, 11 and 10 bits)? They are half the size of the usual ones, and moving pixels is what heats a phone.
function thin(r) {
  const g = r.getContext(); if (!r.extensions.has('EXT_color_buffer_float')) return false; const f = g.createFramebuffer(), b = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, b); g.renderbufferStorageMultisample(g.RENDERBUFFER, 4, g.R11F_G11F_B10F, 16, 16); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, b);
  const ok = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE; g.bindFramebuffer(g.FRAMEBUFFER, null); g.bindRenderbuffer(g.RENDERBUFFER, null); g.deleteFramebuffer(f); g.deleteRenderbuffer(b); g.getError(); r.resetState(); return ok;
}

export class Look {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene; hook(renderer); this.sets = scene.userData.sets ||= []; U.tNoise.value = noise(); U.tField.value = new T.DataTexture(new Uint8Array([255, 0, 0, 128]), 1, 1); U.tField.value.needsUpdate = true; this.time = 'gunduz'; this.t = 0; this.cur = null; this.stale = true;
    this.sun = new T.DirectionalLight('#fff', 3); this.hemi = new T.HemisphereLight('#fff', '#888', 1.5); scene.add(this.sun, this.sun.target, this.hemi); this.sun.layers.enable(4); this.hemi.layers.enable(4);   // the same lights in every picture, or three.js looks up all its shaders again each time
    // the shadow picture sees layer 1 as well (simple stand-ins that only throw shadows), never the layers of a view
    const only = new T.Camera(); only.layers.enable(1);
    // What stands still (layer 5: houses, 6: trees and parked cars) is drawn into a shadow picture of its own, only when the middle has moved some metres.
    // The new one is made beside the old one a little every frame (WALLS and HERDS, this.phase counts them), so that no single frame has to do it all:
    // in two frames the second took half as long again as any other, every 8 metres of the road, and that was seen as a stutter (tools/road.mjs).
    // Every frame that picture is laid down first and only what moves is drawn over it.
    const town = this.town = new T.Camera(), walls = new T.Camera(), herds = new T.Camera(); town.layers.set(5); town.layers.enable(6); walls.layers.set(5); herds.layers.set(6); this.copy = new T.Mesh(quadGeo, new T.MeshBasicMaterial({ side: T.DoubleSide })); this.copy.frustumCulled = false; this.copy.castShadow = true; this.copy.layers.set(1);
    const cm = this.copy.customDepthMaterial = new T.RawShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, depthFunc: T.AlwaysDepth, colorWrite: false, uniforms: { tHold: { value: null } }, vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; uniform highp sampler2D tHold; out vec4 o; void main(){ gl_FragDepth=texelFetch(tHold,ivec2(gl_FragCoord.xy),0).r; o=vec4(1.); }' }); scene.add(this.copy); scene.children.unshift(scene.children.pop());   // first of all
    // Tell the chip what it may forget: the four samples of every pixel once they are mixed, and the unused colours of the shadow
    // picture. three.js does this on one headset only; a phone otherwise writes some 100 MB a frame to memory for nothing.
    const gl = renderer.getContext(), blit = gl.blitFramebuffer.bind(gl); this.drop = true;
    gl.blitFramebuffer = (...a) => { blit(...a); if (this.drop && a[8] & gl.COLOR_BUFFER_BIT && this.inside) gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_STENCIL_ATTACHMENT]); };
    // three.js makes a new one after the chip was taken away and given back
    const wrap = () => { const sm = renderer.shadowMap, draw = sm.render; sm.render = (l, sc) => { if (!sm.enabled || !sm.autoUpdate && !sm.needsUpdate || !l.length) return; const s = this.sun.shadow, m = s.map, was = renderer.getRenderTarget(), once = (to, who) => { s.map = to; draw.call(sm, l, sc, who); if (this.drop) { renderer.setRenderTarget(to); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]); } };
      if (this.stale) { this.stale = false; this.phase = 0; this.copy.visible = false; once(this.hold, town); this.copy.visible = true; s.map = m; }
      else if (this.phase) {
        const at = this.place(); this.place(this.goal); this.copy.visible = false; const clear = renderer.clear; if (this.phase > 1) renderer.clear = () => { }; try { once(this.next, this.phase <= WALLS ? walls : herds); } finally { renderer.clear = clear; } if (this.phase < WALLS + HERDS) { this.place(at); this.phase++; } else { [this.hold, this.next] = [this.next, this.hold]; this.phase = 0; } this.copy.visible = true; s.map = m;
      } cm.uniforms.tHold.value = this.hold.depthTexture; once(m, only); renderer.setRenderTarget(was); }; }; wrap(); renderer.domElement.addEventListener('webglcontextrestored', () => { wrap(); reborn(); this.stale = true; });
    const s = this.sun.shadow; s.camera.near = 10; s.camera.far = 420; for (const [k, v] of [['left', -SIDE], ['right', SIDE], ['top', SIDE], ['bottom', -SIDE]]) s.camera[k] = v; s.bias = -.0005; s.normalBias = .1; s.radius = 2.4;
    this.dome = new T.Mesh(new T.SphereGeometry(4000, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, stencilWrite: true, stencilFunc: T.NotEqualStencilFunc, stencilRef: 1, uniforms: { ...U }, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.999999; }',
      fragmentShader: 'varying vec3 vD;\n' + DECL + `
void main(){ vec3 d=normalize(vD); vec3 c=skyAt(d); float s=dot(d,uSun);
 if(uNight>0.){ vec2 q=d.xz/(1.2+d.y)*42.; vec2 id=floor(q); float h=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5); vec2 pp=fract(q)-.5-(vec2(fract(h*17.),fract(h*53.))-.5)*.7; c+=uNight*step(.86,h)*smoothstep(.09,.0,length(pp))*(.5+.5*sin(uTime*2.+h*90.))*smoothstep(0.,.25,d.y)*1.1; }
 // disc of the sun or the moon with a soft edge, a bright ring of light close to it and a wide faint one
 float o1=1.-s; c+=(1.-uRain)*(mix(uSunCol*7.,vec3(1.5,1.6,1.8),uNight)*smoothstep(mix(.99952,.9996,uNight),mix(.99993,.99974,uNight),s)+mix(uSunCol*(1.5*exp2(-o1*1700.)+.34*exp2(-o1*170.)),vec3(.2,.24,.34)*exp2(-o1*900.),uNight));
 // the Taurus mountains stand in the north
 float az=atan(d.x,-d.z), e=clamp((1.75-abs(az+.1))*1.3,0.,1.); float r1=e*(.072+.021*sin(az*9.+1.)+.013*sin(az*23.)+.007*sin(az*57.)+.003*sin(az*131.)), r2=e*(.041+.014*sin(az*13.+4.)+.009*sin(az*31.+2.)+.004*sin(az*83.)); vec3 m=mix(uHor,uMid*.72,.8); float sn=smoothstep(.066,.088,r1)*smoothstep(r1-.016,r1-.002,d.y)*(1.-uNight)*.5; c=mix(c,mix(mix(uHor,m,.62),uSunCol*.98,sn),smoothstep(r1+.0016,r1-.0016,d.y)*step(0.,d.y)*.92); c=mix(c,mix(uHor,m*.9,.8),smoothstep(r2+.0016,r2-.0016,d.y)*step(0.,d.y)*.9);
 // two layers of round summer clouds, lit from the sun's side
 if(d.y>.015){ vec2 p=d.xz/(d.y+.3)*1.25; vec2 w=uTime*vec2(.0016,.0007); vec2 l=normalize(uSun.xz+1e-4)*.035; vec2 q0=p*.12+w, q1=q0+l*.5; float a1=texture2D(tNoise,q0).r*.5+texture2D(tNoise,q0*2.3+.31).r*.3, a=a1+texture2D(tNoise,q0*5.1).r*.13+texture2D(tNoise,q0*9.).g*.07;  float k=smoothstep(.475-uRain*.28-uPart*.045,.56-uRain*.15-uPart*.035,a)*smoothstep(.02,.12,d.y); vec3 lit=mix(mix(uSunCol,vec3(1.),.6)*1.08+uGlow*pow(max(s,0.),5.)*.5,vec3(.045,.06,.11),uNight); lit=mix(lit,mix(uMid,uHor,.7),uRain*.85*(1.-uNight));
 if(k>0.){ float b=textureLod(tNoise,q1,0.).r*.5+textureLod(tNoise,q1*2.3+.31,0.).r*.3, ab=(a1-b)*1.15, li=clamp(ab*7.+.62,0.,1.); vec3 sh=mix(mix(uMid,uHor,.55)*.9,vec3(.02,.03,.06),uNight); sh=mix(sh,uMid*.82,uRain*(1.-uNight)); c=mix(c,mix(sh,lit,li),k*.93); }
  vec2 q2=p*vec2(.03,.055)+w*.5+.4; float h=smoothstep(.52,.78,texture2D(tNoise,q2).r*.6+texture2D(tNoise,q2*2.3+.31).r*.4); c=mix(c,mix(uHor,lit,.5),h*.3*smoothstep(.05,.3,d.y)); }
 gl_FragColor=vec4(c*grain(),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` }));
    this.dome.renderOrder = .9;   // last of all that is not seen through: it fills only what is still free
    this.dome.frustumCulled = false; scene.add(this.dome);
    // after drawing
    this.cam2 = new T.Camera(); this.sc2 = new T.Scene(); this.q = new T.Mesh(quadGeo, null); this.q.frustumCulled = false; this.sc2.add(this.q); const t = () => ({ value: null }), px = () => ({ value: new T.Vector2() });
    this.pDown = pass('uniform sampler2D tMap; uniform vec2 uPx; void main(){ vec4 s=vec4(0.); for(int i=0;i<4;i++){ vec2 p=uv+(vec2(i&1,i>>1)-.5)*2.*uPx; vec4 m=texture(tMap,p); vec3 c=clamp(m.rgb,0.,12.); float w=.02+clamp(1.-m.a,0.,1.); s+=vec4(c*w,w); } o=s*.25; }', { tMap: t(), uPx: px() });
    this.pBlur = pass('uniform sampler2D tMap; uniform vec2 uPx; void main(){ vec4 s=texture(tMap,uv)*.2042; s+=(texture(tMap,uv+uPx*1.407)+texture(tMap,uv-uPx*1.407))*.304; s+=(texture(tMap,uv+uPx*3.294)+texture(tMap,uv-uPx*3.294))*.0939; o=s; }', { tMap: t(), uPx: px() });
    this.pSoft = pass('uniform sampler2D tMap; uniform vec2 uPx; void main(){ vec4 s=texture(tMap,uv)*.25; for(int i=0;i<4;i++){ vec2 d=(vec2(i&1,i>>1)-.5)*2.; s+=texture(tMap,uv+d*uPx)*.0625+texture(tMap,uv+(i<2?vec2(d.x,0.):vec2(0.,d.x))*uPx)*.125; } o=s; }', { tMap: t(), uPx: px() });   // far things out of focus: one pass, nine looks
    this.pBright = pass('uniform sampler2D tMap; uniform vec2 uPx; uniform float uCut; void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec4 c=texture(tMap,uv+(vec2(i&1,i>>1)-.5)*2.*uPx); vec3 k=c.rgb/max(c.a,1e-3); float l=max(k.r,max(k.g,k.b)); s+=k*smoothstep(uCut,uCut*2.2,l); } o=vec4(min(s*.25,vec3(6.)),1.); }', { tMap: t(), uPx: px(), uCut: { value: 1.05 } });
    // the inner picture may have fewer pixels than the screen: a smooth curve through 16 of them (Catmull-Rom) and careful sharpening, both from the same five looks
    this.pOut = pass(`uniform sampler2D tMap, tBlur, tGlow; uniform vec2 uSize; uniform float uExp, uBloom, uDof, uNight, uVig, uSharp, uFull; uniform vec3 uWarm;
vec3 tone(vec3 c){ c*=uExp; float a=.22,b=.30,cc=.10,d=.20,e=.01,f=.30; c*=1.9; vec3 x=((c*(a*c+cc*b)+d*e)/(c*(a*c+b)+d*f))-e/f; float w=7.; float ww=((w*(a*w+cc*b)+d*e)/(w*(a*w+b)+d*f))-e/f; return x/ww; }
float far; vec3 px(vec2 p){ vec4 t=texture(tMap,p); far=t.a; vec3 c=min(max(t.rgb,0.),vec3(200.)); return c/(1.+max(c.r,max(c.g,c.b))); }
vec3 sharp(){ vec2 s=1./uSize, q=uv*uSize, m=floor(q-.5)+.5, f=uFull>.5?vec2(0.):q-m; vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w=w1+w2, p=uFull>.5?uv:(m+w2/w)*s, p0=uFull>.5?uv-s:(m-1.)*s, p3=uFull>.5?uv+s:(m+2.)*s;
 vec3 c=px(p); float here=far; vec3 a=px(vec2(p0.x,p.y)), b=px(vec2(p3.x,p.y)), d=px(vec2(p.x,p0.y)), e=px(vec2(p.x,p3.y)), mn=min(c,min(min(a,b),min(d,e))), mx=max(c,max(max(a,b),max(d,e))); vec3 k=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-3),0.,1.))*uSharp;
 float wc=w.x*w.y; c=c*wc+a*w0.x*w.y+b*w3.x*w.y+d*w.x*w0.y+e*w.x*w3.y; c/=wc+(w0.x+w3.x)*w.y+w.x*(w0.y+w3.y);
 c=clamp(c+(c*4.-a-b-d-e)*k/(1.+4.*k),mn*.9,min(mx*1.05,vec3(.992))); far=here; return c/(1.-max(c.r,max(c.g,c.b))); }
void main(){ vec3 c=sharp();
 if(uDof>0.){ float k=clamp(1.-far,0.,1.)*uDof; if(k>.003){ vec4 b=texture(tBlur,uv); vec3 bc=b.rgb/max(b.a,1e-3); c=mix(c,bc,smoothstep(0.,.55,k)*min(1.,uDof+.25)); } }
 if(uBloom>0.) c+=texture(tGlow,uv).rgb*uBloom; vec2 q=uv-.5; c*=1.-uVig*smoothstep(.25,1.05,dot(q,q)*2.6);
 c=tone(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.2); c=mix(c*vec3(.975,.99,1.03),c*uWarm,smoothstep(.1,.7,l)); c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),.22);
 c=mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); float n=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); o=vec4(c+(n-.5)/255.,1.); }`, { tMap: t(), tBlur: t(), tGlow: t(), uSize: px(), uExp: { value: 1 }, uBloom: { value: .55 }, uDof: { value: 1 }, uSharp: { value: .12 }, uFull: { value: 0 }, uNight: U.uNight, uVig: { value: .36 }, uWarm: { value: V(1.02, 1, .97) } });
    this.set('gunduz');
  }
  // the light that stands still, made once the town is known
  bake(field) { this.field = field; U.tField.value = field.tex; U.uField.value.copy(field.at); }
  // where the sun stands at one of the TIMES
  stand(name) { const { alt, az } = TIMES[name] || TIMES.gunduz, D = Math.PI / 180; return V(Math.sin(az * D) * Math.cos(alt * D), Math.sin(alt * D), -Math.cos(az * D) * Math.cos(alt * D)); }
  get grain() { return U.tNoise.value.image; }
  // one of the names in TIMES, or "akan" for a day that passes while you drive
  set(name) { this.time = name; if (name !== 'akan') this.mix(TIMES[name] || TIMES.gunduz, null, 0); else this.flow(0); }
  flow(dt) { this.day = ((this.day ?? .02) + dt / 720) % 1; const K = [[0, 'gunduz'], [.38, 'gunduz'], [.5, 'aksam'], [.6, 'aksam'], [.67, 'gece'], [.88, 'gece'], [.95, 'aksam'], [1, 'gunduz']]; let i = 1; while (this.day > K[i][0]) i++; const t = (this.day - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); this.mix(TIMES[K[i - 1][1]], TIMES[K[i][1]], t); }
  // rain 0..1: a grey sky, little sun, soft light from everywhere
  weather(k) { U.uRain.value = k; if (this.args) this.mix(...this.args); if (this.view) this.range(this.view); }
  cloudy(k) {
    if (!k) return; const d = 1 - this.night * .9, g = (c, h, a, f = d) => c.lerp(GREY.set(h).multiplyScalar(f), k * a), low = 1 - this.night * .62;   // at night the clouds send the light of the town back
    g(U.uTop.value, '#748592', .85); g(U.uMid.value, '#93a2ac', .85); g(U.uHor.value, '#b4bec4', .8); U.uGlow.value.multiplyScalar(1 - .85 * k); U.uCloud.value *= 1 - k; this.sun.intensity *= 1 - .8 * k; g(this.hemi.color, '#c3ced6', .8, low); g(this.hemi.groundColor, '#8d8a84', .6, low); this.hemi.intensity *= 1 + .22 * k;
  }
  mix(a, b, t) {
    this.args = [a, b, t];
    const n = k => b ? a[k] + (b[k] - a[k]) * t : a[k], c = (k, o) => { o.set(a[k]); if (b && t) o.lerp(new T.Color(b[k]), t); return o; }, D = Math.PI / 180, alt = n('alt') * D, az = n('az') * D;
    U.uSun.value.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)); c('sun', this.sun.color); this.sun.intensity = n('si'); c('sky', this.hemi.color); c('soil', this.hemi.groundColor); this.hemi.intensity = n('hi');
    c('sun', U.uSunCol.value); c('top', U.uTop.value); c('mid', U.uMid.value); c('hor', U.uHor.value); c('glow', U.uGlow.value); c('ground', U.uGround.value); U.uNight.value = n('night'); U.uEve.value = (a.eve || 0) + (b ? ((b.eve || 0) - (a.eve || 0)) * t : 0); U.uCloud.value = n('cloud'); this.exp = n('exp'); this.night = n('night'); const k = Math.max(0, this.night * 1.4 - .4); POOL.visible = BULB.visible = k > 0; POOL.color.setScalar(4.2 * k); BULB.color.setRGB(6 * k, 4.4 * k, 2.4 * k); for (const m of [POOL, BULB]) for (const t of m.twins) { t.visible = m.visible; t.color.copy(m.color); } this.cloudy(U.uRain.value);
  }
  quality(q) {
    const x = this.r.extensions; this.hdr = x.has('EXT_color_buffer_half_float') || x.has('EXT_color_buffer_float'); this.small ??= thin(this.r); this.dof = q.dof || 0; this.glow = q.light > 0; this.rich = q.light > 1; if (this.rt && this.wide !== this.dof > 0) this.renew(); if (this.view !== q.view) this.range(q.view); const on = q.shadow > 0, s = this.sun.shadow;
    if (this.r.shadowMap.enabled !== on) { this.r.shadowMap.enabled = on; this.scene.traverse(o => o.material && (o.material.needsUpdate = true)); } this.sun.castShadow = on; if (on && s.mapSize.x !== q.shadow) { s.mapSize.set(q.shadow, q.shadow); const mk = old => { old?.depthTexture?.dispose(); old?.dispose(); const m = new T.WebGLRenderTarget(q.shadow, q.shadow, { format: T.RedFormat, generateMipmaps: false }); m.depthTexture = new T.DepthTexture(q.shadow, q.shadow, T.UnsignedShortType); return m; }; s.map = mk(s.map); const d = s.map.depthTexture; d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; for (const k of ['hold', 'next']) { this[k] = mk(this[k]); this[k].textures[0] = s.map.texture; this[k].depthTexture.minFilter = this[k].depthTexture.magFilter = T.NearestFilter; } this.held = null; this.phase = 0; s.camera.updateProjectionMatrix(); }   // 16 bits are 6 mm here and half of the memory traffic
  }
  range(view) { this.view = view; const f = this.scene.fog ||= new T.Fog("#fff", 1, 2), k = U.uRain.value; f.near = view * .35 * (1 - .6 * k); f.far = view * 1.02 * (1 - .25 * k); }
  // a second look at the scene for the mirrors
  rear(rt, cam) { const r = this.r, sh = r.shadowMap.autoUpdate; cam.updateMatrixWorld(); this.dome.position.copy(cam.position); this.dome.scale.setScalar(cam.far / 4200); this.dome.updateMatrixWorld(); r.shadowMap.autoUpdate = false; r.toneMapping = T.NoToneMapping; for (const s of this.sets) { s.pick(cam, cam.far, 0, true); s.ready?.(r); } r.setRenderTarget(rt); this.inside = true; r.render(this.scene, cam); this.inside = false; r.shadowMap.autoUpdate = sh; }
  // w, h: pixels of the inner picture; part: how much of the screen's own resolution that is
  size(w, h, part = 1) {
    w = Math.round(w); h = Math.round(h); U.uBias.value = Math.max(-1, Math.log2(part) * .8 + .1); this.pOut.uniforms.uSharp.value = part > .99 ? .09 : .15; this.pOut.uniforms.uFull.value = part > .99 ? 1 : 0; if (this.rt && this.w === w && this.h === h) return; this.part = part;
    this.w = w; this.h = h; for (const k of ['rt', 'a', 'b', 'c', 'd']) { const t = this[k]; if (!t) continue; t.depthTexture?.dispose(); t.dispose(); this[k] = null; } if (!this.hdr) return; const o = { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false }, pix = this.small && !(this.wide = this.dof > 0) ? { format: T.RGBFormat, type: T.UnsignedInt101111Type } : { type: T.HalfFloatType }, mk = (k, more) => new T.WebGLRenderTarget(Math.max(2, w / k | 0), Math.max(2, h / k | 0), { ...o, ...more });
    this.rt = new T.WebGLRenderTarget(w, h, { ...pix, samples: this.msaa ?? 4, resolveDepthBuffer: false, stencilBuffer: true, resolveStencilBuffer: false }); this.a = mk(4); this.b = mk(4); this.c = mk(8); this.d = mk(8);   // storage is made on first use
  }
  renew() { const { w, h, part } = this; this.w = 0; this.size(w, h, part); }
  // The shadow picture stays where it is until its middle is 8 m away from where it should be, then it jumps a little ahead, in whole pixels of
  // itself (otherwise every edge crawls). On the day that passes, the sun goes on in steps of a sixth of a degree.
  follow(x, y, z, fx, fz) {
    const t = this.sun.target.position, d = U.uSun.value, px = 2 * SIDE / (this.sun.shadow.mapSize.x || 1024), R = this.right ||= V(), P = this.up ||= V(), h = this.held, X = x + fx * 30, Z = z + fz * 30, dx = h ? X - h.x : 0, dz = h ? Z - h.z : 0, D = Math.hypot(dx, dz); if (h && D < 8 && Math.abs(y - h.y) < 3 && h.d.dot(d) > .999996) return; const k = D > 7 && D < 30 ? 5 / D : 0; this.held = { x: X + dx * k, y, z: Z + dz * k, d: d.clone() }; const soft = h && D < 30 && !this.stale && this.r.shadowMap.enabled, was = soft && this.place(); t.set(X + dx * k, y, Z + dz * k); R.set(0, 1, 0).cross(d).normalize(); P.copy(d).cross(R);
    const a = t.dot(R), b = t.dot(P); t.addScaledVector(R, Math.round(a / px) * px - a).addScaledVector(P, Math.round(b / px) * px - b); this.sun.position.copy(t).addScaledVector(d, 195); if (soft) { this.goal = this.place(); this.place(was); this.phase = 1; } else this.stale = true;
  }
  // where the sun and the middle of its picture are, or puts them there
  place(p) { const a = this.sun.position, b = this.sun.target.position; if (!p) return [a.clone(), b.clone()]; a.copy(p[0]); b.copy(p[1]); this.sun.updateMatrixWorld(true); this.sun.target.updateMatrixWorld(true); }
  run(m, to, set) { for (const k in set) { const u = m.uniforms[k]; if (u.value?.isVector2) u.value.set(...set[k]); else u.value = set[k]; } this.q.material = m; this.r.setRenderTarget(to); this.r.clear(true, false, false); this.r.render(this.sc2, this.cam2); }
  // Every shader is made before the first drive, so that none has to be made on the road. ahead() asks for them early, while the town is still being built; the chip works beside us
  ahead(cam) { const r = this.r; if (!this.rt) return; r.toneMapping = T.NoToneMapping; r.setRenderTarget(this.rt); try { r.compile(this.scene, cam); } catch (e) { console.warn(e); } r.setRenderTarget(null); }
  async warm(cam) {
    const r = this.r; if (!this.rt) return; r.toneMapping = T.NoToneMapping; r.setRenderTarget(this.rt); const p = r.compileAsync(this.scene, cam); r.setRenderTarget(null); await Promise.race([p, new Promise(k => setTimeout(k, 8000))]).catch(() => 0);
    this.render(cam, 0); this.todo = this.others(cam);
  }
  // A phone finishes a shader only when something is drawn with it, once for every kind of picture it is drawn into: so one thing of each kind, also what is
  // hidden now (rain, lamps, open doors), is drawn once into tiny pictures, with a single triangle. Otherwise the first rain stops the game for a moment.
  // It is done while the menu stands there; rest(ms) goes on with it, rest() finishes it. True: there is more
  rest(ms = 1e9) { if (!this.todo) return false; const t = performance.now() + ms; do if (this.todo.next().done) { this.todo = null; return false; } while (performance.now() < t); return true; }
  *others(from) {
    const r = this.r, cam = from.clone(false), kinds = new Map(); cam.layers.set(9); const key = o => [o.isInstancedMesh ? 1 : 0, o.receiveShadow ? 1 : 0, Object.keys(o.geometry.attributes)].join(); this.scene.traverse(o => { if (o.material && o.geometry && o.layers.mask & 29) for (const m of [o.material].flat()) { const k = m.uuid + key(o); if (!kinds.has(k)) kinds.set(k, o); } });
    const all = [...new Set(kinds.values())], types = [{ type: T.HalfFloatType }, this.small && { format: T.RGBFormat, type: T.UnsignedInt101111Type }].filter(Boolean); if (this.small && !this.wide) types.reverse();
    for (const t of types) for (let i = 0; i < all.length; i += 3) { this.touch(cam, all.slice(i, i + 3), t); yield; }
  }
  touch(cam, list, type) {
    const r = this.r, off = [], had = [this.sun, this.hemi, ...list].map(o => [o, o.layers.mask, o.frustumCulled, o.count]), auto = r.shadowMap.autoUpdate, tone = r.toneMapping, was = r.getRenderTarget(), t = new T.WebGLRenderTarget(16, 8, { ...type, samples: this.msaa ?? 4, generateMipmaps: false, stencilBuffer: true, resolveStencilBuffer: false });
    for (const [o] of had) { o.layers.enable(9); o.frustumCulled = false; if (o.count === 0) o.count = 1; for (let p = o; p; p = p.parent) if (!p.visible) { p.visible = true; off.push(p); } }
    r.shadowMap.autoUpdate = false; r.toneMapping = T.NoToneMapping; r.setRenderTarget(t); TINY.on = true; try { r.render(this.scene, cam); } catch (e) { console.warn(e); } TINY.on = false;
    for (const o of off) o.visible = false; for (const [o, m, f, n] of had) { o.layers.mask = m; o.frustumCulled = f; if (n !== undefined) o.count = n; } r.shadowMap.autoUpdate = auto; r.toneMapping = tone; r.setRenderTarget(was); t.dispose();
  }
  render(cam, dt, focus) {
    this.t += dt; U.uTime.value = this.t; if (this.time === 'akan') this.flow(dt); this.dome.position.copy(cam.position); this.dome.scale.setScalar(Math.min(1, cam.far / 4200)); this.dome.updateMatrixWorld(); const r = this.r; let mark = 0; for (const s of this.sets) mark += s.mark || 0; if (mark !== this.mark) { if (!this.held || this.mark === undefined || !this.hold) { this.mark = mark; this.stale = true; } else if (!this.phase && !this.stale && this.t - (this.again || 0) > .4) { this.mark = mark; this.again = this.t; this.goal = this.place(); this.phase = 1; } } const dark = r.shadowMap.enabled && this.right, still = dark && (this.stale || this.phase === 1) && r.shadowMap.autoUpdate, mid = this.stale || !this.goal ? this.sun.target.position : this.goal[1];
    U.uHub.value.copy(mid); if (this.field) { this.field.sun(U.uSun.value, this.time !== 'akan'); this.field.step(.8); const f = this.field.tex, g = this.r.properties.get(f).__version; if (g && g !== f.version) this.r.initTexture(f); } if (focus) U.uFocus.value.set(focus[0], focus[1] * (this.dof < 1 ? 1.8 : 1), focus[2] * (this.dof < 1 ? 1.8 : 1), focus[3]);
    // Every list and picture that has changed goes to the chip before the first stroke: an upload in the middle of a picture makes a phone put the
    // whole unfinished picture away and fetch it again, four samples for every pixel.
    for (const s of this.sets) { s.blur = this.dof > 0; s.pick(cam, this.view * 1.03, 250); if (still) s.shadows(mid, SIDE, this.right, this.up); if (dark && this.phase && !this.stale && r.shadowMap.autoUpdate) { const k = this.phase - 1; if (s.solid) { if (k < WALLS) s.slice(k, WALLS); } else if (k >= WALLS) s.slice?.(k - WALLS, HERDS); } if (dark) s.casts?.(); s.ready?.(r); } for (const t of PAINT) if (r.properties.get(t).__version) r.initTexture(t); PAINT.clear();
    if (!this.rt) { r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = this.exp * .82; r.setRenderTarget(null); r.render(this.scene, cam); return; }
    r.toneMapping = T.NoToneMapping; r.setRenderTarget(this.rt); this.inside = true; r.render(this.scene, cam); this.inside = false; const auto = r.autoClear, sh = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false;
    const M = this.rt.texture, { a, b, c, d } = this;
    if (this.dof || this.glow) this.run(this.pDown, a, { tMap: M, uPx: [1 / this.w, 1 / this.h] });
    if (this.glow) { this.run(this.pBright, c, { tMap: a.texture, uPx: [.5 / a.width, .5 / a.height], uCut: this.night > .5 ? .8 : 1.5 }); for (const k of this.rich ? [1, 2.4] : [1.7]) { this.run(this.pBlur, d, { tMap: c.texture, uPx: [k / c.width, 0] }); this.run(this.pBlur, c, { tMap: d.texture, uPx: [0, k / c.height] }); } }
    if (this.dof) this.run(this.pSoft, b, { tMap: a.texture, uPx: [2 / a.width, 2 / a.height] });
    this.run(this.pOut, null, { tMap: M, tBlur: b.texture, tGlow: c.texture, uSize: [this.w, this.h], uExp: this.exp, uBloom: this.glow ? .4 + this.night * .6 : 0, uDof: this.dof }); r.autoClear = auto; r.shadowMap.autoUpdate = sh;
  }
}
