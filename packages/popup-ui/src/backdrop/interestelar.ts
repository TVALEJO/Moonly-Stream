/** Fondo «Interestelar»: nebulosa rosa, morada y azul rasgada por negro. Se desliza al farmear; en pausa casi se para. */
export const INTERESTELAR = `float stars(vec2 p,float n,float t){
  vec2 i=floor(p*n),f=fract(p*n)-.5;float h=hash(i);
  vec2 o=vec2(hash(i+7.),hash(i+13.))*.6-.3;float d=length(f-o);
  return step(.86,h)*exp(-d*d*(h>.985?90.:420.))*(.6+.2*sin(t*(.3+.4*h)+h*40.));
}
vec3 wall(vec2 uv,vec2 m,float s,float t){
  vec2 p=uv-m*.5-vec2(0.,s*.12);
  float T=t*(.3+1.1*uMood);
  vec2 q=rot(-.5)*p*2.1+vec2(T*.034,-T*.018);
  // Dos dobleces: el primero arrastra, el segundo desgarra.
  vec2 a=vec2(fbm(q+3.1),fbm(q+vec2(8.3,2.7)-T*.02));
  vec2 b=vec2(fbm(q*1.3+a*2.6+vec2(1.7,9.2)+T*.045),fbm(q*1.3+a*2.6+vec2(6.3,2.8)-T*.038));
  vec2 h=p-vec2(fx(-.44),.36);float n=fbm(q*1.5+b*2.4)+.13*exp(-dot(h,h)*14.),fine=fbm(q*7.+b*5.);
  // Junto a la marca (arriba a la izquierda) siempre queda nube.
  float gas=smoothstep(.31,.64,n+.22*(fine-.5));            // lo demás es negro
  float vein=1.-abs(2.*fbm(q*2.2+b*3.2+4.)-1.);vein=pow(vein,9.)*gas;   // vetas
  // Cada color tiene su zona: las manchas no se mezclan en un degradado.
  float z1=smoothstep(.46,.64,a.x+.25*(b.y-.5)),z2=smoothstep(.50,.65,b.x+.2*(a.y-.5));
  vec3 blue=vec3(.13,.29,.86);
  vec3 c=mix(uTint,uAcc,z1);c=mix(c,blue,z2*.75*(1.-.35*z1));
  vec3 col=uBase*.55+c*gas*(.30+1.05*fine*fine*2.)*.72;
  col+=mix(c,vec3(1.),.5)*vein*.42;
  float core=smoothstep(.66,.86,n+.30*(fine-.5));col+=mix(uTint,vec3(1.),.6)*core*.16;
  float st=stars(p+vec2(T*.004,0.),26.,t)+.7*stars(p*1.0+4.+vec2(T*.007,0.),47.,t);
  col+=vec3(1.,.95,1.)*st*(1.-.5*gas)*.8;
  // Descanso para la vista: las luces se doblan suaves y nunca llegan a blanco.
  return col/(1.+.75*dot(col,vec3(.3,.5,.2)));
}`;
