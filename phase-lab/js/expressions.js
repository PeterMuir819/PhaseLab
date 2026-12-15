"use strict";

// Restricted math grammar. Each node returns a function of (input, parameters).
const functions = ["sin","cos","tan","tanh","abs","sqrt","exp","log","floor","ceil","round","sign","min","max"];
function compile(text) {
  const source = text.toLowerCase().replace(/^\s*(?:y|[a-z]\(x\))\s*=/,"")
    .replaceAll("π"," pi ").replace(/[×·]/g,"*").replaceAll("−","-").replaceAll("÷","/");
  const parts = source.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[a-z]+|[^\s]/g) || [];
  const tokens = parts.flatMap(part => /^(pi|[a-z])x$/.test(part) ? [part.slice(0,-1),"*","x"] : [part]);
  const names = new Set();
  let index = 0;
  function error(message) { throw new Error(message); }
  if (!tokens.length) error("Type a formula using x.");
  if (tokens.length > 80) error("Use a shorter formula.");
  function expect(token) {
    if (tokens[index++] !== token) error("Expected “" + token + "”.");
  }
  function atom() {
    const token = tokens[index++];
    if (!token) error("Finish the expression.");
    if (token === "-") {
      const operand = expression(3);
      return (x,v) => -operand(x,v);
    }
    if (token === "+") return expression(3);
    if (token === "(") {
      const inner = expression(0);
      expect(")");
      return inner;
    }
    if (token === "x") return x => x;
    if (token === "pi") return () => Math.PI;
    if (token === "e") return () => Math.E;
    if (Number.isFinite(Number(token))) {
      const value = Number(token);
      return () => value;
    }
    if (functions.includes(token)) {
      const fn = Math[token];
      expect("(");
      const first = expression(0);
      if (token === "min" || token === "max") {
        expect(",");
        const second = expression(0);
        expect(")");
        return (x,v) => fn(first(x,v),second(x,v));
      }
      expect(")");
      return (x,v) => fn(first(x,v));
    }
    if (/^[a-z]$/.test(token)) {
      names.add(token);
      if (names.size > 6) error("Use up to six sliders per row.");
      return (x,v) => v[token];
    }
    error("Unknown “" + token + "”. Use a*x for multiplication.");
  }
  function expression(minimum) {
    let left = atom();
    while (index < tokens.length) {
      const token = tokens[index];
      const implicit = /^[a-z(]/.test(token);
      const op = implicit ? "*" : token;
      const priority = {"+":1,"-":1,"*":2,"/":2,"^":3}[op];
      if (!priority || priority < minimum) break;
      if (!implicit) index++;
      const right = expression(op === "^" ? priority : priority+1);
      const prior = left;
      if (op === "+") left = (x,v) => prior(x,v)+right(x,v);
      if (op === "-") left = (x,v) => prior(x,v)-right(x,v);
      if (op === "*") left = (x,v) => prior(x,v)*right(x,v);
      if (op === "/") left = (x,v) => prior(x,v)/right(x,v);
      if (op === "^") left = (x,v) => prior(x,v)**right(x,v);
    }
    return left;
  }
  const calculate = expression(0);
  if (index !== tokens.length) error("Unexpected “" + tokens[index] + "”.");
  return {calculate,names:[...names]};
}
