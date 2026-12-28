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
    { name: 'infra', color: '#7aa2c9' },
    { name: 'docs', color: '#c9a24b' },
    { name: 'chore', color: '#8f8f9b' }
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

    // Website (WEB) — 15 tasks, 2–4 per column, with a 5-task dependency chain:
    // design tokens -> component library -> landing redesign -> pricing -> launch.
    var web = [
      // Backlog (3)
      { id: 'tk-web-pricing', trackId: 'tk-web', num: 1, order: 1, title: 'Add a pricing section',
        description: 'Three tiers with a monthly/annual switch.',
        status: 'backlog', priority: 'medium', assignee: 'Alex', due: addDays(t, 9), labels: labels(['feature', 'design']),
        subtasks: [], comments: [], blockedBy: ['tk-web-redesign'] },
      { id: 'tk-web-launch', trackId: 'tk-web', num: 2, order: 2, title: 'Launch the new marketing site',
        description: 'Cut over DNS once the redesign and pricing ship.',
        status: 'backlog', priority: 'high', assignee: 'Jordan', due: addDays(t, 14), labels: labels(['feature']),
        subtasks: [], comments: [], blockedBy: ['tk-web-pricing'] },
      { id: 'tk-web-darkmode', trackId: 'tk-web', num: 3, order: 3, title: 'Add a dark-mode toggle',
        description: '', status: 'backlog', priority: 'low', assignee: null, due: null, labels: labels(['feature']),
        subtasks: [], comments: [], blockedBy: [] },

      // To do (3)
      { id: 'tk-web-redesign', trackId: 'tk-web', num: 4, order: 4, title: 'Redesign the landing page',
        description: 'New hero, a clearer value proposition, and a pricing section that converts. Keep the page under 1 MB.',
        status: 'todo', priority: 'high', assignee: 'Sam', due: addDays(t, 5), labels: labels(['design', 'feature']),
        subtasks: subs([['Hero copy', true], ['Pricing table', false], ['Mobile layout', false], ['Final review', false]]),
        comments: comments(2), blockedBy: ['tk-web-complib'] },
      { id: 'tk-web-navflicker', trackId: 'tk-web', num: 5, order: 5, title: 'Fix nav flicker on first paint',
        description: 'The top nav jumps once the web font loads. Reserve space or preload it.',
        status: 'todo', priority: 'medium', assignee: 'Me', due: addDays(t, -2), labels: labels(['bug']),
        subtasks: [], comments: [], blockedBy: [] },
      { id: 'tk-web-webdocs', trackId: 'tk-web', num: 6, order: 6, title: 'Write setup docs for the web client',
        description: '', status: 'todo', priority: 'low', assignee: null, due: addDays(t, 7), labels: labels(['docs']),
        subtasks: [], comments: [], blockedBy: [] },

      // In progress (3)
      { id: 'tk-web-complib', trackId: 'tk-web', num: 7, order: 7, title: 'Rebuild the component library',
        description: 'Move buttons, inputs and cards onto the new design tokens.',
        status: 'inprogress', priority: 'high', assignee: 'Sam', due: addDays(t, 3), labels: labels(['feature']),
        subtasks: subs([['Buttons', true], ['Inputs', false], ['Cards', false]]), comments: comments(1), blockedBy: ['tk-web-tokens'] },
      { id: 'tk-web-lighthouse', trackId: 'tk-web', num: 8, order: 8, title: 'Improve the Lighthouse score',
        description: '', status: 'inprogress', priority: 'medium', assignee: 'Alex', due: addDays(t, 1), labels: labels(['infra']),
        subtasks: [], comments: [], blockedBy: [] },
      { id: 'tk-web-search', trackId: 'tk-web', num: 9, order: 9, title: 'Add search to the help centre',
        description: '', status: 'inprogress', priority: 'medium', assignee: 'Jordan', due: addDays(t, 6), labels: labels(['feature']),
        subtasks: [], comments: [], blockedBy: [] },

      // In review (2)
      { id: 'tk-web-weight', trackId: 'tk-web', num: 10, order: 10, title: 'Audit the page weight',
        description: 'Images are 2.1 MB on the home page.',
        status: 'inreview', priority: 'medium', assignee: 'Alex', due: addDays(t, 1), labels: labels(['infra']),
        subtasks: subs([['Compress images', true], ['Defer third-party scripts', false]]), comments: comments(2), blockedBy: [] },
      { id: 'tk-web-a11y', trackId: 'tk-web', num: 11, order: 11, title: 'Accessibility pass on the forms',
        description: 'Labels, focus order and error messaging.',
        status: 'inreview', priority: 'high', assignee: 'Me', due: addDays(t, 0), labels: labels(['design']),
        subtasks: [], comments: comments(1), blockedBy: ['tk-web-redesign'] },

      // Done (2)
      { id: 'tk-web-tokens', trackId: 'tk-web', num: 12, order: 12, title: 'Set up design tokens',
        description: 'Colour, spacing and type scales as CSS variables.',
        status: 'done', priority: 'medium', assignee: 'Sam', due: addDays(t, -6), labels: labels(['chore', 'design']),
        subtasks: [], comments: [], blockedBy: [] },
      { id: 'tk-web-cookie', trackId: 'tk-web', num: 13, order: 13, title: 'Ship the cookie consent banner',
        description: '', status: 'done', priority: 'medium', assignee: 'Jordan', due: addDays(t, -4), labels: labels(['chore']),
        subtasks: [], comments: [], blockedBy: [] },

      // Cancelled (2)
      { id: 'tk-web-carousel', trackId: 'tk-web', num: 14, order: 14, title: 'Replace the jQuery carousel',
        description: 'Dropped in favour of CSS scroll-snap.', status: 'cancelled', priority: 'none', assignee: null, due: null,
        labels: labels(['chore']), subtasks: [], comments: [], blockedBy: [] },
      { id: 'tk-web-ie11', trackId: 'tk-web', num: 15, order: 15, title: 'Drop IE11 support',
        description: '', status: 'cancelled', priority: 'none', assignee: null, due: null, labels: labels(['chore']),
        subtasks: [], comments: [], blockedBy: [] }
    ];

    var app = [
      { id: 'tk-app-offline', trackId: 'tk-app', num: 1, order: 16, title: 'Offline draft sync',
        description: 'Drafts must survive airplane mode.',
        status: 'inprogress', priority: 'urgent', assignee: 'Jordan', due: addDays(t, 2), labels: labels(['feature']),
        subtasks: subs([['Queue writes', true], ['Conflict resolution', false]]), comments: comments(3), blockedBy: [] },
      { id: 'tk-app-crash', trackId: 'tk-app', num: 2, order: 17, title: 'Crash on rotate (Android 13)',
        description: '', status: 'todo', priority: 'high', assignee: 'Me', due: addDays(t, 0), labels: labels(['bug']),
        subtasks: [], comments: comments(1), blockedBy: [] },
      { id: 'tk-app-push', trackId: 'tk-app', num: 3, order: 18, title: 'Push notification opt-in',
        description: '', status: 'inreview', priority: 'medium', assignee: 'Alex', due: addDays(t, 4), labels: labels(['feature']),
        subtasks: [], comments: [], blockedBy: ['tk-app-offline'] }
    ];

    var api = [
      { id: 'tk-api-rate', trackId: 'tk-api', num: 1, order: 19, title: 'Rate-limit the public endpoints',
        description: 'Token bucket, 100 req/min per key.',
        status: 'todo', priority: 'high', assignee: 'Jordan', due: addDays(t, 6), labels: labels(['infra']),
        subtasks: subs([['Design', true], ['Implement', false], ['Load test', false]]), comments: [], blockedBy: ['tk-api-drift'] },
      { id: 'tk-api-v1', trackId: 'tk-api', num: 2, order: 20, title: 'Deprecate v1 auth',
        description: '', status: 'backlog', priority: 'medium', assignee: null, due: null, labels: labels(['infra']),
        subtasks: [], comments: [], blockedBy: [] },
      { id: 'tk-api-drift', trackId: 'tk-api', num: 3, order: 21, title: 'OpenAPI spec drift',
        description: '', status: 'inprogress', priority: 'medium', assignee: 'Me', due: addDays(t, -1), labels: labels(['bug']),
        subtasks: [], comments: comments(1), blockedBy: [] }
    ];

    var tasks = web.concat(app, api);
    tasks.forEach(function (tk) { tk.trashed = false; tk.createdAt = now; tk.updatedAt = now; });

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
          { id: 'tk-web', name: 'Website', key: 'WEB', icon: 'globe', nextNum: 16 },
          { id: 'tk-app', name: 'Mobile App', key: 'APP', icon: 'rocket', nextNum: 4 }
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
