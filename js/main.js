/**
 * Main Application Shell & Navigation Controller
 * Coordinates SPA section routing, responsive drawer state, demo/reset actions,
 * live statistics, and module initialization.
 */
(function (global) {
  'use strict';

  var FileSys = (global.FileSys = global.FileSys || {});

  var BASE_TITLE = 'FileSys Simulator – File Organization Techniques';

  var SECTION_META = {
    dashboard: {
      title: 'Dashboard',
      subtitle: 'Overview of simulated OS file organization techniques and workspace modules'
    },
    'single-level': {
      title: 'Single-Level Directory',
      subtitle: 'Flat shared root directory model with global filename uniqueness'
    },
    'two-level': {
      title: 'Two-Level Directory',
      subtitle: 'Master File Directory (MFD) and isolated User File Directories (UFD)'
    },
    visualization: {
      title: 'Directory Visualization',
      subtitle: 'Directory hierarchy layout synchronized with session simulation state'
    },
    'activity-log': {
      title: 'Activity Log',
      subtitle: 'In-memory audit log of simulated directory operations (newest first)'
    },
    comparison: {
      title: 'Comparison',
      subtitle: 'Side-by-side Operating Systems analysis of Single-Level vs Two-Level models'
    },
    about: {
      title: 'About Project',
      subtitle: '3rd Semester VTU Operating Systems mini-project documentation and module structure'
    }
  };

  var elements = {
    sidebar: null,
    sidebarToggle: null,
    sidebarClose: null,
    sidebarBackdrop: null,
    pageTitle: null,
    pageSubtitle: null,
    loadDemoBtn: null,
    resetSimBtn: null,
    dashboardFeedback: null,
    resetDialog: null,
    cancelResetBtn: null,
    confirmResetBtn: null,
    sections: [],
    navLinks: []
  };

  var currentSection = 'dashboard';

  function isValidSection(sectionId) {
    return Object.prototype.hasOwnProperty.call(SECTION_META, sectionId);
  }

  function setBindingValues(bindKey, value) {
    var nodes = document.querySelectorAll('[data-bind="' + bindKey + '"]');
    for (var i = 0; i < nodes.length; i += 1) {
      nodes[i].textContent = String(value);
    }
  }

  function updateDashboardStats() {
    var singleSummary =
      FileSys.SingleLevel && typeof FileSys.SingleLevel.getSummary === 'function'
        ? FileSys.SingleLevel.getSummary()
        : { directoryName: 'root', fileCount: 0 };

    var twoSummary =
      FileSys.TwoLevel && typeof FileSys.TwoLevel.getSummary === 'function'
        ? FileSys.TwoLevel.getSummary()
        : { userCount: 0, totalFileCount: 0 };

    var logCount =
      FileSys.ActivityLog && typeof FileSys.ActivityLog.getCount === 'function'
        ? FileSys.ActivityLog.getCount()
        : 0;

    var totalUsers = twoSummary.userCount;
    var singleFiles = singleSummary.fileCount;
    var twoFiles = twoSummary.totalFileCount;
    var totalFiles = singleFiles + twoFiles;

    setBindingValues('total-users', totalUsers);
    setBindingValues('total-files', totalFiles);
    setBindingValues('single-file-count', singleFiles);
    setBindingValues('two-file-count', twoFiles);
    setBindingValues('two-user-count', totalUsers);
    setBindingValues('single-dir-name', singleSummary.directoryName);
    setBindingValues('log-count', logCount);

    if (elements.resetSimBtn) {
      elements.resetSimBtn.disabled = totalUsers === 0 && totalFiles === 0 && logCount === 0;
    }
  }

  function clearDashboardFeedback() {
    if (!elements.dashboardFeedback) {
      return;
    }
    elements.dashboardFeedback.innerHTML = '';
    elements.dashboardFeedback.hidden = true;
  }

  function showDashboardFeedback(type, message) {
    if (!elements.dashboardFeedback) {
      return;
    }

    elements.dashboardFeedback.innerHTML = '';
    elements.dashboardFeedback.hidden = false;

    var alertBox = document.createElement('div');
    alertBox.className = 'sim-alert sim-alert-' + type;
    alertBox.setAttribute('role', 'status');

    var content = document.createElement('div');
    content.className = 'sim-alert-content';

    var icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    if (type === 'success') {
      icon.innerHTML =
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><path d="m9 11 3 3L22 4"></path></svg>';
    } else if (type === 'warning') {
      icon.innerHTML =
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path>' +
        '<path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>';
    } else if (type === 'error') {
      icon.innerHTML =
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<circle cx="12" cy="12" r="10"></circle><path d="m15 9-6 6"></path><path d="m9 9 6 6"></path></svg>';
    } else {
      icon.innerHTML =
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>';
    }

    var textEl = document.createElement('span');
    textEl.textContent = message;

    content.appendChild(icon);
    content.appendChild(textEl);

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sim-alert-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>';
    closeBtn.addEventListener('click', clearDashboardFeedback);

    alertBox.appendChild(content);
    alertBox.appendChild(closeBtn);
    elements.dashboardFeedback.appendChild(alertBox);
  }

  function loadDemoData() {
    var singleRes =
      FileSys.SingleLevel && typeof FileSys.SingleLevel.loadDemoData === 'function'
        ? FileSys.SingleLevel.loadDemoData()
        : { addedCount: 0 };

    var twoRes =
      FileSys.TwoLevel && typeof FileSys.TwoLevel.loadDemoData === 'function'
        ? FileSys.TwoLevel.loadDemoData()
        : { usersAdded: 0, filesAdded: 0 };

    var totalAdded = singleRes.addedCount + twoRes.usersAdded + twoRes.filesAdded;

    if (totalAdded === 0) {
      showDashboardFeedback(
        'warning',
        'Demo data is already loaded. No duplicate entries were added.'
      );
      updateDashboardStats();
      return { ok: false, added: 0 };
    }

    if (FileSys.ActivityLog && typeof FileSys.ActivityLog.record === 'function') {
      FileSys.ActivityLog.record({
        directoryType: 'System',
        operation: 'Load Demo Data',
        target: 'Single-Level & MFD',
        status: 'Success',
        message:
          'Loaded ' +
          singleRes.addedCount +
          ' Single-Level file(s), ' +
          twoRes.usersAdded +
          ' user(s), and ' +
          twoRes.filesAdded +
          ' Two-Level file(s).'
      });
    }

    updateDashboardStats();
    showDashboardFeedback(
      'success',
      'Demo data loaded: Single-Level files plus User1, User2 (both sharing abc.txt), and User3.'
    );
    return {
      ok: true,
      singleAdded: singleRes.addedCount,
      usersAdded: twoRes.usersAdded,
      filesAdded: twoRes.filesAdded
    };
  }

  function openResetDialog() {
    if (!elements.resetDialog || (elements.resetSimBtn && elements.resetSimBtn.disabled)) {
      return;
    }
    elements.resetDialog.hidden = false;
    if (elements.cancelResetBtn && typeof elements.cancelResetBtn.focus === 'function') {
      elements.cancelResetBtn.focus();
    }
  }

  function closeResetDialog() {
    if (!elements.resetDialog) {
      return;
    }
    elements.resetDialog.hidden = true;
    if (
      elements.resetSimBtn &&
      !elements.resetSimBtn.disabled &&
      typeof elements.resetSimBtn.focus === 'function'
    ) {
      elements.resetSimBtn.focus();
    }
  }

  function resetSimulation() {
    if (FileSys.SingleLevel && typeof FileSys.SingleLevel.reset === 'function') {
      FileSys.SingleLevel.reset();
    }
    if (FileSys.TwoLevel && typeof FileSys.TwoLevel.reset === 'function') {
      FileSys.TwoLevel.reset();
    }
    if (FileSys.ActivityLog && typeof FileSys.ActivityLog.clear === 'function') {
      FileSys.ActivityLog.clear();
    }
    if (FileSys.Visualization && typeof FileSys.Visualization.resetState === 'function') {
      FileSys.Visualization.resetState();
    }

    closeResetDialog();
    updateDashboardStats();
    showDashboardFeedback(
      'info',
      'Simulation reset. All Single-Level files, Two-Level directories, and Activity Log records have been cleared.'
    );
  }

  function openDrawer() {
    if (!elements.sidebar) {
      return;
    }
    elements.sidebar.classList.add('is-open');
    if (elements.sidebarBackdrop) {
      elements.sidebarBackdrop.hidden = false;
    }
    if (elements.sidebarToggle) {
      elements.sidebarToggle.setAttribute('aria-expanded', 'true');
    }
  }

  function closeDrawer() {
    if (!elements.sidebar) {
      return;
    }
    elements.sidebar.classList.remove('is-open');
    if (elements.sidebarBackdrop) {
      elements.sidebarBackdrop.hidden = true;
    }
    if (elements.sidebarToggle) {
      elements.sidebarToggle.setAttribute('aria-expanded', 'false');
    }
  }

  function updateSectionVisibility(sectionId) {
    for (var i = 0; i < elements.sections.length; i += 1) {
      var sectionEl = elements.sections[i];
      var isTarget = sectionEl.getAttribute('data-section') === sectionId;
      sectionEl.hidden = !isTarget;
      sectionEl.classList.toggle('is-active', isTarget);
    }

    for (var j = 0; j < elements.navLinks.length; j += 1) {
      var linkEl = elements.navLinks[j];
      var isActiveLink = linkEl.getAttribute('data-nav') === sectionId;
      linkEl.classList.toggle('is-active', isActiveLink);
      if (isActiveLink) {
        linkEl.setAttribute('aria-current', 'page');
      } else {
        linkEl.removeAttribute('aria-current');
      }
    }

    var meta = SECTION_META[sectionId];
    if (elements.pageTitle) {
      elements.pageTitle.textContent = meta.title;
    }
    if (elements.pageSubtitle) {
      elements.pageSubtitle.textContent = meta.subtitle;
    }
    document.title = meta.title + ' | ' + BASE_TITLE;
  }

  function navigateTo(sectionId, options) {
    var opts = options || {};
    var targetId = isValidSection(sectionId) ? sectionId : 'dashboard';
    currentSection = targetId;

    updateSectionVisibility(targetId);

    if (!opts.skipHashUpdate && global.location.hash !== '#' + targetId) {
      if (global.history && typeof global.history.pushState === 'function' && !opts.replaceHistory) {
        global.history.pushState({ section: targetId }, '', '#' + targetId);
      } else if (global.history && typeof global.history.replaceState === 'function') {
        global.history.replaceState({ section: targetId }, '', '#' + targetId);
      } else {
        global.location.hash = '#' + targetId;
      }
    }

    if (targetId === 'dashboard') {
      updateDashboardStats();
    } else if (targetId === 'visualization' && FileSys.Visualization) {
      FileSys.Visualization.render();
    }

    if (!opts.skipScroll && typeof global.scrollTo === 'function') {
      global.scrollTo(0, 0);
    }

    closeDrawer();
  }

  function refreshAll() {
    if (FileSys.SingleLevel) {
      FileSys.SingleLevel.render();
    }
    if (FileSys.TwoLevel) {
      FileSys.TwoLevel.render();
    }
    if (FileSys.ActivityLog) {
      FileSys.ActivityLog.render();
    }
    if (FileSys.Visualization) {
      FileSys.Visualization.render();
    }
    updateDashboardStats();
  }

  function handleHashNavigation() {
    var hashSection = global.location.hash.replace('#', '');
    navigateTo(isValidSection(hashSection) ? hashSection : 'dashboard', {
      skipHashUpdate: true,
      skipScroll: true
    });
  }

  function bindNavigationEvents() {
    document.addEventListener('click', function (event) {
      var trigger = event.target.closest ? event.target.closest('[data-nav]') : null;
      if (!trigger) {
        return;
      }
      var targetSection = trigger.getAttribute('data-nav');
      if (!targetSection) {
        return;
      }
      event.preventDefault();
      navigateTo(targetSection);
    });

    if (elements.sidebarToggle) {
      elements.sidebarToggle.addEventListener('click', openDrawer);
    }

    if (elements.sidebarClose) {
      elements.sidebarClose.addEventListener('click', closeDrawer);
    }

    if (elements.sidebarBackdrop) {
      elements.sidebarBackdrop.addEventListener('click', closeDrawer);
    }

    if (elements.loadDemoBtn) {
      elements.loadDemoBtn.addEventListener('click', loadDemoData);
    }

    if (elements.resetSimBtn) {
      elements.resetSimBtn.addEventListener('click', openResetDialog);
    }

    if (elements.cancelResetBtn) {
      elements.cancelResetBtn.addEventListener('click', closeResetDialog);
    }

    if (elements.confirmResetBtn) {
      elements.confirmResetBtn.addEventListener('click', resetSimulation);
    }

    if (elements.resetDialog) {
      elements.resetDialog.addEventListener('click', function (event) {
        if (event.target === elements.resetDialog) {
          closeResetDialog();
        }
      });
    }

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        if (elements.resetDialog && !elements.resetDialog.hidden) {
          closeResetDialog();
        } else if (elements.sidebar && elements.sidebar.classList.contains('is-open')) {
          closeDrawer();
          if (elements.sidebarToggle) {
            elements.sidebarToggle.focus();
          }
        }
      }
    });

    global.addEventListener('hashchange', handleHashNavigation);
    global.addEventListener('popstate', handleHashNavigation);
  }

  function cacheDomElements() {
    elements.sidebar = document.getElementById('app-sidebar');
    elements.sidebarToggle = document.getElementById('sidebar-toggle');
    elements.sidebarClose = document.getElementById('sidebar-close');
    elements.sidebarBackdrop = document.getElementById('sidebar-backdrop');
    elements.pageTitle = document.getElementById('page-title');
    elements.pageSubtitle = document.getElementById('page-subtitle');
    elements.loadDemoBtn = document.getElementById('load-demo-btn');
    elements.resetSimBtn = document.getElementById('reset-sim-btn');
    elements.dashboardFeedback = document.getElementById('dashboard-feedback');
    elements.resetDialog = document.getElementById('reset-sim-dialog');
    elements.cancelResetBtn = document.getElementById('cancel-reset-sim-btn');
    elements.confirmResetBtn = document.getElementById('confirm-reset-sim-btn');
    elements.sections = Array.prototype.slice.call(document.querySelectorAll('.section-view'));
    elements.navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-link[data-nav]'));
  }

  function initializeModules() {
    if (FileSys.ActivityLog) {
      FileSys.ActivityLog.init('#activity-log-container');
    }
    if (FileSys.SingleLevel) {
      FileSys.SingleLevel.init({
        controlsSelector: '#single-level-controls',
        viewSelector: '#single-level-view'
      });
    }
    if (FileSys.TwoLevel) {
      FileSys.TwoLevel.init({
        controlsSelector: '#two-level-controls',
        viewSelector: '#two-level-view'
      });
    }
    if (FileSys.Visualization) {
      FileSys.Visualization.init({
        canvasSelector: '#visualization-canvas',
        modeButtonsSelector: '[data-viz-mode]'
      });
    }
  }

  function bootstrap() {
    cacheDomElements();
    initializeModules();
    updateDashboardStats();
    bindNavigationEvents();

    var initialHash = global.location.hash.replace('#', '');
    navigateTo(isValidSection(initialHash) ? initialHash : 'dashboard', {
      skipHashUpdate: !initialHash,
      replaceHistory: true,
      skipScroll: true
    });
  }

  document.addEventListener('DOMContentLoaded', bootstrap);

  FileSys.App = {
    navigateTo: navigateTo,
    refreshAll: refreshAll,
    updateDashboardStats: updateDashboardStats,
    loadDemoData: loadDemoData,
    openResetDialog: openResetDialog,
    closeResetDialog: closeResetDialog,
    resetSimulation: resetSimulation,
    getCurrentSection: function () {
      return currentSection;
    }
  };
})(window);
