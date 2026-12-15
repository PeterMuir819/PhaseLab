"use strict";

// Plot the unscaled math. Animation is deliberately slow for inspection.
const graph = $("graph");
const left = 52, bottom = 30;
const view = {start:0, duration:7, zoom:1, center:0};
let phase = 0, pointer = null;
function prepare(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}


// Use evenly spaced tick marks with readable decimal increments.
function ticks(start, end, count, draw) {
  const target = (end - start) / count;
  const base = 10 ** Math.floor(Math.log10(target));
  const step = base * [1, 2, 5, 10].find(n => n * base >= target);
  for (let i = Math.ceil(start / step); i <= Math.floor(end / step); i++) {
    draw(Number((i * step).toFixed(4)));
  }
}


function mini(canvas,fn,color) {
  const {ctx,width,height} = prepare(canvas);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i=0;i<=120;i++) ctx.lineTo(2+i*(width-4)/120,height*(0.5-0.4*fn(i/120)));
  ctx.stroke();
}
function icons() {
  mini($("logo"),p => Math.sin(2*tau*p)*Math.sin(Math.PI*p),"#77e6ca");
  document.querySelectorAll("#waves canvas").forEach((canvas,i) => {
    const name = Object.keys(waves)[i];
    mini(canvas,waves[name],name === shape ? "#77e6ca" : "#a2afbf");
  });
}
function valuesAt(u) {
  if (pressed("transfer")) {
    const result = processSample(u);
    return [u,result,result-u];
  }
  const position = u * Number($("pitch").value)/1000 + phase;
  const index = Math.floor((position-Math.floor(position))*size);
  const input = cycle.input[index];
  const output = cycle.raw[index];
  return [input,output,output-input];
}
function draw() {
  const {ctx,width,height} = prepare(graph);
  const w = width-left-20, h = height-bottom;
  if (w < 10 || h < 10) return;
  const half = 1.25/view.zoom;
  const y = value => h/2-(value-view.center)*h/(2*half);
  ctx.font = "12px monospace";
  ctx.textAlign = "center";
  ticks(view.start,view.start+view.duration,w/66, value => {
    const x = left+(value-view.start)*w/view.duration;
    ctx.fillStyle = value === 0 ? "#46515f" : "#252e39";
    ctx.fillRect(x,0,1,h);
    ctx.fillStyle = "#99aabb";
    ctx.fillText(value,x,h+20);
  });
  ctx.textAlign = "right";
  ticks(view.center-half,view.center+half,h/48,value => {
    ctx.fillStyle = value === 0 ? "#526074" : "#252e39";
    ctx.fillRect(left,y(value),w,1);
    ctx.fillStyle = "#99aabb";
    ctx.fillText(value,left-8,y(value)+4);
  });
  ctx.fillText(pressed("transfer")?"x":"ms",left-9,h+20);
  $("tip").hidden = true;
  if (!cycle && !pressed("transfer")) return;
  const samples = Array.from({length:w+1},(_,i) => valuesAt(view.start+i*view.duration/w));
  ctx.save();
  ctx.beginPath();
  ctx.rect(left,0,w,h);
  ctx.clip();
  const colors = ["#67b8ff","#ffab6b","#c697ff"];
  ["dry","wet","diff"].forEach((id,j) => {
    if (!pressed(id)) return;
    ctx.lineWidth = 2.25;
    ctx.strokeStyle = colors[j];
    ctx.beginPath();
    let gap = true;
    samples.forEach((values,i) => {
      const value = values[j];
      if (!Number.isFinite(value)) { gap = true; return; }
      if (gap) ctx.moveTo(left+i,y(value));
      else ctx.lineTo(left+i,y(value));
      gap = false;
    });
    ctx.stroke();
  });
  ctx.restore();
  if (pointer && pointer.x >= left && pointer.x <= w+left) {
    const i = Math.round(pointer.x-left);
    const unit = pressed("transfer") ? "x" : "ms";
    const labels = ["Input","Output","Δ"];
    ctx.fillStyle = "#a8bbcd90";
    ctx.fillRect(left+i,0,1,h);
    $("tip").textContent = (view.start+i*view.duration/w).toFixed(3)+" "+unit+"\n"+
      samples[i].map((value,j) => labels[j]+"  "+value.toFixed(4)).join("\n");
    $("tip").hidden = false;
    $("tip").style.left = clamp(pointer.x+12,0,Math.max(0,width-$("tip").offsetWidth-4))+"px";
    $("tip").style.top = clamp(pointer.y+10,0,h-94)+"px";
  }
}
function zoom(factor,anchor=0.5) {
  const original = view.duration;
  view.duration = clamp(original*factor,0.05,pressed("transfer")?10:50);
  view.start += anchor*(original-view.duration);
  draw();
}
function fit() {
  const transfer = pressed("transfer");
  view.duration = transfer ? 2.4 : 7;
  view.start = transfer ? -1.2 : 0;
  view.center = 0;
  let peak = 1;
  if (cycle || transfer) {
    for (let i=0;i<=500;i++) {
      const values = valuesAt(view.start+i*view.duration/500);
      ["dry","wet","diff"].forEach((id,j) => {
        if (pressed(id) && Number.isFinite(values[j])) peak = Math.max(peak,Math.abs(values[j]));
      });
    }
  }
  $("vertical").value = -Math.log2(peak);
  $("vertical").oninput();
}
$("vertical").oninput = () => {
  view.zoom = 2**Number($("vertical").value);
  draw();
};
$("fit").onclick = fit;
$("plus").onclick = () => zoom(0.5);
$("minus").onclick = () => zoom(2);
for (const id of ["time","transfer"]) $(id).onclick = () => {
  mark($("time"),id === "time");
  mark($("transfer"),id === "transfer");

  fit();
};
for (const id of ["dry","wet","diff","freeze"]) $(id).onclick = () => {
  mark($(id),!pressed(id));
  if (id === "freeze") {
    frozenTime = pressed("freeze") ? clock() : undefined;
    $("freeze").textContent = pressed("freeze")?"▶ Resume":"Ⅱ Freeze";
    update();
  }
  draw();
};
graph.onwheel = event => {
  event.preventDefault();
  zoom(event.deltaY>0 ? 1.15 : 1/1.15,clamp((event.offsetX-left)/(graph.clientWidth-left-20),0,1));
};
let drag;
graph.onpointerdown = event => {
  graph.setPointerCapture(event.pointerId);
  drag = {x:event.clientX,y:event.clientY,start:view.start,center:view.center};
};
graph.onlostpointercapture = () => { drag = null; };
graph.onpointermove = event => {
  if (drag) {
    view.start = drag.start-(event.clientX-drag.x)*view.duration/(graph.clientWidth-left-20);
    view.center = drag.center+(event.clientY-drag.y)*2.5/((graph.clientHeight-bottom)*view.zoom);
  }
  pointer = {x:event.offsetX,y:event.offsetY};
  draw();
};
graph.onpointerleave = () => { pointer = null; draw(); };
let previous = 0;
function animate(now) {
  if (now-previous >= 33) {
    if (!pressed("freeze") && !$("picker").open) {
      if (!pressed("transfer")) phase = (phase+Math.min(60,now-previous)/9000)%1;
      const modulated = rows.some(row => row.math.names.some(name => row.mods[name]?.enabled));
      if (modulated && cycle) update();
      else if (!pressed("transfer")) draw();
    }
    previous = now;
  }
  requestAnimationFrame(animate);
}
