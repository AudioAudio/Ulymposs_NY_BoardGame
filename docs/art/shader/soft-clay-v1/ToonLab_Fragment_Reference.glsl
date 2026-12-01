// ToonLab v1 original fragment main, reference only. Not a standalone shader.
uniform float uMix, uAmbK, uSunK, uToon, uBands, uTh, uSoft, uWrap, uShadowS, uRimK, uRimP, uRimLit, uBright, uSat;
void main(){
  if (uMode > 1.5) { gl_FragColor = vec4(uOutC, 1.0); return; }
  vec3 n = normalize(vN);
  vec3 base = uColor;
  if (uUseTex > 0.5) base = texture2D(uTex, vUV).rgb;
  float lum = dot(base, vec3(0.299,0.587,0.114));
  base = mix(vec3(lum), base, uSat) * uBright;
  vec3 L = normalize(uSunDir);
  float ndl = dot(n, L);
  float d = clamp((ndl + uWrap) / (1.0 + uWrap), 0.0, 1.0);
  float q = 0.0;
  for (int k = 0; k < 5; k++) { if (float(k) >= uBands) break; float t = uTh + float(k) * (1.0 - uTh) / uBands; q += smoothstep(t - uSoft, t + uSoft, d); }
  q /= uBands;
  float dd = mix(d, q, uToon);
  vec3 amb = mix(uGround, uSky, n.y*0.5 + 0.5);
  vec3 light = amb*uAmbK + uSun*uSunK*dd + uShadowC*uShadowS*(1.0 - dd)*0.6;
  vec3 v = normalize(uEye - vW);
  float rim = pow(1.0 - max(dot(n, v), 0.0), uRimP) * uRimK;
  if (uRimLit > 0.5) rim *= smoothstep(-0.2, 0.4, ndl);
  vec3 lit = base * light;
  vec3 envC = (uSun*0.5 + uSky*0.5) / 0.9;
  vec3 lt = mix(vec3(dot(envC, vec3(0.299,0.587,0.114))), envC, 0.6);
  vec3 flatC = base * lt * (0.9 + 0.14*(ndl*0.5 + 0.5));
  vec3 col = mix(flatC, lit, uMix) + rim*uRimC;
  if (uMode > 0.5) col = base * (amb*0.62 + uSun*(smoothstep(0.0,0.35,max(ndl,0.0))*0.55 + max(ndl,0.0)*0.45)*0.62) + pow(1.0 - max(dot(n, v), 0.0), 3.0)*0.18*uSky;
  gl_FragColor = vec4(col, 1.0);
}
