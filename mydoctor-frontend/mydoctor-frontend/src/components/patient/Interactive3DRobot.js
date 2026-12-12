import React, { useEffect, useRef, useState } from 'react';

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/*
  Real-time 3D Raymarched SDF Medical Robot Companion
  with Expressive Curved OLED Face Display (Eyes, Eyebrows, Cheek Glow & Feeling-Reactive Mouth)
  Materials:
    1.0 = Pearl-cream porcelain shell (#f6ece2)
    2.0 = Glossy obsidian glass visor with live OLED facial expressions
    3.0 = Emissive 3D chest "+" medical cross, ear rings & floating halo
    4.0 = Smoked bronze joints / ear-pod trim
    5.0 = Holographic floor rings
*/
const FRAGMENT_SHADER = `
precision highp float;
varying vec2 v_uv;

uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_look;       // smooth cursor tracking (-1..1)
uniform float u_orbit;     // user drag rotation (radians)
uniform float u_state;     // 0=idle, 1=listening, 2=thinking, 3=speaking, 4=waving, 5=alert
uniform float u_emotion;   // 0=calm smile, 1=happy grin, 2=empathetic/concerned, 3=curious, 4=urgent
uniform vec3 u_accent;     // dynamic mood accent RGB
uniform float u_heartbeat; // 1.0 when cardio/emergency query triggers heartbeat pulse
uniform float u_blink;     // 0..1 eye blink factor

mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdSphere(vec3 p, float r) {
  return length(p) - r;
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a;
  vec3 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

float sdBox2D(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdSegment2D(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

vec2 opU(vec2 d1, vec2 d2) {
  return (d1.x < d2.x) ? d1 : d2;
}

// Compute shared head transform so visor OLED shader maps cleanly onto 3D head orientation
vec3 toHeadSpace(vec3 p) {
  float t = u_time;
  vec3 q = p;
  q.xz *= rot(u_orbit);

  float hoverSpeed = (u_state > 1.5 && u_state < 2.5) ? 3.2 : 1.8;
  float hoverY = sin(t * hoverSpeed) * 0.055;
  if (u_state > 2.5 && u_state < 3.5) {
    hoverY += sin(t * 7.5) * 0.014;
  }

  vec3 bp = q - vec3(0.0, hoverY, 0.0);

  float headYaw = u_look.x * 0.42;
  float headPitch = -u_look.y * 0.24;
  float headRoll = -u_look.x * 0.10;

  if (u_state > 0.5 && u_state < 1.5) {
    headPitch += 0.08;
    headRoll += 0.13 + sin(t * 2.5) * 0.03;
  }
  if (u_state > 1.5 && u_state < 2.5) {
    headYaw += sin(t * 2.4) * 0.26;
    headPitch -= 0.08;
    headRoll += 0.11 * cos(t * 1.8);
  }
  if (u_state > 2.5 && u_state < 3.5) {
    headPitch += sin(t * 6.5) * 0.055;
    headYaw += sin(t * 2.1) * 0.07;
  }
  if (u_state > 3.5 && u_state < 4.5) {
    headRoll += sin(t * 5.0) * 0.10;
    headPitch += sin(t * 5.0) * 0.05;
  }
  if (u_state > 4.5) {
    headPitch += 0.06;
  }

  vec3 hp = bp - vec3(0.0, 0.44, 0.0);
  hp.xz *= rot(headYaw);
  hp.yz *= rot(headPitch);
  hp.xy *= rot(headRoll);
  return hp;
}

// 2D Signed-Distance OLED Facial Expression Renderer on the 3D Visor (eyes + brows + mouth + blush)
vec4 evalVisorFace(vec2 fp) {
  float t = u_time;

  // Eye/face parallax gaze shift inside visor screen
  vec2 gaze = vec2(u_look.x * 0.055, -u_look.y * 0.032);
  if (u_state > 1.5 && u_state < 2.5) {
    // Thinking: eyes look upward & scan
    gaze = vec2(sin(t * 2.8) * 0.065, 0.035);
  }

  vec2 ep = fp - gaze;
  float openAmt = clamp(1.0 - u_blink, 0.08, 1.0);
  if (u_state > 0.5 && u_state < 1.5) {
    openAmt = min(1.18, openAmt * 1.15);
  }

  bool isHappy = (u_emotion > 0.5 && u_emotion < 1.5) || (u_state > 3.5 && u_state < 4.5);
  bool isEmpathy = (u_emotion > 1.5 && u_emotion < 2.5);
  bool isAlert = (u_emotion > 3.5) || (u_state > 4.5);
  bool isListening = (u_state > 0.5 && u_state < 1.5);
  bool isThinking = (u_state > 1.5 && u_state < 2.5);
  bool isSpeaking = (u_state > 2.5 && u_state < 3.5);

  // ── 1. EYES ──
  vec2 eyeCenter = vec2(abs(ep.x) - 0.140, ep.y - 0.038);
  float dEye = 10.0;
  float catchlight = 0.0;

  if (isHappy && u_blink < 0.5) {
    // Joyful upward curved "^  ^" smiling eye arcs
    float arcY = 0.018 - (eyeCenter.x * eyeCenter.x) * 7.6;
    float dArc = abs(eyeCenter.y - arcY) - 0.011;
    float capX = abs(eyeCenter.x) - 0.044;
    dEye = max(dArc, capX);
  } else {
    // Sleek smaller glowing rounded capsule eyes
    dEye = sdBox2D(eyeCenter, vec2(0.018, 0.025 * openAmt), 0.021);
    // Tiny white pupil sparkle in top-left of each eye
    vec2 spL = ep - vec2(-0.149, 0.038 + 0.016 * openAmt);
    vec2 spR = ep - vec2(0.131, 0.038 + 0.016 * openAmt);
    float dSpark = min(length(spL), length(spR)) - 0.0075;
    if (openAmt > 0.45) {
      catchlight = 1.0 - smoothstep(0.0, 0.005, dSpark);
    }
  }

  // ── 2. EXPRESSIVE EYEBROWS (depict empathy, curiosity, focus, urgency) ──
  float dBrow = 10.0;
  if (isEmpathy) {
    // Soft concerned inner-upturned brows (/  \) when patient feels unwell/in pain
    vec2 bpSym = vec2(abs(ep.x) - 0.140, ep.y - 0.110);
    dBrow = sdSegment2D(bpSym, vec2(-0.038, 0.014), vec2(0.038, -0.010)) - 0.007;
  } else if (isThinking) {
    // One raised inquisitive brow, one flat brow
    float dLeftB = sdSegment2D(ep, vec2(-0.178, 0.104), vec2(-0.102, 0.110)) - 0.007;
    float dRightB = sdSegment2D(ep, vec2(0.102, 0.128), vec2(0.178, 0.114)) - 0.0075;
    dBrow = min(dLeftB, dRightB);
  } else if (isAlert) {
    // Determined protective brows (\  /)
    vec2 bpSym = vec2(abs(ep.x) - 0.140, ep.y - 0.108);
    dBrow = sdSegment2D(bpSym, vec2(-0.040, -0.012), vec2(0.040, 0.014)) - 0.0075;
  } else if (isListening) {
    // Slightly perked attentive brows
    vec2 bpSym = vec2(abs(ep.x) - 0.140, ep.y - 0.114);
    dBrow = sdSegment2D(bpSym, vec2(-0.034, -0.003), vec2(0.034, 0.005)) - 0.0065;
  }

  // ── 3. EXPRESSIVE MOUTH (depicts feelings & live speech) ──
  vec2 mp = fp - vec2(gaze.x * 0.45, gaze.y * 0.35 - 0.082);
  float dMouth = 10.0;

  if (isSpeaking) {
    // Animated lip-synced talking mouth with friendly upward smile curve
    float talk = 0.012 + 0.032 * abs(sin(t * 11.5)) * (0.65 + 0.35 * sin(t * 4.7));
    vec2 sp = mp;
    sp.y -= (sp.x * sp.x) * 2.2;
    dMouth = sdBox2D(sp, vec2(0.055, talk), 0.018);
  } else if (isThinking) {
    // Thoughtful wavy "~" pondering mouth
    float waveY = sin(mp.x * 38.0 + t * 4.5) * 0.011;
    dMouth = max(abs(mp.y - waveY) - 0.010, abs(mp.x) - 0.068);
  } else if (isListening) {
    // Curious attentive small "o" mouth while reading patient's typing
    float pulseR = 0.025 + 0.004 * sin(t * 6.0);
    dMouth = abs(length(mp * vec2(0.95, 1.15)) - pulseR) - 0.0095;
  } else if (isAlert) {
    // Urgent alert open "O" mouth
    dMouth = abs(length(mp * vec2(0.9, 1.05)) - 0.030) - 0.011;
  } else if (isEmpathy) {
    // Compassionate gentle concerned curve (︵) when patient reports pain/symptoms
    float sadY = 0.006 - (mp.x * mp.x) * 4.6;
    dMouth = max(abs(mp.y - sadY) - 0.011, abs(mp.x) - 0.065);
  } else if (isHappy) {
    // Big joyful open D-shaped grin ()
    vec2 gp = mp - vec2(0.0, 0.006);
    float topCut = gp.y - 0.008;
    float bowl = length(gp * vec2(0.82, 1.15)) - 0.068;
    dMouth = max(topCut, bowl);
  } else {
    // Default friendly warm curved smile (◡)
    float smileY = -0.014 + (mp.x * mp.x) * 4.8;
    dMouth = max(abs(mp.y - smileY) - 0.0115, abs(mp.x) - 0.072);
  }

  float dFeatures = min(dEye, min(dBrow, dMouth));
  float mask = 1.0 - smoothstep(-0.003, 0.005, dFeatures);
  float softGlow = exp(-max(dFeatures, 0.0) * 34.0) * 0.55;

  // Warm rosy cheek blush when happy, waving, or empathetic
  float blush = 0.0;
  if (isHappy || isEmpathy) {
    vec2 cpSym = vec2(abs(ep.x) - 0.235, ep.y + 0.035);
    blush = exp(-length(cpSym) * 28.0) * (isHappy ? 0.55 : 0.32);
  }

  vec3 ledCol = mix(u_accent, vec3(1.0, 0.97, 0.93), 0.35);
  vec3 pixel = ledCol * (mask * 1.35 + softGlow);
  pixel += vec3(1.0, 0.42, 0.38) * blush;
  pixel = mix(pixel, vec3(1.0), catchlight * mask);

  float alpha = clamp(mask + softGlow + blush, 0.0, 1.0);
  return vec4(pixel, alpha);
}

// Scene SDF returning vec2(distance, materialId)
vec2 mapScene(vec3 p) {
  float t = u_time;

  vec3 q = p;
  q.xz *= rot(u_orbit);

  float hoverSpeed = (u_state > 1.5 && u_state < 2.5) ? 3.2 : 1.8;
  float hoverY = sin(t * hoverSpeed) * 0.055;
  if (u_state > 2.5 && u_state < 3.5) {
    hoverY += sin(t * 7.5) * 0.014;
  }

  vec3 bp = q - vec3(0.0, hoverY, 0.0);

  float torsoLean = 0.0;
  if (u_state > 0.5 && u_state < 1.5) torsoLean = 0.11;
  if (u_state > 4.5) torsoLean = 0.14;

  // ── 1. TORSO (Hovering sculpted medical pod) ──
  vec3 tp = bp - vec3(0.0, -0.34, 0.0);
  tp.yz *= rot(torsoLean);
  tp.xz *= rot(u_look.x * 0.16);

  float taper = 1.0 - clamp((tp.y + 0.35) * 0.35, -0.25, 0.3);
  vec3 tpScaled = vec3(tp.x * taper, tp.y, tp.z * taper);
  float dTorso = sdRoundBox(tpScaled, vec3(0.28, 0.30, 0.20), 0.18);
  float dShoulder = sdSphere(tp - vec3(0.0, 0.12, 0.0), 0.38);
  dTorso = smin(dTorso, dShoulder, 0.14);

  float dCollar = sdTorus(tp - vec3(0.0, 0.34, 0.0), vec2(0.17, 0.035));

  // Embossed glowing "+" Medical Cross on front of chest (z = 0.415 so clearly visible!)
  vec3 cp = tp - vec3(0.0, 0.05, 0.415);
  float crossH = sdRoundBox(cp, vec3(0.095, 0.028, 0.022), 0.010);
  float crossV = sdRoundBox(cp, vec3(0.028, 0.095, 0.022), 0.010);
  float dChestCross = min(crossH, crossV);

  vec2 res = vec2(dTorso, 1.0);
  res = opU(res, vec2(dCollar, 4.0));
  res = opU(res, vec2(dChestCross, 3.0));

  // ── 2. HEAD & CURVED OLED VISOR ──
  vec3 hp = toHeadSpace(p);
  float dHead = sdRoundBox(hp, vec3(0.34, 0.23, 0.24), 0.21);

  vec3 ep = vec3(abs(hp.x) - 0.54, hp.y, hp.z);
  float dEars = sdRoundBox(ep, vec3(0.035, 0.11, 0.11), 0.04);
  float dEarGlow = sdTorus(ep.yxz, vec2(0.095, 0.016));

  vec3 vp = hp - vec3(0.0, -0.01, 0.27);
  vp.z += (vp.x * vp.x) * 0.28;
  float dVisor = sdRoundBox(vp, vec3(0.33, 0.17, 0.12), 0.10);

  res = opU(res, vec2(dHead, 1.0));
  res = opU(res, vec2(dEars, 4.0));
  res = opU(res, vec2(dEarGlow, 3.0));
  res = opU(res, vec2(dVisor, 2.0));

  // ── 3. FLOATING DIAGNOSTIC HALO RING ABOVE HEAD ──
  vec3 rp = hp - vec3(0.0, 0.48, 0.0);
  float haloTilt = (u_state > 1.5 && u_state < 2.5) ? 0.32 : 0.16;
  float haloSpin = (u_state > 1.5 && u_state < 2.5) ? t * 3.8 : t * 1.1;
  rp.xy *= rot(sin(haloSpin) * haloTilt);
  rp.yz *= rot(cos(haloSpin) * haloTilt);
  float dHalo = sdTorus(rp, vec2(0.24, 0.018));
  res = opU(res, vec2(dHalo, 3.0));

  // ── 4. TWO ARTICULATED FLOATING 3D HANDS ──
  vec3 lhp = bp - vec3(-0.62, -0.32 + sin(t * 2.1 + 1.2) * 0.04, 0.10);
  if (u_state > 0.5 && u_state < 1.5) {
    lhp -= vec3(0.05, 0.08, 0.08);
  }
  lhp.xy *= rot(0.22);
  float dLeftHand = sdCapsule(lhp, vec3(0.0, -0.07, 0.0), vec3(0.0, 0.08, 0.0), 0.095);

  vec3 rTarget = vec3(0.62, -0.32 + sin(t * 2.1 + 2.6) * 0.04, 0.10);
  float rRot = -0.22;

  if (u_state > 1.5 && u_state < 2.5) {
    // Thinking: hand near chin (kept to the side so face & mouth stay 100% unobstructed!)
    rTarget = vec3(0.46, -0.02 + sin(t * 3.0) * 0.02, 0.36);
    rRot = 0.45;
  } else if (u_state > 3.5 && u_state < 4.5) {
    float wave = sin(t * 9.0) * 0.16;
    rTarget = vec3(0.68 + wave * 0.5, 0.28, 0.22);
    rRot = -0.45 + wave * 2.2;
  } else if (u_state > 2.5 && u_state < 3.5) {
    rTarget = vec3(0.58, -0.18 + sin(t * 6.5) * 0.07, 0.24);
    rRot = -0.35 + sin(t * 6.5) * 0.2;
  }

  vec3 rhp = bp - rTarget;
  rhp.xy *= rot(rRot);
  float dRightHand = sdCapsule(rhp, vec3(0.0, -0.07, 0.0), vec3(0.0, 0.08, 0.0), 0.095);

  res = opU(res, vec2(dLeftHand, 1.0));
  res = opU(res, vec2(dRightHand, 1.0));

  // ── 5. HOLOGRAPHIC BASE RINGS ──
  vec3 fp = q - vec3(0.0, -1.02, 0.0);
  float dRing1 = sdTorus(fp, vec2(0.52, 0.010));
  float dRing2 = sdTorus(fp, vec2(0.76, 0.007));
  res = opU(res, vec2(min(dRing1, dRing2), 5.0));

  return res;
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0018, 0.0);
  return normalize(vec3(
    mapScene(p + e.xyy).x - mapScene(p - e.xyy).x,
    mapScene(p + e.yxy).x - mapScene(p - e.yxy).x,
    mapScene(p + e.yyx).x - mapScene(p - e.yyx).x
  ));
}

float calcAO(vec3 pos, vec3 nor) {
  float occ = 0.0;
  float sca = 1.0;
  for (int i = 0; i < 5; i++) {
    float h = 0.02 + 0.11 * float(i) / 4.0;
    float d = mapScene(pos + h * nor).x;
    occ += (h - d) * sca;
    sca *= 0.72;
  }
  return clamp(1.0 - 2.4 * occ, 0.0, 1.0);
}

void main() {
  vec2 uv = (v_uv * vec2(u_res.x / max(u_res.y, 1.0), 1.0));

  vec3 ro = vec3(0.0, 0.02, 3.15);
  vec3 rd = normalize(vec3(uv * 0.72, -1.35));

  float radial = length(uv);
  vec3 bgCol = mix(vec3(0.14, 0.065, 0.03), vec3(0.082, 0.039, 0.02), clamp(radial * 0.85, 0.0, 1.0));
  float auraPulse = 0.85 + 0.15 * sin(u_time * 2.2);
  bgCol += u_accent * exp(-radial * 2.3) * 0.16 * auraPulse;

  float t = 0.0;
  float matId = -1.0;
  float glowAcc = 0.0;

  for (int i = 0; i < 68; i++) {
    vec3 p = ro + rd * t;
    vec2 h = mapScene(p);
    if (h.y > 2.5 && h.y < 3.5) {
      glowAcc += 0.011 / (0.04 + h.x * h.x * 28.0);
    }
    if (h.x < 0.0018) {
      matId = h.y;
      break;
    }
    t += h.x;
    if (t > 6.5) break;
  }

  vec3 col = bgCol;

  if (matId > 0.0) {
    vec3 pos = ro + rd * t;
    vec3 nor = calcNormal(pos);
    vec3 viewDir = -rd;
    float ao = calcAO(pos, nor);

    vec3 keyDir = normalize(vec3(-0.65, 0.85, 0.9));
    vec3 rimDir = normalize(vec3(0.85, 0.35, -0.75));
    vec3 fillDir = normalize(vec3(0.0, -1.0, 0.3));

    float keyDiff = max(dot(nor, keyDir), 0.0);
    float rimFactor = pow(clamp(1.0 - max(dot(nor, viewDir), 0.0), 0.0, 1.0), 2.8);
    float rimLight = max(dot(nor, rimDir), 0.0) * 0.6 + rimFactor;
    float bounce = max(dot(nor, fillDir), 0.0);

    vec3 halfKey = normalize(keyDir + viewDir);

    if (matId < 1.5) {
      // 1.0: Pearl-cream porcelain shell (#f6ece2)
      vec3 baseAlbedo = vec3(0.965, 0.922, 0.882);
      float spec = pow(max(dot(nor, halfKey), 0.0), 42.0);
      vec3 lit = baseAlbedo * (0.24 + 0.78 * keyDiff) * ao;
      lit += vec3(0.86, 0.36, 0.06) * rimLight * 0.52;
      lit += u_accent * bounce * 0.16;
      lit += vec3(1.0, 0.96, 0.92) * spec * 0.55;
      col = lit;
    } else if (matId < 2.5) {
      // 2.0: Deep obsidian glass visor WITH live OLED eyes, eyebrows, blush & mouth!
      vec3 visorBase = vec3(0.032, 0.014, 0.008);
      vec3 hp = toHeadSpace(pos);
      vec2 faceUV = hp.xy - vec2(0.0, -0.01);

      // Only draw OLED pixels on front-facing side of visor
      vec4 oled = (hp.z > 0.25) ? evalVisorFace(faceUV) : vec4(0.0);

      float spec = pow(max(dot(nor, halfKey), 0.0), 96.0);
      float fresnel = pow(clamp(1.0 - max(dot(nor, viewDir), 0.0), 0.0, 1.0), 3.2);
      col = visorBase + oled.rgb + vec3(1.0, 0.95, 0.9) * spec * 0.65 + u_accent * fresnel * 0.34;
    } else if (matId < 3.5) {
      // 3.0: Emissive chest "+" cross, ear rings & floating halo
      float pulse = 1.0;
      if (u_heartbeat > 0.5) {
        float hb = mod(u_time * 1.35, 1.0);
        float b1 = exp(-pow((hb - 0.15) * 14.0, 2.0));
        float b2 = exp(-pow((hb - 0.34) * 16.0, 2.0)) * 0.75;
        pulse = 0.85 + 0.65 * (b1 + b2);
      } else if (u_state > 1.5 && u_state < 2.5) {
        pulse = 0.85 + 0.35 * sin(u_time * 8.0);
      }
      col = mix(u_accent, vec3(1.0, 0.98, 0.95), 0.38) * (1.25 * pulse);
    } else if (matId < 4.5) {
      // 4.0: Smoked bronze ear/collar trim
      vec3 trimBase = vec3(0.22, 0.11, 0.06);
      float spec = pow(max(dot(nor, halfKey), 0.0), 28.0);
      col = trimBase * (0.3 + 0.7 * keyDiff) * ao + vec3(0.95, 0.72, 0.54) * spec * 0.45 + vec3(0.76, 0.31, 0.04) * rimFactor * 0.4;
    } else {
      // 5.0: Holographic floor rings
      col = mix(bgCol, u_accent * 1.15, 0.65);
    }
  }

  col += u_accent * glowAcc * 0.32;
  col = col / (1.0 + col * 0.18);
  col = pow(max(col, 0.0), vec3(0.92));

  gl_FragColor = vec4(col, 1.0);
}
`;

// Mood profiles with facial emotion code (0=calm smile, 1=happy grin, 2=empathetic concern, 3=curious, 4=urgent)
const MOOD_PROFILES = {
  calm: {
    rgb: [0.945, 0.725, 0.541], // warm apricot #f1b98a
    badge: 'Ready · Personal Health Companion',
    heartbeat: 0.0,
    emotion: 0.0,
  },
  happy: {
    rgb: [0.96, 0.78, 0.48], // warm golden smile
    badge: 'Happy to Help! Ask Me Anything',
    heartbeat: 0.0,
    emotion: 1.0,
  },
  empathy: {
    rgb: [0.95, 0.66, 0.52], // warm caring peach
    badge: 'Caring Mode · Here to Help You Feel Better',
    heartbeat: 0.0,
    emotion: 2.0,
  },
  cardio: {
    rgb: [0.98, 0.42, 0.45], // warm coral-rose heartbeat
    badge: 'Cardiac Mode · Monitoring Heart Symptoms',
    heartbeat: 1.0,
    emotion: 2.0, // empathetic caring brows & expression
  },
  neuro: {
    rgb: [0.68, 0.78, 0.98], // soft neural ice-blue
    badge: 'Neuro Mode · Analyzing Headache & Nerve Cues',
    heartbeat: 0.0,
    emotion: 2.0, // empathetic caring expression
  },
  schedule: {
    rgb: [0.35, 0.86, 0.65], // emerald #34d399
    badge: 'Schedule Sync · Checking Visits & Doctors',
    heartbeat: 0.0,
    emotion: 1.0, // cheerful helpful smile
  },
  alert: {
    rgb: [0.98, 0.28, 0.36], // urgent crimson
    badge: 'Urgent Care Alert · Seek Immediate Attention',
    heartbeat: 1.0,
    emotion: 4.0,
  },
};

export function detectRobotMood(text = '', isEmergency = false) {
  if (isEmergency) return 'alert';
  const t = text.toLowerCase();
  if (
    t.includes('severe chest') ||
    t.includes("can't breathe") ||
    t.includes('unconscious') ||
    t.includes('emergency')
  ) {
    return 'alert';
  }
  if (
    t.includes('chest') ||
    t.includes('heart') ||
    t.includes('pulse') ||
    t.includes('blood pressure') ||
    t.includes('palpitation') ||
    t.includes('breath')
  ) {
    return 'cardio';
  }
  if (
    t.includes('headache') ||
    t.includes('migraine') ||
    t.includes('dizzy') ||
    t.includes('vertigo') ||
    t.includes('brain')
  ) {
    return 'neuro';
  }
  if (
    t.includes('pain') ||
    t.includes('hurt') ||
    t.includes('fever') ||
    t.includes('cough') ||
    t.includes('cold') ||
    t.includes('sick') ||
    t.includes('rash') ||
    t.includes('itch') ||
    t.includes('stomach') ||
    t.includes('nausea') ||
    t.includes('vomit') ||
    t.includes('sad') ||
    t.includes('anxious') ||
    t.includes('stress') ||
    t.includes('tired') ||
    t.includes('fatigue') ||
    t.includes('weak')
  ) {
    return 'empathy';
  }
  if (
    t.includes('appointment') ||
    t.includes('schedule') ||
    t.includes('book') ||
    t.includes('doctor') ||
    t.includes('specialist') ||
    t.includes('visit')
  ) {
    return 'schedule';
  }
  if (
    t.includes('hi') ||
    t.includes('hello') ||
    t.includes('hey') ||
    t.includes('thank') ||
    t.includes('great') ||
    t.includes('better') ||
    t.includes('good')
  ) {
    return 'happy';
  }
  return 'calm';
}

export default function Interactive3DRobot({
  robotState = 'idle', // 'idle' | 'listening' | 'thinking' | 'speaking' | 'waving' | 'alert'
  mood = 'calm',
  statusText,
  onWave,
}) {
  const canvasRef = useRef(null);
  const [webglSupported, setWebglSupported] = useState(true);

  const targetLookRef = useRef({ x: 0, y: 0 });
  const currentLookRef = useRef({ x: 0, y: 0 });
  const targetOrbitRef = useRef(0);
  const currentOrbitRef = useRef(0);
  const draggingRef = useRef(false);
  const lastDragXRef = useRef(0);
  const dragMovedRef = useRef(false);

  const stateNumMap = {
    idle: 0.0,
    listening: 1.0,
    thinking: 2.0,
    speaking: 3.0,
    waving: 4.0,
    alert: 5.0,
  };

  const livePropsRef = useRef({
    stateNum: stateNumMap[robotState] ?? 0.0,
    profile: MOOD_PROFILES[mood] || MOOD_PROFILES.calm,
  });

  useEffect(() => {
    livePropsRef.current = {
      stateNum: stateNumMap[robotState] ?? 0.0,
      profile: MOOD_PROFILES[mood] || MOOD_PROFILES.calm,
    };
  });

  useEffect(() => {
    const handleMouseMove = (e) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      targetLookRef.current = {
        x: Math.max(-1, Math.min(1, nx)),
        y: Math.max(-1, Math.min(1, ny)),
      };

      if (draggingRef.current) {
        const dx = e.clientX - lastDragXRef.current;
        if (Math.abs(dx) > 2) dragMovedRef.current = true;
        lastDragXRef.current = e.clientX;
        targetOrbitRef.current = Math.max(
          -1.05,
          Math.min(1.05, targetOrbitRef.current + dx * 0.008)
        );
      }
    };

    const handleMouseUp = () => {
      draggingRef.current = false;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const gl =
      canvas.getContext('webgl', { antialias: true, alpha: false }) ||
      canvas.getContext('experimental-webgl');

    if (!gl) {
      setWebglSupported(false);
      return undefined;
    }

    const compileShader = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      setWebglSupported(false);
      return undefined;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setWebglSupported(false);
      return undefined;
    }

    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uLook = gl.getUniformLocation(prog, 'u_look');
    const uOrbit = gl.getUniformLocation(prog, 'u_orbit');
    const uState = gl.getUniformLocation(prog, 'u_state');
    const uEmotion = gl.getUniformLocation(prog, 'u_emotion');
    const uAccent = gl.getUniformLocation(prog, 'u_accent');
    const uHeartbeat = gl.getUniformLocation(prog, 'u_heartbeat');
    const uBlink = gl.getUniformLocation(prog, 'u_blink');

    let rafId = null;
    const startTime = performance.now();
    let smoothAccent = [...MOOD_PROFILES.calm.rgb];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };

    resize();
    window.addEventListener('resize', resize);

    const render = (now) => {
      resize();
      const elapsed = (now - startTime) * 0.001;

      currentLookRef.current.x +=
        (targetLookRef.current.x - currentLookRef.current.x) * 0.07;
      currentLookRef.current.y +=
        (targetLookRef.current.y - currentLookRef.current.y) * 0.07;

      if (!draggingRef.current) {
        targetOrbitRef.current *= 0.985;
      }
      currentOrbitRef.current +=
        (targetOrbitRef.current - currentOrbitRef.current) * 0.09;

      const { stateNum, profile } = livePropsRef.current;
      smoothAccent[0] += (profile.rgb[0] - smoothAccent[0]) * 0.06;
      smoothAccent[1] += (profile.rgb[1] - smoothAccent[1]) * 0.06;
      smoothAccent[2] += (profile.rgb[2] - smoothAccent[2]) * 0.06;

      // Natural periodic blink every ~3.8s
      const blinkCycle = elapsed % 3.8;
      let blink = 0.0;
      if (blinkCycle > 3.58) {
        blink = Math.sin(((blinkCycle - 3.58) / 0.22) * Math.PI);
      }

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(
        uLook,
        currentLookRef.current.x,
        currentLookRef.current.y
      );
      gl.uniform1f(uOrbit, currentOrbitRef.current);
      gl.uniform1f(uState, stateNum);
      gl.uniform1f(uEmotion, profile.emotion ?? 0.0);
      gl.uniform3f(
        uAccent,
        smoothAccent[0],
        smoothAccent[1],
        smoothAccent[2]
      );
      gl.uniform1f(uHeartbeat, profile.heartbeat);
      gl.uniform1f(uBlink, blink);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  const activeProfile = MOOD_PROFILES[mood] || MOOD_PROFILES.calm;
  const caption =
    statusText ||
    (robotState === 'thinking'
      ? 'Thinking · Analyzing Your Query...'
      : robotState === 'listening'
      ? 'Listening · Reading Your Message...'
      : robotState === 'speaking'
      ? 'Responding · Sharing Health Guidance'
      : activeProfile.badge);

  return (
    <div className="pa-robot-stage">
      {webglSupported ? (
        <canvas
          ref={canvasRef}
          className="pa-robot-canvas"
          onMouseDown={(e) => {
            draggingRef.current = true;
            dragMovedRef.current = false;
            lastDragXRef.current = e.clientX;
          }}
          onClick={() => {
            if (!dragMovedRef.current && onWave) {
              onWave();
            }
          }}
          title="Drag to rotate · Click to wave"
        />
      ) : (
        <div className="pa-robot-fallback">
          <span>MyDoctor 3D Companion</span>
        </div>
      )}

      <div className="pa-robot-hud">
        <div className="pa-robot-status-pill">
          <span
            className="pa-robot-dot"
            style={{
              backgroundColor: `rgb(${Math.round(
                activeProfile.rgb[0] * 255
              )}, ${Math.round(activeProfile.rgb[1] * 255)}, ${Math.round(
                activeProfile.rgb[2] * 255
              )})`,
            }}
          />
          <span>{caption}</span>
        </div>
        <span className="pa-robot-hint">Drag to rotate · Click to wave</span>
      </div>
    </div>
  );
}
