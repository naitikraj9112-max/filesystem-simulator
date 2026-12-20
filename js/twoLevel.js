/**
 * Two-Level Directory Simulator Module
 * Mirrors VTU 3rd Semester OS C Program logic:
 *   - struct UserDirectory
 *   - users[MAX] (MAX = 20 users, MAX_FILES = 20 files per user)
 *   - userCount, fileCount
 *   - findUser()
 *   - Isolated per-user Create, Search, Delete (with element shifting), and Display
 */
(function (global) {
  'use strict';

  var FileSys = (global.FileSys = global.FileSys || {});

  var MAX = 20;
  var MAX_FILES = 20;
  var mfdName = 'MFD';

  /**
   * Array of UserDirectory objects:
   *   { dname: string, files: [{ fname: string, createdAt: string }], fileCount: number, createdAt: string }
   * Mirrors: struct UserDirectory users[MAX];
   */
  var users = [];
  var userCount = 0;

  var selectedUsername = null;
  var highlightedMatch = null; // { username: string, fname: string } | null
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
        module: 'Two-Level',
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
   * C-style findUser() function
   * Linear scan over users[0..userCount - 1], returning index or -1
   */
  function findUser(username) {
    for (var i = 0; i < userCount; i += 1) {
      if (users[i].dname === username) {
        return i;
      }
    }
    return -1;
  }

  /**
   * Searches strictly within a single user's UFD (users[userIndex].files)
   */
  function findFileInUser(userIndex, fname) {
    if (userIndex < 0 || userIndex >= userCount) {
      return -1;
    }
    var userDir = users[userIndex];
    for (var j = 0; j < userDir.fileCount; j += 1) {
      if (userDir.files[j].fname === fname) {
        return j;
      }
    }
    return -1;
  }

  function getTotalFileCount() {
    var total = 0;
    for (var i = 0; i < userCount; i += 1) {
      total += users[i].fileCount;
    }
    return total;
  }

  function validateIdentifier(rawValue, label) {
    var cleaned = String(rawValue || '').trim();
    if (!cleaned) {
      return { valid: false, message: 'Please enter a ' + label + '.' };
    }
    if (/[\\/]/.test(cleaned)) {
      return {
        valid: false,
        message: label.charAt(0).toUpperCase() + label.slice(1) + ' cannot contain "/" or "\\".'
      };
    }
    return { valid: true, value: cleaned };
  }

  function syncUsernameInputs(username) {
    if (!username) {
      return;
    }
    var inputIds = ['two-create-file-user', 'two-search-user', 'two-delete-user'];
    for (var i = 0; i < inputIds.length; i += 1) {
      var inputEl = document.getElementById(inputIds[i]);
      if (inputEl) {
        inputEl.value = username;
      }
    }
    var selectEl = document.getElementById('two-display-user-select');
    if (selectEl) {
      selectEl.value = username;
    }
  }

  function createUser(rawUsername) {
    var check = validateIdentifier(rawUsername, 'username');
    if (!check.valid) {
      setNotification('error', check.message);
      renderView();
      return { ok: false, message: check.message };
    }

    var username = check.value;

    if (userCount >= MAX) {
      var fullMsg = 'Master File Directory is full! Maximum ' + MAX + ' users allowed.';
      setNotification('error', fullMsg);
      logActivity('Create User', username, 'Failed', fullMsg);
      render();
      return { ok: false, message: fullMsg };
    }

    if (findUser(username) !== -1) {
      var dupMsg = 'User directory "' + username + '" already exists!';
      setNotification('error', dupMsg);
      logActivity('Create User', username, 'Failed', 'User ' + username + ' already exists.');
      render();
      return { ok: false, message: dupMsg };
    }

    users[userCount] = {
      dname: username,
      files: [],
      fileCount: 0,
      createdAt: formatTimestamp(new Date())
    };
    userCount += 1;
    selectedUsername = username;
    highlightedMatch = null;

    var okMsg = 'User directory "' + username + '" created successfully!';
    setNotification('success', okMsg);
    logActivity('Create User', username, 'Success', 'User ' + username + ' created.');
    render();
    syncUsernameInputs(username);
    return { ok: true, message: okMsg };
  }

  function createFile(rawUsername, rawFilename) {
    var userCheck = validateIdentifier(rawUsername, 'username');
    if (!userCheck.valid) {
      setNotification('error', userCheck.message);
      renderView();
      return { ok: false, message: userCheck.message };
    }

    var fileCheck = validateIdentifier(rawFilename, 'filename');
    if (!fileCheck.valid) {
      setNotification('error', fileCheck.message);
      renderView();
      return { ok: false, message: fileCheck.message };
    }

    var username = userCheck.value;
    var fname = fileCheck.value;
    var userIndex = findUser(username);

    if (userIndex === -1) {
      var missingUserMsg = 'User directory "' + username + '" not found!';
      setNotification('error', missingUserMsg);
      logActivity('Create File', username + ' / ' + fname, 'Failed', 'User ' + username + ' not found.');
      renderView();
      return { ok: false, message: missingUserMsg };
    }

    var userDir = users[userIndex];
    selectedUsername = userDir.dname;

    if (userDir.fileCount >= MAX_FILES) {
      var userFullMsg = 'User "' + username + '" directory is full! Maximum ' + MAX_FILES + ' files allowed.';
      setNotification('error', userFullMsg);
      logActivity('Create File', username + ' / ' + fname, 'Failed', userFullMsg);
      render();
      return { ok: false, message: userFullMsg };
    }

    if (findFileInUser(userIndex, fname) !== -1) {
      var dupFileMsg = 'File "' + fname + '" already exists in "' + username + '" directory!';
      setNotification('error', dupFileMsg);
      logActivity('Create File', username + ' / ' + fname, 'Failed', 'File already exists for ' + username + '.');
      render();
      return { ok: false, message: dupFileMsg };
    }

    userDir.files[userDir.fileCount] = {
      fname: fname,
      createdAt: formatTimestamp(new Date())
    };
    userDir.fileCount += 1;
    highlightedMatch = null;

    var createdMsg = 'File "' + fname + '" created in "' + username + '" directory!';
    setNotification('success', createdMsg);
    logActivity('Create File', username + ' / ' + fname, 'Success', 'File ' + fname + ' created for ' + username + '.');
    render();
    syncUsernameInputs(username);
    return { ok: true, message: createdMsg };
  }

  function searchFile(rawUsername, rawFilename) {
    var userCheck = validateIdentifier(rawUsername, 'username');
    if (!userCheck.valid) {
      setNotification('error', userCheck.message);
      renderView();
      return { ok: false, found: false, message: userCheck.message };
    }

    var fileCheck = validateIdentifier(rawFilename, 'filename');
    if (!fileCheck.valid) {
      setNotification('error', fileCheck.message);
      renderView();
      return { ok: false, found: false, message: fileCheck.message };
    }

    var username = userCheck.value;
    var fname = fileCheck.value;
    var userIndex = findUser(username);

    if (userIndex === -1) {
      highlightedMatch = null;
      var missingUserMsg = 'User directory "' + username + '" not found!';
      setNotification('error', missingUserMsg);
      logActivity('Search File', username + ' / ' + fname, 'Failed', 'User ' + username + ' not found.');
      renderView();
      return { ok: false, found: false, message: missingUserMsg };
    }

    var userDir = users[userIndex];
    selectedUsername = userDir.dname;

    var fileIndex = findFileInUser(userIndex, fname);
    if (fileIndex !== -1) {
      highlightedMatch = { username: userDir.dname, fname: userDir.files[fileIndex].fname };
      var foundMsg =
        'File "' + fname + '" exists in "' + userDir.dname + '" directory (index ' + fileIndex + ').';
      setNotification('success', foundMsg);
      logActivity('Search File', userDir.dname + ' / ' + fname, 'Success', 'File ' + fname + ' found in ' + userDir.dname + '.');
      renderView();
      syncUsernameInputs(userDir.dname);
      return { ok: true, found: true, index: fileIndex, message: foundMsg };
    }

    highlightedMatch = null;
    var notFoundMsg = 'File "' + fname + '" not found in "' + userDir.dname + '" directory.';
    setNotification('error', notFoundMsg);
    logActivity('Search File', userDir.dname + ' / ' + fname, 'Failed', 'File not found.');
    renderView();
    syncUsernameInputs(userDir.dname);
    return { ok: true, found: false, index: -1, message: notFoundMsg };
  }

  function deleteFile(rawUsername, rawFilename) {
    var userCheck = validateIdentifier(rawUsername, 'username');
    if (!userCheck.valid) {
      setNotification('error', userCheck.message);
      renderView();
      return { ok: false, message: userCheck.message };
    }

    var fileCheck = validateIdentifier(rawFilename, 'filename');
    if (!fileCheck.valid) {
      setNotification('error', fileCheck.message);
      renderView();
      return { ok: false, message: fileCheck.message };
    }

    var username = userCheck.value;
    var fname = fileCheck.value;
    var userIndex = findUser(username);

    if (userIndex === -1) {
      var missingUserMsg = 'User directory "' + username + '" not found!';
      setNotification('error', missingUserMsg);
      logActivity('Delete File', username + ' / ' + fname, 'Failed', 'User ' + username + ' not found.');
      renderView();
      return { ok: false, message: missingUserMsg };
    }

    var userDir = users[userIndex];
    selectedUsername = userDir.dname;

    var fileIndex = findFileInUser(userIndex, fname);
    if (fileIndex === -1) {
      var missingFileMsg = 'File "' + fname + '" not found in "' + userDir.dname + '" directory!';
      setNotification('error', missingFileMsg);
      logActivity('Delete File', userDir.dname + ' / ' + fname, 'Failed', 'File not found.');
      renderView();
      syncUsernameInputs(userDir.dname);
      return { ok: false, message: missingFileMsg };
    }

    var deletedName = userDir.files[fileIndex].fname;

    // C-style array element shifting strictly within target user's UFD
    for (var i = fileIndex; i < userDir.fileCount - 1; i += 1) {
      userDir.files[i] = userDir.files[i + 1];
    }
    userDir.fileCount -= 1;
    userDir.files.length = userDir.fileCount;

    if (
      highlightedMatch &&
      highlightedMatch.username === userDir.dname &&
      highlightedMatch.fname === deletedName
    ) {
      highlightedMatch = null;
    }

    var deletedMsg = 'File "' + deletedName + '" deleted from "' + userDir.dname + '" directory!';
    setNotification('success', deletedMsg);
    logActivity('Delete File', userDir.dname + ' / ' + deletedName, 'Success', 'File ' + deletedName + ' deleted from ' + userDir.dname + '.');
    render();
    syncUsernameInputs(userDir.dname);
    return { ok: true, message: deletedMsg };
  }

  function displayUserFiles(rawUsername) {
    if (userCount === 0 && !String(rawUsername || '').trim()) {
      var noUsersMsg = 'Master File Directory is empty. Create a user first.';
      setNotification('info', noUsersMsg);
      renderView();
      return { ok: false, message: noUsersMsg };
    }

    var userCheck = validateIdentifier(rawUsername, 'username');
    if (!userCheck.valid) {
      setNotification('error', userCheck.message);
      renderView();
      return { ok: false, message: userCheck.message };
    }

    var username = userCheck.value;
    var userIndex = findUser(username);
    if (userIndex === -1) {
      var missingMsg = 'User directory "' + username + '" not found!';
      setNotification('error', missingMsg);
      logActivity('Display User Files', username, 'Failed', 'User ' + username + ' not found.');
      renderView();
      return { ok: false, message: missingMsg };
    }

    var userDir = users[userIndex];
    if (selectedUsername !== userDir.dname) {
      highlightedMatch = null;
    }
    selectedUsername = userDir.dname;

    var infoMsg =
      userDir.fileCount === 0
        ? 'User "' + userDir.dname + '" directory is empty (0 files).'
        : 'Displaying ' + userDir.fileCount + ' file(s) for user "' + userDir.dname + '".';

    setNotification('info', infoMsg);
    logActivity('Display User Files', userDir.dname, 'Success', 'Displayed ' + userDir.fileCount + ' file(s) for ' + userDir.dname + '.');
    renderView();
    syncUsernameInputs(userDir.dname);
    return { ok: true, files: userDir.files.slice(), message: infoMsg };
  }

  function updateSummaryBindings() {
    var userNodes = document.querySelectorAll('[data-bind="two-user-count"]');
    for (var i = 0; i < userNodes.length; i += 1) {
      userNodes[i].textContent = String(userCount);
    }

    var totalFiles = getTotalFileCount();
    var fileNodes = document.querySelectorAll('[data-bind="two-file-count"]');
    for (var j = 0; j < fileNodes.length; j += 1) {
      fileNodes[j].textContent = String(totalFiles);
    }
  }

  function refreshUserSelectors() {
    var datalistEl = document.getElementById('two-users-datalist');
    if (datalistEl) {
      datalistEl.innerHTML = '';
      for (var i = 0; i < userCount; i += 1) {
        var opt = document.createElement('option');
        opt.value = users[i].dname;
        datalistEl.appendChild(opt);
      }
    }

    var selectEl = document.getElementById('two-display-user-select');
    if (selectEl) {
      var prevVal = selectedUsername || selectEl.value;
      selectEl.innerHTML = '';
      if (userCount === 0) {
        var placeholderOpt = document.createElement('option');
        placeholderOpt.value = '';
        placeholderOpt.textContent = 'No users created yet';
        selectEl.appendChild(placeholderOpt);
      } else {
        for (var j = 0; j < userCount; j += 1) {
          var userOpt = document.createElement('option');
          userOpt.value = users[j].dname;
          userOpt.textContent = users[j].dname + ' (' + users[j].fileCount + ' files)';
          selectEl.appendChild(userOpt);
        }
        if (prevVal && findUser(prevVal) !== -1) {
          selectEl.value = prevVal;
        }
      }
    }
  }

  function buildSingleInputForm(config) {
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
      var res = config.onSubmit(input.value);
      if (res && res.ok) {
        input.value = '';
      }
      if (typeof input.focus === 'function') {
        input.focus();
      }
    });

    return form;
  }

  function buildUserFileForm(config) {
    var form = document.createElement('form');
    form.id = config.formId;
    form.className = 'sim-form';
    form.setAttribute('novalidate', 'novalidate');

    var label = document.createElement('label');
    label.className = 'sim-form-label';
    label.setAttribute('for', config.userInputId);
    label.textContent = config.label;

    var stack = document.createElement('div');
    stack.className = 'input-stack';

    var userInput = document.createElement('input');
    userInput.id = config.userInputId;
    userInput.type = 'text';
    userInput.className = 'text-input';
    userInput.placeholder = 'Enter or choose username';
    userInput.setAttribute('list', 'two-users-datalist');
    userInput.setAttribute('maxlength', '32');
    userInput.setAttribute('autocomplete', 'off');

    var row = document.createElement('div');
    row.className = 'input-row';

    var fileInput = document.createElement('input');
    fileInput.id = config.fileInputId;
    fileInput.type = 'text';
    fileInput.className = 'text-input';
    fileInput.placeholder = config.filePlaceholder;
    fileInput.setAttribute('maxlength', '32');
    fileInput.setAttribute('autocomplete', 'off');

    var button = document.createElement('button');
    button.type = 'submit';
    button.className = config.buttonClass;
    button.textContent = config.buttonText;

    row.appendChild(fileInput);
    row.appendChild(button);

    stack.appendChild(userInput);
    stack.appendChild(row);

    var hint = document.createElement('p');
    hint.className = 'form-hint';
    hint.textContent = config.hint;

    form.appendChild(label);
    form.appendChild(stack);
    form.appendChild(hint);

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var res = config.onSubmit(userInput.value, fileInput.value);
      if (res && res.ok && config.clearFileOnSuccess) {
        fileInput.value = '';
      }
      if (typeof fileInput.focus === 'function') {
        fileInput.focus();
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

    var datalist = document.createElement('datalist');
    datalist.id = 'two-users-datalist';
    stack.appendChild(datalist);

    stack.appendChild(
      buildSingleInputForm({
        formId: 'two-create-user-form',
        inputId: 'two-user-input',
        label: '1. Create User Directory (MFD)',
        placeholder: 'e.g., User1',
        buttonText: 'Create User',
        buttonClass: 'btn btn-primary',
        hint: 'Registers a unique user directory inside MFD (MAX = 20 users).',
        onSubmit: createUser
      })
    );

    stack.appendChild(
      buildUserFileForm({
        formId: 'two-create-file-form',
        userInputId: 'two-create-file-user',
        fileInputId: 'two-create-file-name',
        label: '2. Create File in User Directory',
        filePlaceholder: 'e.g., abc.txt',
        buttonText: 'Create File',
        buttonClass: 'btn btn-primary',
        hint: 'Allows identical filenames across different users; rejects duplicates within the same user.',
        clearFileOnSuccess: true,
        onSubmit: createFile
      })
    );

    stack.appendChild(
      buildUserFileForm({
        formId: 'two-search-file-form',
        userInputId: 'two-search-user',
        fileInputId: 'two-search-file',
        label: '3. Search File (User-Scoped)',
        filePlaceholder: 'Filename to search',
        buttonText: 'Search File',
        buttonClass: 'btn btn-secondary',
        hint: 'Searches strictly inside the specified user directory.',
        clearFileOnSuccess: false,
        onSubmit: searchFile
      })
    );

    stack.appendChild(
      buildUserFileForm({
        formId: 'two-delete-file-form',
        userInputId: 'two-delete-user',
        fileInputId: 'two-delete-file',
        label: '4. Delete File (User-Scoped)',
        filePlaceholder: 'Filename to delete',
        buttonText: 'Delete File',
        buttonClass: 'btn btn-danger',
        hint: 'Deletes only from the selected user UFD using element shifting.',
        clearFileOnSuccess: true,
        onSubmit: deleteFile
      })
    );

    var displayForm = document.createElement('form');
    displayForm.id = 'two-display-user-form';
    displayForm.className = 'sim-form';
    displayForm.setAttribute('novalidate', 'novalidate');

    var displayLabel = document.createElement('label');
    displayLabel.className = 'sim-form-label';
    displayLabel.setAttribute('for', 'two-display-user-select');
    displayLabel.textContent = '5. Display User Files';

    var displayRow = document.createElement('div');
    displayRow.className = 'input-row';

    var selectEl = document.createElement('select');
    selectEl.id = 'two-display-user-select';
    selectEl.className = 'select-input';

    var displayBtn = document.createElement('button');
    displayBtn.type = 'submit';
    displayBtn.className = 'btn btn-ghost';
    displayBtn.textContent = 'Display Files';

    displayRow.appendChild(selectEl);
    displayRow.appendChild(displayBtn);

    var displayHint = document.createElement('p');
    displayHint.className = 'form-hint';
    displayHint.textContent = 'Inspects files stored inside the chosen User File Directory.';

    displayForm.appendChild(displayLabel);
    displayForm.appendChild(displayRow);
    displayForm.appendChild(displayHint);

    displayForm.addEventListener('submit', function (event) {
      event.preventDefault();
      displayUserFiles(selectEl.value);
    });

    stack.appendChild(displayForm);

    var structCode = document.createElement('pre');
    structCode.className = 'c-struct-preview';
    structCode.textContent =
      '#define MAX 20\n' +
      'struct UserDirectory {\n' +
      '  char dname[20];\n' +
      '  char fname[MAX][20];\n' +
      '  int fileCount;\n' +
      '} users[MAX];\n' +
      'int userCount = 0;\n' +
      'int findUser(char uname[]);';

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

  function createMfdHeaderBar() {
    var totalFiles = getTotalFileCount();
    var headerBar = document.createElement('div');
    headerBar.className = 'dir-header-bar';

    var info = document.createElement('div');
    info.className = 'dir-header-info';

    var iconBox = document.createElement('span');
    iconBox.className = 'dir-header-icon';
    iconBox.setAttribute('aria-hidden', 'true');
    iconBox.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<rect width="8" height="5" x="3" y="3" rx="1"></rect>' +
      '<path d="M7 8v10a2 2 0 0 0 2 2h3"></path><path d="M7 13h5"></path>' +
      '<rect width="8" height="5" x="13" y="10" rx="1"></rect>' +
      '<rect width="8" height="5" x="13" y="17" rx="1"></rect></svg>';

    var textGroup = document.createElement('div');
    var title = document.createElement('h4');
    title.className = 'dir-header-title';
    title.textContent = 'Master File Directory (' + mfdName + ')';

    var meta = document.createElement('p');
    meta.className = 'dir-header-meta';
    meta.textContent = 'struct UserDirectory users[' + MAX + '] | Total Files: ' + totalFiles;

    textGroup.appendChild(title);
    textGroup.appendChild(meta);
    info.appendChild(iconBox);
    info.appendChild(textGroup);

    var capacityWrap = document.createElement('div');
    capacityWrap.className = 'capacity-wrap';

    var capLabel = document.createElement('span');
    capLabel.className = 'capacity-label';
    capLabel.textContent = 'Users: ' + userCount + ' / ' + MAX;

    var capBar = document.createElement('div');
    capBar.className = 'capacity-bar';
    capBar.setAttribute('aria-hidden', 'true');

    var capFill = document.createElement('div');
    capFill.className = userCount >= MAX ? 'capacity-fill is-full' : 'capacity-fill';
    capFill.style.width = Math.round((userCount / MAX) * 100) + '%';

    capBar.appendChild(capFill);
    capacityWrap.appendChild(capLabel);
    capacityWrap.appendChild(capBar);

    headerBar.appendChild(info);
    headerBar.appendChild(capacityWrap);
    return headerBar;
  }

  function createEmptyMfdState() {
    var empty = document.createElement('div');
    empty.className = 'empty-state';

    var iconWrap = document.createElement('span');
    iconWrap.className = 'empty-state-icon';
    iconWrap.setAttribute('aria-hidden', 'true');
    iconWrap.innerHTML =
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>' +
      '<circle cx="9" cy="7" r="4"></circle>' +
      '<line x1="19" x2="19" y1="8" y2="14"></line><line x1="22" x2="16" y1="11" y2="11"></line></svg>';

    var title = document.createElement('h4');
    title.className = 'empty-state-title';
    title.textContent = 'Master File Directory is Empty';

    var text = document.createElement('p');
    text.className = 'empty-state-text';
    text.textContent =
      'No User File Directories (UFD) created yet (userCount = 0). Create your first user on the left to begin adding isolated files.';

    empty.appendChild(iconWrap);
    empty.appendChild(title);
    empty.appendChild(text);
    return empty;
  }

  function createMfdUsersSection() {
    var section = document.createElement('div');
    section.className = 'mfd-section';

    var header = document.createElement('div');
    header.className = 'mfd-section-header';

    var title = document.createElement('h4');
    title.className = 'mfd-section-title';
    title.textContent = 'User Directories (Click a user to open UFD)';

    var chip = document.createElement('span');
    chip.className = 'code-chip';
    chip.textContent = userCount + ' User(s)';

    header.appendChild(title);
    header.appendChild(chip);
    section.appendChild(header);

    var grid = document.createElement('div');
    grid.className = 'user-dir-grid';

    for (var i = 0; i < userCount; i += 1) {
      (function (userDir, index) {
        var isSelected = selectedUsername === userDir.dname;
        var card = document.createElement('button');
        card.type = 'button';
        card.className = isSelected ? 'user-dir-card is-selected' : 'user-dir-card';
        card.setAttribute('aria-pressed', isSelected ? 'true' : 'false');

        var top = document.createElement('div');
        top.className = 'user-dir-top';

        var iconBox = document.createElement('span');
        iconBox.className = 'user-dir-icon';
        iconBox.setAttribute('aria-hidden', 'true');
        iconBox.innerHTML =
          '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"></path></svg>';

        var idxBadge = document.createElement('span');
        idxBadge.className = 'file-index-badge';
        idxBadge.textContent = 'users[' + index + ']';

        top.appendChild(iconBox);
        top.appendChild(idxBadge);

        var nameEl = document.createElement('span');
        nameEl.className = 'user-dir-name';
        nameEl.textContent = userDir.dname;

        var countEl = document.createElement('span');
        countEl.className = 'user-dir-count';
        countEl.textContent = userDir.fileCount + ' / ' + MAX_FILES + ' file(s)';

        card.appendChild(top);
        card.appendChild(nameEl);
        card.appendChild(countEl);

        card.addEventListener('click', function () {
          displayUserFiles(userDir.dname);
        });

        grid.appendChild(card);
      })(users[i], i);
    }

    section.appendChild(grid);
    return section;
  }

  function createSelectedUfdPanel() {
    var activeIndex = selectedUsername ? findUser(selectedUsername) : -1;
    if (activeIndex === -1 && userCount > 0) {
      activeIndex = 0;
      selectedUsername = users[0].dname;
    }

    if (activeIndex === -1) {
      return null;
    }

    var userDir = users[activeIndex];
    var panel = document.createElement('div');
    panel.className = 'ufd-panel';

    var header = document.createElement('div');
    header.className = 'ufd-panel-header';

    var title = document.createElement('h4');
    title.className = 'ufd-path-title';
    title.textContent = 'User File Directory: ' + mfdName + ' / ' + userDir.dname + '/';

    var headerRight = document.createElement('div');
    headerRight.className = 'quick-card-stats';

    var countChip = document.createElement('span');
    countChip.className = 'code-chip';
    countChip.textContent = 'fileCount: ' + userDir.fileCount + ' / ' + MAX_FILES;
    headerRight.appendChild(countChip);

    if (highlightedMatch && highlightedMatch.username === userDir.dname) {
      var clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'btn btn-ghost btn-sm';
      clearBtn.textContent = 'Clear Highlight';
      clearBtn.addEventListener('click', function () {
        highlightedMatch = null;
        renderView();
      });
      headerRight.appendChild(clearBtn);
    }

    header.appendChild(title);
    header.appendChild(headerRight);
    panel.appendChild(header);

    if (userDir.fileCount === 0) {
      var emptyUfd = document.createElement('div');
      emptyUfd.className = 'empty-state';

      var emptyTitle = document.createElement('h4');
      emptyTitle.className = 'empty-state-title';
      emptyTitle.textContent = 'No Files in "' + userDir.dname + '" Directory';

      var emptyText = document.createElement('p');
      emptyText.className = 'empty-state-text';
      emptyText.textContent =
        'This User File Directory has fileCount = 0. Use "Create File" with username "' + userDir.dname + '" to add files.';

      emptyUfd.appendChild(emptyTitle);
      emptyUfd.appendChild(emptyText);
      panel.appendChild(emptyUfd);
      return panel;
    }

    var fileGrid = document.createElement('div');
    fileGrid.className = 'file-grid';

    for (var i = 0; i < userDir.fileCount; i += 1) {
      (function (fileEntry, index) {
        var isMatch =
          highlightedMatch &&
          highlightedMatch.username === userDir.dname &&
          highlightedMatch.fname === fileEntry.fname;

        var card = document.createElement('article');
        card.className = isMatch ? 'file-card is-highlighted' : 'file-card';

        var top = document.createElement('div');
        top.className = 'file-card-top';

        var idxBadge = document.createElement('span');
        idxBadge.className = 'file-index-badge';
        idxBadge.textContent = 'files[' + index + ']';

        var delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'file-delete-btn';
        delBtn.setAttribute('aria-label', 'Delete ' + fileEntry.fname + ' from ' + userDir.dname);
        delBtn.setAttribute('title', 'Delete ' + userDir.dname + '/' + fileEntry.fname);
        delBtn.innerHTML =
          '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>' +
          '<path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>';
        delBtn.addEventListener('click', function () {
          deleteFile(userDir.dname, fileEntry.fname);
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
        metaEl.textContent = userDir.dname + '/' + fileEntry.fname;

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
        fileGrid.appendChild(card);
      })(userDir.files[i], i);
    }

    panel.appendChild(fileGrid);
    return panel;
  }

  function createHierarchyPreview() {
    var box = document.createElement('div');
    box.className = 'hierarchy-box';

    var header = document.createElement('div');
    header.className = 'mfd-section-header';

    var title = document.createElement('h4');
    title.className = 'mfd-section-title';
    title.textContent = 'Live Two-Level Hierarchy Overview';

    var badge = document.createElement('span');
    badge.className = 'code-chip';
    badge.textContent = 'MFD -> UFD -> Files';

    header.appendChild(title);
    header.appendChild(badge);
    box.appendChild(header);

    var rootPill = document.createElement('span');
    rootPill.className = 'hierarchy-root';
    rootPill.textContent = mfdName + ' (' + userCount + ' users)';
    box.appendChild(rootPill);

    var branchList = document.createElement('div');
    branchList.className = 'hierarchy-branch-list';

    for (var i = 0; i < userCount; i += 1) {
      var userDir = users[i];
      var row = document.createElement('div');
      row.className =
        selectedUsername === userDir.dname ? 'hierarchy-user-row is-selected' : 'hierarchy-user-row';

      var userLabel = document.createElement('span');
      userLabel.className = 'hierarchy-user-label';
      userLabel.textContent = userDir.dname + '/ (' + userDir.fileCount + ')';
      row.appendChild(userLabel);

      if (userDir.fileCount === 0) {
        var emptyNote = document.createElement('span');
        emptyNote.className = 'hierarchy-empty-note';
        emptyNote.textContent = 'Empty UFD';
        row.appendChild(emptyNote);
      } else {
        var inlineFiles = document.createElement('div');
        inlineFiles.className = 'hierarchy-files-inline';
        for (var j = 0; j < userDir.fileCount; j += 1) {
          var pill = document.createElement('span');
          pill.className = 'hierarchy-file-pill';
          pill.textContent = userDir.files[j].fname;
          inlineFiles.appendChild(pill);
        }
        row.appendChild(inlineFiles);
      }

      branchList.appendChild(row);
    }

    box.appendChild(branchList);
    return box;
  }

  function renderView() {
    refreshUserSelectors();

    if (!viewEl) {
      return;
    }

    viewEl.innerHTML = '';

    var stack = document.createElement('div');
    stack.className = 'dir-view-stack';

    stack.appendChild(createMfdHeaderBar());

    var alertBanner = createAlertBanner();
    if (alertBanner) {
      stack.appendChild(alertBanner);
    }

    if (userCount === 0) {
      stack.appendChild(createEmptyMfdState());
    } else {
      stack.appendChild(createMfdUsersSection());

      var ufdPanel = createSelectedUfdPanel();
      if (ufdPanel) {
        stack.appendChild(ufdPanel);
      }

      stack.appendChild(createHierarchyPreview());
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
    var usersCopy = [];
    for (var i = 0; i < userCount; i += 1) {
      usersCopy.push({
        dname: users[i].dname,
        fileCount: users[i].fileCount,
        files: users[i].files.slice(),
        createdAt: users[i].createdAt
      });
    }
    return {
      mfdName: mfdName,
      userCount: userCount,
      maxUsers: MAX,
      maxFilesPerUser: MAX_FILES,
      totalFileCount: getTotalFileCount(),
      selectedUsername: selectedUsername,
      users: usersCopy
    };
  }

  function loadDemoData() {
    var demoUsers = [
      { dname: 'User1', files: ['abc.txt', 'os.txt'] },
      { dname: 'User2', files: ['abc.txt', 'test.txt'] },
      { dname: 'User3', files: ['program.c'] }
    ];
    var usersAdded = 0;
    var filesAdded = 0;
    var now = formatTimestamp(new Date());

    for (var i = 0; i < demoUsers.length; i += 1) {
      var spec = demoUsers[i];
      var uIdx = findUser(spec.dname);
      if (uIdx === -1) {
        if (userCount >= MAX) {
          continue;
        }
        users[userCount] = {
          dname: spec.dname,
          files: [],
          fileCount: 0,
          createdAt: now
        };
        uIdx = userCount;
        userCount += 1;
        usersAdded += 1;
      }

      var userDir = users[uIdx];
      for (var j = 0; j < spec.files.length; j += 1) {
        if (userDir.fileCount >= MAX_FILES) {
          break;
        }
        var fname = spec.files[j];
        if (findFileInUser(uIdx, fname) === -1) {
          userDir.files[userDir.fileCount] = {
            fname: fname,
            createdAt: now
          };
          userDir.fileCount += 1;
          filesAdded += 1;
        }
      }
    }

    if (userCount > 0 && (!selectedUsername || findUser(selectedUsername) === -1)) {
      selectedUsername = users[0].dname;
    }

    if (usersAdded > 0 || filesAdded > 0) {
      highlightedMatch = null;
      setNotification(
        'success',
        'Demo users and files loaded (User1, User2 sharing abc.txt, and User3).'
      );
    }

    render();
    if (selectedUsername) {
      syncUsernameInputs(selectedUsername);
    }
    return { usersAdded: usersAdded, filesAdded: filesAdded };
  }

  function reset() {
    users = [];
    userCount = 0;
    selectedUsername = null;
    highlightedMatch = null;
    activeNotification = null;

    var inputIds = [
      'two-user-input',
      'two-create-file-user',
      'two-create-file-name',
      'two-search-user',
      'two-search-file',
      'two-delete-user',
      'two-delete-file'
    ];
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
    controlsEl = document.querySelector(opts.controlsSelector || '#two-level-controls');
    viewEl = document.querySelector(opts.viewSelector || '#two-level-view');
    controlsBuilt = false;
    render();
  }

  FileSys.TwoLevel = {
    MAX: MAX,
    MAX_FILES: MAX_FILES,
    init: init,
    render: render,
    findUser: findUser,
    createUser: createUser,
    createFile: createFile,
    searchFile: searchFile,
    deleteFile: deleteFile,
    displayUserFiles: displayUserFiles,
    loadDemoData: loadDemoData,
    reset: reset,
    getSummary: getSummary
  };
})(window);
