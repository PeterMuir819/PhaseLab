"use strict";
const $ = id => document.getElementById(id);
const pressed = id => $(id).getAttribute("aria-pressed") === "true";
const mark = (element, value) => element.setAttribute("aria-pressed",value);
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
const tau = Math.PI * 2;
const presets = [
  ["Saturation","tanh(a*x)",2],
  ["Gain","a*x",0.6],
  ["Clipping","max(-a,min(a,x))",0.45],
  ["Sine fold","sin(a*x)",3],
  ["Rectify","abs(x)",1],
  ["Soft clip","x/(1+a*abs(x))",1]
];
const waves = {
  Sine: p => Math.sin(tau*p),
  Triangle: p => 1-4*Math.abs(p-0.5),
  Saw: p => 2*p-1,
  Square: p => p < 0.5 ? 1 : -1
};
