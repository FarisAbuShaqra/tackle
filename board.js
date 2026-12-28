/* Board — a self-contained, local-first kanban task tracker.
 *
 * Classic script, no modules, no dependencies, no build step. Runs from file://.
 * Exposes a single global:
 *
 *   window.Board.mount(element, { load, save, today })
 *
 *   load()      -> the previously saved board blob, or null/undefined on first run
 *   save(blob)  -> persist the board blob (the host owns storage)
 *   today()     -> the host's logical date as "YYYY-MM-DD" (e.g. a 4 AM rollover)
 *
 * The module references no host globals, so this folder can be published as a
 * standalone project. All user text is rendered with textContent; innerHTML is
 * used only for static, built-in SVG icon markup.
 */
(function () {
  'use strict';

  // ------------------------------------------------------------------ const

  var STATUSES = [
    { id: 'backlog',    name: 'Backlog' },
    { id: 'todo',       name: 'To do' },
    { id: 'inprogress', name: 'In progress' },
    { id: 'inreview',   name: 'In review' },
    { id: 'done',       name: 'Done' },
    { id: 'cancelled',  name: 'Cancelled' }
  ];
  var STATUS_NAME = {};
  STATUSES.forEach(function (s) { STATUS_NAME[s.id] = s.name; });

  // A task is "resolved" (no longer blocking) when done or cancelled.
  function isResolved(status) { return status === 'done' || status === 'cancelled'; }

  var PRIORITIES = [
    { id: 'none',   name: 'No priority', rank: 0 },
    { id: 'low',    name: 'Low',         rank: 1 },
    { id: 'medium', name: 'Medium',      rank: 2 },
    { id: 'high',   name: 'High',        rank: 3 },
    { id: 'urgent', name: 'Urgent',      rank: 4 }
  ];
  var PRIORITY_RANK = {};
  PRIORITIES.forEach(function (p) { PRIORITY_RANK[p.id] = p.rank; });

  var TEAM_COLORS = ['#c97849', '#b9a87a', '#7aa2c9', '#8fb07a', '#b07a9b', '#9b8fb0', '#b0a07a', '#7ab0b0'];
  var LABEL_COLORS = ['#c97849', '#b9a87a', '#7aa2c9', '#8fb07a', '#b07a9b', '#9b8fb0', '#c96a5a', '#7ab0b0'];
  // Distinct avatar colours, handed out by assignee order until they run out.
  var AVATAR_COLORS = ['#3b6fb0', '#2f8f6b', '#b0623b', '#8a5cb0', '#c0507f', '#4f8f3b', '#a7823a', '#3b94b0'];
  var TRACK_ICONS = ['layers', 'code', 'bug', 'rocket', 'book', 'spark', 'globe', 'cube', 'pen', 'chart'];

  var SORTS = [
    { id: 'manual',     name: 'Manual (drag order)' },
    { id: 'priority',   name: 'Priority' },
    { id: 'due',        name: 'Due date' },
    { id: 'created',    name: 'Newest first' },
    { id: 'title',      name: 'Title (A–Z)' }
  ];

  var CARD_FIELDS = [
    { id: 'id',        name: 'ID' },
    { id: 'priority',  name: 'Priority' },
    { id: 'due',       name: 'Due date' },
    { id: 'assignee',  name: 'Assignee' },
    { id: 'labels',    name: 'Labels' },
    { id: 'subtasks',  name: 'Subtask progress' },
    { id: 'comments',  name: 'Comment count' }
  ];

  // ------------------------------------------------------------------ icons
  // Static markup only. Stroke-based, 24x24. Never fed user text.

  var ICON_PATHS = {
    plus:    '<path d="M12 5v14M5 12h14"/>',
    search:  '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    user:    '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    users:   '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 3-5 6-5s6 1.7 6 5"/><path d="M16 5.2a3.2 3.2 0 0 1 0 6M22 20c0-2.8-1.8-4.4-4-4.8"/>',
    trash:   '<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/>',
    caret:   '<path d="M8 10l4 4 4-4"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    lock:    '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    clock:   '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    comment: '<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H9l-4 4V6a1 1 0 0 1 1-1z"/>',
    check:   '<path d="M5 12l5 5L19 7"/>',
    x:       '<path d="M6 6l12 12M18 6L6 18"/>',
    dots:    '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    filter:  '<path d="M4 5h16l-6 8v5l-4 2v-7z"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    calendar:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 9h16M8 3v4M16 3v4"/>',
    viewlist:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    viewboard:'<rect x="4" y="4" width="4.5" height="16" rx="1"/><rect x="10" y="4" width="4.5" height="11" rx="1"/><rect x="16" y="4" width="4.5" height="13" rx="1"/>',
    viewgraph:'<circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="7" r="2.4"/><circle cx="18" cy="17" r="2.4"/><path d="M8.2 11l7.6-3.4M8.2 13l7.6 3.4"/>',
    // track icons
    layers:  '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>',
    code:    '<path d="M9 8l-5 4 5 4M15 8l5 4-5 4"/>',
    bug:     '<rect x="8" y="8" width="8" height="10" rx="4"/><path d="M8 11H4M20 11h-4M8 15H4M20 15h-4M12 4v4M9 6l1.5 2M15 6l-1.5 2"/>',
    rocket:  '<path d="M12 3c3 1 5 4 5 8l-2 4h-6l-2-4c0-4 2-7 5-8z"/><circle cx="12" cy="9" r="1.6"/><path d="M8 17l-2 4M16 17l2 4"/>',
    book:    '<path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 0-2 2z"/><path d="M5 4v16"/>',
    spark:   '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
    globe:   '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    cube:    '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
    pen:     '<path d="M4 20l4-1L19 8a2 2 0 0 0-3-3L5 16z"/>',
    chart:   '<path d="M4 20V4M4 20h16M8 16v-4M12 16V9M16 16v-7"/>'
  };

  function svgEl(name, cls) {
    var span = document.createElement('span');
    span.className = 'kb-si';
    var path = ICON_PATHS[name] || '';
    span.innerHTML = '<svg class="kb-i ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
    return span;
  }

  // Status indicator: a ring whose fill fraction grows through the pipeline.
  function statusIcon(status) {
    var cfg = {
      backlog:    { frac: 0,    color: 'var(--kb-ink-faint)', dash: true },
      todo:       { frac: 0,    color: 'var(--kb-ink-soft)' },
      inprogress: { frac: 0.5,  color: 'var(--kb-prog)' },
      inreview:   { frac: 0.75, color: 'var(--kb-info)' },
      done:       { frac: 1,    color: 'var(--kb-ok)' },
      cancelled:  { x: true,    color: 'var(--kb-ink-faint)' }
    }[status] || { frac: 0, color: 'var(--kb-ink-soft)' };

    var span = document.createElement('span');
    span.className = 'kb-si';
    var r = 6, C = 2 * Math.PI * r;
    var inner;
    if (cfg.x) {
      inner = '<circle cx="9" cy="9" r="7"/><path d="M6 6l6 6M12 6l-6 6" stroke-width="1.6"/>';
    } else {
      var track = '<circle cx="9" cy="9" r="' + r + '" stroke-opacity="0.45"' +
        (cfg.dash ? ' stroke-dasharray="2 2.4"' : '') + '/>';
      var prog = '';
      if (cfg.frac >= 1) {
        prog = '<circle cx="9" cy="9" r="' + r + '"/>';
      } else if (cfg.frac > 0) {
        prog = '<circle cx="9" cy="9" r="' + r + '" stroke-dasharray="' +
          (cfg.frac * C).toFixed(2) + ' ' + C.toFixed(2) + '" transform="rotate(-90 9 9)"/>';
      }
      inner = track + prog;
    }
    span.innerHTML = '<svg class="kb-i kb-i-sm" viewBox="0 0 18 18" fill="none" style="color:' + cfg.color +
      '" stroke="currentColor" stroke-width="2">' + inner + '</svg>';
    return span;
  }

  // Priority indicator: dash (none), chevron down (low), chevron up (medium),
  // orange double chevron up (high), red alert circle (urgent).
  function priorityIcon(priority) {
    var span = document.createElement('span');
    span.className = 'kb-si kb-pri kb-pri-' + priority;
    var color = 'var(--kb-ink-soft)', inner;
    if (priority === 'none') {
      color = 'var(--kb-ink-faint)';
      inner = '<path d="M4.5 9h9"/>';
    } else if (priority === 'low') {
      inner = '<path d="M4.5 7l4.5 4.5L13.5 7"/>';
    } else if (priority === 'medium') {
      inner = '<path d="M4.5 11L9 6.5 13.5 11"/>';
    } else if (priority === 'high') {
      color = 'var(--kb-warn)';
      inner = '<path d="M4.5 9.5L9 5l4.5 4.5"/><path d="M4.5 13L9 8.5l4.5 4.5"/>';
    } else if (priority === 'urgent') {
      color = 'var(--kb-danger)';
      inner = '<circle cx="9" cy="9" r="7" fill="currentColor" stroke="none"/>' +
        '<rect x="8.2" y="4.6" width="1.6" height="5.2" rx="0.8" fill="var(--kb-bg)" stroke="none"/>' +
        '<circle cx="9" cy="12.4" r="1" fill="var(--kb-bg)" stroke="none"/>';
    } else {
      inner = '<path d="M4.5 9h9"/>';
    }
    span.innerHTML = '<svg class="kb-i kb-i-sm" viewBox="0 0 18 18" fill="none" style="color:' + color +
      '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
    return span;
  }

  function trackIconName(name) { return TRACK_ICONS.indexOf(name) >= 0 ? name : 'layers'; }

  // ------------------------------------------------------------------ dom helper

  function h(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!attrs.hasOwnProperty(k)) continue;
        var v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;          // all user/imported text goes through here
        else if (k === 'dataset') { for (var d in v) node.dataset[d] = v[d]; }
        else if (k === 'style') node.setAttribute('style', v);
        else if (k.indexOf('on') === 0 && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v === true ? '' : v);
      }
    }
    append(node, children);
    return node;
  }
  function append(node, child) {
    if (child == null || child === false) return;
    if (Array.isArray(child)) { child.forEach(function (c) { append(node, c); }); return; }
    if (child instanceof Node) node.appendChild(child);
    else node.appendChild(document.createTextNode(String(child)));
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  // ------------------------------------------------------------------ misc utils

  var _seq = 0;
  function uid(prefix) {
    _seq++;
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + _seq.toString(36) +
      Math.floor(Math.random() * 1296).toString(36);
  }

  function escapeKey(raw) {
    return (raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'TRK';
  }

  function clamp(s, n) { s = s == null ? '' : String(s); return s.length > n ? s.slice(0, n) : s; }

  // ------------------------------------------------------------------ module state

  var root = null;        // mount element
  var adapter = null;     // { load, save, today }
  var state = null;       // the board blob
  var openMenu = null;    // close handler for an open popover
  var openModalEl = null; // current modal backdrop element
  var panelTaskId = null; // task open in the side panel
  var searchInputEl = null;
  var editing = null;     // inline sidebar editor: {kind,mode,teamId,trackId,name,color,key,icon,keyEdited}
  var composing = null;   // inline task composer: status id of the column being added to
  var wantFocus = false;  // focus the [data-kbfocus] element after the next render

  function todayStr() {
    try {
      var t = adapter.today && adapter.today();
      if (t) return t;
    } catch (e) {}
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // ------------------------------------------------------------------ defaults / normalize

  function emptyState() {
    return {
      v: 1,
      workspace: 'Workspace',
      profile: 'Me',
      assignees: ['Me'],
      labels: [],                 // workspace label palette [{name,color}]
      // Names/labels seeded by sample data. These are the only ones garbage-
      // collected when they fall out of use; anything the user adds is never here.
      seededNames: [],
      seededLabels: [],
      teams: [],                  // [{id,name,color,collapsed,tracks:[{id,name,key,icon,nextNum}]}]
      tasks: [],
      ui: {
        trackId: null,
        view: 'board',            // 'board' | 'list' | 'graph'
        special: null,            // null | 'mytasks' | 'trash'
        query: '',
        filters: { assignee: null, priority: null, label: null, due: null, blocked: null },
        sort: 'manual',
        fields: { id: true, priority: true, due: true, assignee: true, labels: true, subtasks: true, comments: true }
      }
    };
  }

  // The single place board data is backfilled on load. A host that shallow-merges
  // defaults only goes one level deep, so it will NOT fill new fields nested inside
  // the board blob when the board schema grows later. normalize() does that here: it starts from
  // a complete emptyState() and overlays only values that are present and
  // well-typed, so any missing field takes its default and existing tasks are
  // preserved unchanged. Any unexpected or malformed shape is caught and replaced
  // with an empty board, so bad data can never crash the host app.
  function normalize(raw) {
    try {
      return buildBoard(raw);
    } catch (e) {
      try { if (typeof console !== 'undefined') console.warn('Board: malformed board data ignored', e); } catch (_) {}
      return emptyState();
    }
  }

  function buildBoard(raw) {
    var base = emptyState();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    var s = base;
    s.v = 1;
    if (typeof raw.workspace === 'string') s.workspace = raw.workspace;
    if (typeof raw.profile === 'string') s.profile = raw.profile;
    if (Array.isArray(raw.assignees)) s.assignees = raw.assignees.filter(function (a) { return typeof a === 'string'; });
    if (!s.assignees.length) s.assignees = ['Me'];
    if (Array.isArray(raw.labels)) s.labels = raw.labels.filter(function (l) { return l && typeof l.name === 'string'; });
    if (Array.isArray(raw.seededNames)) s.seededNames = raw.seededNames.filter(function (a) { return typeof a === 'string'; });
    if (Array.isArray(raw.seededLabels)) s.seededLabels = raw.seededLabels.filter(function (a) { return typeof a === 'string'; });
    if (Array.isArray(raw.teams)) {
      s.teams = raw.teams.map(function (t) {
        return {
          id: t.id || uid('team'),
          name: typeof t.name === 'string' ? t.name : 'Team',
          color: t.color || TEAM_COLORS[0],
          collapsed: !!t.collapsed,
          tracks: Array.isArray(t.tracks) ? t.tracks.map(function (tr) {
            return {
              id: tr.id || uid('track'),
              name: typeof tr.name === 'string' ? tr.name : 'Track',
              key: tr.key || 'TRK',
              icon: trackIconName(tr.icon),
              nextNum: typeof tr.nextNum === 'number' && tr.nextNum > 0 ? tr.nextNum : 1
            };
          }) : []
        };
      });
    }
    if (Array.isArray(raw.tasks)) {
      s.tasks = raw.tasks.map(normalizeTask).filter(Boolean);
    }
    if (raw.ui && typeof raw.ui === 'object') {
      var u = raw.ui;
      if (typeof u.trackId === 'string') s.ui.trackId = u.trackId;
      if (['board', 'list', 'graph'].indexOf(u.view) >= 0) s.ui.view = u.view;
      if (u.special === 'mytasks' || u.special === 'trash') s.ui.special = u.special;
      if (typeof u.query === 'string') s.ui.query = u.query;
      if (u.filters && typeof u.filters === 'object') {
        for (var f in s.ui.filters) if (u.filters[f] !== undefined) s.ui.filters[f] = u.filters[f];
      }
      if (u.sort) s.ui.sort = u.sort;
      if (u.fields && typeof u.fields === 'object') {
        for (var ff in s.ui.fields) if (typeof u.fields[ff] === 'boolean') s.ui.fields[ff] = u.fields[ff];
      }
    }
    // Keep each track's nextNum above every existing task number, so ids are
    // never reused even if the stored counter was somehow inconsistent.
    var maxNum = {};
    s.tasks.forEach(function (t) { if (t.trackId) maxNum[t.trackId] = Math.max(maxNum[t.trackId] || 0, t.num || 0); });
    s.teams.forEach(function (tm) { tm.tracks.forEach(function (tr) {
      if (maxNum[tr.id] != null && tr.nextNum <= maxNum[tr.id]) tr.nextNum = maxNum[tr.id] + 1;
    }); });

    // Make sure a track is selected if any exist.
    if (!findTrack(s, s.ui.trackId)) {
      var first = firstTrackId(s);
      s.ui.trackId = first;
    }
    return s;
  }

  function normalizeTask(t) {
    if (!t || typeof t !== 'object') return null;
    return {
      id: t.id || uid('task'),
      trackId: t.trackId || null,
      num: typeof t.num === 'number' ? t.num : 0,
      title: typeof t.title === 'string' ? t.title : '',
      description: typeof t.description === 'string' ? t.description : '',
      status: STATUS_NAME[t.status] ? t.status : 'backlog',
      priority: PRIORITY_RANK[t.priority] !== undefined ? t.priority : 'none',
      assignee: typeof t.assignee === 'string' ? t.assignee : null,
      due: typeof t.due === 'string' ? t.due : null,
      labels: Array.isArray(t.labels) ? t.labels.filter(function (l) { return l && typeof l.name === 'string'; }) : [],
      subtasks: Array.isArray(t.subtasks) ? t.subtasks.map(function (st) {
        return { id: st.id || uid('sub'), title: typeof st.title === 'string' ? st.title : '', done: !!st.done };
      }) : [],
      comments: Array.isArray(t.comments) ? t.comments.map(function (c) {
        return { id: c.id || uid('cmt'), author: typeof c.author === 'string' ? c.author : 'Me',
          text: typeof c.text === 'string' ? c.text : '', at: c.at || new Date().toISOString() };
      }) : [],
      blockedBy: Array.isArray(t.blockedBy) ? t.blockedBy.filter(function (x) { return typeof x === 'string'; }) : [],
      order: typeof t.order === 'number' ? t.order : 0,
      trashed: !!t.trashed,
      createdAt: t.createdAt || new Date().toISOString(),
      updatedAt: t.updatedAt || new Date().toISOString()
    };
  }

  // ------------------------------------------------------------------ lookups

  function findTrack(s, id) {
    s = s || state;
    if (!id) return null;
    for (var i = 0; i < s.teams.length; i++) {
      var tks = s.teams[i].tracks;
      for (var j = 0; j < tks.length; j++) if (tks[j].id === id) return tks[j];
    }
    return null;
  }
  function teamOfTrack(id) {
    for (var i = 0; i < state.teams.length; i++) {
      var tks = state.teams[i].tracks;
      for (var j = 0; j < tks.length; j++) if (tks[j].id === id) return state.teams[i];
    }
    return null;
  }
  function firstTrackId(s) {
    s = s || state;
    for (var i = 0; i < s.teams.length; i++) if (s.teams[i].tracks.length) return s.teams[i].tracks[0].id;
    return null;
  }
  function taskById(id) {
    for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === id) return state.tasks[i];
    return null;
  }
  function currentTrack() { return findTrack(state, state.ui.trackId); }

  function taskCode(task) {
    var tr = findTrack(state, task.trackId);
    return (tr ? tr.key : '???') + '-' + task.num;
  }

  // A task is blocked while any blocker exists and is not resolved.
  function isBlocked(task) {
    for (var i = 0; i < task.blockedBy.length; i++) {
      var b = taskById(task.blockedBy[i]);
      if (b && !b.trashed && !isResolved(b.status)) return true;
    }
    return false;
  }

  // Would adding `blockerId` to `taskId`'s blockedBy create a cycle?
  function wouldCycle(taskId, blockerId) {
    if (taskId === blockerId) return true;
    // Walk the blocker's own dependency graph; if we reach taskId, it's a cycle.
    var seen = {};
    var stack = [blockerId];
    while (stack.length) {
      var cur = stack.pop();
      if (cur === taskId) return true;
      if (seen[cur]) continue;
      seen[cur] = true;
      var t = taskById(cur);
      if (t) for (var i = 0; i < t.blockedBy.length; i++) stack.push(t.blockedBy[i]);
    }
    return false;
  }

  // ------------------------------------------------------------------ persistence

  function commit() {
    try { adapter.save(state); } catch (e) { /* host owns storage; never crash */ }
    render();
  }
  // Save without a full re-render (used during inline edits / drag).
  function persist() {
    try { adapter.save(state); } catch (e) {}
  }

  // ------------------------------------------------------------------ task helpers

  // Tasks of a track, not trashed.
  function trackTasks(trackId) {
    return state.tasks.filter(function (t) { return t.trackId === trackId && !t.trashed; });
  }
  function nextOrder(trackId, status) {
    var max = 0;
    state.tasks.forEach(function (t) {
      if (t.trackId === trackId && t.status === status && !t.trashed && t.order > max) max = t.order;
    });
    return max + 1;
  }

  function createTask(fields) {
    var tr = currentTrack();
    if (!tr) return null;
    var num = tr.nextNum;
    tr.nextNum = num + 1;                           // never reused, even if deleted
    var status = fields.status || 'todo';
    var task = normalizeTask({
      id: uid('task'),
      trackId: tr.id,
      num: num,
      title: fields.title || '',
      description: fields.description || '',
      status: status,
      priority: fields.priority || 'none',
      assignee: fields.assignee || null,
      due: fields.due || null,
      labels: fields.labels || [],
      order: nextOrder(tr.id, status),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    state.tasks.push(task);
    return task;
  }

  function touch(task) { task.updatedAt = new Date().toISOString(); }

  // ------------------------------------------------------------------ render

  var keepSearchFocus = false;

  function render() {
    if (!root) return;
    clear(root);
    searchInputEl = null;
    var app = h('div', { class: 'kb-app' }, [renderSidebar(), renderMain()]);
    root.appendChild(app);
    if (panelTaskId && taskById(panelTaskId) && typeof renderPanel === 'function') {
      app.appendChild(renderPanel(taskById(panelTaskId)));
    }
    // Typing in search re-renders; keep the caret in the search box.
    if (keepSearchFocus && searchInputEl) {
      var val = searchInputEl.value;
      searchInputEl.focus();
      try { searchInputEl.setSelectionRange(val.length, val.length); } catch (e) {}
      keepSearchFocus = false;
    }
    // Focus a freshly opened inline editor / composer.
    if (wantFocus) {
      var fel = root.querySelector('[data-kbfocus]');
      if (fel) { fel.focus(); try { if (fel.setSelectionRange) fel.setSelectionRange(fel.value.length, fel.value.length); } catch (e2) {} }
      wantFocus = false;
    }
  }

  // ---- sidebar ----

  function renderSidebar() {
    var ui = state.ui;

    var wsInput = h('input', {
      class: 'kb-ws-name', type: 'text', value: state.workspace, maxlength: 40,
      'aria-label': 'Workspace name',
      onkeydown: function (e) { if (e.key === 'Enter') e.target.blur(); },
      onchange: function (e) { state.workspace = clamp(e.target.value.trim() || 'Workspace', 40); persist(); },
      onblur: function (e) { e.target.value = state.workspace; }
    });

    var newBtn = h('button', {
      class: 'kb-iconbtn', title: 'New task (C)', 'aria-label': 'New task',
      onclick: function () { newTask(); }
    }, svgEl('plus'));

    var ws = h('div', { class: 'kb-ws' }, [wsInput, newBtn]);

    // search + nav
    var search = h('input', {
      class: 'kb-search', type: 'search', placeholder: 'Search tasks…', value: ui.query,
      'aria-label': 'Search tasks',
      oninput: function (e) { onSearchInput(e.target.value); }
    });
    searchInputEl = search;

    var myCount = state.tasks.filter(function (t) { return !t.trashed && t.assignee && t.assignee === state.profile; }).length;
    var trashCount = state.tasks.filter(function (t) { return t.trashed; }).length;

    var nav = h('ul', { class: 'kb-navlist' }, [
      h('li', {
        class: 'kb-navitem' + (ui.special === 'mytasks' ? ' kb-on' : ''),
        onclick: function () { setSpecial('mytasks'); }
      }, [svgEl('user', 'kb-i-sm'), h('span', { text: 'My tasks' }), h('span', { class: 'kb-count', text: String(myCount) })]),
      h('li', {
        class: 'kb-navitem' + (ui.special === 'trash' ? ' kb-on' : ''),
        onclick: function () { setSpecial('trash'); }
      }, [svgEl('trash', 'kb-i-sm'), h('span', { text: 'Trash' }), h('span', { class: 'kb-count', text: String(trashCount) })])
    ]);

    // teams
    var teamsHead = h('div', { class: 'kb-sec-head' }, [
      h('span', { text: 'Teams' }),
      h('button', { class: 'kb-iconbtn kb-add', title: 'New team', 'aria-label': 'New team',
        onclick: function () { startNewTeam(); } }, svgEl('plus', 'kb-i-sm'))
    ]);

    // New-team editor always opens at the very top, directly under the TEAMS
    // heading and above every existing team, with no indent.
    var teamsWrap = h('div', {});
    if (editing && editing.kind === 'team' && editing.mode === 'new') teamsWrap.appendChild(teamEditorRow());
    state.teams.forEach(function (t) { teamsWrap.appendChild(renderTeam(t)); });

    var searchWrap = h('div', { class: 'kb-search-wrap' }, [
      search,
      h('span', { class: 'kb-kbd kb-search-kbd', text: 'Ctrl F' })
    ]);

    var scroll = h('div', { class: 'kb-sidebar-scroll' }, [
      searchWrap,
      nav,
      teamsHead,
      teamsWrap
    ]);

    var profile = h('div', { class: 'kb-profile' }, [
      h('span', { class: 'kb-avatar', text: initial(state.profile) }),
      h('input', {
        class: 'kb-profile-name', type: 'text', value: state.profile, maxlength: 40, 'aria-label': 'Your name',
        onkeydown: function (e) { if (e.key === 'Enter') e.target.blur(); },
        onchange: function (e) {
          var v = clamp(e.target.value.trim() || 'Me', 40);
          // keep the assignee list in step if the profile name was in it
          var old = state.profile;
          state.profile = v;
          var idx = state.assignees.indexOf(old);
          if (idx >= 0 && state.assignees.indexOf(v) < 0) state.assignees[idx] = v;
          commit();
        }
      })
    ]);

    return h('aside', { class: 'kb-sidebar' }, [ws, scroll, profile]);
  }

  function initial(name) { return (name || '?').trim().charAt(0).toUpperCase() || '?'; }

  function renderTeam(team) {
    var head;
    if (editing && editing.kind === 'team' && editing.mode === 'edit' && editing.teamId === team.id) {
      head = teamEditorRow();
    } else {
      head = h('div', { class: 'kb-team-head' }, [
        h('span', { class: 'kb-team-caret' }, svgEl('caret', 'kb-i-sm')),
        h('span', { class: 'kb-team-dot', style: 'background:' + team.color }),
        h('span', { class: 'kb-team-name', text: team.name }),
        h('button', { class: 'kb-iconbtn kb-row-edit', title: 'Edit team', 'aria-label': 'Edit team',
          onclick: function (e) { e.stopPropagation(); startEditTeam(team); } }, svgEl('pen', 'kb-i-sm')),
        h('button', { class: 'kb-iconbtn kb-row-del', title: 'Delete team', 'aria-label': 'Delete team',
          onclick: function (e) { e.stopPropagation(); confirmDeleteTeam(team, e.currentTarget); } }, svgEl('trash', 'kb-i-sm'))
      ]);
      head.addEventListener('click', function () { team.collapsed = !team.collapsed; commit(); });
    }

    // Always-visible Tracks label with a + (not hover-gated).
    var tracksHead = h('div', { class: 'kb-tracks-head' }, [
      h('span', { class: 'kb-tracks-label', text: 'Tracks' }),
      h('button', { class: 'kb-iconbtn', title: 'New track', 'aria-label': 'New track',
        onclick: function (e) { e.stopPropagation(); startNewTrack(team); } }, svgEl('plus', 'kb-i-sm'))
    ]);

    var items = team.tracks.map(function (tr) {
      if (editing && editing.kind === 'track' && editing.mode === 'edit' && editing.trackId === tr.id) return trackEditorRow();
      return h('li', {
        class: 'kb-track' + (tr.id === state.ui.trackId && !state.ui.special ? ' kb-on' : ''),
        onclick: function () { selectTrack(tr.id); }
      }, [
        h('span', { class: 'kb-track-icon' }, svgEl(trackIconName(tr.icon), 'kb-i-sm')),
        h('span', { class: 'kb-track-name', text: tr.name }),
        h('span', { class: 'kb-track-key', text: tr.key }),
        h('button', { class: 'kb-iconbtn kb-row-edit', title: 'Edit track', 'aria-label': 'Edit track',
          onclick: function (e) { e.stopPropagation(); startEditTrack(team, tr); } }, svgEl('pen', 'kb-i-sm')),
        h('button', { class: 'kb-iconbtn kb-row-del', title: 'Delete track', 'aria-label': 'Delete track',
          onclick: function (e) { e.stopPropagation(); confirmDeleteTrack(team, tr, e.currentTarget); } }, svgEl('trash', 'kb-i-sm'))
      ]);
    });
    // New-track editor opens directly under this team's own Tracks heading,
    // above its existing tracks (and never under a different team).
    var tracks = h('ul', { class: 'kb-tracks' });
    if (editing && editing.kind === 'track' && editing.mode === 'new' && editing.teamId === team.id) tracks.appendChild(trackEditorRow());
    items.forEach(function (it) { tracks.appendChild(it); });

    return h('div', { class: 'kb-team' + (team.collapsed ? ' kb-collapsed' : '') }, [head, tracksHead, tracks]);
  }

  // ---- inline sidebar editors (team / track) ----

  function startNewTeam() { editing = { kind: 'team', mode: 'new', name: '', color: TEAM_COLORS[state.teams.length % TEAM_COLORS.length] }; wantFocus = true; render(); }
  function startEditTeam(team) { editing = { kind: 'team', mode: 'edit', teamId: team.id, name: team.name, color: team.color }; wantFocus = true; render(); }
  function startNewTrack(team) { team.collapsed = false; editing = { kind: 'track', mode: 'new', teamId: team.id, name: '', key: '', icon: 'layers', keyEdited: false }; wantFocus = true; render(); }
  function startEditTrack(team, tr) { editing = { kind: 'track', mode: 'edit', teamId: team.id, trackId: tr.id, name: tr.name, key: tr.key, icon: tr.icon, keyEdited: true }; wantFocus = true; render(); }
  function cancelEdit() { editing = null; render(); }

  // Blur handler shared by inline editors: save if focus left the row entirely.
  function inlineBlur(ed, saveFn) {
    return function (e) {
      var row = e.currentTarget.closest('.kb-inline');
      setTimeout(function () {
        if (editing !== ed) return;                            // already saved/cancelled
        if (row && row.contains(document.activeElement)) return; // focus moved within the row
        saveFn();
      }, 120);
    };
  }
  function inlineKeys(saveFn) {
    return function (e) {
      if (e.key === 'Enter') { e.preventDefault(); saveFn(); }
      else if (e.key === 'Escape') { e.preventDefault(); cancelEdit(); }
    };
  }

  function teamEditorRow() {
    var ed = editing;
    var preview = h('span', { class: 'kb-team-dot', style: 'background:' + ed.color });
    var name = h('input', { class: 'kb-inline-name', type: 'text', value: ed.name, maxlength: 40, placeholder: 'Team name', 'data-kbfocus': '1',
      oninput: function (e) { ed.name = e.target.value; }, onkeydown: inlineKeys(saveTeamEdit), onblur: inlineBlur(ed, saveTeamEdit) });
    var dots = h('div', { class: 'kb-inline-dots' }, TEAM_COLORS.map(function (c) {
      var d = h('button', { type: 'button', class: 'kb-cdot' + (c === ed.color ? ' kb-on' : ''), style: 'background:' + c, title: c,
        onmousedown: function (e) { e.preventDefault(); },
        onclick: function () { ed.color = c; preview.style.background = c; dots.querySelectorAll('.kb-cdot').forEach(function (x) { x.classList.remove('kb-on'); }); d.classList.add('kb-on'); } });
      return d;
    }));
    return h('div', { class: 'kb-inline kb-inline-team' }, [h('div', { class: 'kb-inline-top' }, [preview, name]), dots]);
  }

  function trackEditorRow() {
    var ed = editing;
    var iconBtn = h('button', { type: 'button', class: 'kb-inline-icon', title: 'Icon',
      onmousedown: function (e) { e.preventDefault(); },
      onclick: function (e) {
        var anchor = e.currentTarget;
        popover(anchor, TRACK_ICONS.map(function (ic) {
          return { label: ic, icon: svgEl(ic, 'kb-i-sm'), on: ic === ed.icon, onClick: function () { ed.icon = ic; iconBtn.replaceChildren(svgEl(ic, 'kb-i-sm')); name.focus(); } };
        }), { mousedownSafe: true });
      } }, svgEl(ed.icon, 'kb-i-sm'));
    var keyInput = h('input', { class: 'kb-inline-key', type: 'text', value: ed.key, maxlength: 5, placeholder: 'KEY',
      oninput: function (e) { ed.keyEdited = true; ed.key = e.target.value.toUpperCase(); e.target.value = ed.key; },
      onkeydown: inlineKeys(saveTrackEdit), onblur: inlineBlur(ed, saveTrackEdit) });
    var name = h('input', { class: 'kb-inline-name', type: 'text', value: ed.name, maxlength: 40, placeholder: 'Track name', 'data-kbfocus': '1',
      oninput: function (e) { ed.name = e.target.value; if (!ed.keyEdited) { ed.key = escapeKey(e.target.value); keyInput.value = ed.key; } },
      onkeydown: inlineKeys(saveTrackEdit), onblur: inlineBlur(ed, saveTrackEdit) });
    return h('div', { class: 'kb-inline kb-inline-track' }, [iconBtn, name, keyInput]);
  }

  function saveTeamEdit() {
    var ed = editing; if (!ed) return;
    var name = clamp((ed.name || '').trim(), 40);
    if (!name) { cancelEdit(); return; }
    if (ed.mode === 'new') state.teams.unshift({ id: uid('team'), name: name, color: ed.color, collapsed: false, tracks: [] });
    else { var tm = teamById(ed.teamId); if (tm) { tm.name = name; tm.color = ed.color; } }
    editing = null; commit();
  }
  function saveTrackEdit() {
    var ed = editing; if (!ed) return;
    var name = clamp((ed.name || '').trim(), 40);
    if (!name) { cancelEdit(); return; }
    var tm = teamById(ed.teamId); if (!tm) { editing = null; commit(); return; }
    var key = uniqueKey(escapeKey((ed.key || '').trim() || name), ed.mode === 'edit' ? ed.trackId : null);
    if (ed.mode === 'new') {
      var tr = { id: uid('track'), name: name, key: key, icon: trackIconName(ed.icon), nextNum: 1 };
      tm.tracks.unshift(tr);
      state.ui.trackId = tr.id; state.ui.special = null;
    } else {
      var tr2 = findTrack(state, ed.trackId); if (tr2) { tr2.name = name; tr2.key = key; tr2.icon = trackIconName(ed.icon); }
    }
    editing = null; commit();
  }

  function teamById(id) { for (var i = 0; i < state.teams.length; i++) if (state.teams[i].id === id) return state.teams[i]; return null; }
  // A key unique across all tracks; appends a number if it collides.
  function uniqueKey(key, exceptId) {
    var taken = {};
    state.teams.forEach(function (t) { t.tracks.forEach(function (tr) { if (tr.id !== exceptId) taken[tr.key] = true; }); });
    if (!taken[key]) return key;
    var base = key.slice(0, 4), n = 2, cand;
    do { cand = (base + n).slice(0, 5); n++; } while (taken[cand] && n < 1000);
    return cand;
  }

  function confirmDeleteTeam(team, anchorEl) {
    confirmPopover(anchorEl, 'Delete “' + team.name + '” and all its tracks and tasks?', function () {
      var ids = team.tracks.map(function (t) { return t.id; });
      state.tasks = state.tasks.filter(function (t) { return ids.indexOf(t.trackId) < 0; });
      state.teams = state.teams.filter(function (t) { return t.id !== team.id; });
      if (!findTrack(state, state.ui.trackId)) state.ui.trackId = firstTrackId(state);
      pruneSeeded();
      commit();
    });
  }

  // Drop sample-seeded names/labels that no remaining task uses. Only touches
  // entries in seededNames/seededLabels, so a name or label the user added (and
  // the profile) is never removed.
  function pruneSeeded() {
    if (Array.isArray(state.seededNames) && state.seededNames.length) {
      var usedName = {};
      state.tasks.forEach(function (t) { if (t.assignee) usedName[t.assignee] = true; });
      state.seededNames = state.seededNames.filter(function (name) {
        if (name === state.profile || usedName[name]) return true;
        var i = state.assignees.indexOf(name);
        if (i >= 0) state.assignees.splice(i, 1);
        return false;
      });
    }
    if (Array.isArray(state.seededLabels) && state.seededLabels.length) {
      var usedLabel = {};
      state.tasks.forEach(function (t) { (t.labels || []).forEach(function (l) { if (l && l.name) usedLabel[l.name] = true; }); });
      state.seededLabels = state.seededLabels.filter(function (ln) {
        if (usedLabel[ln]) return true;
        state.labels = state.labels.filter(function (l) { return l.name !== ln; });
        return false;
      });
    }
  }
  function confirmDeleteTrack(team, tr, anchorEl) {
    confirmPopover(anchorEl, 'Delete “' + tr.name + '” and all its tasks?', function () {
      state.tasks = state.tasks.filter(function (t) { return t.trackId !== tr.id; });
      team.tracks = team.tracks.filter(function (t) { return t.id !== tr.id; });
      if (state.ui.trackId === tr.id) state.ui.trackId = firstTrackId(state);
      commit();
    });
  }
  function confirmPopover(anchorEl, text, onConfirm) {
    closePop();
    var pop = h('div', { class: 'kb-pop kb-confirm' }, [
      h('div', { class: 'kb-confirm-text', text: text }),
      h('div', { class: 'kb-confirm-actions' }, [
        h('button', { class: 'kb-btn', onclick: function () { closePop(); } }, 'Cancel'),
        h('button', { class: 'kb-btn kb-danger-btn', onclick: function () { closePop(); onConfirm(); } }, 'Delete')
      ])
    ]);
    placePop(pop, anchorEl);
  }

  // ---- main (top bar + view) ----

  function renderMain() {
    return h('div', { class: 'kb-main' }, [renderTopbar(), renderViewHost()]);
  }

  function renderTopbar() {
    var ui = state.ui;
    var tr = currentTrack();

    var title;
    if (ui.special === 'mytasks') title = h('div', { class: 'kb-track-title' }, [svgEl('user'), h('span', { class: 'kb-track-title-name', text: 'My tasks' })]);
    else if (ui.special === 'trash') title = h('div', { class: 'kb-track-title' }, [svgEl('trash'), h('span', { class: 'kb-track-title-name', text: 'Trash' })]);
    else if (tr) title = h('div', { class: 'kb-track-title' }, [
      h('span', { class: 'kb-track-icon' }, svgEl(trackIconName(tr.icon))),
      h('span', { class: 'kb-track-title-name', text: tr.name }),
      h('span', { class: 'kb-track-title-key', text: tr.key })
    ]);
    else title = h('div', { class: 'kb-track-title' }, [h('span', { class: 'kb-track-title-name', text: 'No track' })]);

    var children = [title];

    if (!ui.special) {
      var seg = h('div', { class: 'kb-seg' }, [
        viewBtn('list', 'List', 'viewlist'), viewBtn('board', 'Board', 'viewboard'), viewBtn('graph', 'Graph', 'viewgraph')
      ]);
      children.push(seg);
    }

    children.push(h('div', { class: 'kb-spacer' }));

    if (!ui.special) {
      children.push(h('button', { class: 'kb-menubtn' + (anyFilterActive() ? ' kb-active' : ''), title: 'Filter',
        onclick: function (e) { openFilterMenu(e.currentTarget); } }, [svgEl('filter', 'kb-i-sm'), h('span', { text: 'Filter' }),
        filterCount() ? h('span', { class: 'kb-menu-count', text: String(filterCount()) }) : null]));
      children.push(h('button', { class: 'kb-menubtn', title: 'View options',
        onclick: function (e) { openViewMenu(e.currentTarget); } }, [svgEl('sliders', 'kb-i-sm'), h('span', { text: 'View' })]));
    }

    children.push(h('button', {
      class: 'kb-btn kb-primary kb-newtask', disabled: !tr && !ui.special ? true : null, title: 'New task (C)',
      onclick: function () { newTask(); }
    }, [svgEl('plus', 'kb-i-sm'), h('span', { text: 'New task' }), h('span', { class: 'kb-kbd', text: 'C' })]));

    return h('div', { class: 'kb-topbar' }, children);
  }

  function viewBtn(view, label, icon) {
    return h('button', {
      class: state.ui.view === view ? 'kb-on' : '',
      title: label, onclick: function () { setView(view); }
    }, [svgEl(icon, 'kb-i-sm'), h('span', { text: label })]);
  }

  function renderViewHost() {
    var host = h('div', { class: 'kb-view' });
    var ui = state.ui;

    // Nothing anywhere yet -> onboarding with demo loader.
    if (!state.teams.length && !state.tasks.length) {
      host.appendChild(renderOnboarding());
      return host;
    }

    if (ui.special === 'trash') { host.appendChild(renderTrashView()); return host; }
    if (ui.special === 'mytasks') { renderTasksInto(host, 'mytasks'); return host; }

    if (!currentTrack()) {
      host.appendChild(h('div', { class: 'kb-empty' }, [
        h('p', { class: 'kb-empty-title', text: 'No track selected' }),
        h('p', { class: 'kb-empty-sub', text: 'Create a team and a track in the sidebar to start.' })
      ]));
      return host;
    }

    renderTasksInto(host, 'track');
    return host;
  }

  // Dispatch to the active view. In stage 1 these are placeholders; later
  // stages replace the bodies of renderBoardView / renderListView / renderGraphView.
  function renderTasksInto(host, scope) {
    var view = state.ui.view;
    if (view === 'list' && typeof renderListView === 'function') host.appendChild(renderListView(scope));
    else if (view === 'graph' && typeof renderGraphView === 'function') host.appendChild(renderGraphView(scope));
    else host.appendChild(renderBoardView(scope));
  }

  function renderOnboarding() {
    return h('div', { class: 'kb-empty' }, [
      h('p', { class: 'kb-empty-title', text: 'An empty board' }),
      h('p', { class: 'kb-empty-sub', text: 'Add a team to get started.' }),
      h('div', { class: 'kb-row', style: 'max-width:200px;margin:0 auto' }, [
        h('button', { class: 'kb-btn kb-primary', onclick: function () { startNewTeam(); } }, 'Add a team')
      ])
    ]);
  }

  // ---- task selection (scope + filters + search) ----

  // The set of tasks shown by the board/list/graph views, honouring the current
  // scope, filters (stage 6) and search (stage 6).
  function visibleTasks(scope) {
    var list = scope === 'mytasks'
      ? state.tasks.filter(function (t) { return !t.trashed && t.assignee === state.profile; })
      : trackTasks(state.ui.trackId);
    list = applyFilters(list);
    list = applySearch(list);
    return list;
  }
  // Replaced in stage 6. Identity until then.
  function applyFilters(list) { return typeof filterTasks === 'function' ? filterTasks(list) : list; }
  function applySearch(list) { return typeof searchTasks === 'function' ? searchTasks(list) : list; }

  function sortTasks(list) {
    var sort = state.ui.sort;
    var copy = list.slice();
    if (sort === 'priority') copy.sort(function (a, b) { return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] || a.order - b.order; });
    else if (sort === 'due') copy.sort(function (a, b) { return dueRank(a) - dueRank(b) || a.order - b.order; });
    else if (sort === 'created') copy.sort(function (a, b) { return (b.createdAt < a.createdAt ? -1 : 1); });
    else if (sort === 'title') copy.sort(function (a, b) { return a.title.toLowerCase() < b.title.toLowerCase() ? -1 : 1; });
    else copy.sort(function (a, b) { return a.order - b.order; });     // manual
    return copy;
  }
  function dueRank(t) { return t.due ? Number(t.due.replace(/-/g, '')) : 99999999; }

  // ---- board view ----

  var dragId = null, dragEl = null;

  function renderBoardView(scope) {
    var all = visibleTasks(scope);

    var board = h('div', { class: 'kb-board' });
    STATUSES.forEach(function (st) {
      var items = sortTasks(all.filter(function (t) { return t.status === st.id; }));
      board.appendChild(renderColumn(st, items, scope));
    });

    var label = h('span', { class: 'kb-scrollpos-label', text: '1–' + STATUSES.length + ' / ' + STATUSES.length });
    var pips = h('div', { class: 'kb-seg-pips' }, STATUSES.map(function () { return h('span', { class: 'kb-seg-pip' }); }));
    var pos = h('div', { class: 'kb-scrollpos' }, [label, pips]);
    var wrap = h('div', { class: 'kb-boardwrap' }, [board, pos]);

    board.addEventListener('scroll', function () { updateScrollPos(board, pos); });
    // Compute once laid out.
    requestAnimationFrame(function () { updateScrollPos(board, pos); });
    return wrap;
  }

  function renderColumn(st, items, scope) {
    var head = h('div', { class: 'kb-col-head' }, [
      statusIcon(st.id),
      h('span', { class: 'kb-col-name', text: st.name }),
      h('span', { class: 'kb-col-count', text: String(items.length) }),
      h('span', { class: 'kb-spacer' }),
      scope === 'mytasks' ? null : h('button', { class: 'kb-iconbtn kb-col-add', title: 'New task in ' + st.name, 'aria-label': 'New task in ' + st.name,
        onclick: function () { startCompose(st.id); } }, svgEl('plus', 'kb-i-sm'))
    ]);

    var body = h('div', { class: 'kb-col-body', dataset: { status: st.id } });
    if (scope !== 'mytasks' && composing === st.id) body.appendChild(composeCard(st.id));
    items.forEach(function (t) { body.appendChild(renderCard(t)); });

    // Drop target (also when empty).
    body.addEventListener('dragover', function (e) { onColDragOver(e, body); });
    body.addEventListener('drop', function (e) { onColDrop(e, st.id, body); });

    if (!items.length && composing !== st.id) body.appendChild(h('div', { class: 'kb-col-empty', text: '' }));

    return h('div', { class: 'kb-col' }, [head, body]);
  }

  // Inline task composer at the top of a column. Enter saves and keeps adding;
  // Esc or clicking away closes (saving any non-empty text).
  var suppressComposeBlur = false;
  function composeCard(status) {
    var input = h('textarea', { class: 'kb-compose-input', rows: 1, placeholder: 'Task title…', maxlength: 160, 'data-kbfocus': '1',
      oninput: function (e) { autoGrow(e.target); },
      onkeydown: function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          var v = e.target.value.trim();
          if (!v) return;
          createTask({ title: clamp(v, 160), status: status });
          composing = status; wantFocus = true; suppressComposeBlur = true;
          commit();
        } else if (e.key === 'Escape') {
          e.preventDefault(); composing = null; suppressComposeBlur = true; commit();
        }
      },
      onblur: function (e) {
        if (suppressComposeBlur) { suppressComposeBlur = false; return; }
        var v = e.target.value.trim();
        setTimeout(function () {
          if (composing !== status) return;
          if (v) createTask({ title: clamp(v, 160), status: status });
          composing = null; commit();
        }, 120);
      }
    });
    return h('div', { class: 'kb-compose' }, input);
  }

  function renderCard(task) {
    var f = state.ui.fields;
    var blocked = isBlocked(task);

    // top row
    var top = [];
    if (f.id) top.push(h('span', { class: 'kb-card-id', text: taskCode(task) }));
    if (blocked) top.push(h('span', { class: 'kb-card-lock', title: 'Blocked' }, svgEl('lock', 'kb-i-sm')));
    top.push(h('span', { class: 'kb-card-spacer' }));
    if (f.due && task.due) top.push(renderDue(task));
    if (f.priority) top.push(priorityIcon(task.priority));
    if (f.assignee) top.push(task.assignee ? avatar(task.assignee) : unassignedIcon());

    // bottom row
    var bottom = [];
    if (f.labels && task.labels.length) {
      bottom.push(h('div', { class: 'kb-chips' }, task.labels.map(function (l) {
        return h('span', { class: 'kb-chip', style: 'border-color:' + l.color + '55;color:' + l.color }, [
          h('span', { class: 'kb-chip-dot', style: 'background:' + l.color }), h('span', { text: l.name })
        ]);
      })));
    }
    var meta = [];
    if (f.subtasks && task.subtasks.length) {
      var done = task.subtasks.filter(function (s) { return s.done; }).length;
      meta.push(h('span', { class: 'kb-meta' + (done === task.subtasks.length ? ' kb-meta-done' : '') }, [
        svgEl('check', 'kb-i-sm'), h('span', { text: done + '/' + task.subtasks.length })
      ]));
    }
    // Comment count is always shown, even at 0.
    if (f.comments) {
      meta.push(h('span', { class: 'kb-meta kb-meta-cmt', title: task.comments.length + ' comment' + (task.comments.length === 1 ? '' : 's') },
        [svgEl('comment', 'kb-i-sm'), h('span', { text: String(task.comments.length) })]));
    }
    if (meta.length) bottom.push(h('div', { class: 'kb-card-meta' }, meta));

    var card = h('div', {
      class: 'kb-card' + (blocked ? ' kb-blocked' : '') + (task.id === panelTaskId ? ' kb-selected' : ''), draggable: 'true', dataset: { id: task.id },
      onclick: function () { if (typeof openPanel === 'function') openPanel(task.id); },
      ondragstart: function (e) { onCardDragStart(e, task); },
      ondragend: function () { onCardDragEnd(); }
    }, [
      top.length ? h('div', { class: 'kb-card-top' }, top) : null,
      h('div', { class: 'kb-card-title', text: task.title || 'Untitled' }),
      bottom.length ? h('div', { class: 'kb-card-bottom' }, bottom) : null
    ]);
    return card;
  }

  function renderDue(task) {
    var overdue = isOverdue(task);
    var title = 'Due ' + formatFullDate(task.due);
    if (overdue) {
      var d = daysOverdue(task.due);
      title += ' · ' + d + ' day' + (d === 1 ? '' : 's') + ' overdue';
    }
    return h('span', { class: 'kb-card-due' + (overdue ? ' kb-overdue' : ''), title: title }, [
      svgEl('calendar', 'kb-i-sm'), h('span', { text: dueLabel(task.due) })
    ]);
  }
  function isOverdue(task) { return task.due && !isResolved(task.status) && task.due < todayStr(); }

  var MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WD_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function dueLabel(due) {
    // "Today" / "Tomorrow" where they apply, otherwise "26 Dec".
    var t = todayStr();
    if (due === t) return 'Today';
    var dd = dateFromStr(due), td = dateFromStr(t);
    var days = Math.round((dd - td) / 86400000);
    if (days === 1) return 'Tomorrow';
    return dd.getDate() + ' ' + MON_SHORT[dd.getMonth()];
  }
  function formatFullDate(due) {
    var dd = dateFromStr(due);
    return WD_LONG[dd.getDay()] + ', ' + dd.getDate() + ' ' + MON_LONG[dd.getMonth()] + ' ' + dd.getFullYear();
  }
  function daysOverdue(due) { return Math.round((dateFromStr(todayStr()) - dateFromStr(due)) / 86400000); }
  function dateFromStr(s) { var p = s.split('-'); return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])); }

  function avatar(name) {
    var span = h('span', { class: 'kb-av', title: name, text: initial(name) });
    span.style.background = avatarColor(name);
    return span;
  }
  function unassignedIcon() {
    return h('span', { class: 'kb-av kb-av-empty', title: 'Unassigned' }, svgEl('user', 'kb-i-sm'));
  }
  function avatarColor(name) {
    // Give each assignee a distinct colour by its position in the list, so names
    // differ until the palette runs out. Fall back to a stable hash otherwise.
    var i = state.assignees.indexOf(name);
    if (i >= 0) return AVATAR_COLORS[i % AVATAR_COLORS.length];
    var hash = 0;
    for (var j = 0; j < name.length; j++) hash = (hash * 31 + name.charCodeAt(j)) & 0xffffff;
    return AVATAR_COLORS[hash % AVATAR_COLORS.length];
  }

  // ---- drag & drop ----

  function onCardDragStart(e, task) {
    dragId = task.id;
    dragEl = e.currentTarget;
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', task.id); } catch (_) {}
    var el = dragEl;
    setTimeout(function () { if (el) el.classList.add('kb-dragging'); }, 0);
  }
  function onCardDragEnd() {
    if (dragEl) dragEl.classList.remove('kb-dragging');
    dragId = null; dragEl = null;
  }
  function onColDragOver(e, body) {
    if (!dragId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    var after = getDragAfter(body, e.clientY);
    if (!dragEl) return;
    var empty = body.querySelector('.kb-col-empty');
    if (empty) empty.remove();
    if (after == null) body.appendChild(dragEl);
    else body.insertBefore(dragEl, after);
  }
  function getDragAfter(container, y) {
    var els = [].slice.call(container.querySelectorAll('.kb-card:not(.kb-dragging)'));
    var closest = { offset: -Infinity, el: null };
    els.forEach(function (child) {
      var box = child.getBoundingClientRect();
      var offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) closest = { offset: offset, el: child };
    });
    return closest.el;
  }
  function onColDrop(e, status, body) {
    if (!dragId) return;
    e.preventDefault();
    var moved = taskById(dragId);
    if (!moved) return;
    // Persist the status and the new manual order of this column by DOM order.
    var cards = [].slice.call(body.querySelectorAll('.kb-card'));
    cards.forEach(function (card, i) {
      var t = taskById(card.dataset.id);
      if (t) { t.status = status; t.order = i + 1; }
    });
    touch(moved);
    commit();
  }

  function updateScrollPos(board, pos) {
    var cols = board.children, n = cols.length;
    if (!n) return;
    var left = board.scrollLeft, right = left + board.clientWidth;
    var first = 0, last = 0;
    for (var i = 0; i < n; i++) {
      var c = cols[i];
      var cl = c.offsetLeft, cr = cl + c.offsetWidth;
      if (cr > left + 24 && cl < right - 24) { if (!first) first = i + 1; last = i + 1; }
    }
    if (!first) { first = 1; last = n; }
    var label = pos.querySelector('.kb-scrollpos-label');
    if (label) label.textContent = first + '–' + last + ' / ' + n;
    var pips = pos.querySelectorAll('.kb-seg-pip');
    for (var k = 0; k < pips.length; k++) pips[k].classList.toggle('kb-on', (k + 1) >= first && (k + 1) <= last);
  }

  function renderTrashView() {
    var trashed = state.tasks.filter(function (t) { return t.trashed; });
    if (!trashed.length) {
      return h('div', { class: 'kb-empty' }, [
        h('p', { class: 'kb-empty-title', text: 'Trash is empty' }),
        h('p', { class: 'kb-empty-sub', text: 'Tasks you delete land here. You can restore them or delete them forever.' })
      ]);
    }
    var rows = trashed.map(function (t) {
      return h('div', { class: 'kb-trash-row' }, [
        statusIcon(t.status),
        h('span', { class: 'kb-dep-code', text: taskCode(t) }),
        h('span', { class: 'kb-dep-title', text: t.title || 'Untitled' }),
        h('span', { class: 'kb-spacer' }),
        h('button', { class: 'kb-btn', onclick: function () { restoreTask(t); } }, 'Restore'),
        h('button', { class: 'kb-btn', style: 'color:var(--kb-danger)', onclick: function () { deleteForever(t); } }, 'Delete forever')
      ]);
    });
    return h('div', { class: 'kb-trash' }, [
      h('div', { class: 'kb-trash-head', text: trashed.length + ' task' + (trashed.length === 1 ? '' : 's') + ' in trash' }),
      h('div', { class: 'kb-trash-list' }, rows)
    ]);
  }

  // ------------------------------------------------------------------ graph view

  var SVGNS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, children) {
    var n = document.createElementNS(SVGNS, tag);
    if (attrs) for (var k in attrs) {
      if (!attrs.hasOwnProperty(k)) continue;
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'text') n.textContent = v;
      else if (k.indexOf('on') === 0 && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    append(n, children);
    return n;
  }

  function graphStatusColor(status) {
    return {
      backlog: 'var(--kb-ink-faint)', todo: 'var(--kb-ink-soft)', inprogress: 'var(--kb-prog)',
      inreview: 'var(--kb-info)', done: 'var(--kb-ok)', cancelled: 'var(--kb-ink-faint)'
    }[status] || 'var(--kb-ink-soft)';
  }

  function renderGraphView(scope) {
    var visible = visibleTasks(scope);
    var inScope = {};
    visible.forEach(function (t) { inScope[t.id] = t; });

    // Edges blocker -> blocked, both endpoints in scope.
    var edges = [];
    visible.forEach(function (t) {
      t.blockedBy.forEach(function (bid) { if (inScope[bid]) edges.push({ from: bid, to: t.id }); });
    });

    if (!edges.length) {
      return h('div', { class: 'kb-empty' }, [
        h('p', { class: 'kb-empty-title', text: 'No dependencies' }),
        h('p', { class: 'kb-empty-sub', text: 'Link tasks with "Blocked by" in the task panel. The graph charts blockers at the top and the tasks they block below.' })
      ]);
    }

    var nodeSet = {};
    edges.forEach(function (e) { nodeSet[e.from] = true; nodeSet[e.to] = true; });

    var parents = {}, undirected = {};
    Object.keys(nodeSet).forEach(function (id) { parents[id] = []; undirected[id] = []; });
    edges.forEach(function (e) {
      parents[e.to].push(e.from);
      undirected[e.from].push(e.to); undirected[e.to].push(e.from);
    });

    // Longest-path layering: a blocker always sits in a shallower layer than
    // what it blocks (the graph is acyclic by construction).
    var depth = {};
    function depthOf(id) {
      if (depth[id] != null) return depth[id];
      depth[id] = 0;
      var d = 0;
      parents[id].forEach(function (p) { d = Math.max(d, depthOf(p) + 1); });
      depth[id] = d;
      return d;
    }
    Object.keys(nodeSet).forEach(depthOf);

    // Weakly-connected components so separate chains lay out independently.
    var comp = {}, comps = [];
    Object.keys(nodeSet).forEach(function (id) {
      if (comp[id] != null) return;
      var ci = comps.length, q = [id], members = [];
      comp[id] = ci;
      while (q.length) {
        var x = q.shift(); members.push(x);
        undirected[x].forEach(function (y) { if (comp[y] == null) { comp[y] = ci; q.push(y); } });
      }
      comps.push(members);
    });

    var NODE_W = 200, NODE_H = 70, COL_GAP = 26, ROW_PITCH = 110, PAD = 16;
    var PITCH = NODE_W + COL_GAP;
    var flow = h('div', { class: 'kb-graph-flow' });

    comps.forEach(function (members, ci) {
      var layers = {};
      members.forEach(function (id) { (layers[depth[id]] = layers[depth[id]] || []).push(id); });
      var layerKeys = Object.keys(layers).map(Number).sort(function (a, b) { return a - b; });

      // Horizontal placement: each node centres under the average of its
      // blockers; siblings spread side by side, the whole layer kept centred.
      var localX = {};
      layerKeys.forEach(function (dk) {
        var ids = layers[dk].slice().sort(function (a, b) { return inScope[a].num - inScope[b].num; });
        var want = ids.map(function (id) {
          var ps = parents[id].filter(function (p) { return comp[p] === ci && depth[p] < dk && localX[p] != null; });
          if (!ps.length) return null;
          return ps.reduce(function (s2, p) { return s2 + localX[p]; }, 0) / ps.length;
        });
        var order = ids.map(function (id, i) { return { id: id, d: want[i], i: i }; }).sort(function (a, b) {
          var da = a.d == null ? a.i * PITCH : a.d, db = b.d == null ? b.i * PITCH : b.d;
          return da - db || a.i - b.i;
        });
        var packed = [];
        order.forEach(function (o, k) {
          var base = o.d == null ? (k ? packed[k - 1] + PITCH : 0) : o.d;
          packed.push(k ? Math.max(base, packed[k - 1] + PITCH) : base);
        });
        var placed = [];
        order.forEach(function (o, k) { if (o.d != null) placed.push(o.d - packed[k]); });
        if (placed.length) {
          var shift = placed.reduce(function (s2, v) { return s2 + v; }, 0) / placed.length;
          packed = packed.map(function (x) { return x + shift; });
        }
        order.forEach(function (o, k) { localX[o.id] = packed[k]; });
      });

      var minX = Infinity, maxX = -Infinity;
      members.forEach(function (id) { minX = Math.min(minX, localX[id]); maxX = Math.max(maxX, localX[id] + NODE_W); });
      var maxDepth = layerKeys[layerKeys.length - 1];
      var compW = (maxX - minX) + PAD * 2;
      var compH = maxDepth * ROW_PITCH + NODE_H + PAD * 2;

      var pos = {};
      members.forEach(function (id) { pos[id] = { x: PAD + (localX[id] - minX), y: PAD + depth[id] * ROW_PITCH }; });

      var svg = s('svg', { class: 'kb-graph-svg', width: compW, height: compH, viewBox: '0 0 ' + compW + ' ' + compH });
      svg.appendChild(s('defs', {}, s('marker', {
        id: 'kb-arrow-' + ci, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto'
      }, s('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'var(--kb-ink-faint)' }))));

      // Edges flow downward: blocker bottom -> blocked top.
      edges.forEach(function (e) {
        if (comp[e.from] !== ci) return;
        var a = pos[e.from], b = pos[e.to];
        if (!a || !b) return;
        var x1 = a.x + NODE_W / 2, y1 = a.y + NODE_H, x2 = b.x + NODE_W / 2, y2 = b.y;
        var span = depth[e.to] - depth[e.from];
        var my1 = y1 + (y2 - y1) * 0.45, my2 = y2 - (y2 - y1) * 0.45;
        var bow = span > 1 ? (x2 >= x1 ? 1 : -1) * (NODE_W * 0.55) : 0;
        var open = !isResolved(inScope[e.from].status);
        svg.appendChild(s('path', {
          d: 'M' + x1 + ',' + y1 + ' C' + (x1 + bow) + ',' + my1 + ' ' + (x2 + bow) + ',' + my2 + ' ' + x2 + ',' + y2,
          fill: 'none', stroke: 'var(--kb-rule)', 'stroke-width': open ? 1.8 : 1.2,
          'stroke-dasharray': open ? '' : '4 3', 'marker-end': 'url(#kb-arrow-' + ci + ')'
        }));
      });

      members.forEach(function (id) {
        var t = inScope[id], p = pos[id], color = graphStatusColor(t.status);
        var g = s('g', { class: 'kb-gnode', transform: 'translate(' + p.x + ',' + p.y + ')', onclick: function () { openPanel(t.id); } });
        g.appendChild(s('title', { text: taskCode(t) + '  ' + (t.title || 'Untitled') }));
        g.appendChild(s('rect', { class: 'kb-gnbox', x: 0, y: 0, width: NODE_W, height: NODE_H, rx: 8, fill: 'var(--kb-bg-card)', stroke: 'var(--kb-rule)' }));
        var fo = s('foreignObject', { x: 0, y: 0, width: NODE_W, height: NODE_H });
        var codeRow = h('div', { class: 'kb-gcard-code' }, [h('span', { text: taskCode(t) })]);
        if (isBlocked(t)) codeRow.appendChild(svgEl('lock', 'kb-i-sm'));
        var card = h('div', { class: 'kb-gcard', style: 'border-left:3px solid ' + color }, [
          codeRow,
          h('div', { class: 'kb-gcard-title', title: t.title || 'Untitled', text: t.title || 'Untitled' })
        ]);
        fo.appendChild(card);
        g.appendChild(fo);
        svg.appendChild(g);
      });

      flow.appendChild(svg);
    });

    return h('div', { class: 'kb-graph' }, [
      h('div', { class: 'kb-graph-legend' }, [h('span', { text: 'Blockers at the top, blocked tasks below' })]),
      h('div', { class: 'kb-graph-scroll' }, flow)
    ]);
  }

  function truncate(str, n) { str = String(str); return str.length > n ? str.slice(0, n - 1) + '…' : str; }

  // ------------------------------------------------------------------ list view

  function renderListView(scope) {
    var all = visibleTasks(scope);
    var wrap = h('div', { class: 'kb-list' });
    var any = false;
    STATUSES.forEach(function (st) {
      var items = sortTasks(all.filter(function (t) { return t.status === st.id; }));
      if (!items.length) return;
      any = true;
      wrap.appendChild(h('div', { class: 'kb-list-group' }, [
        h('div', { class: 'kb-list-ghead' }, [
          statusIcon(st.id),
          h('span', { class: 'kb-list-gname', text: st.name }),
          h('span', { class: 'kb-list-gcount', text: String(items.length) })
        ]),
        h('div', { class: 'kb-list-rows' }, items.map(renderListRow))
      ]));
    });
    if (!any) {
      wrap.appendChild(h('div', { class: 'kb-empty' }, [
        h('p', { class: 'kb-empty-title', text: 'Nothing here' }),
        h('p', { class: 'kb-empty-sub', text: 'No tasks match. Create one, or clear filters and search.' })
      ]));
    }
    return wrap;
  }

  function renderListRow(task) {
    var f = state.ui.fields;
    var blocked = isBlocked(task);
    var left = [];
    if (f.priority) left.push(priorityIcon(task.priority));
    if (f.id) left.push(h('span', { class: 'kb-lr-id', text: taskCode(task) }));
    if (blocked) left.push(h('span', { class: 'kb-card-lock', title: 'Blocked' }, svgEl('lock', 'kb-i-sm')));

    var right = [];
    if (f.labels && task.labels.length) {
      right.push(h('div', { class: 'kb-chips' }, task.labels.slice(0, 3).map(function (l) {
        return h('span', { class: 'kb-chip', style: 'border-color:' + l.color + '55;color:' + l.color },
          [h('span', { class: 'kb-chip-dot', style: 'background:' + l.color }), h('span', { text: l.name })]);
      })));
    }
    if (f.subtasks && task.subtasks.length) {
      var done = task.subtasks.filter(function (s) { return s.done; }).length;
      right.push(h('span', { class: 'kb-meta' + (done === task.subtasks.length ? ' kb-meta-done' : '') }, [svgEl('check', 'kb-i-sm'), h('span', { text: done + '/' + task.subtasks.length })]));
    }
    if (f.comments && task.comments.length) right.push(h('span', { class: 'kb-meta' }, [svgEl('comment', 'kb-i-sm'), h('span', { text: String(task.comments.length) })]));
    if (f.due && task.due) right.push(renderDue(task));
    if (f.assignee && task.assignee) right.push(avatar(task.assignee));

    return h('div', { class: 'kb-lr', onclick: function () { openPanel(task.id); } }, [
      h('div', { class: 'kb-lr-left' }, left),
      h('div', { class: 'kb-lr-title', text: task.title || 'Untitled' }),
      h('div', { class: 'kb-lr-right' }, right)
    ]);
  }

  // ------------------------------------------------------------------ task panel

  var panelScroll = 0;
  var pendingFocus = null;   // data-refocus value to restore after a re-render

  function openPanel(id) { panelTaskId = id; panelScroll = 0; render(); }
  function closePanel() { panelTaskId = null; render(); }

  function renderPanel(task) {
    // A flex sibling of the board (no dimming backdrop), so the board stays
    // visible and usable beside it.
    var panel = h('div', { class: 'kb-panel' });
    var body = h('div', { class: 'kb-panel-body' });

    // header
    var header = h('div', { class: 'kb-panel-head' }, [
      h('span', { class: 'kb-panel-code', text: taskCode(task) }),
      h('span', { class: 'kb-spacer' }),
      h('button', { class: 'kb-iconbtn', title: 'Move to trash', 'aria-label': 'Move to trash',
        onclick: function () { deleteToTrash(task); } }, svgEl('trash', 'kb-i-sm')),
      h('button', { class: 'kb-iconbtn', title: 'Close (Esc)', 'aria-label': 'Close',
        onclick: function () { closePanel(); } }, svgEl('x', 'kb-i-sm'))
    ]);

    // title
    var title = h('textarea', { class: 'kb-panel-title', rows: 1, 'aria-label': 'Title', maxlength: 160,
      'data-refocus': 'title',
      oninput: function (e) { task.title = clamp(e.target.value, 160); autoGrow(e.target); persist(); },
      onblur: function () { commit(); } });
    title.value = task.title;

    // description
    var desc = h('textarea', { class: 'kb-panel-desc', placeholder: 'Add a description…', 'aria-label': 'Description',
      'data-refocus': 'desc',
      oninput: function (e) { task.description = e.target.value; persist(); },
      onblur: function () { commit(); } });
    desc.value = task.description;

    // properties
    var props = h('div', { class: 'kb-props' }, [
      propRow('Status', statusControl(task)),
      propRow('Priority', priorityControl(task)),
      propRow('Assignee', assigneeControl(task)),
      propRow('Due', dueControl(task)),
      propRow('Labels', labelControl(task))
    ]);

    body.appendChild(header);
    body.appendChild(title);
    body.appendChild(desc);
    body.appendChild(props);
    body.appendChild(blockedSection(task));
    body.appendChild(subtaskSection(task));
    body.appendChild(commentSection(task));

    panel.appendChild(body);
    // restore scroll + focus after this element is in the DOM
    requestAnimationFrame(function () {
      body.scrollTop = panelScroll;
      body.addEventListener('scroll', function () { panelScroll = body.scrollTop; });
      autoGrow(title);
      if (pendingFocus) {
        var el = panel.querySelector('[data-refocus="' + pendingFocus + '"]');
        if (el) { el.focus(); if (el.setSelectionRange) try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {} }
        pendingFocus = null;
      }
    });
    return panel;
  }

  function autoGrow(ta) { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 2) + 'px'; }
  function propRow(label, control) {
    return h('div', { class: 'kb-prop' }, [h('div', { class: 'kb-prop-label', text: label }), h('div', { class: 'kb-prop-val' }, control)]);
  }

  // ---- property controls ----

  function statusControl(task) {
    var st = STATUSES.filter(function (s) { return s.id === task.status; })[0] || STATUSES[0];
    return h('button', { class: 'kb-propbtn', onclick: function (e) {
      popover(e.currentTarget, STATUSES.map(function (s) {
        return { label: s.name, icon: statusIcon(s.id), on: s.id === task.status, onClick: function () { setStatus(task, s.id); } };
      }));
    } }, [statusIcon(st.id), h('span', { text: st.name })]);
  }
  function priorityControl(task) {
    var p = PRIORITIES.filter(function (x) { return x.id === task.priority; })[0];
    return h('button', { class: 'kb-propbtn', onclick: function (e) {
      popover(e.currentTarget, PRIORITIES.map(function (pr) {
        return { label: pr.name, icon: priorityIcon(pr.id), on: pr.id === task.priority, onClick: function () { task.priority = pr.id; touch(task); commit(); } };
      }));
    } }, [priorityIcon(task.priority), h('span', { text: p ? p.name : 'No priority' })]);
  }
  function assigneeControl(task) {
    return h('button', { class: 'kb-propbtn', onclick: function (e) {
      var items = [{ section: 'Assignee' }];
      items.push({ label: 'Unassigned', icon: unassignedIcon(), on: !task.assignee, onClick: function () { task.assignee = null; touch(task); commit(); } });
      state.assignees.forEach(function (a) {
        items.push({ label: a, icon: avatar(a), on: task.assignee === a, onClick: function () { task.assignee = a; touch(task); commit(); } });
      });
      items.push({ divider: true });
      items.push({ label: 'Add person…', icon: svgEl('plus', 'kb-i-sm'), onClick: function () { addAssignee(task); } });
      popover(e.currentTarget, items);
    } }, task.assignee ? [avatar(task.assignee), h('span', { text: task.assignee })] : [unassignedIcon(), h('span', { class: 'kb-muted', text: 'Unassigned' })]);
  }
  function dueControl(task) {
    var input = h('input', { type: 'date', class: 'kb-dateinput', value: task.due || '',
      onchange: function (e) { task.due = e.target.value || null; touch(task); commit(); } });
    var row = [input];
    if (task.due) row.push(h('button', { class: 'kb-iconbtn', title: 'Clear due date', onclick: function () { task.due = null; touch(task); commit(); } }, svgEl('x', 'kb-i-sm')));
    return h('div', { class: 'kb-due-edit' }, row);
  }
  function labelControl(task) {
    var chips = task.labels.map(function (l) {
      return h('span', { class: 'kb-chip', style: 'border-color:' + l.color + '55;color:' + l.color }, [
        h('span', { class: 'kb-chip-dot', style: 'background:' + l.color }), h('span', { text: l.name }),
        h('button', { class: 'kb-chip-x', title: 'Remove', onclick: function () { removeLabel(task, l.name); } }, '×')
      ]);
    });
    chips.push(h('button', { class: 'kb-addlabel', onclick: function (e) {
      var items = [{ section: 'Labels' }];
      state.labels.forEach(function (l) {
        var on = task.labels.some(function (x) { return x.name === l.name; });
        items.push({ label: l.name, icon: h('span', { class: 'kb-chip-dot', style: 'background:' + l.color }), on: on, keepOpen: true,
          onClick: function () { toggleLabel(task, l); } });
      });
      items.push({ divider: true });
      items.push({ label: 'New label…', icon: svgEl('plus', 'kb-i-sm'), onClick: function () { newLabel(task); } });
      popover(e.currentTarget, items);
    } }, '+ Label'));
    return h('div', { class: 'kb-chips kb-label-edit' }, chips);
  }

  // ---- blocked by ----

  function blockedSection(task) {
    var blocked = isBlocked(task);
    var head = h('div', { class: 'kb-sec-title' }, [
      h('span', { text: 'Blocked by' }),
      blocked ? h('span', { class: 'kb-lock-flag' }, [svgEl('lock', 'kb-i-sm'), h('span', { text: 'blocked' })]) : null,
      h('span', { class: 'kb-spacer' }),
      h('button', { class: 'kb-iconbtn', title: 'Add blocker', onclick: function (e) { addBlockerMenu(task, e.currentTarget); } }, svgEl('plus', 'kb-i-sm'))
    ]);
    var rows = task.blockedBy.map(function (bid) {
      var b = taskById(bid);
      if (!b) return null;
      return h('div', { class: 'kb-dep-row', onclick: function () { openPanel(b.id); } }, [
        statusIcon(b.status),
        h('span', { class: 'kb-dep-code', text: taskCode(b) }),
        h('span', { class: 'kb-dep-title', text: b.title || 'Untitled' }),
        h('button', { class: 'kb-iconbtn', title: 'Remove', onclick: function (e) { e.stopPropagation(); removeBlocker(task, bid); } }, svgEl('x', 'kb-i-sm'))
      ]);
    }).filter(Boolean);
    if (!rows.length) rows = [h('div', { class: 'kb-sec-empty', text: 'Not blocked by anything.' })];
    return h('div', { class: 'kb-sec' }, [head, h('div', {}, rows)]);
  }

  function addBlockerMenu(task, anchorEl) {
    var cands = state.tasks.filter(function (t) {
      return !t.trashed && t.id !== task.id &&
        task.blockedBy.indexOf(t.id) < 0 &&
        !wouldCycle(task.id, t.id);
    });
    if (!cands.length) { popover(anchorEl, [{ section: 'No eligible tasks' }]); return; }
    cands = cands.slice(0, 50);
    popover(anchorEl, [{ section: 'Add blocker' }].concat(cands.map(function (t) {
      return { label: taskCode(t) + '  ' + (t.title || 'Untitled'), icon: statusIcon(t.status),
        onClick: function () { task.blockedBy.push(t.id); touch(task); commit(); } };
    })));
  }
  function removeBlocker(task, bid) {
    task.blockedBy = task.blockedBy.filter(function (x) { return x !== bid; });
    touch(task); commit();
  }

  // ---- subtasks ----

  function subtaskSection(task) {
    var done = task.subtasks.filter(function (s) { return s.done; }).length;
    var head = h('div', { class: 'kb-sec-title' }, [
      h('span', { text: 'Subtasks' }),
      task.subtasks.length ? h('span', { class: 'kb-sec-count', text: done + '/' + task.subtasks.length }) : null
    ]);
    var bar = task.subtasks.length ? h('div', { class: 'kb-progress' }, h('div', { class: 'kb-progress-fill', style: 'width:' + Math.round(done / task.subtasks.length * 100) + '%' })) : null;

    var rows = task.subtasks.map(function (s) {
      var cb = h('input', { type: 'checkbox', onchange: function () { s.done = !s.done; touch(task); commit(); } });
      if (s.done) cb.checked = true;
      var ti = h('input', { type: 'text', class: 'kb-sub-title' + (s.done ? ' kb-sub-done' : ''), value: s.title, maxlength: 160,
        oninput: function (e) { s.title = clamp(e.target.value, 160); persist(); },
        onblur: function () { commit(); },
        onkeydown: function (e) { if (e.key === 'Enter') e.target.blur(); } });
      return h('div', { class: 'kb-sub-row' }, [cb, ti,
        h('button', { class: 'kb-iconbtn', title: 'Remove subtask', onclick: function () { task.subtasks = task.subtasks.filter(function (x) { return x.id !== s.id; }); touch(task); commit(); } }, svgEl('x', 'kb-i-sm'))]);
    });

    var add = h('input', { type: 'text', class: 'kb-sub-add', placeholder: '+ Add subtask', maxlength: 160, 'data-refocus': 'subadd',
      onkeydown: function (e) {
        if (e.key === 'Enter' && e.target.value.trim()) {
          task.subtasks.push({ id: uid('sub'), title: clamp(e.target.value.trim(), 160), done: false });
          touch(task); pendingFocus = 'subadd'; commit();
        }
      } });

    return h('div', { class: 'kb-sec' }, [head, bar, h('div', {}, rows), add]);
  }

  // ---- comments ----

  function commentSection(task) {
    var head = h('div', { class: 'kb-sec-title' }, [
      h('span', { text: 'Comments' }),
      task.comments.length ? h('span', { class: 'kb-sec-count', text: String(task.comments.length) }) : null
    ]);
    var rows = task.comments.map(function (c) {
      return h('div', { class: 'kb-cmt' }, [
        avatar(c.author),
        h('div', { class: 'kb-cmt-main' }, [
          h('div', { class: 'kb-cmt-meta' }, [h('span', { class: 'kb-cmt-author', text: c.author }), h('span', { class: 'kb-cmt-time', text: relTime(c.at) })]),
          h('div', { class: 'kb-cmt-text', text: c.text })
        ]),
        h('button', { class: 'kb-iconbtn kb-cmt-x', title: 'Delete comment', onclick: function () { task.comments = task.comments.filter(function (x) { return x.id !== c.id; }); touch(task); commit(); } }, svgEl('x', 'kb-i-sm'))
      ]);
    });
    var input = h('textarea', { class: 'kb-cmt-input', placeholder: 'Write a comment…', 'data-refocus': 'cmt' });
    var addBtn = h('button', { class: 'kb-btn', onclick: function () {
      var v = input.value.trim();
      if (!v) return;
      task.comments.push({ id: uid('cmt'), author: state.profile, text: v, at: new Date().toISOString() });
      touch(task); pendingFocus = 'cmt'; commit();
    } }, 'Comment');
    var compose = h('div', { class: 'kb-cmt-compose' }, [avatar(state.profile), h('div', { class: 'kb-cmt-compose-main' }, [input, h('div', { class: 'kb-cmt-actions' }, addBtn)])]);
    return h('div', { class: 'kb-sec' }, [head, h('div', {}, rows), compose]);
  }

  // ---- panel mutations ----

  function setStatus(task, status) {
    if (task.status === status) return;
    task.status = status;
    task.order = nextOrder(task.trackId, status);
    touch(task); commit();
  }
  function toggleLabel(task, label) {
    var has = task.labels.some(function (x) { return x.name === label.name; });
    if (has) task.labels = task.labels.filter(function (x) { return x.name !== label.name; });
    else task.labels.push({ name: label.name, color: label.color });
    touch(task); commit();
  }
  function removeLabel(task, name) {
    task.labels = task.labels.filter(function (x) { return x.name !== name; });
    touch(task); commit();
  }
  function newLabel(task) {
    openModal({
      title: 'New label',
      fields: [
        { name: 'name', label: 'Label name', type: 'text', value: '', required: true, autofocus: true, maxlength: 30 },
        { name: 'color', label: 'Colour', type: 'color', value: LABEL_COLORS[state.labels.length % LABEL_COLORS.length], options: LABEL_COLORS }
      ],
      submit: 'Add label'
    }, function (vals) {
      var name = clamp(vals.name.trim(), 30);
      if (!name) return;
      if (!state.labels.some(function (l) { return l.name === name; })) state.labels.push({ name: name, color: vals.color });
      if (task && !task.labels.some(function (l) { return l.name === name; })) task.labels.push({ name: name, color: vals.color });
      if (task) touch(task);
      commit();
    });
  }
  function addAssignee(task) {
    openModal({
      title: 'Add person',
      fields: [{ name: 'name', label: 'Name', type: 'text', value: '', required: true, autofocus: true, maxlength: 40 }],
      submit: 'Add'
    }, function (vals) {
      var name = clamp(vals.name.trim(), 40);
      if (!name) return;
      if (state.assignees.indexOf(name) < 0) state.assignees.push(name);
      if (task) { task.assignee = name; touch(task); }
      commit();
    });
  }

  function deleteToTrash(task) {
    task.trashed = true;
    touch(task);
    panelTaskId = null;
    commit();
  }
  function restoreTask(task) { task.trashed = false; touch(task); commit(); }
  function deleteForever(task) {
    if (!confirm('Delete ' + taskCode(task) + ' forever? This cannot be undone.')) return;
    // Remove it, and drop it from any blockedBy lists.
    state.tasks = state.tasks.filter(function (t) { return t.id !== task.id; });
    state.tasks.forEach(function (t) { t.blockedBy = t.blockedBy.filter(function (b) { return b !== task.id; }); });
    commit();
  }

  function relTime(iso) {
    var then = Date.parse(iso);
    if (isNaN(then)) return '';
    var s = Math.max(0, Math.floor((Date.now() - then) / 1000));
    if (s < 60) return 'just now';
    var m = Math.floor(s / 60); if (m < 60) return m + 'm ago';
    var hr = Math.floor(m / 60); if (hr < 24) return hr + 'h ago';
    var d = Math.floor(hr / 24); if (d < 7) return d + 'd ago';
    var dt = new Date(then);
    var mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return mo[dt.getMonth()] + ' ' + dt.getDate();
  }

  // ------------------------------------------------------------------ actions

  function setView(view) { state.ui.view = view; state.ui.special = null; commit(); }
  function setSpecial(kind) {
    state.ui.special = state.ui.special === kind ? null : kind;
    commit();
  }
  function selectTrack(id) {
    state.ui.trackId = id;
    state.ui.special = null;
    commit();
  }

  function onSearchInput(v) {
    state.ui.query = v;
    persist();
    keepSearchFocus = true;
    render();
  }

  // New task -> inline composer in a column (default: To do). If there's no track
  // yet, fall back to creating a team/track inline first.
  function newTask(status) {
    var tr = currentTrack();
    if (!tr) {
      if (!state.teams.length) { startNewTeam(); return; }
      startNewTrack(state.teams[0]);
      return;
    }
    startCompose(status || 'todo');
  }
  function startCompose(status) {
    state.ui.special = null;
    state.ui.view = 'board';
    composing = status;
    wantFocus = true;
    render();
    // bring the target column into view
    requestAnimationFrame(function () {
      var body = root.querySelector('.kb-col-body[data-status="' + status + '"]');
      if (body) { var col = body.closest('.kb-col'); if (col && col.scrollIntoView) col.scrollIntoView({ inline: 'nearest', block: 'nearest' }); }
    });
  }

  // placeholders filled by later stages
  function anyFilterActive() { return typeof filtersActive === 'function' ? filtersActive() : false; }
  function filterCount() {
    var fl = state.ui.filters, n = 0;
    ['assignee', 'priority', 'label', 'due', 'blocked'].forEach(function (k) { if (fl[k]) n++; });
    return n;
  }
  function openFilterMenu(anchor) { if (typeof filterMenu === 'function') filterMenu(anchor); }
  function openViewMenu(anchor) { if (typeof viewMenu === 'function') viewMenu(anchor); }

  // ------------------------------------------------------------------ filters & search

  function filtersActive() {
    var fl = state.ui.filters;
    return !!(fl.assignee || fl.priority || fl.label || fl.due || fl.blocked);
  }

  function filterTasks(list) {
    var fl = state.ui.filters;
    if (!filtersActive()) return list;
    return list.filter(function (t) {
      if (fl.assignee) {
        if (fl.assignee === '__none__') { if (t.assignee) return false; }
        else if (t.assignee !== fl.assignee) return false;
      }
      if (fl.priority && t.priority !== fl.priority) return false;
      if (fl.label && !t.labels.some(function (l) { return l.name === fl.label; })) return false;
      if (fl.blocked === 'blocked' && !isBlocked(t)) return false;
      if (fl.blocked === 'unblocked' && isBlocked(t)) return false;
      if (fl.due === 'none' && t.due) return false;
      if (fl.due === 'overdue' && !isOverdue(t)) return false;
      if (fl.due === 'today' && t.due !== todayStr()) return false;
      if (fl.due === 'week' && !dueWithinDays(t, 7)) return false;
      return true;
    });
  }
  function dueWithinDays(t, n) {
    if (!t.due) return false;
    var today = dateFromStr(todayStr()), due = dateFromStr(t.due);
    var days = Math.round((due - today) / 86400000);
    return days >= 0 && days <= n;
  }

  function searchTasks(list) {
    var q = (state.ui.query || '').trim().toLowerCase();
    if (!q) return list;
    return list.filter(function (t) {
      return (t.title || '').toLowerCase().indexOf(q) >= 0 ||
        (t.description || '').toLowerCase().indexOf(q) >= 0 ||
        taskCode(t).toLowerCase().indexOf(q) >= 0 ||
        (t.assignee || '').toLowerCase().indexOf(q) >= 0 ||
        t.labels.some(function (l) { return l.name.toLowerCase().indexOf(q) >= 0; }) ||
        t.subtasks.some(function (st2) { return st2.title.toLowerCase().indexOf(q) >= 0; });
    });
  }

  // ---- filter menu ----

  function filterMenu(anchorEl) {
    closePop();
    var pop = h('div', { class: 'kb-pop kb-pop-wide' });
    function rebuild() {
      clear(pop);
      var fl = state.ui.filters;
      function set(key, val) { fl[key] = (fl[key] === val ? null : val); commit(); rebuild(); }

      // Nothing to filter if the current track has no tasks at all.
      if (!trackTasks(state.ui.trackId).length) {
        append(pop, h('div', { class: 'kb-pop-empty', text: 'Nothing to filter yet' }));
        return;
      }

      append(pop, h('div', { class: 'kb-pop-sec', text: 'Assignee' }));
      append(pop, popItem('Unassigned', fl.assignee === '__none__', function () { set('assignee', '__none__'); }, unassignedIcon()));
      state.assignees.forEach(function (a) {
        append(pop, popItem(a, fl.assignee === a, function () { set('assignee', a); }, avatar(a)));
      });

      append(pop, h('div', { class: 'kb-pop-divider' }));
      append(pop, h('div', { class: 'kb-pop-sec', text: 'Priority' }));
      PRIORITIES.slice().reverse().forEach(function (p) {
        append(pop, popItem(p.name, fl.priority === p.id, function () { set('priority', p.id); }, priorityIcon(p.id)));
      });

      if (state.labels.length) {
        append(pop, h('div', { class: 'kb-pop-divider' }));
        append(pop, h('div', { class: 'kb-pop-sec', text: 'Label' }));
        state.labels.forEach(function (l) {
          append(pop, popItem(l.name, fl.label === l.name, function () { set('label', l.name); },
            h('span', { class: 'kb-chip-dot', style: 'background:' + l.color })));
        });
      }

      append(pop, h('div', { class: 'kb-pop-divider' }));
      append(pop, h('div', { class: 'kb-pop-sec', text: 'Due date' }));
      [['overdue', 'Overdue'], ['today', 'Due today'], ['week', 'Due within 7 days'], ['none', 'No due date']].forEach(function (d) {
        append(pop, popItem(d[1], fl.due === d[0], function () { set('due', d[0]); }));
      });

      append(pop, h('div', { class: 'kb-pop-divider' }));
      append(pop, h('div', { class: 'kb-pop-sec', text: 'Blocked' }));
      append(pop, popItem('Blocked', fl.blocked === 'blocked', function () { set('blocked', 'blocked'); }));
      append(pop, popItem('Not blocked', fl.blocked === 'unblocked', function () { set('blocked', 'unblocked'); }));

      if (filtersActive()) {
        append(pop, h('div', { class: 'kb-pop-divider' }));
        append(pop, h('div', { class: 'kb-pop-item', onclick: function () {
          state.ui.filters = { assignee: null, priority: null, label: null, due: null, blocked: null };
          commit(); rebuild();
        } }, [svgEl('x', 'kb-i-sm'), h('span', { text: 'Clear all' })]));
      }
    }
    rebuild();
    placePop(pop, anchorEl);
  }

  // ---- view menu (sort + fields) ----

  function viewMenu(anchorEl) {
    closePop();
    var pop = h('div', { class: 'kb-pop kb-pop-wide' });
    function rebuild() {
      clear(pop);
      append(pop, h('div', { class: 'kb-pop-sec', text: 'Sort by' }));
      SORTS.forEach(function (so) {
        append(pop, popItem(so.name, state.ui.sort === so.id, function () { state.ui.sort = so.id; commit(); rebuild(); }));
      });
      append(pop, h('div', { class: 'kb-pop-divider' }));
      append(pop, h('div', { class: 'kb-pop-sec', text: 'Show on cards' }));
      CARD_FIELDS.forEach(function (cf) {
        append(pop, popItem(cf.name, state.ui.fields[cf.id], function () {
          state.ui.fields[cf.id] = !state.ui.fields[cf.id]; commit(); rebuild();
        }));
      });
    }
    rebuild();
    placePop(pop, anchorEl);
  }

  function popItem(label, on, onClick, icon) {
    return h('div', { class: 'kb-pop-item' + (on ? ' kb-on' : ''), onclick: function (e) { e.stopPropagation(); onClick(); } }, [
      icon || null,
      h('span', { text: label }),
      on ? h('span', { class: 'kb-check' }, svgEl('check', 'kb-i-sm')) : null
    ]);
  }

  // Floating elements (menus, modal) live outside .kb-app so they survive
  // re-renders, so they would not inherit the palette. Copy the resolved --kb-*
  // values from the live .kb-app onto the element so it is themed in any host.
  var KB_VARS = ['--kb-bg', '--kb-bg-rail', '--kb-bg-panel', '--kb-bg-card', '--kb-bg-card-h',
    '--kb-bg-col', '--kb-bg-input', '--kb-overlay', '--kb-ink', '--kb-ink-soft', '--kb-ink-faint',
    '--kb-rule', '--kb-rule-soft', '--kb-accent', '--kb-warn', '--kb-danger', '--kb-ok', '--kb-info',
    '--kb-prog', '--kb-radius'];
  function applyThemeVars(el) {
    var app = root && root.querySelector('.kb-app');
    if (!app) return;
    var cs = getComputedStyle(app);
    KB_VARS.forEach(function (v) {
      var val = cs.getPropertyValue(v);
      if (val) el.style.setProperty(v, val.trim());
    });
  }

  // Shared popover placement + outside-click teardown.
  function placePop(pop, anchorEl) {
    document.body.appendChild(pop);
    applyThemeVars(pop);
    var r = anchorEl.getBoundingClientRect();
    pop.style.top = (r.bottom + 6) + 'px';
    pop.style.left = r.left + 'px';
    var pr = pop.getBoundingClientRect();
    if (pr.right > window.innerWidth - 8) pop.style.left = Math.max(8, window.innerWidth - pr.width - 8) + 'px';
    if (pr.bottom > window.innerHeight - 8) pop.style.top = Math.max(8, r.top - pr.height - 6) + 'px';
    function onDoc(e) { if (!pop.contains(e.target)) closePop(); }
    setTimeout(function () { document.addEventListener('mousedown', onDoc); }, 0);
    openMenu = function () { document.removeEventListener('mousedown', onDoc); if (pop.parentNode) pop.parentNode.removeChild(pop); };
  }

  // ------------------------------------------------------------------ demo data

  // ------------------------------------------------------------------ modal

  function openModal(spec, onSubmit) {
    closeModal();
    var values = {};
    spec.fields.forEach(function (f) { values[f.name] = f.value != null ? f.value : ''; });

    var firstInput = null;
    var body = h('div', {}, spec.fields.map(function (f) {
      var control;
      if (f.type === 'textarea') {
        control = h('textarea', { maxlength: f.maxlength || 2000, oninput: function (e) { values[f.name] = e.target.value; } });
        control.value = values[f.name];
      } else if (f.type === 'select') {
        control = h('select', { onchange: function (e) { values[f.name] = e.target.value; } },
          f.options.map(function (o) {
            var opt = h('option', { value: o.value }, o.label);
            if (o.value === values[f.name]) opt.selected = true;
            return opt;
          }));
      } else if (f.type === 'color') {
        control = h('div', { class: 'kb-swatches' }, f.options.map(function (c) {
          var sw = h('button', { type: 'button', class: 'kb-swatch' + (c === values[f.name] ? ' kb-on' : ''), style: 'background:' + c,
            onclick: function () { values[f.name] = c; body.querySelectorAll('.kb-swatch').forEach(function (x) { x.classList.remove('kb-on'); }); sw.classList.add('kb-on'); } });
          return sw;
        }));
      } else if (f.type === 'icon') {
        control = h('div', { class: 'kb-iconpick' }, f.options.map(function (ic) {
          var b = h('button', { type: 'button', class: (ic === values[f.name] ? 'kb-on' : ''),
            onclick: function () { values[f.name] = ic; body.querySelectorAll('.kb-iconpick button').forEach(function (x) { x.classList.remove('kb-on'); }); b.classList.add('kb-on'); } }, svgEl(ic, 'kb-i-sm'));
          return b;
        }));
      } else if (f.type === 'date') {
        control = h('input', { type: 'date', value: values[f.name] || '', onchange: function (e) { values[f.name] = e.target.value; } });
      } else {
        control = h('input', { type: 'text', maxlength: f.maxlength || 160, value: values[f.name] || '',
          oninput: function (e) { values[f.name] = e.target.value; },
          onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } } });
        if (f.autofocus) firstInput = control;
      }
      return h('div', { class: 'kb-field' }, [h('label', { text: f.label }), control]);
    }));

    var actions = [];
    if (spec.extra) {
      actions.push(h('button', { class: 'kb-btn', style: spec.extra.danger ? 'color:var(--kb-danger);margin-right:auto' : 'margin-right:auto',
        onclick: function () { spec.extra.onClick(closeModal); } }, spec.extra.label));
    }
    actions.push(h('button', { class: 'kb-btn', onclick: function () { closeModal(); } }, 'Cancel'));
    actions.push(h('button', { class: 'kb-btn kb-primary', onclick: function () { submit(); } }, spec.submit || 'Save'));

    var modal = h('div', { class: 'kb-modal' }, [
      h('h3', { class: 'kb-modal-title', text: spec.title }),
      body,
      h('div', { class: 'kb-modal-actions' }, actions)
    ]);
    var back = h('div', { class: 'kb-modal-back', onclick: function (e) { if (e.target === back) closeModal(); } }, modal);
    document.body.appendChild(back);
    applyThemeVars(back);
    openModalEl = back;
    if (firstInput) setTimeout(function () { firstInput.focus(); }, 0);

    function submit() {
      for (var i = 0; i < spec.fields.length; i++) {
        var f = spec.fields[i];
        if (f.required && !String(values[f.name] || '').trim()) return; // silently require
      }
      closeModal();
      onSubmit(values);
    }
  }

  function closeModal() {
    if (openModalEl && openModalEl.parentNode) openModalEl.parentNode.removeChild(openModalEl);
    openModalEl = null;
  }

  // ------------------------------------------------------------------ popover menu

  function closePop() { if (openMenu) { openMenu(); openMenu = null; } }

  // Generic anchored popover. items: array of {label, icon, on, onClick} or {divider:true} or {section:'…'}.
  // opts.mousedownSafe keeps the anchor's focused field focused (items don't steal focus on mousedown).
  function popover(anchorEl, items, opts) {
    opts = opts || {};
    closePop();
    var pop = h('div', { class: 'kb-pop' }, items.map(function (it) {
      if (it.divider) return h('div', { class: 'kb-pop-divider' });
      if (it.section) return h('div', { class: 'kb-pop-sec', text: it.section });
      var attrs = { class: 'kb-pop-item' + (it.on ? ' kb-on' : ''), onclick: function (e) {
        e.stopPropagation();
        if (it.keepOpen) { it.onClick(); }
        else { closePop(); it.onClick(); }
      } };
      if (opts.mousedownSafe) attrs.onmousedown = function (e) { e.preventDefault(); };
      return h('div', attrs, [
        it.icon ? it.icon : null,
        h('span', { text: it.label }),
        it.on ? h('span', { class: 'kb-check' }, svgEl('check', 'kb-i-sm')) : null
      ]);
    }));
    document.body.appendChild(pop);
    applyThemeVars(pop);
    var r = anchorEl.getBoundingClientRect();
    var top = r.bottom + 6, left = r.left;
    pop.style.top = top + 'px';
    pop.style.left = left + 'px';
    // keep on-screen
    var pr = pop.getBoundingClientRect();
    if (pr.right > window.innerWidth - 8) pop.style.left = (window.innerWidth - pr.width - 8) + 'px';
    if (pr.bottom > window.innerHeight - 8) pop.style.top = (r.top - pr.height - 6) + 'px';

    function onDoc(e) { if (!pop.contains(e.target) && e.target !== anchorEl) closePop(); }
    setTimeout(function () { document.addEventListener('mousedown', onDoc); }, 0);
    openMenu = function () {
      document.removeEventListener('mousedown', onDoc);
      if (pop.parentNode) pop.parentNode.removeChild(pop);
    };
    return pop;
  }

  // ------------------------------------------------------------------ keyboard

  function isVisible() { return root && root.offsetParent !== null; }

  function onKey(e) {
    if (!isVisible()) return;
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);

    if (e.key === 'Escape') {
      if (openModalEl) { closeModal(); return; }
      if (openMenu) { closePop(); return; }
      if (editing) { cancelEdit(); return; }
      if (composing !== null) { composing = null; render(); return; }
      if (panelTaskId && typeof closePanel === 'function') { closePanel(); return; }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F')) {
      e.preventDefault(); focusSearch(); return;
    }
    if (typing) return;
    if (openModalEl) return;
    if (e.key === 'c' || e.key === 'C') { e.preventDefault(); newTask(); return; }
    if (e.key === '/') { e.preventDefault(); focusSearch(); return; }
  }

  function focusSearch() {
    if (searchInputEl) { searchInputEl.focus(); searchInputEl.select(); }
  }

  // ------------------------------------------------------------------ mount

  function mount(element, hostAdapter) {
    root = element;
    adapter = hostAdapter || {};
    state = normalize(adapter.load ? adapter.load() : null);
    // Do NOT persist on mount: leave host storage untouched until a real change.
    render();
    document.addEventListener('keydown', onKey);
    // Keep "overdue" honest across a day rollover while the tab is open.
    window.addEventListener('focus', function () { if (isVisible()) render(); });
  }

  window.Board = { mount: mount };
})();
