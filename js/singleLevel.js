/**
 * Single-Level Directory Simulator Module
 * Mirrors VTU 3rd Semester OS C Program logic:
 *   - struct SingleDirectory
 *   - single[MAX] (MAX = 20)
 *   - singleCount
 *   - Duplicate filename check & element shifting deletion
 */
(function (global) {
  'use strict';

  var FileSys = (global.FileSys = global.FileSys || {});

  var MAX = 20;
  var directoryName = 'root';

  /**
   * Array of SingleDirectory objects: { fname: string, createdAt: string }
   * Mirrors: struct SingleDirectory single[MAX];
   */
  var single = [];
  var singleCount = 0;

  var highlightedFile = null;
  var activeNotification = null;

  var controlsEl = null;
  var viewEl = null;
  var controlsBuilt = false;

  function formatTimestamp(date) {
    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  function logActivity(operation, target, status, message) {
    if (FileSys.ActivityLog && typeof FileSys.ActivityLog.record === 'function') {
      FileSys.ActivityLog.record({
        module: 'Single-Level',
        operation: operation,
        target: target || '-',
        status: status,
        message: message
      });
    }
  }

  function setNotification(type, message) {
    activeNotification = {
      type: type,
      message: message
    };
  }

  function clearNotification() {
    activeNotification = null;
  }

  /**
   * Linear scan comparing filenames, mirroring strcmp(single[i].fname, fname) == 0
   */
  function findFileIndex(fname) {
    for (var i = 0; i < singleCount; i += 1) {
      if (single[i].fname === fname) {
        return i;
      }
    }
    return -1;
  }

  function validateFilename(rawName) {
    var fname = String(rawName || '').trim();
    if (!fname) {
      return { valid: false, message: 'Please enter a filename.' };
    }
    if (/[\\/]/.test(fname)) {
      return {
        valid: false,
        message: 'Filename cannot contain "/" or "\\" in a Single-Level Directory.'
      };
    }
    return { valid: true, fname: fname };
  }

  function createFile(rawName) {
    var check = validateFilename(rawName);
    if (!check.valid) {
      setNotification('error', check.message);
      renderView();
      return { ok: false, message: check.message };
    }

    var fname = check.fname;

    if (singleCount >= MAX) {
      var fullMsg = 'Directory is full! Maximum ' + MAX + ' files allowed.';
      setNotification('error', fullMsg);
      logActivity('Create File', fname, 'Failed', fullMsg);
      render();
      return { ok: false, message: fullMsg };
    }

    if (findFileIndex(fname) !== -1) {
      var dupMsg = 'File already exists!';
      setNotification('error', dupMsg);
      logActivity('Create File', fname, 'Failed', 'File already exists.');
      render();
      return { ok: false, message: dupMsg };
    }

    single[singleCount] = {
      fname: fname,
      createdAt: formatTimestamp(new Date())
    };
    singleCount += 1;
    highlightedFile = null;

    var okMsg = 'File created successfully!';
    setNotification('success', okMsg);
    logActivity('Create File', fname, 'Success', 'File ' + fname + ' created in Single-Level Directory.');
    render();
    return { ok: true, message: okMsg };
  }

  function searchFile(rawName) {
    var check = validateFilename(rawName);
    if (!check.valid) {
      setNotification('error', check.message);
      renderView();
      return { ok: false, found: false, message: check.message };
    }

    var fname = check.fname;
    var foundIndex = findFileIndex(fname);

    if (foundIndex !== -1) {
      highlightedFile = single[foundIndex].fname;
      var foundMsg = 'File "' + fname + '" exists in directory (single[' + foundIndex + ']).';
      setNotification('success', foundMsg);
      logActivity('Search File', fname, 'Success', 'File ' + fname + ' found at single[' + foundIndex + '].');
      renderView();
      return { ok: true, found: true, index: foundIndex, message: foundMsg };
    }

    highlightedFile = null;
    var missingMsg = 'File "' + fname + '" does not exist in directory.';
    setNotification('error', missingMsg);
    logActivity('Search File', fname, 'Failed', 'File not found.');
    renderView();
    return { ok: true, found: false, index: -1, message: missingMsg };
  }

  function deleteFile(rawName) {
    var check = validateFilename(rawName);
    if (!check.valid) {
      setNotification('error', check.message);
      renderView();
      return { ok: false, message: check.message };
    }

    var fname = check.fname;
    var targetIndex = findFileIndex(fname);

    if (targetIndex === -1) {
      var notFoundMsg = 'File not found!';
      setNotification('error', notFoundMsg);
      logActivity('Delete File', fname, 'Failed', 'File not found.');
      renderView();
      return { ok: false, message: notFoundMsg };
    }

    var deletedName = single[targetIndex].fname;

    // C-style array element shifting upon deletion
    for (var i = targetIndex; i < singleCount - 1; i += 1) {
      single[i] = single[i + 1];
    }
    singleCount -= 1;
    single.length = singleCount;

    if (highlightedFile === deletedName) {
      highlightedFile = null;
    }

    var deletedMsg = 'File "' + deletedName + '" deleted successfully!';
    setNotification('success', deletedMsg);
    logActivity('Delete File', deletedName, 'Success', 'File ' + deletedName + ' deleted from Single-Level Directory.');
    render();
    return { ok: true, message: deletedMsg };
  }

  function displayDirectory() {
    highlightedFile = null;
    if (singleCount === 0) {
      var emptyMsg = 'Directory is empty! No files stored in "' + directoryName + '".';
      setNotification('info', emptyMsg);
      logActivity('Display Files', directoryName + '/', 'Success', 'Displayed Single-Level Directory (Empty).');
    } else {
      var listMsg = 'Displaying ' + singleCount + ' file(s) stored in "' + directoryName + '/".';
      setNotification('info', listMsg);
      logActivity('Display Files', directoryName + '/', 'Success', 'Displayed ' + singleCount + ' file(s) in Single-Level Directory.');
    }
    renderView();
  }

  function updateSummaryBindings() {
    var countNodes = document.querySelectorAll('[data-bind="single-file-count"]');
    for (var i = 0; i < countNodes.length; i += 1) {
      countNodes[i].textContent = String(singleCount);
    }

    var nameNodes = document.querySelectorAll('[data-bind="single-dir-name"]');
    for (var j = 0; j < nameNodes.length; j += 1) {
      nameNodes[j].textContent = directoryName;
    }
  }

  function buildFormBlock(config) {
    var form = document.createElement('form');
    form.id = config.formId;
    form.className = 'sim-form';
    form.setAttribute('novalidate', 'novalidate');

    var label = document.createElement('label');
    label.className = 'sim-form-label';
    label.setAttribute('for', config.inputId);
    label.textContent = config.label;

    var row = document.createElement('div');
    row.className = 'input-row';

    var input = document.createElement('input');
    input.id = config.inputId;
    input.type = 'text';
    input.className = 'text-input';
    input.placeholder = config.placeholder;
    input.setAttribute('maxlength', '32');
    input.setAttribute('autocomplete', 'off');

    var button = document.createElement('button');
    button.type = 'submit';
    button.className = config.buttonClass;
    button.textContent = config.buttonText;

    row.appendChild(input);
    row.appendChild(button);

    var hint = document.createElement('p');
    hint.className = 'form-hint';
    hint.textContent = config.hint;

    form.appendChild(label);
    form.appendChild(row);
    form.appendChild(hint);

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var result = config.onSubmit(input.value);
      if (result && result.ok && config.clearOnSuccess) {
        input.value = '';
      }
      if (typeof input.focus === 'function') {
        input.focus();
      }
    });

    return form;
  }

  function buildControlsOnce() {
    if (!controlsEl || controlsBuilt) {
      return;
    }

    controlsEl.innerHTML = '';

    var stack = document.createElement('div');
    stack.className = 'sim-controls-stack';

    stack.appendChild(
      buildFormBlock({
        formId: 'single-create-form',
        inputId: 'single-create-input',
        label: '1. Create File',
        placeholder: 'e.g., lab1.c',
        buttonText: 'Create File',
        buttonClass: 'btn btn-primary',
        hint: 'Enforces unique filenames across the entire directory (MAX = 20).',
        clearOnSuccess: true,
        onSubmit: createFile
      })
    );

    stack.appendChild(
      buildFormBlock({
        formId: 'single-search-form',
        inputId: 'single-search-input',
        label: '2. Search File',
        placeholder: 'Enter filename to search',
        buttonText: 'Search File',
        buttonClass: 'btn btn-secondary',
        hint: 'Performs a linear scan over single[0..singleCount - 1].',
        clearOnSuccess: false,
        onSubmit: searchFile
      })
    );

    stack.appendChild(
      buildFormBlock({
        formId: 'single-delete-form',
        inputId: 'single-delete-input',
        label: '3. Delete File',
        placeholder: 'Enter filename to delete',
        buttonText: 'Delete File',
        buttonClass: 'btn btn-danger',
        hint: 'Removes matching entry and shifts subsequent elements left.',
        clearOnSuccess: true,
        onSubmit: deleteFile
      })
    );

    var displayRow = document.createElement('div');
    displayRow.className = 'sim-form';

    var displayLabel = document.createElement('span');
    displayLabel.className = 'sim-form-label';
    displayLabel.textContent = '4. Display Directory';

    var displayBtn = document.createElement('button');
    displayBtn.id = 'single-display-btn';
    displayBtn.type = 'button';
    displayBtn.className = 'btn btn-ghost';
    displayBtn.textContent = 'Display All Files';
    displayBtn.addEventListener('click', displayDirectory);

    var displayHint = document.createElement('p');
    displayHint.className = 'form-hint';
    displayHint.textContent = 'Refreshes listing and resets search highlight.';

    displayRow.appendChild(displayLabel);
    displayRow.appendChild(displayBtn);
    displayRow.appendChild(displayHint);
    stack.appendChild(displayRow);

    var structCode = document.createElement('pre');
    structCode.className = 'c-struct-preview';
    structCode.textContent =
      '#define MAX 20\n' +
      'struct SingleDirectory {\n' +
      '  char fname[20];\n' +
      '} single[MAX];\n' +
      'int singleCount = 0;';

    stack.appendChild(structCode);
    controlsEl.appendChild(stack);
    controlsBuilt = true;
  }

  function createAlertBanner() {
    if (!activeNotification) {
      return null;
    }

    var alertBox = document.createElement('div');
    alertBox.className = 'sim-alert sim-alert-' + activeNotification.type;
    alertBox.setAttribute('role', 'status');
    alertBox.setAttribute('aria-live', 'polite');

    var content = document.createElement('div');
    content.className = 'sim-alert-content';

    var icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    if (activeNotification.type === 'success') {
      icon.innerHTML =
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><path d="m9 11 3 3L22 4"></path></svg>';
    } else if (activeNotification.type === 'error') {
      icon.innerHTML =
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<circle cx="12" cy="12" r="10"></circle><path d="m15 9-6 6"></path><path d="m9 9 6 6"></path></svg>';
    } else if (activeNotification.type === 'warning') {
      icon.innerHTML =
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path>' +
        '<path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>';
    } else {
      icon.innerHTML =
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>';
    }

    var msg = document.createElement('span');
    msg.textContent = activeNotification.message;

    content.appendChild(icon);
    content.appendChild(msg);

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sim-alert-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>';
    closeBtn.addEventListener('click', function () {
      clearNotification();
      renderView();
    });

    alertBox.appendChild(content);
    alertBox.appendChild(closeBtn);
    return alertBox;
  }

  function createDirectoryHeader() {
    var headerBar = document.createElement('div');
    headerBar.className = 'dir-header-bar';

    var info = document.createElement('div');
    info.className = 'dir-header-info';

    var iconBox = document.createElement('span');
    iconBox.className = 'dir-header-icon';
    iconBox.setAttribute('aria-hidden', 'true');
    iconBox.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"></path></svg>';

    var textGroup = document.createElement('div');
    var title = document.createElement('h4');
    title.className = 'dir-header-title';
    title.textContent = 'Common Directory: ' + directoryName + '/';

    var meta = document.createElement('p');
    meta.className = 'dir-header-meta';
    meta.textContent = 'struct SingleDirectory single[' + MAX + ']';

    textGroup.appendChild(title);
    textGroup.appendChild(meta);
    info.appendChild(iconBox);
    info.appendChild(textGroup);

    var capacityWrap = document.createElement('div');
    capacityWrap.className = 'capacity-wrap';

    var capLabel = document.createElement('span');
    capLabel.className = 'capacity-label';
    capLabel.textContent = 'Total Files: ' + singleCount + ' / ' + MAX;

    var capBar = document.createElement('div');
    capBar.className = 'capacity-bar';
    capBar.setAttribute('aria-hidden', 'true');

    var capFill = document.createElement('div');
    capFill.className = singleCount >= MAX ? 'capacity-fill is-full' : 'capacity-fill';
    capFill.style.width = Math.round((singleCount / MAX) * 100) + '%';

    capBar.appendChild(capFill);
    capacityWrap.appendChild(capLabel);
    capacityWrap.appendChild(capBar);

    headerBar.appendChild(info);
    headerBar.appendChild(capacityWrap);
    return headerBar;
  }

  function createEmptyDirectoryState() {
    var empty = document.createElement('div');
    empty.className = 'empty-state';

    var iconWrap = document.createElement('span');
    iconWrap.className = 'empty-state-icon';
    iconWrap.setAttribute('aria-hidden', 'true');
    iconWrap.innerHTML =
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"></path>' +
      '<path d="M9 13h6"></path></svg>';

    var title = document.createElement('h4');
    title.className = 'empty-state-title';
    title.textContent = 'Directory is Empty';

    var text = document.createElement('p');
    text.className = 'empty-state-text';
    text.textContent =
      'No files exist in "' + directoryName + '/" yet (singleCount = 0). Enter a filename on the left and click "Create File" to add a file.';

    empty.appendChild(iconWrap);
    empty.appendChild(title);
    empty.appendChild(text);
    return empty;
  }

  function createFileGrid() {
    var container = document.createElement('div');
    container.className = 'dir-view-stack';

    var toolbar = document.createElement('div');
    toolbar.className = 'file-toolbar';

    var toolbarLabel = document.createElement('span');
    toolbarLabel.className = 'file-toolbar-label';
    toolbarLabel.textContent = 'Stored Files (' + singleCount + ')';
    toolbar.appendChild(toolbarLabel);

    if (highlightedFile) {
      var clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'btn btn-ghost btn-sm';
      clearBtn.textContent = 'Clear Highlight';
      clearBtn.addEventListener('click', function () {
        highlightedFile = null;
        renderView();
      });
      toolbar.appendChild(clearBtn);
    }

    var grid = document.createElement('div');
    grid.className = 'file-grid';

    for (var i = 0; i < singleCount; i += 1) {
      (function (fileEntry, index) {
        var isMatch = highlightedFile === fileEntry.fname;

        var card = document.createElement('article');
        card.className = isMatch ? 'file-card is-highlighted' : 'file-card';

        var top = document.createElement('div');
        top.className = 'file-card-top';

        var idxBadge = document.createElement('span');
        idxBadge.className = 'file-index-badge';
        idxBadge.textContent = 'single[' + index + ']';

        var delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'file-delete-btn';
        delBtn.setAttribute('aria-label', 'Delete ' + fileEntry.fname);
        delBtn.setAttribute('title', 'Delete ' + fileEntry.fname);
        delBtn.innerHTML =
          '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>' +
          '<path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>';
        delBtn.addEventListener('click', function () {
          deleteFile(fileEntry.fname);
        });

        top.appendChild(idxBadge);
        top.appendChild(delBtn);

        var main = document.createElement('div');
        main.className = 'file-card-main';

        var iconBox = document.createElement('span');
        iconBox.className = 'file-icon-box';
        iconBox.setAttribute('aria-hidden', 'true');
        iconBox.innerHTML =
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path>' +
          '<path d="M14 2v4a2 2 0 0 0 2 2h4"></path></svg>';

        var info = document.createElement('div');
        info.className = 'file-card-info';

        var nameEl = document.createElement('span');
        nameEl.className = 'file-name';
        nameEl.textContent = fileEntry.fname;

        var metaEl = document.createElement('span');
        metaEl.className = 'file-meta';
        metaEl.textContent = 'Added ' + fileEntry.createdAt;

        info.appendChild(nameEl);
        info.appendChild(metaEl);

        if (isMatch) {
          var matchBadge = document.createElement('span');
          matchBadge.className = 'match-badge';
          matchBadge.textContent = 'Search Match';
          info.appendChild(matchBadge);
        }

        main.appendChild(iconBox);
        main.appendChild(info);

        card.appendChild(top);
        card.appendChild(main);
        grid.appendChild(card);
      })(single[i], i);
    }

    container.appendChild(toolbar);
    container.appendChild(grid);
    return container;
  }

  function renderView() {
    if (!viewEl) {
      return;
    }

    viewEl.innerHTML = '';

    var stack = document.createElement('div');
    stack.className = 'dir-view-stack';

    stack.appendChild(createDirectoryHeader());

    var alertBanner = createAlertBanner();
    if (alertBanner) {
      stack.appendChild(alertBanner);
    }

    if (singleCount === 0) {
      stack.appendChild(createEmptyDirectoryState());
    } else {
      stack.appendChild(createFileGrid());
    }

    viewEl.appendChild(stack);
  }

  function render() {
    buildControlsOnce();
    updateSummaryBindings();
    renderView();

    if (FileSys.App && typeof FileSys.App.updateDashboardStats === 'function') {
      FileSys.App.updateDashboardStats();
    }

    if (FileSys.Visualization && typeof FileSys.Visualization.render === 'function') {
      FileSys.Visualization.render();
    }
  }

  function getSummary() {
    return {
      directoryName: directoryName,
      fileCount: singleCount,
      maxFiles: MAX,
      files: single.slice()
    };
  }

  function loadDemoData() {
    var demoFiles = ['abc.txt', 'test.txt', 'os.txt'];
    var addedCount = 0;

    for (var i = 0; i < demoFiles.length; i += 1) {
      if (singleCount >= MAX) {
        break;
      }
      if (findFileIndex(demoFiles[i]) === -1) {
        single[singleCount] = {
          fname: demoFiles[i],
          createdAt: formatTimestamp(new Date())
        };
        singleCount += 1;
        addedCount += 1;
      }
    }

    if (addedCount > 0) {
      highlightedFile = null;
      setNotification('success', 'Loaded ' + addedCount + ' demo file(s) into Single-Level Directory.');
    }

    render();
    return { addedCount: addedCount };
  }

  function reset() {
    single = [];
    singleCount = 0;
    highlightedFile = null;
    activeNotification = null;

    var inputIds = ['single-create-input', 'single-search-input', 'single-delete-input'];
    for (var i = 0; i < inputIds.length; i += 1) {
      var inputEl = document.getElementById(inputIds[i]);
      if (inputEl) {
        inputEl.value = '';
      }
    }

    render();
  }

  function init(options) {
    var opts = options || {};
    controlsEl = document.querySelector(opts.controlsSelector || '#single-level-controls');
    viewEl = document.querySelector(opts.viewSelector || '#single-level-view');
    controlsBuilt = false;
    render();
  }

  FileSys.SingleLevel = {
    MAX: MAX,
    init: init,
    render: render,
    createFile: createFile,
    searchFile: searchFile,
    deleteFile: deleteFile,
    displayDirectory: displayDirectory,
    loadDemoData: loadDemoData,
    reset: reset,
    getSummary: getSummary
  };
})(window);
