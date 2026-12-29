// Google Apps Script web-app URL. Empty = form shows a setup error.
const APPLY_ENDPOINT = "https://script.google.com/macros/s/AKfycbwcPNXXqDbX_0zyKDqePOhPTyfijKoU_-VjIHmLYRZwT4s8b7-87Fzfkkj1mmNEgang2A/exec";
const MAX_TOTAL_MB = 20;

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const $ = s => document.querySelector(s);

/* ---------- Publications ---------- */
async function initPublications(root) {
  const pubs = await (await fetch("data/publications.json")).json();
  const tabs = root.querySelectorAll(".cat-tabs button");
  const years = root.querySelector(".years");
  const list = root.querySelector("#pub-list");
  const search = root.querySelector("#pub-search");
  const count = root.querySelector(".pub-count");
  let cat = "articles";

  const item = (p, i) => `<li>
    <div class="t">${esc(p.title)}</div>
    <div class="a">${esc(p.authors)}</div>
    <div class="i">${p.info}</div>
    <div class="l">
      ${p.doi ? `<a href="https://doi.org/${esc(p.doi)}">DOI: ${esc(p.doi)} ↗</a>` : ""}
      ${p.link ? `<a href="${esc(p.link)}">Research Collection ↗</a>` : ""}
      ${p.abstract ? `<button type="button" aria-expanded="false" aria-controls="abs-${i}">Abstract +</button>` : ""}
    </div>
    ${p.abstract ? `<p class="abs" id="abs-${i}" hidden>${esc(p.abstract)}</p>` : ""}
  </li>`;

  function render() {
    const q = search.value.trim().toLowerCase();
    const rows = pubs.filter(p => p.category === cat &&
      (!q || `${p.title} ${p.authors} ${p.info} ${p.year}`.toLowerCase().includes(q)));
    count.textContent = `${rows.length} ${rows.length === 1 ? "result" : "results"}`;
    const byYear = new Map();
    for (const p of rows) {
      const y = p.year ?? "Forthcoming";
      byYear.set(y, [...(byYear.get(y) || []), p]);
    }
    years.innerHTML = [...byYear.keys()].map(y => `<a href="#y-${y}">${y}</a>`).join("");
    list.innerHTML = [...byYear].map(([y, ps]) =>
      `<h2 class="year" id="y-${y}">${y}</h2><ul class="pubs">${ps.map(p => item(p, pubs.indexOf(p))).join("")}</ul>`).join("")
      || "<p>No match. Try another word or clear the search.</p>";
  }

  list.addEventListener("click", e => {
    const b = e.target.closest("button[aria-controls]");
    if (!b) return;
    const open = b.getAttribute("aria-expanded") !== "true";
    b.setAttribute("aria-expanded", open);
    b.textContent = open ? "Abstract −" : "Abstract +";
    document.getElementById(b.getAttribute("aria-controls")).hidden = !open;
  });
  tabs.forEach(b => b.addEventListener("click", () => {
    tabs.forEach(t => t.setAttribute("aria-selected", t === b));
    cat = b.dataset.cat;
    render();
  }));
  search.addEventListener("input", render);
  render();
}

/* ---------- Positions ---------- */
const loadThemes = async () => (await fetch("data/positions.json")).json();

async function initPositions(root) {
  const themes = await loadThemes();
  root.innerHTML = themes.map(t => `<section class="theme">
    <h2>${esc(t.name)}</h2>
    <details><summary>${esc(t.heading)}</summary>${t.intro.map(p => `<p>${esc(p)}</p>`).join("")}</details>
    <ul class="joblist">${t.positions.map(p => `<li><a href="apply.html?position=${p.id}">
      <span class="code">${p.id}</span><span class="jt">${esc(p.title)}</span><span class="jk">${esc(p.type)}</span></a></li>`).join("")}</ul>
  </section>`).join("");
}

const blocks = bs => bs.map(b => b.ul ? `<ul>${b.ul.map(li => `<li>${esc(li)}</li>`).join("")}</ul>` : `<p>${esc(b.p)}</p>`).join("");

/* ---------- Position page + application form ---------- */
async function initApply(form) {
  const id = new URLSearchParams(location.search).get("position");
  const themes = await loadThemes();
  const theme = themes.find(t => t.positions.some(p => p.id === id));
  const pos = theme?.positions.find(p => p.id === id);
  if (!pos) {
    $("#apply-title").textContent = "Position not found";
    $("#apply-details").innerHTML = '<p>See the <a href="positions.html">open positions</a>.</p>';
    ["#procedure", "#apply-heading"].forEach(s => $(s).remove());
    form.remove();
    return;
  }
  document.title = `${pos.id} ${pos.title} | CO-ACT`;
  $("#crumb-code").textContent = pos.id;
  $("#apply-title").textContent = pos.title;
  $("#apply-meta").textContent = `${pos.id}, ${pos.type}, ${theme.name}`;
  $("#apply-details").innerHTML = pos.sections.map(s => (s.h ? `<h2>${esc(s.h)}</h2>` : "") + blocks(s.blocks)).join("");
  $("#apply-heading").textContent = `Apply for ${pos.id}`;
  if (!/PhD|Postdoc/.test(pos.type)) document.querySelectorAll(".phd-only").forEach(e => e.remove());

  const drop = form.querySelector(".drop");
  const input = form.querySelector('input[type="file"]');
  const listEl = form.querySelector(".files");
  const status = $("#apply-status");
  let files = [];

  const showFiles = () => {
    listEl.innerHTML = files.map((f, i) =>
      `<li><span>${esc(f.name)} (${(f.size / 1048576).toFixed(1)} MB)</span><button type="button" data-i="${i}">Remove</button></li>`).join("");
  };
  const add = fl => {
    for (const f of fl) if (f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")) files.push(f);
    showFiles();
  };

  drop.addEventListener("click", () => input.click());
  drop.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
  input.addEventListener("change", () => { add(input.files); input.value = ""; });
  ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", e => add(e.dataTransfer.files));
  listEl.addEventListener("click", e => { if (e.target.dataset.i) { files.splice(+e.target.dataset.i, 1); showFiles(); } });

  const toB64 = f => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result.split(",")[1]);
    r.onerror = rej;
    r.readAsDataURL(f);
  });
  const say = (msg, err) => { status.hidden = false; status.className = "status" + (err ? " err" : ""); status.textContent = msg; };

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    if (!files.length) return say("Add at least your CV as a PDF.", true);
    const total = files.reduce((s, f) => s + f.size, 0) / 1048576;
    if (total > MAX_TOTAL_MB) return say(`Files total ${total.toFixed(1)} MB. The limit is ${MAX_TOTAL_MB} MB.`, true);
    if (!APPLY_ENDPOINT) return say("The form is not connected yet.", true);

    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true; btn.textContent = "Sending…";
    try {
      const f = form.elements;
      const payload = {
        position: `${pos.id} ${pos.title}`, positionId: pos.id,
        name: f["name"].value, email: f["email"].value, message: f["message"].value,
        files: await Promise.all(files.map(async x => ({ name: x.name, type: x.type || "application/pdf", data: await toB64(x) }))),
      };
      // text/plain avoids a CORS preflight, which Apps Script does not answer.
      const r = await fetch(APPLY_ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(payload) });
      const out = await r.json();
      if (!out.ok) throw new Error(out.error || "unknown error");
      form.hidden = true;
      say(`Application sent. A confirmation email is on its way to ${payload.email}.`);
    } catch (err) {
      say(`Not sent (${err.message}). Please try again.`, true);
      btn.disabled = false; btn.textContent = "Send application";
    }
  });
}

/* ---------- Scroll arrows ---------- */
function initScrollArrows() {
  const mk = (cls, label, d) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `scroll-btn ${cls}`;
    b.setAttribute("aria-label", label);
    b.title = label;
    b.hidden = true;
    b.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="${d}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    document.body.appendChild(b);
    return b;
  };
  const down = mk("scroll-btn-down", "Scroll to bottom", "M8 3v10M4 9l4 4 4-4");
  const up = mk("scroll-btn-up", "Scroll to top", "M8 13V3M4 7l4-4 4 4");
  const behavior = () => matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

  down.addEventListener("click", () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: behavior() }));
  up.addEventListener("click", () => window.scrollTo({ top: 0, behavior: behavior() }));

  const update = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const scrollable = max > 40;
    const y = window.scrollY;
    down.hidden = !scrollable || y >= max - 40;
    up.hidden = !scrollable || y <= 40;
  };

  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update, { passive: true });
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(update).observe(document.body);
  update();
}

/* ---------- Featured carousel ---------- */
function initCarousel(root) {
  const track = root.querySelector(".carousel-track");
  const slides = [...root.querySelectorAll(".carousel-slide")];
  const prev = root.querySelector(".carousel-prev");
  const next = root.querySelector(".carousel-next");
  const dotsWrap = root.parentElement.querySelector(".carousel-dots");
  const delay = +(root.dataset.interval || 6000);
  if (slides.length < 2) return;

  let idx = 0, timer = null;
  const dots = slides.map((_, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-label", `Slide ${i + 1} of ${slides.length}`);
    b.addEventListener("click", () => { go(i); reset(); });
    dotsWrap.appendChild(b);
    return b;
  });

  const go = n => {
    idx = (n + slides.length) % slides.length;
    track.style.transform = `translateX(-${idx * 100}%)`;
    dots.forEach((d, i) => d.setAttribute("aria-selected", i === idx));
  };

  const stop = () => { clearInterval(timer); timer = null; };
  const start = () => {
    stop();
    timer = setInterval(() => go(idx + 1), delay);
  };
  const reset = () => { stop(); start(); };

  prev.addEventListener("click", () => { go(idx - 1); reset(); });
  next.addEventListener("click", () => { go(idx + 1); reset(); });
  root.addEventListener("mouseenter", stop);
  root.addEventListener("mouseleave", start);
  root.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") { go(idx - 1); reset(); }
    if (e.key === "ArrowRight") { go(idx + 1); reset(); }
  });

  go(0);
  start();
}

/* ---------- Gallery image lightbox ---------- */
function initLightbox() {
  const imgs = document.querySelectorAll(".gal-frame img");
  if (!imgs.length) return;
  const dlg = document.createElement("dialog");
  dlg.className = "lightbox";
  dlg.innerHTML = '<div class="lb-box"><button class="lb-close" type="button" aria-label="Close">×</button><img alt=""><div class="lb-cap"></div></div>';
  document.body.appendChild(dlg);
  const full = dlg.querySelector("img");
  const cap = dlg.querySelector(".lb-cap");
  const closeBtn = dlg.querySelector(".lb-close");

  const open = img => {
    full.src = img.currentSrc || img.src;
    full.alt = img.alt;
    const fc = img.closest("figure")?.querySelector("figcaption");
    cap.innerHTML = fc ? fc.innerHTML : "";
    dlg.showModal();
  };

  imgs.forEach(img => {
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.setAttribute("aria-label", `Enlarge image: ${img.alt || "Gallery photo"}`);
    img.addEventListener("click", () => open(img));
    img.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(img); }
    });
  });

  closeBtn.addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
}

initScrollArrows();
initLightbox();
if ($(".carousel")) initCarousel($(".carousel"));
if ($("#publications")) initPublications($("#publications"));
if ($("#position-list")) initPositions($("#position-list"));
if ($("form.apply")) initApply($("form.apply"));
