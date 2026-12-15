"use strict";

const rows = [];
let shape = "Sine";
const size = 2048;

// Keep slider centers separate from the instantaneous values used by the math.
function clock() {
  return performance.now()/1000;
}
function phaseAt(mod,time) {
  const turns = (time-mod.origin)*mod.rate;
  return turns-Math.floor(turns);
}
// A separate sweep clock keeps the playhead steady during rate edits.
// The oscillator still uses the same phase calculation as the audio engine.
const scopeSeconds = 2;
function drawLfo(mod,time,offset) {
  const canvas = mod.panel.querySelector("canvas");
  const {ctx,width,height} = prepare(canvas);
  const leftEdge = 29;
  const plotWidth = width-leftEdge-7;
  if (plotWidth < 1 || height < 20) return;
  const elapsed = time - mod.sweepStart;
  const progress = elapsed/scopeSeconds - Math.floor(elapsed/scopeSeconds);
  const start = time-progress*scopeSeconds;
  const x = fraction => leftEdge+fraction*plotWidth;
  const y = value => height/2-value*(height/2-10)/10;

  ctx.font = "10px monospace";
  ctx.textAlign = "right";
  for (let i=0; i<=8; i++) {
    ctx.fillStyle = i%2 ? "#1b2a32" : "#283943";
    ctx.fillRect(x(i/8),y(10),1,y(-10)-y(10));
  }
  for (const tick of [-10,-5,0,5,10]) {
    ctx.fillStyle = tick === 0 ? "#50646e" : "#273943";
    ctx.fillRect(leftEdge,y(tick),plotWidth,1);
    if (tick%10 === 0) {
      ctx.fillStyle = "#9cb3c1";
      ctx.fillText(tick === 10 ? "+10" : String(tick),leftEdge-6,y(tick)+3);
    }
  }

  const wave = waves[mod.shape];
  const steps = Math.max(512,plotWidth*3);
  ctx.beginPath();
  for (let i=0; i<=steps; i++) {
    const fraction = i/steps;
    const phase = phaseAt(mod,start+fraction*scopeSeconds);
    ctx.lineTo(x(fraction),y(mod.depth*wave(phase)));
  }
  ctx.strokeStyle = "#77e6ca";
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.lineTo(x(1),y(0));
  ctx.lineTo(x(0),y(0));
  ctx.fillStyle = "#77e6ca1a";
  ctx.fill();

  ctx.fillStyle = "#f1f9ffcc";
  ctx.fillRect(x(progress)-0.75,3,1.5,height-6);
  ctx.beginPath();
  ctx.arc(x(progress),y(offset),3.5,0,tau);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#143c36";
  ctx.lineWidth = 1;
  ctx.stroke();
}
function applyMods(time,show=false) {
  let moving = false;
  for (const row of rows) {
    for (const name of row.math.names) {
      const mod = row.mods[name];
      let value = row.values[name];
      if (mod?.enabled) {
        const p = phaseAt(mod,time);
        value += mod.depth*waves[mod.shape](p);
        if (!row.off) moving = true;
        if (show) {
          mod.panel.querySelector(".reading").textContent = name+" = "+value.toFixed(3);
          drawLfo(mod,time,value-row.values[name]);
        }
      }
      row.live[name] = value;
    }
  }
  return moving;
}
function processSample(x) {
  for (const row of rows) {
    if (row.off) continue;
    x = row.math.calculate(x,row.live);
    if (!Number.isFinite(x) || Math.abs(x) > 1e6) return NaN;
  }
  return x;
}
