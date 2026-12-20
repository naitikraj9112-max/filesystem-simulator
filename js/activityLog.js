/**
 * Activity Log Module
 * Maintains a chronological in-memory audit trail of successful and failed directory operations.
 */
(function (global) {
  'use strict';

  var FileSys = (global.FileSys = global.FileSys || {});

  var entries = [];
  var containerEl = null;
  var summaryEl = null;
  var clearBtnEl = null;
  var dialogEl = null;
  var dialogMsgEl = null;
  var cancelClearBtnEl = null;
  var confirmClearBtnEl = null;
  var bindingsInitialized = false;

  function formatTimestamp(date) {
    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  function normalizeStatus(rawStatus) {
    return String(rawStatus || '').toLowerCase() === 'success' ? 'Success' : 'Failed';
  }

  function updateCountBindings() {
    var countNodes = document.querySelectorAll('[data-bind="log-count"]');
    for (var i = 0; i < countNodes.length; i += 1) {
      countNodes[i].textContent = String(entries.length);
    }

    if (clearBtnEl) {
      clearBtnEl.disabled = entries.length === 0;
    }
  }

  function renderSummaryPills() {
    if (!summaryEl) {
      return;
    }

    var successCount = 0;
    var failedCount = 0;
    for (var i = 0; i < entries.length; i += 1) {
      if (entries[i].status === 'Success') {
        successCount += 1;
      } else {
        failedCount += 1;
      }
    }

    summaryEl.innerHTML = '';

    var successPill = document.createElement('span');
    successPill.className = 'log-status-pill log-status-success';
    successPill.textContent = 'Success: ' + successCount;

    var failedPill = document.createElement('span');
    failedPill.className = 'log-status-pill log-status-failed';
    failedPill.textContent = 'Failed: ' + failedCount;

    summaryEl.appendChild(successPill);
    summaryEl.appendChild(failedPill);
  }

  function createEmptyState() {
    var wrapper = document.createElement('div');
    wrapper.className = 'empty-state';

    var iconWrap = document.createElement('span');
    iconWrap.className = 'empty-state-icon';
    iconWrap.setAttribute('aria-hidden', 'true');
    iconWrap.innerHTML =
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path>' +
      '<path d="M14 2v4a2 2 0 0 0 2 2h4"></path>' +
      '<path d="M8 13h8"></path><path d="M8 17h8"></path></svg>';

    var title = document.createElement('h4');
    title.className = 'empty-state-title';
    title.textContent = 'No Directory Operations Logged Yet';

    var text = document.createElement('p');
    text.className = 'empty-state-text';
    text.textContent =
      'Perform file or user operations in the Single-Level or Two-Level simulators to record activity entries here (newest first).';

    wrapper.appendChild(iconWrap);
    wrapper.appendChild(title);
    wrapper.appendChild(text);
    return wrapper;
  }

  function createStatusPill(status) {
    var isSuccess = status === 'Success';
    var pill = document.createElement('span');
    pill.className = isSuccess
      ? 'log-status-pill log-status-success'
      : 'log-status-pill log-status-failed';

    var icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = isSuccess
      ? '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m20 6-11 11-5-5"></path></svg>'
      : '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>';

    var text = document.createElement('span');
    text.textContent = status;

    pill.appendChild(icon);
    pill.appendChild(text);
    return pill;
  }

  function createLogTable() {
    var tableWrap = document.createElement('div');
    tableWrap.className = 'table-responsive';

    var table = document.createElement('table');
    table.className = 'data-table';

    var thead = document.createElement('thead');
    var headerRow = document.createElement('tr');
    var headers = ['#', 'Timestamp', 'Directory Type', 'Operation', 'Filename / Username', 'Details', 'Status'];
    for (var i = 0; i < headers.length; i += 1) {
      var th = document.createElement('th');
      th.setAttribute('scope', 'col');
      th.textContent = headers[i];
      headerRow.appendChild(th);
    }
    thead.appendChild(headerRow);
    table.appendChild(thead);

    var tbody = document.createElement('tbody');
    for (var j = 0; j < entries.length; j += 1) {
      var entry = entries[j];
      var row = document.createElement('tr');

      var seqTd = document.createElement('td');
      seqTd.className = 'log-seq-cell';
      seqTd.textContent = String(entries.length - j);

      var timeTd = document.createElement('td');
      timeTd.className = 'log-time-cell';
      timeTd.textContent = entry.timestamp;

      var dirTd = document.createElement('td');
      var dirPill = document.createElement('span');
      dirPill.className =
        entry.directoryType === 'Two-Level'
          ? 'log-dir-pill log-dir-two'
          : 'log-dir-pill log-dir-single';
      dirPill.textContent = entry.directoryType;
      dirTd.appendChild(dirPill);

      var opTd = document.createElement('td');
      opTd.textContent = entry.operation;

      var targetTd = document.createElement('td');
      targetTd.className = 'log-target-cell';
      targetTd.textContent = entry.target;

      var msgTd = document.createElement('td');
      msgTd.textContent = entry.message || '-';

      var statusTd = document.createElement('td');
      statusTd.appendChild(createStatusPill(entry.status));

      row.appendChild(seqTd);
      row.appendChild(timeTd);
      row.appendChild(dirTd);
      row.appendChild(opTd);
      row.appendChild(targetTd);
      row.appendChild(msgTd);
      row.appendChild(statusTd);

      tbody.appendChild(row);
    }

    table.appendChild(tbody);
    tableWrap.appendChild(table);
    return tableWrap;
  }

  function render() {
    updateCountBindings();
    renderSummaryPills();

    if (!containerEl) {
      return;
    }

    containerEl.innerHTML = '';
    if (entries.length === 0) {
      containerEl.appendChild(createEmptyState());
    } else {
      containerEl.appendChild(createLogTable());
    }
  }

  function record(entry) {
    var data = entry || {};
    var item = {
      timestamp: formatTimestamp(new Date()),
      directoryType: data.directoryType
        ? String(data.directoryType)
        : data.module
        ? String(data.module)
        : 'System',
      operation: data.operation ? String(data.operation) : 'Operation',
      target: data.target ? String(data.target) : '-',
      status: normalizeStatus(data.status),
      message: data.message ? String(data.message) : ''
    };

    // PRD §6.5: Show newest activity first
    entries.unshift(item);
    render();
    return item;
  }

  function clear() {
    entries = [];
    closeClearDialog();
    render();
  }

  function openClearDialog() {
    if (!dialogEl || entries.length === 0) {
      return;
    }
    if (dialogMsgEl) {
      dialogMsgEl.textContent =
        'Are you sure you want to clear all ' +
        entries.length +
        ' recorded activity log entry(s)? This action cannot be undone.';
    }
    dialogEl.hidden = false;
    if (cancelClearBtnEl && typeof cancelClearBtnEl.focus === 'function') {
      cancelClearBtnEl.focus();
    }
  }

  function closeClearDialog() {
    if (!dialogEl) {
      return;
    }
    dialogEl.hidden = true;
    if (clearBtnEl && !clearBtnEl.disabled && typeof clearBtnEl.focus === 'function') {
      clearBtnEl.focus();
    }
  }

  function bindEventsOnce() {
    if (bindingsInitialized) {
      return;
    }

    if (clearBtnEl) {
      clearBtnEl.addEventListener('click', openClearDialog);
    }

    if (cancelClearBtnEl) {
      cancelClearBtnEl.addEventListener('click', closeClearDialog);
    }

    if (confirmClearBtnEl) {
      confirmClearBtnEl.addEventListener('click', clear);
    }

    if (dialogEl) {
      dialogEl.addEventListener('click', function (event) {
        if (event.target === dialogEl) {
          closeClearDialog();
        }
      });
    }

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && dialogEl && !dialogEl.hidden) {
        closeClearDialog();
      }
    });

    bindingsInitialized = true;
  }

  function getEntries() {
    return entries.slice();
  }

  function getCount() {
    return entries.length;
  }

  function init(containerSelector) {
    containerEl = document.querySelector(containerSelector || '#activity-log-container');
    summaryEl = document.getElementById('activity-log-summary');
    clearBtnEl = document.getElementById('clear-log-btn');
    dialogEl = document.getElementById('clear-log-dialog');
    dialogMsgEl = document.getElementById('clear-log-dialog-message');
    cancelClearBtnEl = document.getElementById('cancel-clear-log-btn');
    confirmClearBtnEl = document.getElementById('confirm-clear-log-btn');

    bindEventsOnce();
    render();
  }

  FileSys.ActivityLog = {
    init: init,
    record: record,
    clear: clear,
    openClearDialog: openClearDialog,
    closeClearDialog: closeClearDialog,
    getEntries: getEntries,
    getCount: getCount,
    render: render
  };
})(window);
