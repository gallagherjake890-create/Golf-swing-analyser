const app = document.querySelector("#app");

const state = {
  user: null,
  csrf: "",
  mode: "demo",
  aiConfigured: false,
  retentionDays: 30,
  analyses: [],
  screen: "home",
  authMode: "signup",
  currentId: null,
  selectedForCompare: new Set(),
  videoObjectUrl: null,
  busy: false,
  toastTimer: null,
};

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));

const prettyDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Just now";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
};

const formatBytes = (bytes) => {
  if (!bytes) return "Video saved";
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
};

const iconForClub = (club) => club === "Putter" ? "◎" : club.includes("Wedge") ? "⌁" : "↗";

function toast(message) {
  clearTimeout(state.toastTimer);
  document.querySelector(".toast")?.remove();
  const element = document.createElement("div");
  element.className = "toast";
  element.setAttribute("role", "status");
  element.textContent = message;
  document.body.append(element);
  state.toastTimer = setTimeout(() => element.remove(), 4600);
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.json !== undefined) {
    headers.set("Content-Type", "application/json");
    options.body = JSON.stringify(options.json);
  }
  if (options.method && options.method !== "GET" && state.csrf) {
    headers.set("X-CSRF-Token", state.csrf);
  }
  const response = await fetch(path, { ...options, headers, credentials: "same-origin" });
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await response.json() : null;
  if (!response.ok) throw new Error(payload?.error || `Request failed (${response.status}).`);
  return payload;
}

function shell(content, { guest = false } = {}) {
  return `
    <div class="shell">
      <header class="topbar">
        <a class="brand" href="#home" data-action="home" aria-label="Fairway Form home">
          <span class="brand-mark" aria-hidden="true">F</span><span>Fairway Form</span>
        </a>
        ${guest
          ? `<div class="top-actions"><span class="small muted">A little more clarity for your next practice session.</span></div>`
          : `<div class="top-actions"><span class="top-email">${escapeHtml(state.user?.email)}</span><button class="button button-quiet button-small" data-action="logout">Sign out</button></div>`}
      </header>
      ${content}
    </div>`;
}

function landing() {
  return shell(`
    <main>
      <section class="landing">
        <div class="landing-copy">
          <p class="eyebrow">A calmer way to practise</p>
          <h1>See your swing.<br />Know your next step.</h1>
          <p>Save a swing, review the moments that matter, and turn your next practice session into a simple plan.</p>
          <div class="landing-actions">
            <button class="button button-primary" data-action="show-signup">Create a free account <span aria-hidden="true">→</span></button>
            <button class="button button-secondary" data-action="show-login">I already have an account</button>
          </div>
          <div class="landing-points"><span>Works with your clubs</span><span>Your videos stay private</span></div>
        </div>
        <div class="hero-card" aria-label="Example swing feedback card">
          <div class="hero-kicker">One clip. A clearer plan.</div>
          <svg class="swing-figure" viewBox="0 0 220 275" role="img" aria-label="Illustration of a golfer finishing a swing">
            <path d="M123 47c-13-2-20-12-17-23 3-11 13-17 24-14 12 3 16 13 12 24-3 9-10 15-19 13Z" fill="#e5bd85"/>
            <path d="M111 53c10 2 22 4 29 13l18 42-20 9-25-34-17 35-23-10 22-43c3-6 9-10 16-12Z" fill="#e8eee5"/>
            <path d="m103 78-27 19-29-8-3 10 35 9 36-20M149 72l18-25 20-9 5 8-17 10-9 39" fill="none" stroke="#dfb987" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="m95 112-5 53-26 56 17 8 36-53 5-41 18 43 37 20 9-11-27-30-16-58" fill="#d6e5d5" stroke="#d6e5d5" stroke-width="8" stroke-linejoin="round"/>
            <path d="m69 222-15 12 23 7 12-10M176 197l23 11-3 10-25-7" fill="#c69c6a"/>
            <path d="m165 48 34-23" stroke="#e8d1a9" stroke-width="4" stroke-linecap="round"/>
            <path d="M39 251h158" stroke="rgba(236,241,224,.35)" stroke-width="2"/>
            <circle cx="190" cy="26" r="3" fill="#f2e8cf"/>
          </svg>
          <div class="hero-note"><p class="mini-label">Your practice, made clearer</p><p>Start with one useful observation. Build from there.</p><span class="mini-time">Frame-linked feedback · at your pace</span></div>
        </div>
      </section>
      <section class="landing-footer">
        <div><p class="eyebrow">Thoughtful by design</p><p class="small muted">A video can show movement. It can’t show everything about a golf shot.</p></div>
        <p class="small muted">Your footage is private and can be deleted from your account.</p>
      </section>
    </main>`, { guest: true });
}

function authPage(mode = "signup") {
  state.authMode = mode;
  const isSignup = mode === "signup";
  return shell(`
    <main class="auth-wrap">
      <section class="card auth-card" aria-labelledby="auth-title">
        <p class="eyebrow">Your practice space</p>
        <h2 id="auth-title">${isSignup ? "Start with one swing" : "Welcome back"}</h2>
        <p class="muted small">${isSignup ? "Your saved videos and notes belong to your account." : "Pick up where your practice left off."}</p>
        <form class="form-stack" id="auth-form">
          <div class="field"><label for="auth-email">Email address</label><input id="auth-email" name="email" type="email" autocomplete="email" maxlength="254" required /></div>
          <div class="field"><label for="auth-password">Password</label><input id="auth-password" name="password" type="password" autocomplete="${isSignup ? "new-password" : "current-password"}" minlength="10" maxlength="256" required /><span class="small muted">${isSignup ? "Use at least 10 characters." : "At least 10 characters."}</span></div>
          <p class="form-note" id="auth-error" role="alert"></p>
          <button class="button button-primary" type="submit">${isSignup ? "Create account" : "Sign in"}</button>
        </form>
        <p class="form-switch">${isSignup ? "Already have an account?" : "New to Fairway Form?"} <button class="text-button" data-action="${isSignup ? "show-login" : "show-signup"}">${isSignup ? "Sign in" : "Create an account"}</button></p>
      </section>
    </main>`, { guest: true });
}

function statusPill(status) {
  const labels = { uploaded: "Ready to analyse", uploading: "Uploading", queued: "In the queue", processing: "Analysing", completed: "Ready to review", failed: "Needs a retry" };
  return `<span class="status-pill ${escapeHtml(status)}">${escapeHtml(labels[status] || status)}</span>`;
}

function modeBadge(mode) {
  return mode === "demo" ? `<span class="badge demo">Sample demo</span>` : `<span class="badge ai">AI analysis</span>`;
}

function rowMarkup(item, history = false) {
  const isComplete = item.status === "completed";
  const checked = state.selectedForCompare.has(item.id) ? "checked" : "";
  const select = history && isComplete
    ? `<label class="check-label small muted"><input type="checkbox" data-compare-id="${escapeHtml(item.id)}" ${checked} aria-label="Select ${escapeHtml(item.title)} to compare" />Compare</label>`
    : `<span class="small muted">${escapeHtml(prettyDate(item.createdAt))}</span>`;
  return `<article class="analysis-row ${history ? "history-row" : ""}">
    <span class="club-icon" aria-hidden="true">${iconForClub(item.club)}</span>
    <div><p class="analysis-title">${escapeHtml(item.title)}</p><p class="analysis-meta">${escapeHtml(item.club)} · ${escapeHtml(item.shotType)} · ${escapeHtml(prettyDate(item.createdAt))}</p></div>
    ${statusPill(item.status)}
    ${select}
    ${isComplete ? `<button class="button button-secondary button-small" data-action="open-analysis" data-id="${escapeHtml(item.id)}">View feedback</button>` : `<button class="button button-quiet button-small" data-action="open-analysis" data-id="${escapeHtml(item.id)}">Details</button>`}
  </article>`;
}

function homePage() {
  const recent = state.analyses.slice(0, 4);
  const modeNote = state.mode === "demo"
    ? `<div class="notice warning"><span aria-hidden="true">✳</span><div><strong>Demo mode is on.</strong> Sample reports are fictional and aren’t based on your video. Add an AI provider in the setup instructions for real swing analysis.</div></div>`
    : state.aiConfigured
      ? `<div class="notice"><span aria-hidden="true">✓</span><div><strong>AI analysis is connected.</strong> Feedback will be based on sampled frames from your clip.</div></div>`
      : `<div class="notice warning"><span aria-hidden="true">!</span><div><strong>AI setup is incomplete.</strong> Add the provider key and model name to enable analysis.</div></div>`;
  return shell(`
    <main>
      <div class="dashboard-head"><div><p class="eyebrow">Your practice space</p><h2>Welcome back${state.user?.email ? `, ${escapeHtml(state.user.email.split("@")[0])}` : ""}.</h2><p>Small, useful steps make better practice.</p></div>
      <div class="nav-tabs" role="tablist" aria-label="Main sections"><button class="nav-tab active" data-action="home">Overview</button><button class="nav-tab" data-action="history">Swing history</button></div></div>
      ${modeNote}
      <section class="welcome-grid" aria-label="Practice overview">
        <div class="card welcome-card"><p class="eyebrow">One swing at a time</p><h2>Make your next practice session count.</h2><p>Upload a clear clip, tell us what you’re working on, and review feedback linked to moments in the swing.</p><button class="button" data-action="new-analysis">Start an analysis <span aria-hidden="true">→</span></button></div>
        <div class="card stat-card"><div class="stat-top"><span>Your swing reviews</span><span aria-hidden="true">◌</span></div><div><div class="stat-number">${state.analyses.length}</div><div class="stat-foot">Saved in your private history</div></div></div>
      </section>
      <div class="section-heading"><h3>Recent swings</h3><button class="button button-quiet button-small" data-action="history">See all</button></div>
      ${recent.length ? `<section class="analysis-list" aria-label="Recent swing analyses">${recent.map((item) => rowMarkup(item)).join("")}</section>` : `
        <section class="empty-card"><div class="empty-icon" aria-hidden="true">↗</div><h3>Your first swing starts here</h3><p>Choose a club, upload a short video, and add a question or goal. Your reports stay private to your account.</p><button class="button button-primary" data-action="new-analysis">Upload a swing</button></section>`}
      <p class="footer-note">A phone video can’t reliably reveal ball flight, exact clubface angles, or full 3D movement. Use feedback as a practice aid, and ask a qualified coach when you need a closer look.</p>
    </main>`);
}

function uploadPage() {
  return shell(`
    <main>
      <div class="page-heading"><div><p class="eyebrow">New swing review</p><h2>Bring one swing into focus.</h2><p>Choose the context first. You can add a question or goal too.</p></div><button class="button button-quiet button-small" data-action="home">← Back to overview</button></div>
      ${state.mode === "ai" && !state.aiConfigured ? `<div class="notice warning report-notice"><span aria-hidden="true">!</span><div><strong>AI isn’t connected yet.</strong> Add OPENAI_API_KEY and OPENAI_MODEL to the local .env file, restart the app, and this form will be ready. Your video won’t be uploaded before then.</div></div>` : ""}
      <div class="upload-layout">
        <form class="card upload-card" id="upload-form">
          <h3>Tell us about the swing</h3><p class="small muted">The more context you add, the more relevant the feedback can be.</p>
          <div class="form-stack form-gap">
            <div class="form-row">
              <div class="field"><label for="club">Club</label><select id="club" name="club" required><option value="">Choose a club</option><option>Driver</option><option>Fairway wood</option><option>Hybrid</option><option>Long iron</option><option>Mid iron</option><option>Short iron</option><option>Pitching wedge</option><option>Gap wedge</option><option>Sand wedge</option><option>Lob wedge</option><option>Putter</option></select></div>
              <div class="field"><label for="shot-type">Shot type</label><select id="shot-type" name="shotType" required><option value="">Choose a shot</option><option>Full swing</option><option>Pitch</option><option>Chip</option><option>Bunker shot</option><option>Putt</option></select></div>
            </div>
            <div class="form-row">
              <div class="field"><label for="handedness">Playing hand</label><select id="handedness" name="handedness" required><option value="">Choose one</option><option>Right-handed</option><option>Left-handed</option></select></div>
              <div class="field"><label for="camera-angle">Camera view</label><select id="camera-angle" name="cameraAngle" required><option value="">Choose a view</option><option>Face-on</option><option>Down-the-line</option><option>Other / not sure</option></select></div>
            </div>
            <div class="field"><label for="title">Name this swing <span class="muted">(optional)</span></label><input id="title" name="title" maxlength="100" placeholder="e.g. 7 iron, range session" /></div>
            <div class="field"><label for="goal">What are you working on? <span class="muted">(optional)</span></label><textarea id="goal" name="goal" maxlength="500" placeholder="e.g. I’m trying to keep my balance through the finish."></textarea></div>
            <div class="field"><label for="video-file">Swing video</label>
              <div class="dropzone" id="dropzone"><div><span class="drop-icon" aria-hidden="true">↑</span><strong id="file-label">Choose a video or drop it here</strong><span>MP4, MOV, or WebM · up to 80 MB · up to 60 seconds</span></div><input id="video-file" type="file" name="video" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" required aria-label="Choose swing video" /></div>
              <video class="video-preview" id="video-preview" controls playsinline></video>
            </div>
            <div class="progress-wrap" id="progress-wrap"><div class="progress-label"><span id="progress-text">Getting ready…</span><span id="progress-number">0%</span></div><progress class="progress-control" id="progress-bar" max="100" value="0" aria-label="Upload and analysis progress"></progress></div>
            ${state.mode === "ai" ? `<label class="consent-line"><input id="ai-consent" name="aiConsent" type="checkbox" required /><span>I understand that up to 8 sampled images and my swing notes will be sent to the configured AI provider for feedback. The full video stays in my private app storage.</span></label>` : `<p class="small muted">Demo mode doesn’t send your frames to an AI service. Its sample feedback is fictional.</p>`}
            <p class="form-note" id="upload-error" role="alert"></p>
            <button class="button button-primary" id="upload-submit" type="submit" ${state.mode === "ai" && !state.aiConfigured ? "disabled" : ""}>Upload and review frames <span aria-hidden="true">→</span></button>
          </div>
        </form>
        <aside class="upload-sidebar">
          <section class="card guide-card"><p class="eyebrow">A helpful recording</p><h3>Give the camera a clear view.</h3><ol class="guide-list"><li><span>1</span><span>Set your phone still, roughly waist-high.</span></li><li><span>2</span><span>Keep your whole body and the club in frame.</span></li><li><span>3</span><span>Choose face-on or down-the-line, and use good light.</span></li><li><span>4</span><span>Film a single swing, with a little space before and after.</span></li></ol></section>
          <section class="card privacy-card"><strong>Your video, your choice</strong><p>Video files are stored privately and deleted automatically after ${state.retentionDays} days. You can delete an analysis sooner from your history. In AI mode, only selected frames and your notes go to the configured AI provider.</p></section>
          <div class="notice warning"><span aria-hidden="true">!</span><div>We review up to 8 sampled moments, not every video frame. Feedback may be limited by the camera view or image quality.</div></div>
        </aside>
      </div>
    </main>`);
}

function historyPage() {
  const ready = state.analyses.filter((item) => item.status === "completed");
  const selected = [...state.selectedForCompare].filter((id) => ready.some((item) => item.id === id)).slice(0, 2);
  const compare = selected.length === 2
    ? `<section class="comparison-grid" aria-label="Swing comparison">${selected.map((id) => ready.find((item) => item.id === id)).map((item) => `
        <article class="card comparison-card">${modeBadge(item.mode)}<h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(prettyDate(item.createdAt))} · ${escapeHtml(item.club)} · ${escapeHtml(item.shotType)}</p><p><strong>Focus:</strong> ${escapeHtml(item.result?.priority || "No priority saved")}</p><p>${escapeHtml(item.result?.summary || "No summary saved")}</p><button class="button button-secondary button-small" data-action="open-analysis" data-id="${escapeHtml(item.id)}">Review this swing</button></article>`).join("")}</section>`
    : `<div class="notice"><span aria-hidden="true">↔</span><div>Select two completed reviews to compare their saved focus and feedback. ${selected.length ? "Choose one more." : ""}</div></div>`;
  return shell(`
    <main>
      <div class="page-heading"><div><p class="eyebrow">Your swing history</p><h2>Notice what’s changing.</h2><p>Revisit a report or compare two practice sessions.</p></div><button class="button button-primary" data-action="new-analysis">New analysis</button></div>
      ${state.analyses.length ? `<div class="section-heading"><h3>Your saved swings</h3><span class="small muted">Select two ready reports below to compare</span></div><section class="analysis-list" aria-label="Swing history">${state.analyses.map((item) => rowMarkup(item, true)).join("")}</section><div class="section-heading"><h3>Compare reviews</h3></div>${compare}` : `<section class="empty-card"><div class="empty-icon" aria-hidden="true">◷</div><h3>No swings saved yet</h3><p>Your analyses will appear here so you can revisit the footage and feedback.</p><button class="button button-primary" data-action="new-analysis">Upload your first swing</button></section>`}
    </main>`);
}

function analysisPage(item) {
  const result = item.result;
  if (!result) {
    const body = item.status === "failed" || item.status === "uploaded"
      ? `<div class="notice ${item.status === "failed" ? "error" : ""}"><span aria-hidden="true">${item.status === "failed" ? "!" : "↗"}</span><div><strong>${item.status === "failed" ? "We couldn’t finish this analysis." : "Your video is ready for analysis."}</strong><br />${escapeHtml(item.error || "Open the saved clip and start the frame review when you’re ready.")}</div></div><button class="button button-primary" data-action="retry-analysis" data-id="${escapeHtml(item.id)}">${item.status === "uploaded" ? "Start analysis" : "Retry analysis"}</button>`
      : `<div class="notice"><span class="spinner" aria-hidden="true"></span><div><strong>${item.status === "queued" ? "Your swing is waiting its turn." : "We’re reviewing the sampled frames."}</strong><br />This page will refresh when the report is ready.</div></div>`;
    return shell(`<main><div class="page-heading"><div><p class="eyebrow">Swing review</p><h2>${escapeHtml(item.title)}</h2><p>${escapeHtml(item.club)} · ${escapeHtml(item.shotType)} · ${escapeHtml(prettyDate(item.createdAt))}</p></div><button class="button button-quiet button-small" data-action="history">← Swing history</button></div><div class="result-panel">${body}<button class="button button-danger button-small" data-action="delete-analysis" data-id="${escapeHtml(item.id)}">Delete this analysis and video</button></div></main>`);
  }
  const observations = Array.isArray(result.observations) ? result.observations : [];
  const videoUrl = item.hasVideo ? `/api/analyses/${encodeURIComponent(item.id)}/video` : "";
  return shell(`
    <main>
      <div class="page-heading"><div><p class="eyebrow">Swing review · ${modeBadge(item.mode)}</p><h2>${escapeHtml(item.title)}</h2><p>${escapeHtml(item.club)} · ${escapeHtml(item.shotType)} · ${escapeHtml(prettyDate(item.createdAt))}</p></div><button class="button button-quiet button-small" data-action="history">← Swing history</button></div>
      ${result.isDemo ? `<div class="notice warning report-notice"><span aria-hidden="true">✳</span><div><strong>Sample demo report.</strong> This feedback is fictional and was not generated from your footage.</div></div>` : `<div class="notice report-notice"><span aria-hidden="true">✓</span><div>This report was generated from ${Array.isArray(result.frameTimestamps) ? result.frameTimestamps.length : 0} sampled frames. It is a practice aid, not a substitute for a golf coach.</div></div>`}
      <div class="analysis-layout">
        <section class="card video-card">${videoUrl ? `<video controls preload="metadata" playsinline id="analysis-video" src="${videoUrl}"></video><div class="video-caption">Select a timestamp in the observations to jump to that point in your clip.</div>` : `<div class="video-caption">This video has passed its ${state.retentionDays}-day retention period. The saved feedback remains here.</div>`}</section>
        <section class="result-panel" aria-label="Swing feedback">
          <article class="card result-card priority-card"><p class="eyebrow">Start here</p><h3>One useful focus</h3><p>${escapeHtml(result.priority || "Review the observations below.")}</p></article>
          <article class="card result-card"><h3>What the frames show</h3><p class="small muted">${escapeHtml(result.summary || "The sampled frames are ready to review.")}</p>
            ${observations.length ? observations.map((observation, index) => `
              <div class="observation"><div class="observation-head"><h4>${escapeHtml(observation.phase || `Moment ${index + 1}`)}</h4><button class="timestamp-button" data-action="seek" data-time="${Number(observation.timestamp) || 0}">${Number(observation.timestamp || 0).toFixed(2)} sec</button></div>
                <div class="confidence">Confidence: ${escapeHtml(observation.confidence || "low")}</div>
                <p><strong>Visible:</strong> ${escapeHtml(observation.visible)}</p><p><strong>Why it may matter:</strong> ${escapeHtml(observation.meaning)}</p>
                ${observation.limitation ? `<p><strong>Limit:</strong> ${escapeHtml(observation.limitation)}</p>` : ""}
                ${observation.drill ? `<p class="drill"><strong>Try:</strong> ${escapeHtml(observation.drill)}</p>` : ""}
              </div>`).join("") : `<p class="muted small">No supported observations were returned for this clip.</p>`}
          </article>
          <article class="card result-card"><p class="eyebrow">Next practice</p><h3>Keep it simple</h3><p class="muted small">${escapeHtml(result.nextStep || "Practise slowly, then record another swing when you’re ready.")}</p></article>
          <button class="button button-danger button-small" data-action="delete-analysis" data-id="${escapeHtml(item.id)}">Delete this analysis and video</button>
        </section>
      </div>
    </main>`);
}

function render() {
  if (!state.user) {
    app.innerHTML = state.screen === "auth" ? authPage(state.authMode) : landing();
    return;
  }
  if (state.screen === "upload") app.innerHTML = uploadPage();
  else if (state.screen === "history") app.innerHTML = historyPage();
  else if (state.screen === "analysis") {
    const item = state.analyses.find((entry) => entry.id === state.currentId);
    if (!item) { state.screen = "history"; app.innerHTML = historyPage(); }
    else app.innerHTML = analysisPage(item);
  } else app.innerHTML = homePage();
}

async function loadAnalyses() {
  if (!state.user) return;
  const payload = await request("/api/analyses");
  state.analyses = payload.analyses || [];
}

async function openAnalysis(id) {
  state.currentId = id;
  state.screen = "analysis";
  render();
  await refreshOne(id);
  render();
  if (["queued", "processing", "uploading"].includes(state.analyses.find((item) => item.id === id)?.status)) pollAnalysis(id);
}

async function refreshOne(id) {
  const payload = await request(`/api/analyses/${encodeURIComponent(id)}`);
  const index = state.analyses.findIndex((item) => item.id === id);
  if (index >= 0) state.analyses[index] = payload.analysis;
  else state.analyses.unshift(payload.analysis);
}

async function pollAnalysis(id) {
  let tries = 0;
  const timer = setInterval(async () => {
    tries += 1;
    try {
      await refreshOne(id);
      if (state.currentId === id && state.screen === "analysis") render();
      const status = state.analyses.find((item) => item.id === id)?.status;
      if (!["queued", "processing", "uploading"].includes(status) || tries > 150) clearInterval(timer);
    } catch {
      clearInterval(timer);
    }
  }, 1400);
}

function setScreen(screen) {
  state.screen = screen;
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function loadVideoMetadata(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const duration = video.duration;
      URL.revokeObjectURL(url);
      if (!Number.isFinite(duration) || duration < 0.4) reject(new Error("We couldn’t read the video duration."));
      else if (duration > 60) reject(new Error("Please choose a clip that is 60 seconds or shorter."));
      else resolve(duration);
    };
    video.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This video can’t be opened in your browser. Try MP4 or WebM.")); };
    video.src = url;
  });
}

function seekVideo(video, time) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Couldn’t read a frame from this clip.")), 8000);
    video.onseeked = () => { clearTimeout(timeout); resolve(); };
    video.onerror = () => { clearTimeout(timeout); reject(new Error("Couldn’t read a frame from this clip.")); };
    video.currentTime = time;
  });
}

async function sampleFrames(file) {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  try {
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve;
      video.onerror = () => reject(new Error("Couldn’t prepare the video for frame review."));
    });
    const duration = video.duration;
    const frameCount = Math.min(8, Math.max(4, Math.floor(duration * 2)));
    const frames = [];
    for (let index = 0; index < frameCount; index += 1) {
      const timestamp = duration <= 0.2 ? 0 : 0.08 + (duration - 0.16) * (index / (frameCount - 1));
      await seekVideo(video, Math.max(0, timestamp));
      const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const context = canvas.getContext("2d", { alpha: false });
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = canvas.toDataURL("image/jpeg", 0.65);
      frames.push({ timestamp: Number(timestamp.toFixed(2)), image });
    }
    return frames;
  } finally {
    URL.revokeObjectURL(url);
    video.removeAttribute("src");
    video.load();
  }
}

function xhrUpload(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.withCredentials = true;
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.setRequestHeader("X-CSRF-Token", state.csrf);
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100)); };
    xhr.onload = () => {
      let payload = {};
      try { payload = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status >= 200 && xhr.status < 300) resolve(payload);
      else reject(new Error(payload.error || "The upload didn’t finish. Please try again."));
    };
    xhr.onerror = () => reject(new Error("The upload was interrupted. Check your connection and try again."));
    xhr.send(file);
  });
}

function setProgress(text, number) {
  const wrap = document.querySelector("#progress-wrap");
  if (!wrap) return;
  wrap.classList.add("visible");
  document.querySelector("#progress-text").textContent = text;
  document.querySelector("#progress-number").textContent = `${number}%`;
  document.querySelector("#progress-bar").value = number;
}

async function submitUpload(form) {
  const error = document.querySelector("#upload-error");
  const submit = document.querySelector("#upload-submit");
  error.textContent = "";
  const formData = new FormData(form);
  const file = formData.get("video");
  if (!(file instanceof File) || !file.size) { error.textContent = "Choose a swing video to continue."; return; }
  if (file.size > 80 * 1024 * 1024) { error.textContent = "This video is larger than 80 MB."; return; }
  if (!/\.(mp4|mov|webm)$/i.test(file.name)) { error.textContent = "Use an MP4, MOV, or WebM video."; return; }
  state.busy = true;
  submit.disabled = true;
  let createdId = null;
  try {
    setProgress("Checking the video…", 4);
    const duration = await loadVideoMetadata(file);
    const details = {
      title: String(formData.get("title") || "").trim() || `${formData.get("club")} swing`,
      club: formData.get("club"), shotType: formData.get("shotType"),
      handedness: formData.get("handedness"), cameraAngle: formData.get("cameraAngle"),
      goal: formData.get("goal"), fileName: file.name,
      aiConsent: document.querySelector("#ai-consent")?.checked === true,
    };
    setProgress("Preparing your private upload…", 8);
    const created = await request("/api/analyses", { method: "POST", json: details });
    createdId = created.analysisId;
    await xhrUpload(`/api/analyses/${encodeURIComponent(created.analysisId)}/video`, file, (percent) => {
      setProgress("Uploading your video…", Math.max(9, Math.round(percent * .7)));
    });
    setProgress("Sampling moments across the swing…", 76);
    const frames = await sampleFrames(file);
    setProgress("Sending the selected frames for review…", 93);
    await request(`/api/analyses/${encodeURIComponent(created.analysisId)}/analyze`, { method: "POST", json: { frames, durationSeconds: duration } });
    await loadAnalyses();
    state.currentId = created.analysisId;
    state.screen = "analysis";
    render();
    pollAnalysis(created.analysisId);
  } catch (errorValue) {
    error.textContent = errorValue?.message || "Something went wrong. Please try again.";
    if (createdId) {
      await request(`/api/analyses/${encodeURIComponent(createdId)}/fail`, { method: "POST", json: {} }).catch(() => {});
      await loadAnalyses().catch(() => {});
    }
  } finally {
    state.busy = false;
    if (submit.isConnected) submit.disabled = false;
  }
}

async function retryAnalysis(id) {
  const item = state.analyses.find((entry) => entry.id === id);
  if (state.mode === "ai" && item && !item.aiConsent) {
    toast("This swing was saved in demo mode. Create a new analysis and consent before using AI.");
    return;
  }
  if (!item?.hasVideo) { toast("This video has expired. Upload it again to create a new analysis."); return; }
  try {
    const response = await fetch(`/api/analyses/${encodeURIComponent(id)}/video`, { credentials: "same-origin" });
    if (!response.ok) throw new Error("Couldn’t load the saved video.");
    const blob = await response.blob();
    const file = new File([blob], item.videoName || "swing.mp4", { type: item.videoType || blob.type });
    const frames = await sampleFrames(file);
    await request(`/api/analyses/${encodeURIComponent(id)}/analyze`, { method: "POST", json: { frames } });
    await refreshOne(id);
    render();
    pollAnalysis(id);
  } catch (error) {
    toast(error.message || "Couldn’t retry this analysis.");
  }
}

function readFilePreview(file) {
  const preview = document.querySelector("#video-preview");
  const label = document.querySelector("#file-label");
  if (!preview || !label) return;
  if (state.videoObjectUrl) URL.revokeObjectURL(state.videoObjectUrl);
  state.videoObjectUrl = URL.createObjectURL(file);
  preview.src = state.videoObjectUrl;
  preview.classList.add("visible");
  label.textContent = `${file.name} · ${formatBytes(file.size)}`;
}

app.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "show-signup") { state.screen = "auth"; state.authMode = "signup"; render(); }
  if (action === "show-login") { state.screen = "auth"; state.authMode = "login"; render(); }
  if (action === "home") { state.screen = "home"; render(); }
  if (action === "history") { state.screen = "history"; render(); }
  if (action === "new-analysis") { state.screen = "upload"; render(); }
  if (action === "open-analysis") await openAnalysis(button.dataset.id);
  if (action === "seek") {
    const video = document.querySelector("#analysis-video");
    if (video) { video.currentTime = Number(button.dataset.time) || 0; video.play().catch(() => {}); }
  }
  if (action === "logout") {
    try {
      const payload = await request("/api/logout", { method: "POST", json: {} });
      state.csrf = payload.csrf || state.csrf;
    } catch (error) { toast(error.message); }
    state.user = null; state.analyses = []; state.screen = "home"; render();
  }
  if (action === "delete-analysis") {
    if (!window.confirm("Delete this analysis and its video? This can’t be undone.")) return;
    try {
      await request(`/api/analyses/${encodeURIComponent(button.dataset.id)}`, { method: "DELETE" });
      state.analyses = state.analyses.filter((item) => item.id !== button.dataset.id);
      state.screen = "history";
      render();
      toast("Analysis and video deleted.");
    } catch (error) { toast(error.message); }
  }
  if (action === "retry-analysis") await retryAnalysis(button.dataset.id);
});

app.addEventListener("change", (event) => {
  if (event.target.id === "video-file") {
    const file = event.target.files?.[0];
    if (file) readFilePreview(file);
  }
  if (event.target.matches("[data-compare-id]")) {
    const id = event.target.dataset.compareId;
    if (event.target.checked) {
      if (state.selectedForCompare.size >= 2) {
        event.target.checked = false;
        toast("Choose up to two swings to compare.");
        return;
      }
      state.selectedForCompare.add(id);
    } else state.selectedForCompare.delete(id);
    render();
  }
});

app.addEventListener("dragover", (event) => {
  const zone = event.target.closest("#dropzone");
  if (zone) { event.preventDefault(); zone.classList.add("dragging"); }
});
app.addEventListener("dragleave", (event) => event.target.closest("#dropzone")?.classList.remove("dragging"));
app.addEventListener("drop", (event) => {
  const zone = event.target.closest("#dropzone");
  if (!zone) return;
  event.preventDefault(); zone.classList.remove("dragging");
  const file = event.dataTransfer?.files?.[0];
  if (file) {
    const input = document.querySelector("#video-file");
    const transfer = new DataTransfer(); transfer.items.add(file); input.files = transfer.files;
    readFilePreview(file);
  }
});

app.addEventListener("submit", async (event) => {
  if (event.target.id === "auth-form") {
    event.preventDefault();
    const formData = new FormData(event.target);
    const payload = Object.fromEntries(formData.entries());
    const path = state.authMode === "signup" ? "/api/signup" : "/api/login";
    const errorElement = document.querySelector("#auth-error");
    const submit = event.target.querySelector("button[type=submit]");
    errorElement.textContent = ""; submit.disabled = true;
    try {
      const result = await request(path, { method: "POST", json: payload });
      state.user = result.user; state.csrf = result.csrf; state.screen = "home";
      await loadAnalyses(); render();
    } catch (error) { errorElement.textContent = error.message; }
    finally { if (submit.isConnected) submit.disabled = false; }
  }
  if (event.target.id === "upload-form") {
    event.preventDefault();
    await submitUpload(event.target);
  }
});

async function start() {
  try {
    const session = await request("/api/session");
    state.csrf = session.csrf;
    state.user = session.user;
    state.mode = session.mode;
    state.aiConfigured = session.aiConfigured;
    state.retentionDays = session.retentionDays || 30;
    if (state.user) await loadAnalyses();
    render();
  } catch {
    app.innerHTML = `<div class="shell"><section class="empty-card fatal-card"><h2>We couldn’t open your practice space.</h2><p>Refresh the page. If the server stopped, start it again from the project folder with <code>python server.py</code>.</p></section></div>`;
  }
}

start();

