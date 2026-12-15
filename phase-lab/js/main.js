"use strict";

window.addEventListener("resize",() => { applyMods(frozenTime ?? clock(),true); draw(); icons(); });
appendRow("Saturation","tanh(a*x)sin(b)",1.49);
rows[0].values.b = 0.85;
Object.assign(rows[0].mods.b,{enabled:true,depth:0.75,rate:0.5});
sliders(rows[0]);
update();
icons();
requestAnimationFrame(animate);
