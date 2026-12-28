/* Tackle demo data.
 *
 * Standalone: builds a complete board blob that the host saves through its
 * adapter and then reloads, so board.js does not need any demo hook. The board
 * module's normalize() repairs and fills anything this leaves out on load.
 *
 * Exposes:  window.TackleDemo.build()  ->  a board blob (plain object)
 */
(function () {
  'use strict';

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function addDays(iso, n) {
    var p = iso.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  var LABELS = [
    { name: 'bug', color: '#c96a5a' },
    { name: 'feature', color: '#8fb07a' },
    { name: 'design', color: '#b07a9b' },
    { name: 'infra', color: '#7aa2c9' }
  ];
  function labels(names) {
    return names.map(function (n) {
      var m = LABELS.filter(function (l) { return l.name === n; })[0];
      return m ? { name: m.name, color: m.color } : { name: n, color: LABELS[0].color };
    });
  }
  function subs(list) {
    return list.map(function (s, i) { return { id: 's-' + i + '-' + Math.random().toString(36).slice(2, 8), title: s[0], done: s[1] }; });
  }
  function comments(n) {
    var authors = ['Sam', 'Alex', 'Jordan'];
    var texts = ['Started on this.', 'Can we bump the priority?', 'Blocked until the API lands.', 'Looks good to me.', 'Needs a second pass.'];
    var out = [];
    for (var i = 0; i < n; i++) {
      out.push({ id: 'c-' + i + '-' + Math.random().toString(36).slice(2, 8), author: authors[i % authors.length], text: texts[i % texts.length], at: new Date(Date.now() - i * 3600e3).toISOString() });
    }
    return out;
  }

  function build() {
    var t = today();
    var now = new Date().toISOString();

    var tasks = [
      // Website (WEB)
      { id: 'tk-web-redesign', trackId: 'tk-web', num: 1, order: 1, title: 'Redesign the marketing landing page',
        description: 'New hero, clearer value prop, and a pricing section that actually converts.',
        status: 'inprogress', priority: 'high', assignee: 'Sam', due: addDays(t, 3), labels: labels(['design', 'feature']),
        subtasks: subs([['Hero copy', true], ['Pricing table', false], ['Mobile layout', false], ['Final review', false]]), comments: comments(1), blockedBy: [] },
      { id: 'tk-web-nav', trackId: 'tk-web', num: 2, order: 2, title: 'Fix nav flicker on first paint',
        description: 'The top nav jumps once fonts load. Reserve space or preload.',
        status: 'todo', priority: 'medium', assignee: 'Me', due: addDays(t, -2), labels: labels(['bug']), subtasks: [], comments: [], blockedBy: [] },
      { id: 'tk-web-dark', trackId: 'tk-web', num: 3, order: 3, title: 'Add dark-mode toggle',
        description: '', status: 'backlog', priority: 'low', assignee: null, due: null, labels: labels(['feature']), subtasks: [], comments: [], blockedBy: [] },
      { id: 'tk-web-audit', trackId: 'tk-web', num: 4, order: 4, title: 'Audit page weight',
        description: 'Images are 2.1 MB on the home page.',
        status: 'inreview', priority: 'medium', assignee: 'Alex', due: addDays(t, 1), labels: labels(['infra']),
        subtasks: subs([['Compress images', true], ['Defer scripts', true]]), comments: comments(2), blockedBy: ['tk-web-redesign'] },
      { id: 'tk-web-cookie', trackId: 'tk-web', num: 5, order: 5, title: 'Ship cookie banner',
        description: '', status: 'done', priority: 'medium', assignee: 'Sam', due: addDays(t, -5), labels: [], subtasks: [], comments: [], blockedBy: [] },
      { id: 'tk-web-jquery', trackId: 'tk-web', num: 6, order: 6, title: 'Old jQuery carousel',
        description: 'Dropped in favour of CSS scroll-snap.', status: 'cancelled', priority: 'none', assignee: null, due: null, labels: [], subtasks: [], comments: [], blockedBy: [] },

      // Mobile App (APP)
      { id: 'tk-app-offline', trackId: 'tk-app', num: 1, order: 7, title: 'Offline draft sync',
        description: 'Drafts must survive airplane mode.',
        status: 'inprogress', priority: 'urgent', assignee: 'Jordan', due: addDays(t, 2), labels: labels(['feature']),
        subtasks: subs([['Queue writes', true], ['Conflict resolution', false]]), comments: comments(3), blockedBy: [] },
      { id: 'tk-app-crash', trackId: 'tk-app', num: 2, order: 8, title: 'Crash on rotate (Android 13)',
        description: '', status: 'todo', priority: 'high', assignee: 'Me', due: addDays(t, 0), labels: labels(['bug']), subtasks: [], comments: comments(1), blockedBy: [] },
      { id: 'tk-app-onboard', trackId: 'tk-app', num: 3, order: 9, title: 'Onboarding carousel',
        description: '', status: 'backlog', priority: 'low', assignee: null, due: null, labels: labels(['design']), subtasks: [], comments: [], blockedBy: [] },
      { id: 'tk-app-push', trackId: 'tk-app', num: 4, order: 10, title: 'Push notification opt-in',
        description: '', status: 'inreview', priority: 'medium', assignee: 'Alex', due: addDays(t, 4), labels: labels(['feature']), subtasks: [], comments: [], blockedBy: ['tk-app-offline'] },

      // API (API)
      { id: 'tk-api-rate', trackId: 'tk-api', num: 1, order: 11, title: 'Rate-limit the public endpoints',
        description: 'Token bucket, 100 req/min per key.',
        status: 'todo', priority: 'high', assignee: 'Jordan', due: addDays(t, 6), labels: labels(['infra']),
        subtasks: subs([['Design', true], ['Implement', false], ['Load test', false]]), comments: [], blockedBy: ['tk-api-drift'] },
      { id: 'tk-api-v1', trackId: 'tk-api', num: 2, order: 12, title: 'Deprecate v1 auth',
        description: '', status: 'backlog', priority: 'medium', assignee: null, due: null, labels: labels(['infra']), subtasks: [], comments: [], blockedBy: [] },
      { id: 'tk-api-drift', trackId: 'tk-api', num: 3, order: 13, title: 'OpenAPI spec drift',
        description: '', status: 'inprogress', priority: 'medium', assignee: 'Me', due: addDays(t, -1), labels: labels(['bug']), subtasks: [], comments: comments(1), blockedBy: [] }
    ];

    tasks.forEach(function (t) { t.trashed = false; t.createdAt = now; t.updatedAt = now; });

    return {
      v: 1,
      workspace: 'Workspace',
      profile: 'Me',
      assignees: ['Me', 'Sam', 'Alex', 'Jordan'],
      labels: LABELS.map(function (l) { return { name: l.name, color: l.color }; }),
      // Mark the sample names/labels so they can be cleaned up when unused.
      // 'Me' is the profile and is never seeded.
      seededNames: ['Sam', 'Alex', 'Jordan'],
      seededLabels: LABELS.map(function (l) { return l.name; }),
      teams: [
        { id: 'tk-team-product', name: 'Product', color: '#7aa2c9', collapsed: false, tracks: [
          { id: 'tk-web', name: 'Website', key: 'WEB', icon: 'globe', nextNum: 7 },
          { id: 'tk-app', name: 'Mobile App', key: 'APP', icon: 'rocket', nextNum: 5 }
        ] },
        { id: 'tk-team-platform', name: 'Platform', color: '#8fb07a', collapsed: false, tracks: [
          { id: 'tk-api', name: 'API', key: 'API', icon: 'code', nextNum: 4 }
        ] }
      ],
      tasks: tasks,
      ui: {
        trackId: 'tk-web',
        view: 'board',
        special: null,
        query: '',
        filters: { assignee: null, priority: null, label: null, due: null, blocked: null },
        sort: 'manual',
        fields: { id: true, priority: true, due: true, assignee: true, labels: true, subtasks: true, comments: true }
      }
    };
  }

  window.TackleDemo = { build: build };
})();
