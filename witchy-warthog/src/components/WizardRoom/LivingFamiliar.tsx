import React, { useEffect, useRef, useState } from 'react';
import type { CompanionId } from '../../profile/familiars';
import { cardPicture } from './cardPictures';
import { bend, LIVING, NET, restingNet, weigh, type Living, type Mood } from './living';

// Where the player is, as Companion.tsx sees it. It is read on every frame, so it stays outside React.
export interface Attention {
  x: number;
  y: number;
  isNapping: boolean;
  // When it was last petted, on the clock of performance.now().
  petted: number;
}

// The canvas is a little larger than the picture, so that nothing is cut off when it stretches.
const ROOM = 0.06;
const MAX_EYES = 2;

const VERTEX = `
attribute vec2 rest; attribute vec2 bent; varying vec2 at;
void main() { at = rest; vec2 p = (bent + ${ROOM}) / ${1 + ROOM * 2}; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.); }`;

// The picture, with a lid that comes down over each eye.
const FRAGMENT = `
precision highp float;
varying vec2 at; uniform sampler2D card; uniform float shut; uniform float pixel;
uniform vec4 eyes[${MAX_EYES}]; uniform vec4 lids[${MAX_EYES}];
void main() {
  vec4 color = texture2D(card, at);
  for (int i = 0; i < ${MAX_EYES}; i++) {
    if (eyes[i].z == 0. || shut < .01) continue;
    vec2 p = at - eyes[i].xy; float c = cos(lids[i].w), s = sin(lids[i].w);
    p = vec2(c * p.x + s * p.y, c * p.y - s * p.x) / eyes[i].zw;
    float soft = pixel / eyes[i].w;
    float inside = 1. - smoothstep(1. - soft, 1. + soft, length(p));
    float edge = mix(-1.3, .55, shut) + .35 * (1. - p.x * p.x);
    float lid = 1. - smoothstep(edge - soft, edge + soft, p.y);
    float line = 1. - smoothstep(.16, .16 + soft * 2., abs(p.y - edge));
    vec3 skin = lids[i].rgb * (1. - .22 * smoothstep(-1., .8, p.y));
    color.rgb = mix(color.rgb, mix(skin, vec3(.086, .047, .133), line), inside * max(lid, line) * color.a);
  }
  gl_FragColor = color;
}`;

const start = (canvas: HTMLCanvasElement, picture: HTMLImageElement, living: Living) => {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([kind, source]) => {
    const shader = gl.createShader(kind as number)!;
    gl.shaderSource(shader, source as string);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const place = (name: string) => gl.getUniformLocation(program, name);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const eyes = new Float32Array(MAX_EYES * 4);
  const lids = new Float32Array(MAX_EYES * 4);
  living.eyes.forEach(({ at, size, tilt, lid }, index) => {
    eyes.set([...at, ...size], index * 4);
    lids.set([...[1, 3, 5].map(from => parseInt(lid.slice(from, from + 2), 16) / 255), tilt], index * 4);
  });
  gl.uniform4fv(place('eyes'), eyes);
  gl.uniform4fv(place('lids'), lids);
  const [shut, pixel] = [place('shut'), place('pixel')];

  const rest = restingNet();
  const weights = weigh(living, rest);
  const bent = new Float32Array(rest.length);
  const corners: number[] = [];
  for (let row = 0; row < NET; row++) {
    for (let column = 0; column < NET; column++) {
      const knot = row * (NET + 1) + column;
      corners.push(knot, knot + 1, knot + NET + 1, knot + 1, knot + NET + 2, knot + NET + 1);
    }
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(corners), gl.STATIC_DRAW);
  const feed = (name: string, data: Float32Array, use: number) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, use);
    const slot = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0);
    return buffer;
  };
  feed('rest', rest, gl.STATIC_DRAW);
  feed('bent', bent, gl.DYNAMIC_DRAW);

  return {
    draw: (mood: Mood, closed: number) => {
      const size = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 3));
      if (canvas.width !== size) canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);
      gl.uniform1f(shut, closed);
      gl.uniform1f(pixel, (1 + ROOM * 2) / size);
      bend(living, rest, weights, mood, bent);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, bent);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, corners.length, gl.UNSIGNED_SHORT, 0);
    },
    end: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
};

const BLINK_S = 0.22;

// A familiar from its card that breathes, looks around, blinks and sleeps. It is the plain picture where it can't move.
const LivingFamiliar: React.FC<{ id: CompanionId; attention: React.RefObject<Attention> }> = ({ id, attention }) => {
  const stage = useRef<HTMLSpanElement>(null);
  const [isAlive, setIsAlive] = useState(false);

  useEffect(() => {
    const living = LIVING[id];
    if (!living || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Made here and not by React, because a canvas that has let go of its context can't be used again.
    const canvas = document.createElement('canvas');
    const picture = new Image();
    let scene: ReturnType<typeof start> = null;
    let frame = 0;
    let last = 0;
    let isInView = true;
    let nextBlink = 2;
    let clock = 0;
    let shut = 0;
    const mood: Mood = { lookX: 0, lookY: 0, sleep: 0, joy: 0, breath: 0, limb: 0 };
    // Everything glides through a middle step, so that it starts as gently as it ends.
    const middle = { lookX: 0, lookY: 0, sleep: 0, joy: 0 };
    const glide = (name: keyof typeof middle, goal: number, seconds: number, step: number) => {
      const part = 1 - Math.exp((-step * 2) / seconds);
      middle[name] += (goal - middle[name]) * part;
      mood[name] += (middle[name] - mood[name]) * part;
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      // After a pause it goes on from where it was.
      const step = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      const { x, y, isNapping, petted } = attention.current!;
      const sincePet = (now - petted) / 1000;
      clock += step;
      glide('lookX', x, 0.32, step);
      glide('lookY', y, 0.32, step);
      glide('sleep', isNapping ? 1 : 0, isNapping ? 1.4 : 0.5, step);
      glide('joy', sincePet < 1.1 ? 1 : 0, 0.35, step);
      mood.breath += step * (1 - 0.35 * mood.sleep);
      mood.limb += step * (1 + 0.9 * mood.joy - 0.4 * mood.sleep);

      if (clock > nextBlink + BLINK_S) nextBlink = clock + 2.4 + Math.random() * 3.6;
      const blink = clock > nextBlink ? Math.sin((Math.PI * (clock - nextBlink)) / BLINK_S) : 0;
      const isContent = isNapping || sincePet < 0.9;
      shut += ((isContent ? 1 : 0) - shut) * (1 - Math.exp(-step / (isNapping ? 0.3 : 0.06)));
      scene!.draw(mood, Math.max(shut, blink));
    };
    const run = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (scene && isInView) frame = requestAnimationFrame(tick);
    };
    const watcher = new IntersectionObserver(([entry]) => { isInView = entry.isIntersecting; run(); });
    const stop = (event: Event) => {
      event.preventDefault();
      scene = null;
      cancelAnimationFrame(frame);
      setIsAlive(false);
    };

    let isGone = false;
    picture.src = cardPicture(id)!;
    picture.decode().then(() => {
      if (isGone || !stage.current) return;
      stage.current.append(canvas);
      scene = start(canvas, picture, living);
      if (!scene) return canvas.remove();
      canvas.addEventListener('webglcontextlost', stop);
      scene.draw(mood, 0);
      setIsAlive(true);
      watcher.observe(stage.current);
      run();
    }).catch(() => undefined);

    return () => {
      isGone = true;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      canvas.removeEventListener('webglcontextlost', stop);
      scene?.end();
      canvas.remove();
      setIsAlive(false);
    };
  }, [id, attention]);

  return (
    <span ref={stage} className={`living-familiar ${isAlive ? 'alive' : ''}`}>
      <img src={cardPicture(id)} alt="" draggable={false} />
    </span>
  );
};

export default LivingFamiliar;
