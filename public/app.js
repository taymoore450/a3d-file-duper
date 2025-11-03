/**
 * app.js
 *
 * Browser JavaScript - Web-based UI logic
 * Communicates with Node.js backend via REST API
 */

// ============================================================================
// STATE
// ============================================================================

const state = {
  selectedFile: null,
  selectedFilePath: null,
  previewResults: null,
  numberingMode: 'sequential',
  nonSeqNumbers: []
};

// ============================================================================
// DOM ELEMENTS
// ============================================================================

const elements = {
  // File selection
  dropZone: document.getElementById('dropZone'),
  selectFileBtn: document.getElementById('selectFileBtn'),
  selectedFilePath: document.getElementById('selectedFilePath'),
  selectedFileDisplay: document.getElementById('selectedFileDisplay'),
  clearFileBtn: document.getElementById('clearFileBtn'),
  fileInput: null, // Will be created dynamically

  // Configuration
  countInput: document.getElementById('countInput'),

  // Mode selection
  modeRadios: document.getElementsByName('numberingMode'),
  sequentialPanel: document.getElementById('sequentialPanel'),
  nonSequentialPanel: document.getElementById('nonSequentialPanel'),

  // Sequential mode
  seqBaseName: document.getElementById('seqBaseName'),
  seqStartNumber: document.getElementById('seqStartNumber'),
  seqUseSeparator: document.getElementById('seqUseSeparator'),
  seqFirstFile: document.getElementById('seqFirstFile'),
  seqLastFile: document.getElementById('seqLastFile'),

  // Non-sequential mode
  nonSeqBaseName: document.getElementById('nonSeqBaseName'),
  nonSeqUseSeparator: document.getElementById('nonSeqUseSeparator'),
  nonSeqNumbersGrid: document.getElementById('nonSeqNumbersGrid'),
  validateNumbersBtn: document.getElementById('validateNumbersBtn'),
  validationSuccess: document.getElementById('validationSuccess'),
  validationSuccessText: document.getElementById('validationSuccessText'),
  validationWarning: document.getElementById('validationWarning'),
  dismissWarningBtn: document.getElementById('dismissWarningBtn'),

  // Preview
  previewBtn: document.getElementById('previewBtn'),
  previewContainer: document.getElementById('previewContainer'),

  // Actions
  runBtn: document.getElementById('runBtn'),

  // Status log
  statusLog: document.getElementById('statusLog'),
  toggleLogBtn: document.getElementById('toggleLogBtn'),
  toggleLogIcon: document.getElementById('toggleLogIcon')
};

// ============================================================================
// EVENT LISTENERS
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
  // Create hidden file input for file selection
  elements.fileInput = document.createElement('input');
  elements.fileInput.type = 'file';
  elements.fileInput.style.display = 'none';
  elements.fileInput.addEventListener('change', handleFileInputChange);
  document.body.appendChild(elements.fileInput);

  // File selection
  elements.selectFileBtn.addEventListener('click', handleSelectFile);
  elements.clearFileBtn.addEventListener('click', handleClearFile);

  // Drag and drop
  elements.dropZone.addEventListener('dragover', handleDragOver);
  elements.dropZone.addEventListener('dragleave', handleDragLeave);
  elements.dropZone.addEventListener('drop', handleDrop);

  // Prevent default drag/drop on entire window
  document.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });

  // Mode selection
  elements.modeRadios.forEach(radio => {
    radio.addEventListener('change', handleModeChange);
  });

  // Sequential mode inputs
  elements.seqBaseName.addEventListener('input', (e) => {
    elements.nonSeqBaseName.value = e.target.value;
    updateSequentialPreview();
  });
  elements.seqStartNumber.addEventListener('input', (e) => {
    // Only allow digits
    e.target.value = e.target.value.replace(/[^0-9]/g, '');
    updateSequentialPreview();
  });
  elements.seqUseSeparator.addEventListener('change', (e) => {
    elements.nonSeqUseSeparator.checked = e.target.checked;
    updateSequentialPreview();
  });

  // Non-sequential mode inputs
  elements.nonSeqBaseName.addEventListener('input', (e) => {
    elements.seqBaseName.value = e.target.value;
  });
  elements.nonSeqUseSeparator.addEventListener('change', (e) => {
    elements.seqUseSeparator.checked = e.target.checked;
  });

  elements.countInput.addEventListener('input', () => {
    updateSequentialPreview();
    if (state.numberingMode === 'non-sequential') {
      generateNonSeqInputs();
    }
  });

  // Non-sequential mode
  elements.validateNumbersBtn.addEventListener('click', validateNumberLengths);
  elements.dismissWarningBtn.addEventListener('click', () => {
    elements.validationWarning.style.display = 'none';
  });

  // Preview
  elements.previewBtn.addEventListener('click', handleGeneratePreview);

  // Actions
  elements.runBtn.addEventListener('click', handleRunDuplication);

  // Status log toggle
  elements.toggleLogBtn.addEventListener('click', handleToggleLog);

  // Initialize
  updateSequentialPreview();
  logMessage('A3D File Duplicator ready. Select a file to begin.', 'info');
});

// ============================================================================
// MODE SWITCHING
// ============================================================================

function handleModeChange(event) {
  state.numberingMode = event.target.value;

  if (state.numberingMode === 'sequential') {
    elements.sequentialPanel.style.display = 'block';
    elements.nonSequentialPanel.style.display = 'none';
    logMessage('Switched to Sequential mode', 'info');
  } else {
    elements.sequentialPanel.style.display = 'none';
    elements.nonSequentialPanel.style.display = 'block';
    generateNonSeqInputs();
    logMessage('Switched to Non-Sequential mode', 'info');
  }
}

// ============================================================================
// SEQUENTIAL MODE
// ============================================================================

function updateSequentialPreview() {
  if (!state.selectedFilePath) {
    elements.seqFirstFile.textContent = 'Select a file first';
    elements.seqLastFile.textContent = '';
    return;
  }

  const baseName = elements.seqBaseName.value || 'file';
  const startNumStr = elements.seqStartNumber.value || '1';
  const startNum = parseInt(startNumStr) || 0;
  const count = parseInt(elements.countInput.value) || 1;
  const ext = getFileExtension(state.selectedFilePath);
  const useSeparator = elements.seqUseSeparator.checked;

  // Use the length of the starting number string as minimum padding
  const endNum = startNum + count - 1;
  const minPadding = startNumStr.length;
  const padding = Math.max(minPadding, String(endNum).length);

  const separator = useSeparator ? '_' : '';
  const firstName = `${baseName}${separator}${String(startNum).padStart(padding, '0')}${ext}`;
  const lastName = `${baseName}${separator}${String(endNum).padStart(padding, '0')}${ext}`;

  elements.seqFirstFile.textContent = firstName;
  elements.seqLastFile.textContent = lastName;
}

// ============================================================================
// NON-SEQUENTIAL MODE
// ============================================================================

function generateNonSeqInputs() {
  const count = parseInt(elements.countInput.value) || 1;
  const grid = elements.nonSeqNumbersGrid;

  grid.innerHTML = '';

  for (let i = 0; i < count; i++) {
    const wrapper = document.createElement('div');
    wrapper.className = 'number-input-wrapper';

    const label = document.createElement('label');
    label.className = 'number-input-label';
    label.textContent = `#${i + 1}`;

    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = '000';
    input.dataset.index = i;
    input.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/[^0-9]/g, '');
      state.nonSeqNumbers[i] = e.target.value;
    });

    if (!state.nonSeqNumbers[i]) {
      const startNumStr = elements.seqStartNumber.value || '1';
      const startNum = parseInt(startNumStr) || 1;
      const padding = Math.max(3, startNumStr.length);
      input.value = String(startNum + i).padStart(padding, '0');
      state.nonSeqNumbers[i] = input.value;
    } else {
      input.value = state.nonSeqNumbers[i];
    }

    wrapper.appendChild(label);
    wrapper.appendChild(input);
    grid.appendChild(wrapper);
  }

  logMessage(`Generated ${count} number input fields`, 'info');
}

function validateNumberLengths() {
  const inputs = elements.nonSeqNumbersGrid.querySelectorAll('input[type="text"]');
  const numbers = Array.from(inputs).map(input => input.value.trim()).filter(val => val !== '');

  if (numbers.length === 0) {
    logMessage('Please enter at least one file number', 'warning');
    return;
  }

  const lengths = numbers.map(num => num.length);
  const uniqueLengths = [...new Set(lengths)];

  if (uniqueLengths.length === 1) {
    elements.validationWarning.style.display = 'none';
    elements.validationSuccess.style.display = 'flex';
    elements.validationSuccessText.textContent = `All ${numbers.length} numbers are validated and have similar character lengths (${uniqueLengths[0]} digits).`;
    logMessage(`✓ All ${numbers.length} numbers have consistent length (${uniqueLengths[0]} digits)`, 'success');

    inputs.forEach(input => {
      input.style.borderColor = '';
      input.style.background = '';
    });
  } else {
    elements.validationSuccess.style.display = 'none';
    elements.validationWarning.style.display = 'flex';
    logMessage(`⚠ Warning: Numbers have varying lengths (${uniqueLengths.join(', ')} digits)`, 'warning');

    const mostCommonLength = lengths.sort((a, b) =>
      lengths.filter(v => v === a).length - lengths.filter(v => v === b).length
    ).pop();

    inputs.forEach(input => {
      if (input.value.length !== mostCommonLength && input.value.trim() !== '') {
        input.style.borderColor = 'var(--status-warning)';
        input.style.background = 'rgba(251, 191, 36, 0.1)';
      } else {
        input.style.borderColor = '';
        input.style.background = '';
      }
    });
  }
}

// ============================================================================
// FILE SELECTION
// ============================================================================

function handleSelectFile(event) {
  if (event) {
    event.stopPropagation();
  }
  elements.fileInput.click();
}

async function handleFileInputChange(event) {
  const file = event.target.files[0];
  if (file) {
    await uploadFile(file);
  }
}

async function uploadFile(file) {
  try {
    logMessage(`Uploading file: ${file.name}...`, 'info');

    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch('/api/upload', {
      method: 'POST',
      body: formData
    });

    const result = await response.json();

    if (!result.success) {
      logMessage(`Upload failed: ${result.error}`, 'error');
      return;
    }

    setSelectedFile(result.filePath, file.name);
    logMessage(`File uploaded successfully: ${file.name}`, 'success');
  } catch (error) {
    logMessage(`Error uploading file: ${error.message}`, 'error');
  }
}

function setSelectedFile(filePath, fileName) {
  state.selectedFile = filePath;
  state.selectedFilePath = fileName;
  elements.selectedFilePath.textContent = fileName;
  elements.selectedFilePath.title = fileName;

  elements.dropZone.style.display = 'none';
  elements.selectedFileDisplay.style.display = 'flex';

  logMessage(`Selected file: ${fileName}`, 'info');

  const fileNameWithoutExt = getFileNameWithoutExtension(fileName);
  if (!elements.seqBaseName.value && !elements.nonSeqBaseName.value) {
    elements.seqBaseName.value = fileNameWithoutExt;
    elements.nonSeqBaseName.value = fileNameWithoutExt;
  }

  updateSequentialPreview();
  elements.previewBtn.disabled = false;
}

function handleClearFile() {
  state.selectedFile = null;
  state.selectedFilePath = null;
  state.previewResults = null;

  elements.selectedFilePath.textContent = 'No file selected';
  elements.dropZone.style.display = 'block';
  elements.selectedFileDisplay.style.display = 'none';

  elements.seqBaseName.value = '';
  elements.nonSeqBaseName.value = '';

  elements.previewContainer.innerHTML = '<p class="preview-placeholder">Click "Generate Preview" to see file names and validation</p>';
  elements.previewBtn.disabled = true;
  elements.runBtn.disabled = true;

  updateSequentialPreview();
  logMessage('File cleared. Ready to select a new file.', 'info');
}

// ============================================================================
// DRAG AND DROP
// ============================================================================

function handleDragOver(e) {
  e.preventDefault();
  e.stopPropagation();
  elements.dropZone.classList.add('drag-over');
}

function handleDragLeave(e) {
  e.preventDefault();
  e.stopPropagation();
  elements.dropZone.classList.remove('drag-over');
}

function handleDrop(e) {
  e.preventDefault();
  e.stopPropagation();
  elements.dropZone.classList.remove('drag-over');

  const files = e.dataTransfer.files;
  if (files && files.length > 0) {
    const file = files[0];
    uploadFile(file);
  } else {
    logMessage('No file detected in drop', 'warning');
  }
}

// ============================================================================
// PREVIEW
// ============================================================================

async function handleGeneratePreview() {
  if (!state.selectedFile) {
    logMessage('Please select a file first', 'warning');
    return;
  }

  const count = parseInt(elements.countInput.value, 10);

  if (count < 1 || count > 1000) {
    logMessage('Count must be between 1 and 1000', 'warning');
    return;
  }

  try {
    logMessage('Generating preview...', 'info');

    let config;
    if (state.numberingMode === 'sequential') {
      const startNumStr = elements.seqStartNumber.value || '1';
      config = {
        baseName: elements.seqBaseName.value || 'copy',
        startNumber: parseInt(startNumStr) || 1,
        startNumberStr: startNumStr,  // Send the string version to preserve leading zeros
        useSeparator: elements.seqUseSeparator.checked
      };
    } else {
      const inputs = elements.nonSeqNumbersGrid.querySelectorAll('input[type="text"]');
      const numbers = Array.from(inputs).map(input => input.value.trim()).filter(val => val !== '');

      if (numbers.length === 0) {
        logMessage('Please enter at least one file number for non-sequential mode', 'warning');
        return;
      }

      config = {
        baseName: elements.nonSeqBaseName.value || 'copy',
        numbers: numbers,
        useSeparator: elements.nonSeqUseSeparator.checked
      };
    }

    const params = {
      sourceFile: state.selectedFile,
      count,
      mode: state.numberingMode,
      config
    };

    const response = await fetch('/api/preview', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(params)
    });

    const result = await response.json();

    if (!result.success) {
      logMessage(`Error: ${result.error}`, 'error');
      return;
    }

    state.previewResults = result;
    displayPreviewTable(result.validationResults);
    logMessage(`Preview generated: ${result.names.length} files`, 'success');

    const hasErrors = result.validationResults.some(r => r.status === 'error');
    elements.runBtn.disabled = hasErrors;

    if (hasErrors) {
      logMessage('⚠ Cannot run: Fix errors in preview before proceeding', 'warning');
    }
  } catch (error) {
    logMessage(`Error generating preview: ${error.message}`, 'error');
  }
}

function displayPreviewTable(validationResults) {
  const container = elements.previewContainer;

  const table = document.createElement('table');
  table.className = 'preview-table';

  const thead = document.createElement('thead');
  thead.innerHTML = `
    <tr>
      <th>#</th>
      <th>File Name</th>
      <th>Status</th>
      <th>Issues</th>
    </tr>
  `;
  table.appendChild(thead);

  const tbody = document.createElement('tbody');

  validationResults.forEach((result, index) => {
    const tr = document.createElement('tr');
    tr.className = `row-${result.status}`;

    const tdNum = document.createElement('td');
    tdNum.textContent = index + 1;
    tr.appendChild(tdNum);

    const tdName = document.createElement('td');
    tdName.textContent = result.name;
    tr.appendChild(tdName);

    const tdStatus = document.createElement('td');
    const statusIcon = result.status === 'ok' ? '✓' : result.status === 'warning' ? '⚠' : '✗';
    tdStatus.innerHTML = `<span class="status-icon ${result.status}">${statusIcon}</span>`;
    tr.appendChild(tdStatus);

    const tdIssues = document.createElement('td');
    const issues = [...result.errors, ...result.warnings];
    if (issues.length > 0) {
      const issuesList = document.createElement('ul');
      issuesList.className = 'preview-message';
      issues.forEach(issue => {
        const li = document.createElement('li');
        li.textContent = issue;
        issuesList.appendChild(li);
      });
      tdIssues.appendChild(issuesList);
    } else {
      tdIssues.textContent = 'OK';
    }
    tr.appendChild(tdIssues);

    tbody.appendChild(tr);
  });

  table.appendChild(tbody);

  container.innerHTML = '';
  container.appendChild(table);
}

// ============================================================================
// ACTIONS
// ============================================================================

async function handleRunDuplication() {
  if (!state.previewResults) {
    logMessage('Please generate a preview first', 'warning');
    return;
  }

  try {
    logMessage('Starting file duplication and download...', 'info');

    const params = {
      sourceFile: state.selectedFile,
      names: state.previewResults.names
    };

    const response = await fetch('/api/duplicate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(params)
    });

    // Check if the response is a zip file (binary)
    if (!response.ok) {
      const errorData = await response.json();
      logMessage(`Error: ${errorData.error}`, 'error');
      return;
    }

    // Get the filename from the Content-Disposition header
    const contentDisposition = response.headers.get('Content-Disposition');
    let filename = 'duplicated_files.zip';
    if (contentDisposition) {
      const filenameMatch = contentDisposition.match(/filename="(.+)"/);
      if (filenameMatch) {
        filename = filenameMatch[1];
      }
    }

    // Get the zip file as a blob
    const blob = await response.blob();

    // Create a download link and trigger download
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();

    // Clean up
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);

    logMessage(`✓ Success! Downloaded ${state.previewResults.names.length} files as ${filename}`, 'success');

    state.previewResults = null;
    elements.previewContainer.innerHTML = '<p class="preview-placeholder">Operation complete. Generate a new preview to continue.</p>';
    elements.runBtn.disabled = true;
  } catch (error) {
    logMessage(`Error during duplication: ${error.message}`, 'error');
  }
}

function handleToggleLog() {
  const isCollapsed = elements.statusLog.classList.contains('collapsed');

  if (isCollapsed) {
    // Expand
    elements.statusLog.classList.remove('collapsed');
    elements.toggleLogBtn.innerHTML = '<span id="toggleLogIcon" class="expanded">▼</span> Collapse';
    elements.toggleLogIcon = document.getElementById('toggleLogIcon');
  } else {
    // Collapse
    elements.statusLog.classList.add('collapsed');
    elements.toggleLogBtn.innerHTML = '<span id="toggleLogIcon">▼</span> Expand';
    elements.toggleLogIcon = document.getElementById('toggleLogIcon');
  }
}

// ============================================================================
// UTILITIES
// ============================================================================

function logMessage(message, type = 'info') {
  const timestamp = new Date().toLocaleTimeString();
  const entry = document.createElement('p');
  entry.className = `log-entry log-${type}`;
  entry.innerHTML = `<span class="log-timestamp">[${timestamp}]</span>${message}`;

  elements.statusLog.appendChild(entry);
  elements.statusLog.scrollTop = elements.statusLog.scrollHeight;

  const entries = elements.statusLog.querySelectorAll('.log-entry');
  if (entries.length > 100) {
    entries[0].remove();
  }
}

function getDirectoryFromPath(filePath) {
  if (!filePath) return '';
  const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  return filePath.substring(0, lastSlash);
}

function getFileExtension(filePath) {
  if (!filePath) return '';
  const lastDot = filePath.lastIndexOf('.');
  const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  if (lastDot > lastSlash) {
    return filePath.substring(lastDot);
  }
  return '';
}

function getFileNameWithoutExtension(filePath) {
  if (!filePath) return '';
  const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  const fileName = filePath.substring(lastSlash + 1);
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot > 0) {
    return fileName.substring(0, lastDot);
  }
  return fileName;
}

// ============================================================================
// KEYBOARD SHORTCUTS
// ============================================================================

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'o') {
    e.preventDefault();
    handleSelectFile();
  }

  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    if (!elements.previewBtn.disabled) {
      handleGeneratePreview();
    }
  }
});
