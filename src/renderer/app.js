/**
 * app.js
 *
 * Renderer Process JavaScript - The "face" UI logic
 *
 * This runs in the browser context (like a web page).
 * It can access DOM (document, window) but NOT Node.js APIs directly.
 * It communicates with the main process via window.electronAPI (from preload.js).
 */

// ============================================================================
// STATE
// ============================================================================

const state = {
  selectedFile: null,
  outputDir: null,
  previewResults: null,
  numberingMode: 'sequential', // 'sequential' or 'non-sequential'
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

  // Configuration
  countInput: document.getElementById('countInput'),
  outputDirInput: document.getElementById('outputDirInput'),
  selectDirBtn: document.getElementById('selectDirBtn'),
  resetDirBtn: document.getElementById('resetDirBtn'),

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
  undoBtn: document.getElementById('undoBtn'),
  openFolderBtn: document.getElementById('openFolderBtn'),

  // Status log
  statusLog: document.getElementById('statusLog')
};

// ============================================================================
// EVENT LISTENERS
// ============================================================================

/**
 * Initialize event listeners when DOM is loaded
 */
document.addEventListener('DOMContentLoaded', () => {
  // File selection
  elements.selectFileBtn.addEventListener('click', handleSelectFile);
  elements.clearFileBtn.addEventListener('click', handleClearFile);

  // Drag and drop
  elements.dropZone.addEventListener('dragover', handleDragOver);
  elements.dropZone.addEventListener('dragleave', handleDragLeave);
  elements.dropZone.addEventListener('drop', handleDrop);

  // Only the button should trigger file picker, not the whole drop zone during drag
  elements.dropZone.addEventListener('click', (e) => {
    // Only open file picker if not clicking on the button
    if (e.target !== elements.selectFileBtn && !elements.selectFileBtn.contains(e.target)) {
      handleSelectFile();
    }
  });

  // Prevent default drag/drop on entire window
  document.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });

  // Directory selection
  elements.selectDirBtn.addEventListener('click', handleSelectDirectory);
  elements.resetDirBtn.addEventListener('click', handleResetDirectory);

  // Mode selection
  elements.modeRadios.forEach(radio => {
    radio.addEventListener('change', handleModeChange);
  });

  // Sequential mode inputs
  elements.seqBaseName.addEventListener('input', (e) => {
    // Sync base name to non-sequential mode
    elements.nonSeqBaseName.value = e.target.value;
    updateSequentialPreview();
  });
  elements.seqStartNumber.addEventListener('input', updateSequentialPreview);
  elements.seqUseSeparator.addEventListener('change', (e) => {
    // Sync separator to non-sequential mode
    elements.nonSeqUseSeparator.checked = e.target.checked;
    updateSequentialPreview();
  });

  // Non-sequential mode inputs
  elements.nonSeqBaseName.addEventListener('input', (e) => {
    // Sync base name to sequential mode
    elements.seqBaseName.value = e.target.value;
  });
  elements.nonSeqUseSeparator.addEventListener('change', (e) => {
    // Sync separator to sequential mode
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
  elements.undoBtn.addEventListener('click', handleUndo);
  elements.openFolderBtn.addEventListener('click', handleOpenFolder);

  // Initialize
  updateSequentialPreview();
  logMessage('A3D File Duplicator ready. Select a file to begin.', 'info');

  // Check if electronAPI is available
  if (window.electronAPI) {
    logMessage('Connected to backend successfully.', 'success');
  } else {
    logMessage('ERROR: electronAPI not available. Check preload.js', 'error');
  }
});

// ============================================================================
// MODE SWITCHING
// ============================================================================

/**
 * Handles switching between Sequential and Non-Sequential modes
 */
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

/**
 * Updates the sequential filename preview
 */
function updateSequentialPreview() {
  if (!state.selectedFile) {
    elements.seqFirstFile.textContent = 'Select a file first';
    elements.seqLastFile.textContent = '';
    return;
  }

  const baseName = elements.seqBaseName.value || 'file';
  const startNum = parseInt(elements.seqStartNumber.value) || 0;
  const count = parseInt(elements.countInput.value) || 1;
  const ext = getFileExtension(state.selectedFile);
  const useSeparator = elements.seqUseSeparator.checked;

  // Calculate padding (number of digits in the last number)
  const endNum = startNum + count - 1;
  const padding = String(endNum).length;

  // Generate first and last filenames with optional separator
  const separator = useSeparator ? '_' : '';
  const firstName = `${baseName}${separator}${String(startNum).padStart(padding, '0')}${ext}`;
  const lastName = `${baseName}${separator}${String(endNum).padStart(padding, '0')}${ext}`;

  elements.seqFirstFile.textContent = firstName;
  elements.seqLastFile.textContent = lastName;
}

// ============================================================================
// NON-SEQUENTIAL MODE
// ============================================================================

/**
 * Generates input fields for non-sequential numbers
 */
function generateNonSeqInputs() {
  const count = parseInt(elements.countInput.value) || 1;
  const grid = elements.nonSeqNumbersGrid;

  // Clear existing inputs
  grid.innerHTML = '';

  // Create input for each copy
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
      // Only allow numbers
      e.target.value = e.target.value.replace(/[^0-9]/g, '');
      state.nonSeqNumbers[i] = e.target.value;
    });

    // Pre-fill with sequential numbers if nothing stored
    if (!state.nonSeqNumbers[i]) {
      const startNum = parseInt(elements.seqStartNumber.value) || 1;
      input.value = String(startNum + i).padStart(3, '0');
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

/**
 * Validates that all non-sequential numbers have the same length
 */
function validateNumberLengths() {
  // Collect all number values
  const inputs = elements.nonSeqNumbersGrid.querySelectorAll('input[type="text"]');
  const numbers = Array.from(inputs).map(input => input.value.trim()).filter(val => val !== '');

  if (numbers.length === 0) {
    logMessage('Please enter at least one file number', 'warning');
    return;
  }

  // Check if all numbers have the same length
  const lengths = numbers.map(num => num.length);
  const uniqueLengths = [...new Set(lengths)];

  if (uniqueLengths.length === 1) {
    // All same length - success!
    elements.validationWarning.style.display = 'none';
    elements.validationSuccess.style.display = 'flex';
    elements.validationSuccessText.textContent = `All ${numbers.length} numbers are validated and have similar character lengths (${uniqueLengths[0]} digits).`;
    logMessage(`✓ All ${numbers.length} numbers have consistent length (${uniqueLengths[0]} digits)`, 'success');

    // Clear any highlighting
    inputs.forEach(input => {
      input.style.borderColor = '';
      input.style.background = '';
    });
  } else {
    // Different lengths - show warning
    elements.validationSuccess.style.display = 'none';
    elements.validationWarning.style.display = 'flex';
    logMessage(`⚠ Warning: Numbers have varying lengths (${uniqueLengths.join(', ')} digits)`, 'warning');

    // Highlight mismatched inputs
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

/**
 * Opens file picker and updates UI with selected file
 */
async function handleSelectFile(event) {
  // Prevent drop zone click if clicking the button
  if (event && event.target === elements.selectFileBtn) {
    event.stopPropagation();
  }

  try {
    const filePath = await window.electronAPI.selectFile();

    if (filePath) {
      setSelectedFile(filePath);
    }
  } catch (error) {
    logMessage(`Error selecting file: ${error.message}`, 'error');
  }
}

/**
 * Sets the selected file and updates UI
 */
function setSelectedFile(filePath) {
  state.selectedFile = filePath;
  elements.selectedFilePath.textContent = filePath;
  elements.selectedFilePath.title = filePath; // Tooltip for long paths

  // Show selected file display, hide drop zone
  elements.dropZone.style.display = 'none';
  elements.selectedFileDisplay.style.display = 'flex';

  logMessage(`Selected file: ${filePath}`, 'info');

  // Reset output dir when new file is selected
  if (!state.outputDir) {
    elements.outputDirInput.placeholder = getDirectoryFromPath(filePath);
  }

  // Auto-populate base name ONLY if currently empty
  const fileName = getFileNameWithoutExtension(filePath);
  if (!elements.seqBaseName.value && !elements.nonSeqBaseName.value) {
    elements.seqBaseName.value = fileName;
    elements.nonSeqBaseName.value = fileName;
  }

  // Update preview
  updateSequentialPreview();

  // Enable preview button
  elements.previewBtn.disabled = false;
}

/**
 * Opens directory picker
 */
async function handleSelectDirectory() {
  try {
    const dirPath = await window.electronAPI.selectFolder();

    if (dirPath) {
      state.outputDir = dirPath;
      elements.outputDirInput.value = dirPath;
      elements.outputDirInput.title = dirPath;
      logMessage(`Output directory set to: ${dirPath}`, 'info');
    }
  } catch (error) {
    logMessage(`Error selecting directory: ${error.message}`, 'error');
  }
}

/**
 * Resets output directory to default (source file's directory)
 */
function handleResetDirectory() {
  state.outputDir = null;
  elements.outputDirInput.value = '';

  if (state.selectedFile) {
    elements.outputDirInput.placeholder = getDirectoryFromPath(state.selectedFile);
  } else {
    elements.outputDirInput.placeholder = 'Same as source file';
  }

  logMessage('Output directory reset to source file location', 'info');
}

// ============================================================================
// DRAG AND DROP
// ============================================================================

/**
 * Handles drag over event
 */
function handleDragOver(e) {
  e.preventDefault();
  e.stopPropagation();
  elements.dropZone.classList.add('drag-over');
}

/**
 * Handles drag leave event
 */
function handleDragLeave(e) {
  e.preventDefault();
  e.stopPropagation();
  elements.dropZone.classList.remove('drag-over');
}

/**
 * Handles file drop event
 */
function handleDrop(e) {
  e.preventDefault();
  e.stopPropagation();
  elements.dropZone.classList.remove('drag-over');

  const files = e.dataTransfer.files;
  if (files && files.length > 0) {
    const file = files[0];

    try {
      // Use Electron's webUtils.getPathForFile to get the full file path
      const filePath = window.electronAPI.getPathForFile(file);

      if (filePath) {
        logMessage(`File dropped: ${file.name}`, 'info');
        setSelectedFile(filePath);
      } else {
        logMessage('Error: Could not get file path from dropped file', 'error');
      }
    } catch (error) {
      logMessage(`Error processing dropped file: ${error.message}`, 'error');
      console.error('Drop error:', error);
    }
  } else {
    logMessage('No file detected in drop', 'warning');
  }
}

/**
 * Clears the selected file and resets the UI
 */
function handleClearFile() {
  // Reset state
  state.selectedFile = null;
  state.outputDir = null;
  state.previewResults = null;

  // Reset UI elements
  elements.selectedFilePath.textContent = 'No file selected';
  elements.dropZone.style.display = 'block';
  elements.selectedFileDisplay.style.display = 'none';

  // Reset base names
  elements.seqBaseName.value = '';
  elements.nonSeqBaseName.value = '';

  // Reset output directory
  elements.outputDirInput.value = '';
  elements.outputDirInput.placeholder = 'Same as source file';

  // Reset preview
  elements.previewContainer.innerHTML = '<p class="preview-placeholder">Click "Generate Preview" to see file names and validation</p>';
  elements.previewBtn.disabled = true;
  elements.runBtn.disabled = true;

  // Update preview display
  updateSequentialPreview();

  logMessage('File cleared. Ready to select a new file.', 'info');
}

// ============================================================================
// PREVIEW
// ============================================================================

/**
 * Generates preview of file names with validation
 */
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

    // Prepare configuration based on mode
    let config;
    if (state.numberingMode === 'sequential') {
      config = {
        baseName: elements.seqBaseName.value || 'copy',
        startNumber: parseInt(elements.seqStartNumber.value) || 1,
        useSeparator: elements.seqUseSeparator.checked
      };
    } else {
      // Non-sequential: collect numbers from inputs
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
      config,
      outputDir: state.outputDir || null
    };

    // Call backend to generate preview
    const result = await window.electronAPI.generatePreview(params);

    if (!result.success) {
      logMessage(`Error: ${result.error}`, 'error');
      return;
    }

    // Store results in state
    state.previewResults = result;

    // Display preview table
    displayPreviewTable(result.validationResults);

    logMessage(`Preview generated: ${result.names.length} files`, 'success');

    // Enable Run button only if no errors
    const hasErrors = result.validationResults.some(r => r.status === 'error');
    elements.runBtn.disabled = hasErrors;

    if (hasErrors) {
      logMessage('⚠ Cannot run: Fix errors in preview before proceeding', 'warning');
    }

  } catch (error) {
    logMessage(`Error generating preview: ${error.message}`, 'error');
  }
}

/**
 * Displays preview results in a table
 */
function displayPreviewTable(validationResults) {
  const container = elements.previewContainer;

  // Create table
  const table = document.createElement('table');
  table.className = 'preview-table';

  // Table header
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

  // Table body
  const tbody = document.createElement('tbody');

  validationResults.forEach((result, index) => {
    const tr = document.createElement('tr');
    tr.className = `row-${result.status}`;

    // Number column
    const tdNum = document.createElement('td');
    tdNum.textContent = index + 1;
    tr.appendChild(tdNum);

    // File name column
    const tdName = document.createElement('td');
    tdName.textContent = result.name;
    tr.appendChild(tdName);

    // Status column
    const tdStatus = document.createElement('td');
    const statusIcon = result.status === 'ok' ? '✓' : result.status === 'warning' ? '⚠' : '✗';
    tdStatus.innerHTML = `<span class="status-icon ${result.status}">${statusIcon}</span>`;
    tr.appendChild(tdStatus);

    // Issues column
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

  // Replace container content
  container.innerHTML = '';
  container.appendChild(table);
}

// ============================================================================
// ACTIONS
// ============================================================================

/**
 * Executes the duplication and renaming operation
 */
async function handleRunDuplication() {
  if (!state.previewResults) {
    logMessage('Please generate a preview first', 'warning');
    return;
  }

  try {
    logMessage('Starting file duplication...', 'info');

    const params = {
      sourceFile: state.selectedFile,
      names: state.previewResults.names,
      outputDir: state.previewResults.outputDir
    };

    // Call backend to execute duplication
    const result = await window.electronAPI.runDuplication(params);

    if (!result.success) {
      logMessage(`Error: ${result.error}`, 'error');
      return;
    }

    logMessage(`✓ Success! Created ${result.filesCreated} files in ${result.outputDir}`, 'success');

    // Enable "Open Folder" button
    elements.openFolderBtn.disabled = false;

    // Clear preview
    state.previewResults = null;
    elements.previewContainer.innerHTML = '<p class="preview-placeholder">Operation complete. Generate a new preview to continue.</p>';

    // Disable Run button
    elements.runBtn.disabled = true;

  } catch (error) {
    logMessage(`Error during duplication: ${error.message}`, 'error');
  }
}

/**
 * Undoes the last operation
 */
async function handleUndo() {
  const targetDir = state.outputDir || (state.selectedFile ? getDirectoryFromPath(state.selectedFile) : null);

  if (!targetDir) {
    logMessage('Please select an output directory first', 'warning');
    return;
  }

  try {
    logMessage('Checking for operations to undo...', 'info');

    // Call backend to undo
    const result = await window.electronAPI.undoOperation(targetDir);

    if (!result.success) {
      logMessage(`Undo failed: ${result.error}`, 'warning');
      return;
    }

    if (result.failedCount > 0) {
      logMessage(`⚠ Partially undone: ${result.deletedCount} deleted, ${result.failedCount} failed`, 'warning');
      result.errors.forEach(err => logMessage(`  - ${err}`, 'error'));
    } else {
      logMessage(`✓ Undo complete: ${result.deletedCount} files deleted`, 'success');
    }

  } catch (error) {
    logMessage(`Error during undo: ${error.message}`, 'error');
  }
}

/**
 * Opens the output folder in file explorer
 */
async function handleOpenFolder() {
  const targetDir = state.outputDir || getDirectoryFromPath(state.selectedFile);

  if (!targetDir) {
    logMessage('No output directory available', 'warning');
    return;
  }

  try {
    await window.electronAPI.openFolder(targetDir);
    logMessage(`Opened folder: ${targetDir}`, 'success');
  } catch (error) {
    logMessage(`Error opening folder: ${error.message}`, 'error');
  }
}

// ============================================================================
// UTILITIES
// ============================================================================

/**
 * Logs a message to the status log
 * @param {string} message - Message to log
 * @param {string} type - 'info' | 'success' | 'warning' | 'error'
 */
function logMessage(message, type = 'info') {
  const timestamp = new Date().toLocaleTimeString();
  const entry = document.createElement('p');
  entry.className = `log-entry log-${type}`;
  entry.innerHTML = `<span class="log-timestamp">[${timestamp}]</span>${message}`;

  elements.statusLog.appendChild(entry);

  // Auto-scroll to bottom
  elements.statusLog.scrollTop = elements.statusLog.scrollHeight;

  // Keep log from growing too large (max 100 entries)
  const entries = elements.statusLog.querySelectorAll('.log-entry');
  if (entries.length > 100) {
    entries[0].remove();
  }
}

/**
 * Extracts directory path from a file path
 * @param {string} filePath - Full file path
 * @returns {string} - Directory path
 */
function getDirectoryFromPath(filePath) {
  if (!filePath) return '';
  // Handle Windows and Unix paths
  const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  return filePath.substring(0, lastSlash);
}

/**
 * Gets the file extension from a file path
 * @param {string} filePath - Full file path
 * @returns {string} - Extension with dot (e.g., '.txt')
 */
function getFileExtension(filePath) {
  if (!filePath) return '';
  const lastDot = filePath.lastIndexOf('.');
  const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  if (lastDot > lastSlash) {
    return filePath.substring(lastDot);
  }
  return '';
}

/**
 * Gets the filename without extension from a file path
 * @param {string} filePath - Full file path
 * @returns {string} - Filename without extension
 */
function getFileNameWithoutExtension(filePath) {
  if (!filePath) return '';
  // Get just the filename (after last slash)
  const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  const fileName = filePath.substring(lastSlash + 1);
  // Remove extension
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot > 0) {
    return fileName.substring(0, lastDot);
  }
  return fileName;
}

/**
 * Clears the status log
 */
function clearLog() {
  elements.statusLog.innerHTML = '';
}

// ============================================================================
// KEYBOARD SHORTCUTS
// ============================================================================

document.addEventListener('keydown', (e) => {
  // Ctrl/Cmd + O: Open file
  if ((e.ctrlKey || e.metaKey) && e.key === 'o') {
    e.preventDefault();
    handleSelectFile();
  }

  // Ctrl/Cmd + Enter: Generate preview
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    if (!elements.previewBtn.disabled) {
      handleGeneratePreview();
    }
  }
});
