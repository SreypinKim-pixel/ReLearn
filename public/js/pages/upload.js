
import { icon } from '../components/icons.js';
import { escapeHtml } from '../utils/dom.js';

const MAX_BYTES = 20 * 1024 * 1024; // 20 MB

const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('pdf-input');
const browseBtn = document.getElementById('browse-btn');
const processBtn = document.getElementById('process-btn');
const clearBtn = document.getElementById('clear-btn');
const feedbackEl = document.getElementById('upload-feedback');
const fileArea = document.getElementById('selected-file-area');
const previewArea = document.getElementById('preview-area');
const previewCountPill = document.getElementById('preview-count-pill');

document.getElementById('upload-info-icon').innerHTML = icon('alert');
document.getElementById('dropzone-icon').innerHTML = icon('upload');

let selectedFile = null;

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function showFeedback(type, title, message) {
  const iconName =
    type === 'is-error'
      ? 'xCircle'
      : type === 'is-success'
        ? 'checkCircle'
        : 'alert';

  feedbackEl.innerHTML = `
    <div class="notice-banner ${type}" role="alert" style="margin-bottom:0;">
      ${icon(iconName)}
      <div>
        <strong>${escapeHtml(title)}</strong>
        <p>${escapeHtml(message)}</p>
      </div>
    </div>`;
}

function clearFeedback() {
  feedbackEl.innerHTML = '';
}

function renderSelectedFile(file) {
  if (!file) {
    fileArea.innerHTML = '';
    processBtn.disabled = true;
    clearBtn.hidden = true;
    return;
  }

  fileArea.innerHTML = `
    <div class="file-info-card">
      <div class="file-info-main">
        <span style="color:var(--primary);display:inline-flex;">
          ${icon('file')}
        </span>
        <div>
          <div class="file-info-name">${escapeHtml(file.name)}</div>
          <div class="file-info-size">
            ${formatBytes(file.size)} • PDF Document
          </div>
        </div>
      </div>
      <span class="pill pill-success">Valid PDF</span>
    </div>`;

  processBtn.disabled = false;
  clearBtn.hidden = false;
}

function resetPreview() {
  previewCountPill.textContent = '0 Questions';

  previewArea.innerHTML = `
    <div class="state-card" style="box-shadow:none;background:#f8faff;">
      <img
        src="/assets/images/totoro.jpg"
        alt="Totoro mascot"
        class="upload-mascot"
      />
      <h3>Waiting for PDF extraction</h3>
      <p>
        Select a valid PDF on the left. Its text will appear here
        after processing.
      </p>
    </div>`;
}

async function validatePdfFile(file) {
  if (!file) return 'No file was selected.';

  const hasPdfExtension = file.name.toLowerCase().endsWith('.pdf');
  const hasPdfMime = !file.type || file.type === 'application/pdf';

  if (!hasPdfExtension || !hasPdfMime) {
    return `"${file.name}" is not a PDF file. Please select a valid .pdf document.`;
  }

  if (file.size === 0) {
    return `"${file.name}" is empty. Please choose a non-empty PDF.`;
  }

  if (file.size > MAX_BYTES) {
    return `"${file.name}" is ${formatBytes(file.size)}, which exceeds the 20 MB limit.`;
  }

  try {
    const headerBuffer = await file.slice(0, 5).arrayBuffer();
    const signature = new TextDecoder().decode(headerBuffer);

    if (signature !== '%PDF-') {
      return `"${file.name}" does not appear to be a valid PDF file.`;
    }
  } catch {
    return 'Unable to read the selected file in this browser.';
  }

  return null;
}

async function handleFileSelection(fileList) {
  clearFeedback();

  if (!fileList || fileList.length === 0) return;

  if (fileList.length > 1) {
    showFeedback(
      'is-warning',
      'Multiple files selected',
      'Only one PDF can be reviewed at a time. Checking the first file.'
    );
  }

  const candidate = fileList[0];
  const error = await validatePdfFile(candidate);

  if (error) {
    selectedFile = null;
    renderSelectedFile(null);
    resetPreview();
    showFeedback('is-error', 'Invalid file', error);
    return;
  }

  selectedFile = candidate;
  renderSelectedFile(selectedFile);

  showFeedback(
    'is-success',
    'PDF validated',
    'Your PDF is ready to be processed.'
  );
}

function renderExtractedText(text, pageCount) {
  previewCountPill.textContent = 'Text extracted';

  previewArea.innerHTML = `
    <div class="extracted-text-card">
      <div class="extracted-text-header">
        <div>
          <h3>PDF text extracted!</h3>
          <p>
            ${Number(pageCount) || 0} pages •
            ${text.length.toLocaleString()} characters
          </p>
        </div>
        <span class="pill pill-success">Success</span>
      </div>

      <div class="extracted-text-content">${escapeHtml(text)}</div>
    </div>`;
}

function renderExtractedQuestions(questions) {
  previewCountPill.textContent =
    `${questions.length} Question${questions.length === 1 ? '' : 's'}`;

  previewArea.innerHTML = `
    <div class="preview-list">
      ${questions
        .map(
          (q, idx) => `
            <div class="preview-item">
              <h4>${idx + 1}. ${escapeHtml(q.question || '')}</h4>
              <ul>
                ${(q.options || [])
                  .map(
                    (opt, optIdx) => `
                      <li>
                        ${escapeHtml(opt)}
                        ${optIdx === q.correctIndex
                          ? ' <strong>(Correct)</strong>'
                          : ''}
                      </li>`
                  )
                  .join('')}
              </ul>
            </div>`
        )
        .join('')}
    </div>`;
}

async function processSelectedPdf() {
  if (!selectedFile) return;

  const fileBeingProcessed = selectedFile;

  processBtn.disabled = true;
  clearBtn.disabled = true;

  processBtn.innerHTML = `
    <span class="spinner" aria-hidden="true"></span>
    Processing PDF...
  `;

  previewArea.innerHTML = `
    <div class="state-card" style="box-shadow:none;background:#f8faff;">
      <div class="spinner" aria-hidden="true"></div>
      <h3>Processing ${escapeHtml(fileBeingProcessed.name)}...</h3>
      <p>Uploading your PDF and extracting its text. Please wait.</p>
    </div>`;

  try {
    const formData = new FormData();
    formData.append('pdf', fileBeingProcessed);

    const res = await fetch('/api/upload-pdf', {
      method: 'POST',
      body: formData,
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(
        data.error || data.message || `Server returned HTTP ${res.status}.`
      );
    }

    // If the backend returns generated questions, display them.
    if (Array.isArray(data.questions) && data.questions.length > 0) {
      showFeedback(
        'is-success',
        'Questions generated!',
        `${data.questions.length} questions are ready for review.`
      );

      renderExtractedQuestions(data.questions);
      return;
    }

    // Display text extracted by PDF.js.
    if (data.success && typeof data.extractedText === 'string') {
      if (data.extractedText.trim()) {
        showFeedback(
          'is-success',
          'PDF processed successfully!',
          `Extracted text from ${data.pageCount || 0} pages.`
        );

        renderExtractedText(
          data.extractedText,
          data.pageCount
        );
      } else {
        showFeedback(
          'is-warning',
          'No readable text found',
          'Your PDF was uploaded, but it may contain scanned images instead of selectable text.'
        );

        previewCountPill.textContent = 'No text found';

        previewArea.innerHTML = `
          <div class="state-card" style="box-shadow:none;background:#f8faff;">
            <img
              src="/assets/images/totoro.jpg"
              alt="Totoro mascot"
              class="upload-mascot"
            />
            <h3>PDF uploaded successfully</h3>
            <p>
              We could not find readable text in this document.
              Scanned PDFs may require OCR.
            </p>
          </div>`;
      }

      return;
    }

    if (data.success) {
      throw new Error(
        'The PDF was uploaded, but the server did not return extracted text. Check your backend PDF extraction code.'
      );
    }

    throw new Error(
      data.error || 'The server did not return extracted text or questions.'
    );
  } catch (err) {
    showFeedback(
      'is-error',
      'Processing failed',
      err.message || 'Could not reach the server.'
    );

    resetPreview();
  } finally {
    processBtn.disabled = !selectedFile;
    clearBtn.disabled = false;
    processBtn.textContent = 'Process PDF';
  }
}

// Browse button
browseBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  fileInput.click();
});

// Dropzone interactions
dropzone.addEventListener('click', () => fileInput.click());

dropzone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fileInput.click();
  }
});

// File selection
fileInput.addEventListener('change', (e) => {
  handleFileSelection(e.target.files);
});

// Drag and drop
['dragenter', 'dragover'].forEach((evtName) => {
  dropzone.addEventListener(evtName, (e) => {
    e.preventDefault();
    dropzone.classList.add('is-dragover');
  });
});

['dragleave', 'drop'].forEach((evtName) => {
  dropzone.addEventListener(evtName, (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-dragover');
  });
});

dropzone.addEventListener('drop', (e) => {
  handleFileSelection(e.dataTransfer?.files);
});

// Clear selected PDF
clearBtn.addEventListener('click', () => {
  selectedFile = null;
  fileInput.value = '';

  clearFeedback();
  renderSelectedFile(null);
  resetPreview();
});

// Process PDF
processBtn.addEventListener('click', processSelectedPdf);

// Initial state
resetPreview();
