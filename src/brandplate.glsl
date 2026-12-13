// Plaque from EastStar-Aurum-Obsidian-Deep, with shared screen-space lighting.
uniform sampler2D tex;
uniform float logoOpacity;
uniform vec2 rotation;
out vec4 frag;
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
vec2 uv(vec2 p){return vec2(.5+p.x/2.,.5-p.y/.359375);}
vec4 mapAt(vec2 p){return texture(tex,clamp(uv(p),.0005,.9995));}
float polygon(vec2 p){ // exact silhouette approximately reconstructed from the supplied plaque
 vec2 v[12];v[0]=vec2(-.998,-.169);v[1]=vec2(-.795,.174);v[2]=vec2(-.351,.174);v[3]=vec2(-.364,.144);v[4]=vec2(-.204,.144);v[5]=vec2(-.181,.174);v[6]=vec2(.997,.174);v[7]=vec2(.796,-.169);v[8]=vec2(.200,-.169);v[9]=vec2(.217,-.139);v[10]=vec2(.035,-.139);v[11]=vec2(.007,-.169);
 float d=1e3;float s=1.;for(int i=0,j=11;i<12;j=i,i++){vec2 e=v[j]-v[i],w=p-v[i];vec2 b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d);
}
float shape(vec2 p){return polygon(p);}
float depth(){return .043;}
float sd(vec3 p){float roundness=.012;vec2 w=vec2(shape(p.xy)+roundness,abs(p.z)-depth()+roundness);return min(max(w.x,w.y),0.)+length(max(w,0.))-roundness;}
vec3 geomN(vec3 p){float e=.0006;return normalize(vec3(sd(p+vec3(e,0,0))-sd(p-vec3(e,0,0)),sd(p+vec3(0,e,0))-sd(p-vec3(0,e,0)),sd(p+vec3(0,0,e))-sd(p-vec3(0,0,e))));}
float heightAt(vec2 p){return mapAt(p).b;}
void main(){vec2 q=(gl_FragCoord.xy-vec2(.5,.095)*viewport)/(discSize*.99*viewport.y);float scale=1.;vec3 ro=vec3(0,0,4.4);vec3 rd=normalize(vec3(q*scale,-4.4));mat3 rot=ry(rotation.y)*rx(rotation.x);mat3 inv=transpose(rot);ro=inv*ro;rd=inv*rd;
 // intersect front/back slab first, then trace only the metal's true rounded perimeter
 float t0=(-depth()-.025-ro.z)/rd.z,t1=(depth()+.025-ro.z)/rd.z;float lo=max(0.,min(t0,t1)),hi=max(t0,t1);float t=lo;vec3 p=ro+rd*t;bool hit=false;
 for(int i=0;i<44;i++){p=ro+rd*t;float d=sd(p);if(d<.00035){hit=true;break;}t+=max(d,.00035);if(t>hi+.001)break;}
 if(!hit){discard;}
 vec3 n=geomN(p);vec4 m=mapAt(p.xy);
 float front=smoothstep(.55,.98,n.z);float edge=1.-front;
 float gold=m.r,silver=m.g;gold=mix(gold,1.,edge);silver*=front;
 // Gold is a conductor; obsidian is an absorbing dielectric, NOT black metal.
 float metal=clamp(gold+silver,0.,1.);
 vec3 f0=mix(mix(vec3(.048,.047,.047),vec3(1.,.52,.095),gold),vec3(.96,.97,.99),silver);
 float e=.0025;
 float gx=heightAt(p.xy+vec2(e,0))-heightAt(p.xy-vec2(e,0));
 float gy=heightAt(p.xy+vec2(0,e))-heightAt(p.xy-vec2(0,e));
 vec2 slope=vec2(gx,gy)/(2.*e)*(.010);
 // A gently domed face, polished continuously; no procedural scratches or grain.
 vec2 crown=p.xy*(.075);
 n=normalize(n+front*vec3(-slope+crown,0.));
 vec3 wn=normalize(rot*n),v=normalize(-rot*rd),r=reflect(-v,wn);
 float grazing=1.-clamp(dot(wn,v),0.,1.);
 vec3 response=materialResponse(f0,grazing,metal,m.b);
 float env=reflectedLights(r,.012+.022*(1.-metal));
 vec3 reflection=response*whiteStrip();
 vec3 col=env*response+reflection+(1.-metal)*vec3(.0002,.00026,.00038);
 float energy=dot(reflection,vec3(.2126,.7152,.0722));
 frag=logoOpacity*vec4(pow(aces(col*1.15),vec3(1./2.2)),smoothstep(.18,1.35,energy));
}
