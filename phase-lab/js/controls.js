"use strict";

// The preset picker and custom editor share the same function row.
function update() {
  try {
    applyMods(frozenTime ?? clock(),true);
    cycle = makeCycle(waves[shape],Number($("amp").value));
    $("peak").textContent = "Raw peak " + cycle.peak.toFixed(3);
    if (playing) report();
    if (!playing) status("Muted");
  } catch (error) {
    cycle = null;
    $("peak").textContent = "Check formula or range";
    mute(error.message+" · muted");
  }
  draw();
}
function sliders(row) {
  const box = row.card.querySelector(".controls");
  box.replaceChildren();
  for (const name of Object.keys(row.mods)) {
    if (!row.math.names.includes(name)) delete row.mods[name];
  }
  for (const name of row.math.names) {
    row.values[name] ??= 1;
    const field = document.createElement("div");
    field.className = "param";
    field.innerHTML = '<b></b><input type="range" min="-10" max="10" step=".01"><input type="number" min="-100" max="100" step="any">';
    field.querySelector("b").textContent = name;
    const [range,number] = field.querySelectorAll("input");
    function sync() {
      const span = Math.max(10,Math.abs(row.values[name]));
      range.min = -span;
      range.max = span;
      range.value = number.value = row.values[name];
    }
    sync();
    for (const control of [range,number]) control.setAttribute("aria-label",row.title+" "+name);
    range.oninput = () => {
      row.values[name] = Number(range.value);
      number.value = range.value;
      update();
    };
    number.onchange = () => {
      if (number.value && number.validity.valid) row.values[name] = Number(number.value);
      sync();
      update();
    };
    const button = document.createElement("button");
    button.textContent = "∿ LFO";
    button.title = "Modulate "+name+" with another wave";
    button.setAttribute("aria-label","Modulate "+name);
    field.append(button);
    box.append(field);
    const mod = row.mods[name] ??= {enabled:false,shape:"Sine",depth:1,rate:0.5,origin:clock()};
    mod.sweepStart ??= mod.origin;
    mark(button,mod.enabled);
    button.onclick = () => {
      mod.enabled = !mod.enabled;
      mod.origin = clock();
      mod.sweepStart = mod.origin;
      sliders(row);
      update();
    };
    if (mod.enabled) {
      const panel = document.createElement("div");
      mod.panel = panel;
      panel.className = "mod";
      panel.innerHTML = `
        <div class="row"><select></select><output class="reading"></output></div>
        <div class="scope">
          <canvas aria-label="LFO offset from center over two seconds, from minus ten to plus ten"></canvas>
          <div class="scale"><span>0 s</span><span class="count"></span><span>2 s</span></div>
        </div>
        <label>Rate<input type="range" min="0.05" max="12" step="0.05"><output></output></label>
        <label>Depth<input type="range" min="0" max="10" step="0.01"><output></output></label>
        <div class="law"></div>`;
      const select = panel.querySelector("select");
      select.setAttribute("aria-label",name+" modulation wave");
      for (const wave of Object.keys(waves)) {
        const option = document.createElement("option");
        option.textContent = wave;
        select.append(option);
      }
      select.value = mod.shape;
      const [rate,depth] = panel.querySelectorAll("input");
      const [rateText,depthText] = panel.querySelectorAll("label output");
      rate.value = mod.rate;
      depth.value = mod.depth;
      function describe() {
        const cycles = Number((mod.rate * scopeSeconds).toFixed(2));
        panel.querySelector(".count").textContent = cycles + (cycles === 1 ? " cycle" : " cycles");
        rateText.textContent = mod.rate.toFixed(2)+" Hz";
        depthText.textContent = "±"+mod.depth.toFixed(2);
        const wave = {Sine:"sin",Triangle:"tri",Square:"square",Saw:"saw"}[mod.shape];
        panel.querySelector(".law").textContent = name+"(t) = "+row.values[name]+" + "+mod.depth+" "+wave+"(2π · "+mod.rate+"t)";
      }
      range.addEventListener("input",describe);
      number.addEventListener("change",describe);
      select.onchange = rate.oninput = depth.oninput = () => {
        const now = clock();
        if (mod.rate !== Number(rate.value)) {
          const phase = phaseAt(mod,now);
          mod.rate = Number(rate.value);
          mod.origin = now-phase/mod.rate;
        }
        mod.depth = Number(depth.value);
        mod.shape = select.value;
        describe();
        update();
      };
      box.append(panel);
      describe();
    }
  }
}
function appendRow(title,text,initial=1) {
  if (rows.length >= 8) throw new Error("Remove a row before adding a ninth function.");
  const math = compile(text);
  const card = document.createElement("section");
  card.className = "card";
  card.innerHTML = `
    <div class="row"><b></b><div class="group">
      <button class="toggle" aria-pressed="false">Bypass</button>
      <button class="quiet reset" title="Reset formula and sliders">Reset</button>
      <button class="quiet remove" aria-label="Remove effect">✕</button>
    </div></div>
    <div class="expr"><span>y =</span><input type="text" maxlength="140" spellcheck="false" autocomplete="off"></div>
    <div role="alert" class="error"></div>
    <div class="controls" style="display:grid;gap:8px"></div>`;
  const row = {title,text,math,card,values:{a:initial},live:{},mods:{},off:false};
  rows.push(row);
  card.querySelector("b").textContent = title;
  const editor = card.querySelector("input");
  editor.setAttribute("aria-label",title+" expression");
  editor.value = text;
  const error = card.querySelector(".error");
  let timer;
  function apply() {
    clearTimeout(timer);
    try {
      row.math = compile(editor.value);
      row.text = editor.value;
      error.textContent = "";
      sliders(row);
      update();
    } catch (problem) {
      error.textContent = problem.message+" Using last valid formula.";
    }
  }
  editor.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(apply,350);
  };
  editor.onkeydown = event => {
    if (event.key === "Enter") apply();
    if (event.key === "Escape") {
      clearTimeout(timer);
      editor.value = row.text;
      error.textContent = "";
    }
  };
  card.querySelector(".toggle").onclick = event => {
    row.off = !row.off;
    mark(event.currentTarget,row.off);
    card.classList.toggle("off",row.off);
    update();
  };
  card.querySelector(".reset").onclick = () => {
    row.mods = {};
    row.values = {a:initial};
    editor.value = text;
    apply();
  };
  card.querySelector(".remove").onclick = () => {
    clearTimeout(timer);
    rows.splice(rows.indexOf(row),1);
    card.remove();
    $("problem").textContent = "";
    $("add").disabled = false;
    update();
  };
  $("chain").append(card);
  $("add").disabled = rows.length >= 8;
  sliders(row);
  update();
  if (rows.length > 1) card.scrollIntoView({block:"nearest"});
}
$("composer").onsubmit = event => {
  event.preventDefault();
  try {
    appendRow("Custom",$("custom").value);
    $("custom").value = "";
    $("problem").textContent = "";
  } catch (error) {
    $("problem").textContent = error.message;
  }
};
$("close").onclick = () => $("picker").close();
$("add").onclick = () => {
  $("picker").showModal();
  document.querySelectorAll("#choices canvas").forEach((canvas,i) => {
    const [,text,a] = presets[i];
    const math = compile(text);
    mini(canvas,p => math.calculate(p*2-1,{a}),"#ffab6b");
  });
};
for (const preset of presets) {
  const button = document.createElement("button");
  const label = document.createElement("small");
  label.textContent = preset[1];
  button.append(preset[0],document.createElement("canvas"),label);
  button.onclick = () => {
    $("picker").close();
    appendRow(...preset);
  };
  $("choices").append(button);
}
for (const name of Object.keys(waves)) {
  const button = document.createElement("button");
  button.append(document.createElement("canvas"),name);
  mark(button,name === shape);
  button.onclick = () => {
    shape = name;
    for (const option of $("waves").children) mark(option,option === button);
    update();
    icons();
  };
  $("waves").append(button);
}
$("amp").oninput = () => {
  $("amplitude").textContent = Number($("amp").value).toFixed(2);
  update();
};
$("pitch").oninput = () => {
  $("hz").value = $("pitch").value;

  draw();
};
$("hz").onchange = () => {
  if ($("hz").value) $("pitch").value = $("hz").value;
  $("pitch").oninput();
};
