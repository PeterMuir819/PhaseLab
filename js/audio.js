"use strict";

// Compute one cycle offline. Only validated, centered, peak-bounded samples enter Web Audio.
function makeCycle(wave, amplitude) {
  const input = new Float64Array(size);
  const raw = new Float64Array(size);
  const audio = new Float32Array(size);
  let mean = 0, peak = 0, centeredPeak = 0;
  for (let i=0; i<size; i++) {
    input[i] = wave(i/size)*amplitude;
    raw[i] = processSample(input[i]);
    if (!Number.isFinite(raw[i])) throw new Error("Undefined or extreme output");
    mean += raw[i]/size;
    peak = Math.max(peak, Math.abs(raw[i]));
  }
  for (const value of raw) centeredPeak = Math.max(centeredPeak,Math.abs(value-mean));
  const scale = 1/Math.max(1,centeredPeak);
  for (let i=0; i<size; i++) audio[i] = (raw[i]-mean)*scale;
  return {input,raw,audio,peak,limited:scale<1};
}

// Schedule short, contiguous buffers against the audio clock. Crossfade
// neighboring cycles so changing a parameter never restarts the oscillator.
let context, master, cycle, frozenTime;
let playing = false;
let generation = 0;
let scheduler, nextStart, timeOffset, lastTable, lastPitch;
let carrier = 0;
const scheduled = new Set();
function status(message, warning = false) {
  $("status").textContent = message;
  $("status").classList.toggle("warn",warning);
}
function report() {
  if (!playing) return;
  if (cycle.limited) status("Peak reduced",true);
  else if (cycle.audio.every(x => Math.abs(x)<1e-7)) status("Silent after DC removal");
  else status("Playing");
}
function setLevel() {
  const db = clamp(Number($("master").value),-60,-18);
  $("level").textContent = db+" dB";
  if (master) master.gain.setTargetAtTime(10**(db/20),context.currentTime,0.012);
}

function mute(reason) {
  playing = false;
  generation++;
  clearInterval(scheduler);
  if (master) master.gain.setTargetAtTime(0,context.currentTime,0.002);
  for (const source of scheduled) source.stop(context.currentTime+0.01);
  scheduled.clear();
  $("play").textContent = "▶ Play";
  $("play").classList.remove("live");
  status(reason || "Muted",Boolean(reason));
}
function tableSample(table,p) {
  const position = p*size;
  const index = Math.floor(position);
  const fraction = position-index;
  return (1-fraction)*table[index]+fraction*table[(index+1)%size];
}
function renderBlock(start,sampleRate) {
  const step = Math.round(sampleRate*0.005);
  const samples = new Float32Array(step*5);
  const pitch = Number($("pitch").value);
  const amplitude = Number($("amp").value);
  for (let offset=0; offset<samples.length; offset+=step) {
    const moving = applyMods(start+(offset+step)/sampleRate);
    const next = moving ? makeCycle(waves[shape],amplitude).audio : cycle.audio;
    for (let j=0;j<step;j++) {
      const mix = j/step;
      const oldValue = tableSample(lastTable,carrier);
      const newValue = tableSample(next,carrier);
      samples[offset+j] = oldValue+(newValue-oldValue)*mix;
      if (!Number.isFinite(samples[offset+j])) throw new Error("Invalid sample");
      carrier = (carrier+(lastPitch+(pitch-lastPitch)*mix)/sampleRate)%1;
    }
    lastPitch = pitch;
    lastTable = next;
  }
  return samples;
}
function queueAudio() {
  if (!playing || !cycle) return;
  try {
    const now = context.currentTime;
    if (nextStart < now) {
      nextStart = now+0.01;
      lastTable = new Float32Array(size);
    }
    while (nextStart < now+0.075) {
      const samples = renderBlock(nextStart+timeOffset,context.sampleRate);
      const buffer = context.createBuffer(1,samples.length,context.sampleRate);
      buffer.copyToChannel(samples,0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(master);
      scheduled.add(source);
      source.onended = () => { scheduled.delete(source); source.disconnect(); };
      source.start(nextStart);
      nextStart += buffer.duration;
    }
  } catch (error) {
    mute(error.message+" · muted");
  } finally {
    applyMods(frozenTime ?? clock());
  }
}
async function toggleAudio() {
  if (playing) return mute();
  if (!cycle) return status("Check the equations",true);
  const ticket = ++generation;
  playing = true;
  $("play").textContent = "■ Mute";
  $("play").classList.add("live");
  try {
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0;
      master.connect(context.destination);
      context.onstatechange = () => {
        if (playing && context.state !== "running") mute("Audio paused");
      };
    }
    await context.resume();
    if (ticket !== generation || !playing) return;
    setLevel();
    nextStart = context.currentTime+0.015;
    timeOffset = clock()-context.currentTime;
    lastPitch = Number($("pitch").value);
    lastTable = new Float32Array(size);
    carrier = 0;
    scheduler = setInterval(queueAudio,15);
    queueAudio();
    report();
  } catch {
    mute("Audio unavailable");
  }
}
$("play").onclick = toggleAudio;
$("master").oninput = setLevel;
document.addEventListener("visibilitychange",() => { if (document.hidden && playing) mute(); });
window.addEventListener("pagehide",() => mute());
document.addEventListener("keydown",event => {
  if (event.code === "Space" && event.target === document.body && !$("picker").open) {
    event.preventDefault();
    if (!event.repeat) toggleAudio();
  }
});
