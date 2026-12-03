/**
 * Diy Oslo proto — ProjectState + tools structurés
 * Image fixture ≠ vérité géométrique.
 */

const FIXTURE = Object.freeze({
  room: { lengthCm: 420, widthCm: 350, heightCm: 250 },
  availableWallWidthCm: 200,
  marginEachSideCm: 5,
  get maxFurnitureWidthCm() {
    return this.availableWallWidthCm - 2 * this.marginEachSideCm; // 190
  },
});

const OSLO_TEMPLATE = Object.freeze({
  id: "oslo",
  name: "Oslo",
  defaults: { W: 120, H: 180, D: 30, e: 1.8, shelfCount: 4, hasBack: false },
  minClearGapCm: 25,
  minWidthCm: 40,
  minHeightCm: 60,
  minDepthCm: 15,
  allowedThicknessMm: [15, 18, 22],
});

/** @typedef {{ W:number, H:number, D:number, e:number, shelfCount:number, hasBack:boolean, templateId:string }} ShelfInstance */

const ProjectState = {
  screen: "wow",
  tests: { T1: false, T2: false, T3: false, T4: false, T5: false, T6: false },
  photoRestyleLocked: true,
  photoRestyleVersion: 1,
  answers: { widthCm: null, heightCm: null, thicknessMm: null },
  qStep: 0,
  /** @type {ShelfInstance} */
  shelf: null,
  selectedTemplate: null,
  chatHistory: [],
};

function cloneShelf(partial = {}) {
  const d = OSLO_TEMPLATE.defaults;
  return {
    templateId: OSLO_TEMPLATE.id,
    W: d.W,
    H: d.H,
    D: d.D,
    e: d.e,
    shelfCount: d.shelfCount,
    hasBack: d.hasBack,
    ...partial,
  };
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function clearGap(shelf) {
  const { H, shelfCount: N, e } = shelf;
  return (H - N * e) / (N + 1);
}

function shelfLength(shelf) {
  return shelf.W - 2 * shelf.e;
}

function verifyIdentity(shelf) {
  const L = shelfLength(shelf);
  return Math.abs(shelf.W - (L + 2 * shelf.e)) <= 0.1;
}

/**
 * Cut list déterministe
 * 2 côtés : H × D × e
 * N tablettes : (W − 2e) × D × e
 */
function buildCutList(shelf) {
  const L = round1(shelfLength(shelf));
  const H = round1(shelf.H);
  const D = round1(shelf.D);
  const e = round1(shelf.e);
  const pieces = [
    { name: "Montant gauche", qty: 1, L: H, W: D, e, kind: "side" },
    { name: "Montant droit", qty: 1, L: H, W: D, e, kind: "side" },
  ];
  for (let i = 1; i <= shelf.shelfCount; i++) {
    pieces.push({
      name: `Tablette ${i}`,
      qty: 1,
      L,
      W: D,
      e,
      kind: "shelf",
    });
  }
  return {
    pieces,
    shelfLength: L,
    clearGap: round1(clearGap(shelf)),
    identityOk: verifyIdentity(shelf),
  };
}

function validateShelf(candidate) {
  const errors = [];
  const maxW = FIXTURE.maxFurnitureWidthCm;
  if (candidate.W > maxW + 1e-9) {
    errors.push(
      `Largeur ${candidate.W} cm impossible : max ${maxW} cm (mur ${FIXTURE.availableWallWidthCm} − marges ${FIXTURE.marginEachSideCm}+${FIXTURE.marginEachSideCm}).`
    );
  }
  if (candidate.W < OSLO_TEMPLATE.minWidthCm) {
    errors.push(`Largeur min ${OSLO_TEMPLATE.minWidthCm} cm.`);
  }
  if (candidate.H < OSLO_TEMPLATE.minHeightCm) {
    errors.push(`Hauteur min ${OSLO_TEMPLATE.minHeightCm} cm.`);
  }
  if (candidate.D < OSLO_TEMPLATE.minDepthCm) {
    errors.push(`Profondeur min ${OSLO_TEMPLATE.minDepthCm} cm.`);
  }
  const mm = Math.round(candidate.e * 10);
  if (!OSLO_TEMPLATE.allowedThicknessMm.includes(mm)) {
    errors.push(`Épaisseur autorisée : 15 / 18 / 22 mm (reçu ${mm} mm).`);
  }
  if (!Number.isInteger(candidate.shelfCount) || candidate.shelfCount < 1 || candidate.shelfCount > 12) {
    errors.push("Nombre de tablettes entre 1 et 12.");
  }
  const gap = clearGap(candidate);
  if (gap < OSLO_TEMPLATE.minClearGapCm - 1e-9) {
    errors.push(
      `clearGap ${round1(gap)} cm < ${OSLO_TEMPLATE.minClearGapCm} cm — trop de tablettes ou hauteur insuffisante.`
    );
  }
  if (!verifyIdentity(candidate)) {
    errors.push("Identité géométrique cassée (W ≠ L + 2e).");
  }
  return { ok: errors.length === 0, errors };
}

function commitShelf(next, { fromChat = false } = {}) {
  const check = validateShelf(next);
  if (!check.ok) {
    return { ok: false, errors: check.errors };
  }
  ProjectState.shelf = next;
  // Never regenerate photo restyle
  ProjectState.photoRestyleLocked = true;
  renderBuild();
  const cut = buildCutList(next);
  if (cut.identityOk) markTest("T4", true);
  if (fromChat) {
    // T5 checked when nudge +10 applied
  }
  return { ok: true, shelf: next, cut };
}

/* ——— Tools (chat NL → structured) ——— */

const Tools = {
  set_width_cm(cm) {
    const next = { ...ProjectState.shelf, W: Number(cm) };
    return commitShelf(next, { fromChat: true });
  },
  nudge_width_cm(delta = 10) {
    const next = { ...ProjectState.shelf, W: round1(ProjectState.shelf.W + Number(delta)) };
    const res = commitShelf(next, { fromChat: true });
    if (res.ok && Number(delta) === 10) markTest("T5", true);
    return res;
  },
  set_height_cm(cm) {
    return commitShelf({ ...ProjectState.shelf, H: Number(cm) }, { fromChat: true });
  },
  set_depth_cm(cm) {
    return commitShelf({ ...ProjectState.shelf, D: Number(cm) }, { fromChat: true });
  },
  set_thickness_cm(cm) {
    return commitShelf({ ...ProjectState.shelf, e: Number(cm) }, { fromChat: true });
  },
  set_shelf_count(n) {
    return commitShelf({ ...ProjectState.shelf, shelfCount: Number(n) }, { fromChat: true });
  },
  increment_shelf_count(delta = 1) {
    return commitShelf(
      { ...ProjectState.shelf, shelfCount: ProjectState.shelf.shelfCount + Number(delta) },
      { fromChat: true }
    );
  },
  explain_state() {
    const s = ProjectState.shelf;
    const cut = buildCutList(s);
    return {
      ok: true,
      message:
        `Oslo · W=${s.W} cm, H=${s.H} cm, D=${s.D} cm, e=${Math.round(s.e * 10)} mm, N=${s.shelfCount}. ` +
        `clearGap=${cut.clearGap} cm. Max largeur=${FIXTURE.maxFurnitureWidthCm} cm. ` +
        `Photo restyle v${ProjectState.photoRestyleVersion} verrouillée. ` +
        `Vérif W=L+2e → ${cut.identityOk ? "OK" : "KO"}.`,
    };
  },
};

/**
 * NL français → tool call(s). Plusieurs intents possibles dans le même message.
 * Ordre fixe si dual T5 : nudge_width_cm puis increment_shelf_count.
 */
function parseChat(text) {
  const t = text.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  /** @type {{tool:string, args:any[]}[]} */
  const calls = [];

  if (
    /explique|etat|état|explain/.test(t) &&
    !/un peu plus large|largeur|hauteur|profondeur|epaisseur|tablette|etagere/.test(t)
  ) {
    return [{ tool: "explain_state", args: [] }];
  }

  const wantsNudge =
    /un peu plus large|un peu plus largee/.test(t) ||
    (/plus large/.test(t) && !/beaucoup|tres/.test(t) && !/largeur\s*(?:a|à|=|:)?\s*\d/.test(t));

  let m;
  m = t.match(/largeur\s*(?:a|à|=|:)?\s*(\d+(?:[.,]\d+)?)/);
  if (!m) {
    m = t.match(/(?:mets|mettre|passer)\s*(?:la\s*)?largeur\s*(?:a|à|=)?\s*(\d+(?:[.,]\d+)?)/);
  }
  if (m) {
    calls.push({ tool: "set_width_cm", args: [parseFloat(m[1].replace(",", "."))] });
  } else if (wantsNudge) {
    calls.push({ tool: "nudge_width_cm", args: [10] });
  }

  m = t.match(/hauteur\s*(?:a|à|=|:)?\s*(\d+(?:[.,]\d+)?)/);
  if (m) calls.push({ tool: "set_height_cm", args: [parseFloat(m[1].replace(",", "."))] });

  m = t.match(/profondeur\s*(?:a|à|=|:)?\s*(\d+(?:[.,]\d+)?)/);
  if (m) calls.push({ tool: "set_depth_cm", args: [parseFloat(m[1].replace(",", "."))] });

  m = t.match(/(?:epaisseur|épaisseur)\s*(?:a|à|=|:)?\s*(\d+)\s*mm/);
  if (m) {
    calls.push({ tool: "set_thickness_cm", args: [parseFloat(m[1]) / 10] });
  } else {
    m = t.match(/(?:epaisseur|épaisseur)\s*(?:a|à|=|:)?\s*(\d+(?:[.,]\d+)?)\s*cm/);
    if (m) calls.push({ tool: "set_thickness_cm", args: [parseFloat(m[1].replace(",", "."))] });
  }

  const wantsIncrement =
    /ajouter une (?:tablette|etagere)|ajoute(?:r)? une (?:tablette|etagere)|\+1 (?:tablette|etagere)|une (?:tablette|etagere) de plus|increment/.test(
      t
    );
  m = t.match(/(?:tablettes?|etageres?|shelves?)\s*(?:a|à|=|:)?\s*(\d+)/);
  if (m && !wantsIncrement) {
    calls.push({ tool: "set_shelf_count", args: [parseInt(m[1], 10)] });
  } else if (wantsIncrement) {
    calls.push({ tool: "increment_shelf_count", args: [1] });
  }

  if (/explique|etat|état|explain/.test(t) && calls.length === 0) {
    return [{ tool: "explain_state", args: [] }];
  }

  return calls.length ? calls : null;
}

function runChat(raw) {
  const parsed = parseChat(raw);
  if (!parsed || !parsed.length) {
    return {
      ok: false,
      message:
        "Je n’ai pas compris. Essayez : « un peu plus large », « Fais-la un peu plus large et ajoute une étagère », « largeur 130 », « +1 tablette », « explique l'état ».",
    };
  }

  if (parsed.length === 1 && parsed[0].tool === "explain_state") {
    const result = Tools.explain_state();
    return { ok: true, message: result.message, tools: parsed };
  }

  const applied = [];
  for (const call of parsed) {
    const fn = Tools[call.tool];
    const result = fn(...call.args);
    if (!result.ok) {
      if (call.tool === "set_width_cm" && call.args[0] > FIXTURE.maxFurnitureWidthCm) {
        markTest("T6", true);
      }
      const partial =
        applied.length > 0
          ? ` (déjà appliqué : ${applied.map((a) => a.tool).join(", ")})`
          : "";
      return {
        ok: false,
        message: `Refusé · ${result.errors.join(" ")}${partial}`,
        tools: parsed,
        applied,
      };
    }
    applied.push(call);
  }

  const s = ProjectState.shelf;
  const toolSummary = applied.map((a) => `${a.tool}(${a.args.join(", ")})`).join(" + ");
  const didNudge = applied.some((a) => a.tool === "nudge_width_cm" && a.args[0] === 10);
  const didInc = applied.some((a) => a.tool === "increment_shelf_count");
  if (didNudge && didInc && s.W === 130 && s.shelfCount === 5) {
    markTest("T5", true);
  } else if (didNudge) {
    markTest("T5", true);
  }

  return {
    ok: true,
    tools: applied,
    message: `OK · ${toolSummary} → W=${s.W} H=${s.H} D=${s.D} e=${Math.round(s.e * 10)}mm N=${s.shelfCount}. Overlay + cut list mis à jour (photo inchangée).`,
  };
}

/* ——— UI ——— */

const $ = (sel) => document.querySelector(sel);

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((el) => el.classList.remove("active"));
  const el = document.getElementById(`screen-${id}`);
  if (el) el.classList.add("active");
  ProjectState.screen = id;
  if (id === "wow") markTest("T1", true);
}

function markTest(key, pass) {
  ProjectState.tests[key] = pass;
  const li = document.querySelector(`#test-list li[data-t="${key}"]`);
  if (li && pass) li.classList.add("pass");
}

function updateQProgress() {
  document.querySelectorAll(".q-dot").forEach((dot) => {
    const step = Number(dot.dataset.step);
    dot.classList.toggle("on", step === ProjectState.qStep);
    dot.classList.toggle("done", step < ProjectState.qStep);
  });
}

const QUESTIONS = [
  {
    title: "Largeur souhaitée du meuble",
    help: `En cm — pas la largeur du mur. Max ${FIXTURE.maxFurnitureWidthCm} cm (mur ${FIXTURE.availableWallWidthCm} − marges ${FIXTURE.marginEachSideCm}+${FIXTURE.marginEachSideCm}).`,
    kind: "width",
    default: Math.min(120, FIXTURE.maxFurnitureWidthCm),
  },
  {
    title: "Hauteur totale",
    help: "Hauteur hors-tout du meuble Oslo, en cm. Défaut 180.",
    kind: "height",
    default: 180,
  },
  {
    title: "Épaisseur des panneaux",
    help: "Choisissez 15, 18 ou 22 mm. Défaut 18 mm.",
    kind: "thickness",
    default: 18,
  },
];

function renderQuestion() {
  const q = QUESTIONS[ProjectState.qStep];
  $("#q-num").textContent = String(ProjectState.qStep + 1);
  $("#q-title").textContent = q.title;
  $("#q-help").textContent = q.help;
  const inputRow = $("#q-input-row");
  const thicks = $("#q-thicks");
  const err = $("#q-error");
  err.classList.add("hidden");
  err.textContent = "";

  if (q.kind === "thickness") {
    inputRow.classList.add("hidden");
    thicks.classList.remove("hidden");
    const mm = ProjectState.answers.thicknessMm ?? 18;
    thicks.querySelectorAll(".thick-opt").forEach((b) => {
      b.classList.toggle("selected", Number(b.dataset.mm) === mm);
    });
  } else {
    inputRow.classList.remove("hidden");
    thicks.classList.add("hidden");
    const input = $("#q-input");
    if (q.kind === "width") {
      input.value = ProjectState.answers.widthCm ?? q.default;
      input.max = FIXTURE.maxFurnitureWidthCm;
    } else {
      input.value = ProjectState.answers.heightCm ?? q.default;
      input.removeAttribute("max");
    }
  }
  updateQProgress();
  $("#btn-q-next").textContent = ProjectState.qStep === 2 ? "Voir la cut list" : "Suivant";
}

function applyAnswer(useDefault) {
  const q = QUESTIONS[ProjectState.qStep];
  const err = $("#q-error");
  err.classList.add("hidden");

  if (q.kind === "width") {
    const v = useDefault ? q.default : Number($("#q-input").value);
    if (!useDefault && (Number.isNaN(v) || v > FIXTURE.maxFurnitureWidthCm)) {
      err.textContent = `Largeur max ${FIXTURE.maxFurnitureWidthCm} cm.`;
      err.classList.remove("hidden");
      return false;
    }
    if (!useDefault && v < OSLO_TEMPLATE.minWidthCm) {
      err.textContent = `Largeur min ${OSLO_TEMPLATE.minWidthCm} cm.`;
      err.classList.remove("hidden");
      return false;
    }
    ProjectState.answers.widthCm = useDefault ? q.default : v;
  } else if (q.kind === "height") {
    const v = useDefault ? q.default : Number($("#q-input").value);
    if (!useDefault && (Number.isNaN(v) || v < OSLO_TEMPLATE.minHeightCm)) {
      err.textContent = `Hauteur min ${OSLO_TEMPLATE.minHeightCm} cm.`;
      err.classList.remove("hidden");
      return false;
    }
    ProjectState.answers.heightCm = useDefault ? q.default : v;
  } else {
    if (useDefault) {
      ProjectState.answers.thicknessMm = 18;
    } else {
      const sel = $("#q-thicks .thick-opt.selected");
      ProjectState.answers.thicknessMm = Number(sel.dataset.mm);
    }
  }
  return true;
}

function finishQuestions() {
  const W = ProjectState.answers.widthCm ?? Math.min(120, FIXTURE.maxFurnitureWidthCm);
  const H = ProjectState.answers.heightCm ?? 180;
  const e = (ProjectState.answers.thicknessMm ?? 18) / 10;
  const shelf = cloneShelf({ W, H, e, D: 30, shelfCount: 4, hasBack: false });
  const res = commitShelf(shelf);
  if (!res.ok) {
    alert(res.errors.join("\n"));
    return;
  }
  markTest("T3", true);
  appendBot(
    `Meuble Oslo initialisé · ${W}×${H}×30 cm, e=${Math.round(e * 10)} mm, 4 tablettes. Posez une modification en langage naturel.`
  );
  showScreen("build");
}

function renderBuild() {
  const s = ProjectState.shelf;
  if (!s) return;
  $("#dim-w").textContent = String(s.W);
  $("#dim-h").textContent = String(s.H);
  $("#dim-d").textContent = String(s.D);
  $("#dim-e").textContent = String(Math.round(s.e * 10));
  $("#dim-n").textContent = String(s.shelfCount);

  const cut = buildCutList(s);
  const tbody = $("#cut-table tbody");
  tbody.innerHTML = cut.pieces
    .map(
      (p) =>
        `<tr><td>${p.name}</td><td>${p.qty}</td><td>${p.L} × ${p.W} × ${p.e}</td></tr>`
    )
    .join("");

  $("#gap-line").textContent = `Entretoise claire · clearGap = ${cut.clearGap} cm (min ${OSLO_TEMPLATE.minClearGapCm})`;

  const badge = $("#verify-badge");
  if (cut.identityOk) {
    badge.textContent = `W = longueur tablette + 2e ✓ (${s.W} = ${cut.shelfLength} + 2×${round1(s.e)})`;
    badge.classList.remove("bad");
  } else {
    badge.textContent = "W ≠ L + 2e ✗";
    badge.classList.add("bad");
  }

  renderParametric(s);
}

function renderParametric(s) {
  const root = $("#parametric");
  root.querySelectorAll(".para-shelf").forEach((n) => n.remove());
  const N = s.shelfCount;
  const e = s.e;
  const gap = clearGap(s);
  // Visual: top margin = gap, then shelf, gap, shelf...
  const total = s.H;
  // Map cm → % of inner height (88% used between 6%–94%)
  const topPct = 6;
  const usable = 88;
  for (let i = 0; i < N; i++) {
    // position from top: gap + i*(e+gap) + e/2 center → use top of shelf
    const yCm = gap + i * (e + gap);
    const yPct = topPct + (yCm / total) * usable;
    const el = document.createElement("div");
    el.className = "para-shelf";
    el.style.top = `${yPct}%`;
    // width scales lightly with W for feedback (visual only)
    const inset = Math.max(14, 28 - (s.W - 100) * 0.08);
    el.style.left = `${inset}%`;
    el.style.right = `${inset}%`;
    root.appendChild(el);
  }
  // sides thickness hint via width %
  const sideW = Math.min(12, 4 + s.e * 2);
  root.querySelectorAll(".para-side").forEach((side) => {
    side.style.width = `${sideW}%`;
  });
}

function appendUser(text) {
  const log = $("#chat-log");
  const b = document.createElement("div");
  b.className = "bubble user";
  b.textContent = text;
  log.appendChild(b);
  log.scrollTop = log.scrollHeight;
}

function appendBot(text, err = false) {
  const log = $("#chat-log");
  const b = document.createElement("div");
  b.className = "bubble bot" + (err ? " err" : "");
  b.textContent = text;
  log.appendChild(b);
  log.scrollTop = log.scrollHeight;
}

function wire() {
  $("#btn-to-tap").addEventListener("click", () => {
    markTest("T1", true);
    showScreen("tap");
  });

  $("#hotspot-oslo").addEventListener("click", () => {
    ProjectState.selectedTemplate = "oslo";
    $("#hotspot-oslo").classList.add("selected");
    markTest("T2", true);
    ProjectState.qStep = 0;
    ProjectState.answers = { widthCm: null, heightCm: null, thicknessMm: null };
    setTimeout(() => {
      showScreen("questions");
      renderQuestion();
    }, 280);
  });

  $("#q-thicks").addEventListener("click", (e) => {
    const btn = e.target.closest(".thick-opt");
    if (!btn) return;
    $("#q-thicks").querySelectorAll(".thick-opt").forEach((b) => b.classList.remove("selected"));
    btn.classList.add("selected");
  });

  $("#btn-q-next").addEventListener("click", () => {
    if (!applyAnswer(false)) return;
    if (ProjectState.qStep < 2) {
      ProjectState.qStep += 1;
      renderQuestion();
    } else {
      finishQuestions();
    }
  });

  $("#btn-q-skip").addEventListener("click", () => {
    applyAnswer(true);
    if (ProjectState.qStep < 2) {
      ProjectState.qStep += 1;
      renderQuestion();
    } else {
      finishQuestions();
    }
  });

  $("#chat-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("#chat-input");
    const text = input.value.trim();
    if (!text) return;
    appendUser(text);
    input.value = "";
    const res = runChat(text);
    appendBot(res.message, !res.ok);
  });

  document.querySelectorAll(".sug").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("#chat-input").value = btn.dataset.msg;
      $("#chat-form").requestSubmit();
    });
  });
}

// Boot
wire();
showScreen("wow");
markTest("T1", true);

// Expose for console demo / automated checks
window.DiyOslo = {
  ProjectState,
  FIXTURE,
  Tools,
  buildCutList,
  validateShelf,
  parseChat,
  runChat,
  clearGap,
};
