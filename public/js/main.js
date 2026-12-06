import { renderHeader, renderFooter } from './components/layout.js';
import { initAssistant } from './components/assistant.js';

renderHeader();
renderFooter();
initAssistant();

// Placeholder pages (for stages not built yet)
const placeholder = document.getElementById('placeholder');
if (placeholder) {
  const { title, stage, text } = placeholder.dataset;
  placeholder.innerHTML = `
    <div class="placeholder-card">
      <img src="/assets/images/totoro.jpg" alt="Totoro mascot" />
      <h1>${title}</h1>
      <p>${text} (planned for Stage ${stage}).</p>
      <a class="btn btn-primary" href="/">Back to Home</a>
    </div>`;
}
