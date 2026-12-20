/**
 * Interactive Directory Structure Visualization Module
 * Dynamically renders Single-Level and Two-Level directory trees from live simulator state.
 * Supports directory expansion, enter/leave node animations, and interactive OS role explanations.
 */
(function (global) {
  'use strict';

  var FileSys = (global.FileSys = global.FileSys || {});

  var activeMode = 'split';
  var canvasEl = null;
  var inspectorEl = null;
  var sectionEl = null;
  var modeButtons = [];

  // Lightweight UI state (never duplicates simulator directory data)
  var selectedVizUser = null;
  var lastSyncedTwoUser = null;
  var expandedUsers = {};
  var inspectedNode = { kind: 'overview' };

  // Diff tracking solely for enter/leave transition cues
  var hasRenderedOnce = false;
  var prevSingleFiles = [];
  var prevTwoUsers = {};
  var leavingSingleFiles = [];
  var leavingTwoFiles = {}; // { username: [fname, ...] }
  var leaveTimerId = null;

  function isSectionVisible() {
    if (!sectionEl) {
      return true;
    }
    return !sectionEl.hidden;
  }

  function containsValue(arr, value) {
    for (var i = 0; i < arr.length; i += 1) {
      if (arr[i] === value) {
        return true;
      }
    }
    return false;
  }

  function getInspectorDetails(singleSummary, twoSummary) {
    if (inspectedNode.kind === 'root') {
      return {
        kicker: 'Single-Level Directory',
        title: 'ROOT DIRECTORY (' + singleSummary.directoryName + '/)',
        description:
          'Contains all files in the Single-Level Directory. Every file is stored inside this single shared namespace, so all filenames must be globally unique.',
        badges: [
          'C Struct: single[' + singleSummary.maxFiles + ']',
          singleSummary.fileCount + ' / ' + singleSummary.maxFiles + ' files'
        ]
      };
    }

    if (inspectedNode.kind === 'single-file') {
      var sIdx = -1;
      for (var i = 0; i < singleSummary.files.length; i += 1) {
        if (singleSummary.files[i].fname === inspectedNode.fname) {
          sIdx = i;
          break;
        }
      }
      if (sIdx !== -1) {
        return {
          kicker: 'Single-Level File Entry',
          title: singleSummary.directoryName + '/' + inspectedNode.fname,
          description:
            'Stored directly under the Root Directory. No other file in the Single-Level Directory can share this filename.',
          badges: ['Slot: single[' + sIdx + ']', 'Added: ' + singleSummary.files[sIdx].createdAt]
        };
      }
    }

    if (inspectedNode.kind === 'mfd') {
      return {
        kicker: 'Master File Directory',
        title: 'MFD (' + twoSummary.mfdName + ')',
        description:
          'Stores information about all users in the Two-Level Directory. Each entry points to an independent User File Directory (UFD).',
        badges: [
          twoSummary.userCount + ' / ' + twoSummary.maxUsers + ' Users',
          twoSummary.totalFileCount + ' Total Files'
        ]
      };
    }

    if (inspectedNode.kind === 'ufd') {
      var uFound = null;
      var uIdx = -1;
      for (var u = 0; u < twoSummary.users.length; u += 1) {
        if (twoSummary.users[u].dname === inspectedNode.username) {
          uFound = twoSummary.users[u];
          uIdx = u;
          break;
        }
      }
      if (uFound) {
        return {
          kicker: 'User File Directory (UFD)',
          title: twoSummary.mfdName + ' / ' + uFound.dname + '/',
          description:
            'Stores files belonging to an individual user (' +
            uFound.dname +
            '). Isolates filenames so other users can reuse identical filenames without collision.',
          badges: [
            'Slot: users[' + uIdx + ']',
            uFound.fileCount + ' / ' + twoSummary.maxFilesPerUser + ' files'
          ]
        };
      }
    }

    if (inspectedNode.kind === 'two-file') {
      var targetUser = null;
      var fIdx = -1;
      for (var j = 0; j < twoSummary.users.length; j += 1) {
        if (twoSummary.users[j].dname === inspectedNode.username) {
          targetUser = twoSummary.users[j];
          for (var f = 0; f < targetUser.files.length; f += 1) {
            if (targetUser.files[f].fname === inspectedNode.fname) {
              fIdx = f;
              break;
            }
          }
          break;
        }
      }
      if (targetUser && fIdx !== -1) {
        return {
          kicker: 'User-Scoped File Entry',
          title: targetUser.dname + '/' + inspectedNode.fname,
          description:
            'Belongs exclusively to ' +
            targetUser.dname +
            '\'s UFD. Searching or deleting in another user\'s directory cannot affect this file.',
          badges: [
            'UFD: ' + targetUser.dname + '/',
            'Slot: files[' + fIdx + ']'
          ]
        };
      }
    }

    return {
      kicker: 'Interactive OS Node Inspector',
      title: 'Click any directory or file node below',
      description:
        'Select Root Directory, MFD, any User File Directory (UFD), or any file node to inspect its role in Operating System file organization.',
      badges: [
        'Root: Contains all Single-Level files',
        'MFD: Indexes all users',
        'UFD: Isolates each user\'s files'
      ]
    };
  }

  function renderInspector(singleSummary, twoSummary) {
    if (!inspectorEl) {
      return;
    }

    var details = getInspectorDetails(singleSummary, twoSummary);
    inspectorEl.innerHTML = '';

    var inner = document.createElement('div');
    inner.className = 'viz-inspector-inner';

    var main = document.createElement('div');
    main.className = 'viz-inspector-main';

    var iconWrap = document.createElement('span');
    iconWrap.className = 'viz-inspector-icon';
    iconWrap.setAttribute('aria-hidden', 'true');
    iconWrap.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>';

    var body = document.createElement('div');
    body.className = 'viz-inspector-body';

    var kicker = document.createElement('span');
    kicker.className = 'viz-inspector-kicker';
    kicker.textContent = details.kicker;

    var title = document.createElement('h3');
    title.className = 'viz-inspector-title';
    title.textContent = details.title;

    var desc = document.createElement('p');
    desc.className = 'viz-inspector-desc';
    desc.textContent = details.description;

    body.appendChild(kicker);
    body.appendChild(title);
    body.appendChild(desc);
    main.appendChild(iconWrap);
    main.appendChild(body);

    var meta = document.createElement('div');
    meta.className = 'viz-inspector-meta';
    for (var i = 0; i < details.badges.length; i += 1) {
      var chip = document.createElement('span');
      chip.className = 'code-chip';
      chip.textContent = details.badges[i];
      meta.appendChild(chip);
    }

    inner.appendChild(main);
    inner.appendChild(meta);
    inspectorEl.appendChild(inner);
  }

  function createFolderSvg() {
    return (
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"></path></svg>'
    );
  }

  function createFileSvg() {
    return (
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path>' +
      '<path d="M14 2v4a2 2 0 0 0 2 2h4"></path></svg>'
    );
  }

  function createChevronSvg() {
    return (
      '<svg class="viz-ufd-chevron" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="m9 18 6-6-6-6"></path></svg>'
    );
  }

  function buildSingleLevelCard(singleSummary, newlyAddedSingle) {
    var card = document.createElement('article');
    card.className = 'card panel-card';

    var header = document.createElement('div');
    header.className = 'panel-header';

    var title = document.createElement('h3');
    title.className = 'panel-title';
    title.textContent = 'Single-Level Directory Tree';

    var chip = document.createElement('span');
    chip.className = 'code-chip';
    chip.textContent = singleSummary.fileCount + ' File(s)';

    header.appendChild(title);
    header.appendChild(chip);

    var body = document.createElement('div');
    body.className = 'panel-body';

    var treeWrap = document.createElement('div');
    treeWrap.className = 'viz-tree-wrap';

    var rootBtn = document.createElement('button');
    rootBtn.type = 'button';
    rootBtn.className =
      inspectedNode.kind === 'root' ? 'viz-root-btn is-inspected' : 'viz-root-btn';
    rootBtn.innerHTML = createFolderSvg();
    var rootLabel = document.createElement('span');
    rootLabel.textContent = 'ROOT DIRECTORY (' + singleSummary.directoryName + '/)';
    rootBtn.appendChild(rootLabel);
    rootBtn.addEventListener('click', function () {
      inspectedNode = { kind: 'root' };
      render();
    });

    treeWrap.appendChild(rootBtn);

    var trunk = document.createElement('div');
    trunk.className = 'viz-tree-trunk';

    if (singleSummary.files.length === 0 && leavingSingleFiles.length === 0) {
      var emptyMsg = document.createElement('div');
      emptyMsg.className = 'viz-empty-branch';
      emptyMsg.textContent =
        'No files stored in ROOT DIRECTORY yet. Create files in the Single-Level Simulator to see them appear here.';
      trunk.appendChild(emptyMsg);
    } else {
      for (var i = 0; i < singleSummary.files.length; i += 1) {
        (function (fileObj) {
          var branch = document.createElement('div');
          branch.className = 'viz-tree-branch';

          var isInspected =
            inspectedNode.kind === 'single-file' && inspectedNode.fname === fileObj.fname;
          var isEntering = containsValue(newlyAddedSingle, fileObj.fname);

          var fileBtn = document.createElement('button');
          fileBtn.type = 'button';
          fileBtn.className =
            'viz-file-btn' +
            (isInspected ? ' is-inspected' : '') +
            (isEntering ? ' viz-node-enter' : '');
          fileBtn.innerHTML = createFileSvg();

          var nameSpan = document.createElement('span');
          nameSpan.textContent = fileObj.fname;
          fileBtn.appendChild(nameSpan);

          fileBtn.addEventListener('click', function () {
            inspectedNode = { kind: 'single-file', fname: fileObj.fname };
            render();
          });

          branch.appendChild(fileBtn);
          trunk.appendChild(branch);
        })(singleSummary.files[i]);
      }

      for (var l = 0; l < leavingSingleFiles.length; l += 1) {
        var leavingBranch = document.createElement('div');
        leavingBranch.className = 'viz-tree-branch';
        var leavingBtn = document.createElement('span');
        leavingBtn.className = 'viz-file-btn viz-node-leaving';
        leavingBtn.innerHTML = createFileSvg();
        var leavingText = document.createElement('span');
        leavingText.textContent = leavingSingleFiles[l];
        leavingBtn.appendChild(leavingText);
        leavingBranch.appendChild(leavingBtn);
        trunk.appendChild(leavingBranch);
      }
    }

    treeWrap.appendChild(trunk);
    body.appendChild(treeWrap);

    card.appendChild(header);
    card.appendChild(body);
    return card;
  }

  function buildTwoLevelCard(twoSummary, newlyAddedUsers, newlyAddedTwoFiles) {
    var card = document.createElement('article');
    card.className = 'card panel-card';

    var header = document.createElement('div');
    header.className = 'panel-header';

    var title = document.createElement('h3');
    title.className = 'panel-title';
    title.textContent = 'Two-Level Directory Tree';

    var chip = document.createElement('span');
    chip.className = 'code-chip';
    chip.textContent = twoSummary.userCount + ' Users / ' + twoSummary.totalFileCount + ' Files';

    header.appendChild(title);
    header.appendChild(chip);

    var body = document.createElement('div');
    body.className = 'panel-body';

    var treeWrap = document.createElement('div');
    treeWrap.className = 'viz-tree-wrap';

    var mfdBtn = document.createElement('button');
    mfdBtn.type = 'button';
    mfdBtn.className = inspectedNode.kind === 'mfd' ? 'viz-root-btn is-inspected' : 'viz-root-btn';
    mfdBtn.innerHTML = createFolderSvg();
    var mfdLabel = document.createElement('span');
    mfdLabel.textContent = 'MFD (Master File Directory)';
    mfdBtn.appendChild(mfdLabel);
    mfdBtn.addEventListener('click', function () {
      inspectedNode = { kind: 'mfd' };
      render();
    });

    treeWrap.appendChild(mfdBtn);

    var trunk = document.createElement('div');
    trunk.className = 'viz-tree-trunk';

    if (twoSummary.users.length === 0) {
      var emptyMsg = document.createElement('div');
      emptyMsg.className = 'viz-empty-branch';
      emptyMsg.textContent =
        'No User File Directories (UFD) registered in MFD yet. Create users and files in the Two-Level Simulator to visualize the hierarchy.';
      trunk.appendChild(emptyMsg);
    } else {
      for (var i = 0; i < twoSummary.users.length; i += 1) {
        (function (userObj) {
          var branch = document.createElement('div');
          branch.className = 'viz-tree-branch';

          var isSelected = selectedVizUser === userObj.dname;
          var isExpanded = expandedUsers[userObj.dname] !== false;
          var isInspectedUfd =
            inspectedNode.kind === 'ufd' && inspectedNode.username === userObj.dname;
          var isEnteringUser = containsValue(newlyAddedUsers, userObj.dname);

          var ufdBtn = document.createElement('button');
          ufdBtn.type = 'button';
          ufdBtn.className =
            'viz-ufd-btn' +
            (isSelected ? ' is-selected' : '') +
            (isExpanded ? ' is-expanded' : '') +
            (isInspectedUfd ? ' is-inspected' : '') +
            (isEnteringUser ? ' viz-node-enter' : '');
          ufdBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');

          var left = document.createElement('span');
          left.className = 'viz-ufd-btn-left';
          left.innerHTML = createChevronSvg() + createFolderSvg();
          var uName = document.createElement('span');
          uName.textContent = userObj.dname;
          left.appendChild(uName);

          var countBadge = document.createElement('span');
          countBadge.className = 'file-index-badge';
          countBadge.textContent = userObj.fileCount + ' file(s)';

          ufdBtn.appendChild(left);
          ufdBtn.appendChild(countBadge);

          ufdBtn.addEventListener('click', function () {
            if (selectedVizUser === userObj.dname) {
              expandedUsers[userObj.dname] = !isExpanded;
            } else {
              selectedVizUser = userObj.dname;
              expandedUsers[userObj.dname] = true;
            }
            inspectedNode = { kind: 'ufd', username: userObj.dname };
            render();
          });

          branch.appendChild(ufdBtn);

          var childrenWrap = document.createElement('div');
          childrenWrap.className =
            'viz-children-wrap ' + (isExpanded ? 'is-expanded' : 'is-collapsed');

          var leavingList = leavingTwoFiles[userObj.dname] || [];
          var newUserFiles = newlyAddedTwoFiles[userObj.dname] || [];

          if (userObj.files.length === 0 && leavingList.length === 0) {
            var emptyUfd = document.createElement('div');
            emptyUfd.className = 'viz-file-leaf-row';
            var emptyText = document.createElement('span');
            emptyText.className = 'viz-ufd-empty';
            emptyText.textContent = 'Empty UFD (0 files)';
            emptyUfd.appendChild(emptyText);
            childrenWrap.appendChild(emptyUfd);
          } else {
            for (var f = 0; f < userObj.files.length; f += 1) {
              (function (fileObj) {
                var leafRow = document.createElement('div');
                leafRow.className = 'viz-file-leaf-row';

                var isInspectedFile =
                  inspectedNode.kind === 'two-file' &&
                  inspectedNode.username === userObj.dname &&
                  inspectedNode.fname === fileObj.fname;
                var isEnteringFile = containsValue(newUserFiles, fileObj.fname);

                var fileBtn = document.createElement('button');
                fileBtn.type = 'button';
                fileBtn.className =
                  'viz-file-btn' +
                  (isInspectedFile ? ' is-inspected' : '') +
                  (isEnteringFile ? ' viz-node-enter' : '');
                fileBtn.innerHTML = createFileSvg();

                var fSpan = document.createElement('span');
                fSpan.textContent = fileObj.fname;
                fileBtn.appendChild(fSpan);

                fileBtn.addEventListener('click', function () {
                  selectedVizUser = userObj.dname;
                  expandedUsers[userObj.dname] = true;
                  inspectedNode = {
                    kind: 'two-file',
                    username: userObj.dname,
                    fname: fileObj.fname
                  };
                  render();
                });

                leafRow.appendChild(fileBtn);
                childrenWrap.appendChild(leafRow);
              })(userObj.files[f]);
            }

            for (var lf = 0; lf < leavingList.length; lf += 1) {
              var leaveRow = document.createElement('div');
              leaveRow.className = 'viz-file-leaf-row';
              var leaveBtn = document.createElement('span');
              leaveBtn.className = 'viz-file-btn viz-node-leaving';
              leaveBtn.innerHTML = createFileSvg();
              var leaveText = document.createElement('span');
              leaveText.textContent = leavingList[lf];
              leaveBtn.appendChild(leaveText);
              leaveRow.appendChild(leaveBtn);
              childrenWrap.appendChild(leaveRow);
            }
          }

          branch.appendChild(childrenWrap);
          trunk.appendChild(branch);
        })(twoSummary.users[i]);
      }
    }

    treeWrap.appendChild(trunk);
    body.appendChild(treeWrap);

    card.appendChild(header);
    card.appendChild(body);
    return card;
  }

  function computeDiffAndSyncSelection(singleSummary, twoSummary) {
    var currentSingle = [];
    for (var i = 0; i < singleSummary.files.length; i += 1) {
      currentSingle.push(singleSummary.files[i].fname);
    }

    var currentTwoMap = {};
    for (var u = 0; u < twoSummary.users.length; u += 1) {
      var uObj = twoSummary.users[u];
      var fNames = [];
      for (var f = 0; f < uObj.files.length; f += 1) {
        fNames.push(uObj.files[f].fname);
      }
      currentTwoMap[uObj.dname] = fNames;

      if (typeof expandedUsers[uObj.dname] === 'undefined') {
        expandedUsers[uObj.dname] = true;
      }
    }

    // Sync selected user from Two-Level simulator when it changes there
    if (
      twoSummary.selectedUsername &&
      twoSummary.selectedUsername !== lastSyncedTwoUser &&
      Object.prototype.hasOwnProperty.call(currentTwoMap, twoSummary.selectedUsername)
    ) {
      selectedVizUser = twoSummary.selectedUsername;
      expandedUsers[selectedVizUser] = true;
      lastSyncedTwoUser = twoSummary.selectedUsername;
    } else if (
      selectedVizUser &&
      !Object.prototype.hasOwnProperty.call(currentTwoMap, selectedVizUser)
    ) {
      selectedVizUser = twoSummary.users.length > 0 ? twoSummary.users[0].dname : null;
    } else if (!selectedVizUser && twoSummary.users.length > 0) {
      selectedVizUser = twoSummary.users[0].dname;
    }

    var newlyAddedSingle = [];
    var newlyAddedUsers = [];
    var newlyAddedTwoFiles = {};

    if (hasRenderedOnce) {
      for (var s = 0; s < currentSingle.length; s += 1) {
        if (!containsValue(prevSingleFiles, currentSingle[s])) {
          newlyAddedSingle.push(currentSingle[s]);
        }
      }

      var removedSingle = [];
      for (var ps = 0; ps < prevSingleFiles.length; ps += 1) {
        if (!containsValue(currentSingle, prevSingleFiles[ps])) {
          removedSingle.push(prevSingleFiles[ps]);
        }
      }

      var removedTwo = {};
      var hasRemovedTwo = false;
      var userNames = Object.keys(currentTwoMap);
      for (var cu = 0; cu < userNames.length; cu += 1) {
        var uName = userNames[cu];
        var currList = currentTwoMap[uName];
        if (!Object.prototype.hasOwnProperty.call(prevTwoUsers, uName)) {
          newlyAddedUsers.push(uName);
        } else {
          var prevList = prevTwoUsers[uName];
          for (var cf = 0; cf < currList.length; cf += 1) {
            if (!containsValue(prevList, currList[cf])) {
              newlyAddedTwoFiles[uName] = newlyAddedTwoFiles[uName] || [];
              newlyAddedTwoFiles[uName].push(currList[cf]);
            }
          }
          for (var pf = 0; pf < prevList.length; pf += 1) {
            if (!containsValue(currList, prevList[pf])) {
              removedTwo[uName] = removedTwo[uName] || [];
              removedTwo[uName].push(prevList[pf]);
              hasRemovedTwo = true;
            }
          }
        }
      }

      if ((removedSingle.length > 0 || hasRemovedTwo) && isSectionVisible()) {
        leavingSingleFiles = removedSingle;
        leavingTwoFiles = removedTwo;
        if (leaveTimerId) {
          global.clearTimeout(leaveTimerId);
        }
        leaveTimerId = global.setTimeout(function () {
          leavingSingleFiles = [];
          leavingTwoFiles = {};
          leaveTimerId = null;
          render();
        }, 230);
      } else if (removedSingle.length > 0 || hasRemovedTwo) {
        leavingSingleFiles = [];
        leavingTwoFiles = {};
      }
    }

    prevSingleFiles = currentSingle;
    prevTwoUsers = currentTwoMap;
    hasRenderedOnce = true;

    return {
      newlyAddedSingle: newlyAddedSingle,
      newlyAddedUsers: newlyAddedUsers,
      newlyAddedTwoFiles: newlyAddedTwoFiles
    };
  }

  function updateModeButtons() {
    for (var i = 0; i < modeButtons.length; i += 1) {
      var btn = modeButtons[i];
      var isSelected = btn.getAttribute('data-viz-mode') === activeMode;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    }
  }

  function render() {
    if (!canvasEl) {
      return;
    }

    var singleSummary = FileSys.SingleLevel
      ? FileSys.SingleLevel.getSummary()
      : { directoryName: 'root', fileCount: 0, maxFiles: 20, files: [] };

    var twoSummary = FileSys.TwoLevel
      ? FileSys.TwoLevel.getSummary()
      : {
          mfdName: 'MFD',
          userCount: 0,
          maxUsers: 20,
          maxFilesPerUser: 20,
          totalFileCount: 0,
          selectedUsername: null,
          users: []
        };

    var diff = computeDiffAndSyncSelection(singleSummary, twoSummary);

    renderInspector(singleSummary, twoSummary);

    canvasEl.innerHTML = '';

    var grid = document.createElement('div');
    grid.className = activeMode === 'split' ? 'viz-grid' : 'viz-grid is-single';

    if (activeMode === 'split' || activeMode === 'single') {
      grid.appendChild(buildSingleLevelCard(singleSummary, diff.newlyAddedSingle));
    }

    if (activeMode === 'split' || activeMode === 'two') {
      grid.appendChild(
        buildTwoLevelCard(twoSummary, diff.newlyAddedUsers, diff.newlyAddedTwoFiles)
      );
    }

    canvasEl.appendChild(grid);
  }

  function setMode(mode) {
    if (mode !== 'split' && mode !== 'single' && mode !== 'two') {
      return;
    }
    if (leaveTimerId) {
      global.clearTimeout(leaveTimerId);
      leaveTimerId = null;
    }
    leavingSingleFiles = [];
    leavingTwoFiles = {};
    activeMode = mode;
    updateModeButtons();
    render();
  }

  function init(options) {
    var opts = options || {};
    canvasEl = document.querySelector(opts.canvasSelector || '#visualization-canvas');
    inspectorEl = document.querySelector(opts.inspectorSelector || '#viz-inspector');
    sectionEl = document.getElementById('section-visualization');
    modeButtons = Array.prototype.slice.call(
      document.querySelectorAll(opts.modeButtonsSelector || '[data-viz-mode]')
    );

    for (var i = 0; i < modeButtons.length; i += 1) {
      modeButtons[i].addEventListener('click', function (event) {
        var mode = event.currentTarget.getAttribute('data-viz-mode');
        setMode(mode);
      });
    }

    updateModeButtons();
    render();
  }

  function resetState() {
    if (leaveTimerId) {
      global.clearTimeout(leaveTimerId);
      leaveTimerId = null;
    }
    selectedVizUser = null;
    lastSyncedTwoUser = null;
    expandedUsers = {};
    inspectedNode = { kind: 'overview' };
    hasRenderedOnce = false;
    prevSingleFiles = [];
    prevTwoUsers = {};
    leavingSingleFiles = [];
    leavingTwoFiles = {};
    render();
  }

  FileSys.Visualization = {
    init: init,
    setMode: setMode,
    render: render,
    resetState: resetState,
    getStateForTest: function () {
      return {
        activeMode: activeMode,
        selectedVizUser: selectedVizUser,
        inspectedNode: inspectedNode
      };
    }
  };
})(window);
