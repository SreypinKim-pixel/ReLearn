import { icon } from './icons.js';

// Floating Totoro button + panel.
// AI tutor is not connected yet; the panel explains this honestly.
export function initAssistant() {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = `
    <button class="totoro-fab" id="totoro-fab" aria-label="Open Totoro tutor" aria-expanded="false" aria-controls="assistant-panel">
      <img src="/assets/images/totoro.jpg" alt="Totoro mascot" />
    </button>
    <section class="assistant-panel" id="assistant-panel" role="dialog" aria-label="Totoro tutor">
      <div class="assistant-head">
        <img src="/assets/images/totoro.jpg" alt="Totoro avatar" />
        <div><strong>Totoro Tutor</strong><small>Your learning buddy</small></div>
        <button class="icon-btn" id="assistant-close" aria-label="Close tutor">${icon('close')}</button>
      </div>
      <div class="assistant-body">
        <div class="bubble">Hi! I'll help you understand your mistakes once you start practicing.</div>
        <span class="status-pill">AI tutor not connected yet</span>
        <p style="font-size:.85rem;color:var(--muted)">
          Quizzes, mistake review, and progress tracking already work in your browser. Interactive AI chat arrives in Stage 5.
        </p>
      </div>
    </section>`;
  document.body.append(...wrapper.children);

  const fab = document.getElementById('totoro-fab');
  const panel = document.getElementById('assistant-panel');
  const setOpen = (open) => {
    panel.classList.toggle('open', open);
    fab.setAttribute('aria-expanded', String(open));
  };

  fab.addEventListener('click', () => setOpen(!panel.classList.contains('open')));
  document.getElementById('assistant-close').addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && setOpen(false));

  // Lets other buttons (e.g. "Ask Totoro") open the panel
  document.querySelectorAll('[data-open-assistant]').forEach((btn) =>
    btn.addEventListener('click', () => setOpen(true))
  );
}
