/* Plan — weekly splits (each a 7-day plan), saved workouts (routines like
 * Arms) and timer session layouts. Splits live only here: pick one, edit it,
 * and "Update split" makes it the active split from today (Log follows it).
 * "Original split" is the built-in default week. One editor handles plan days
 * and routines; edits to the ACTIVE split flow straight into today's Log.
 * Exercises are ordered with ▲ ▼ buttons (no dragging). */
(function () {
  'use strict';
  const GT = (window.GT = window.GT || {});
  const { h, icon, muscleColor, sheet, toast, confirm, prompt, fmtNum } = GT.ui;
  const S = GT.store;

  let section = 'week'; // week | routines | timers
  let viewSplit = null;  // split shown in the Weekly split tab (defaults to the active one)

  function render(root, params) {
    if (params && params.section) section = params.section;
    const today = S.weekday(S.todayKey());
    root.append(
      h('header.top', [h('div.grow', [h('h1', 'Plan')])]),
      h('div.seg', [['week', 'Weekly split'], ['routines', 'Saved workouts'], ['timers', 'Timer sessions']].map(([k, l]) => h('button' + (section === k ? '.on' : ''), { onclick: () => { section = k; GT.app.rerender(); } }, l)))
    );
    if (section === 'week') {
      if (!viewSplit || !S.s.splits[viewSplit]) viewSplit = S.s.activeSplit;
      const sp = S.s.splits[viewSplit]; const isActive = viewSplit === S.s.activeSplit;
      root.append(splitBar(sp, isActive), h('div.cards', S.DAYS.map((d) => {
        const p = sp.plan[d]; const now = d === today && isActive;
        return h('article.card.glass.plan-day' + (now ? '.is-today' : ''), { onclick: () => editItems({ kind: 'day', day: d, splitId: sp.id }) }, [
          h('div.row.between', [h('div', [h('small.eyebrow', d + (now ? ' · today' : '')), h('strong', p.items.length ? p.name : 'Rest Day')]), h('span.mono.muted', `${p.items.length} ex · ${p.items.reduce((a, i) => a + i.sets, 0)} sets`)]),
          h('div.chips.tight', (p.muscles || []).map((m) => h('span.mchip', { style: { '--m': muscleColor(m) } }, m))),
          p.items.length ? h('ol.plan-list', p.items.map((it) => h('li', [h('span', S.ex(it.exId).name), h('span.mono.muted', `${it.sets}×${it.reps}`)]))) : null
        ]);
      })));
    } else if (section === 'routines') {
      const list = Object.values(S.s.routines);
      root.append(
        h('div.cards', list.map((r) => h('article.card.glass.plan-day', { onclick: () => editItems({ kind: 'routine', id: r.id }) }, [
          h('div.row.between', [h('strong', r.name), h('span.mono.muted', `${r.items.length} ex`)]),
          h('ol.plan-list', r.items.slice(0, 6).map((it) => h('li', [h('span', S.ex(it.exId).name), h('span.mono.muted', `${it.sets}×${it.reps}`)])))
        ]))),
        h('button.btn.primary.wide', { onclick: async () => { const name = await prompt('Name this workout', '', 'e.g. Arms Annihilation'); if (!name) return; const id = S.uid('rt'); S.s.routines[id] = { id, name, items: [] }; S.save(); editItems({ kind: 'routine', id }); } }, [icon('plus', 18), 'New saved workout'])
      );
    } else {
      const cfg = S.s.timer;
      root.append(
        h('div.cards', Object.values(cfg.layouts).map((l) => { const tot = l.phases.reduce((a, p) => a + p.sec, 0);
          return h('article.card.glass.plan-day' + (cfg.selected === l.id ? '.is-today' : ''), { onclick: () => editLayout(l.id) }, [
            h('div.row.between', [h('strong', l.name), h('span.mono.muted', `${Math.round(tot / 60)} min${cfg.selected === l.id ? ' · active' : ''}`)]),
            h('div.timeline.small', l.phases.map((p) => h('div.tl-seg', { style: { flex: p.sec } }, h('span', `${p.name} ${Math.round(p.sec / 60)}m`))))
          ]); })),
        h('button.btn.primary.wide', { onclick: () => { const id = S.uid('tl'); cfg.layouts[id] = { id, name: 'New session', phases: [{ name: 'Warm-up', sec: 600 }, { name: 'Workout', sec: 3600 }] }; S.save(); editLayout(id); } }, [icon('plus', 18), 'New timer session'])
      );
    }
  }

  // ---------- splits ----------
  // Chips to pick which split you're looking at, plus its actions. Only
  // "Update split" changes what Log uses — browsing/editing another split doesn't.
  function splitBar(sp, isActive) {
    const all = Object.values(S.s.splits);
    return h('section.card.glass.split-bar', [
      h('div.row.between', [h('small.eyebrow', 'Splits'), h('small.muted', isActive ? 'Log is using this split' : 'Not active — Log uses ' + S.activeSplit().name)]),
      h('div.chips.split-chips', all.map((x) => h('button.chip' + (x.id === sp.id ? '.on' : ''), { onclick: () => { viewSplit = x.id; GT.app.rerender(); } },
        [x.name, x.id === S.s.activeSplit ? h('span.split-live', ' · active') : null]))),
      !isActive ? h('button.btn.primary.wide', { onclick: () => updateSplit(sp) }, [icon('check', 18), `Update split — use “${sp.name}” from today`]) : null,
      h('div.row.gap.split-acts', [
        h('button.chip', { onclick: () => newSplit() }, [icon('plus', 14), 'New split']),
        h('button.chip', { onclick: async () => { const n = await prompt('Rename split', sp.name); if (!n) return; sp.name = n.trim(); S.save(); GT.app.rerender(); } }, [icon('edit', 14), 'Rename']),
        !isActive && all.length > 1 ? h('button.chip.danger', { onclick: async () => {
          if (!(await confirm(`Delete “${sp.name}”? Past workouts keep their exercises and history.`, 'Delete', true))) return;
          S.deleteSplit(sp.id); viewSplit = S.s.activeSplit; GT.app.rerender(); toast('Split deleted');
        } }, [icon('trash', 14), 'Delete']) : null
      ])
    ]);
  }
  async function updateSplit(sp) {
    if (!(await confirm(`Use “${sp.name}” from today? Today and upcoming days in Log follow it. Past days and all exercise history stay as they are.`, 'Update split'))) return;
    S.activateSplit(sp.id); viewSplit = sp.id; GT.app.rerender(); toast(`${sp.name} is now your split`);
  }
  // Name it (suggested: the next "Updated split N"), then start from a blank week
  // or a copy of ANY existing split. Exercises are shared, so history carries over.
  async function newSplit() {
    const used = Object.values(S.s.splits).map((x) => (x.name.match(/^Updated split (\d+)$/) || [])[1]).filter(Boolean).map(Number);
    const suggested = `Updated split ${used.length ? Math.max(...used) + 1 : 1}`;
    const name = await prompt('Name the new split', suggested, 'e.g. Push Pull Legs'); if (!name) return;
    const make = (from) => { sh.close(); viewSplit = S.createSplit(name, from); GT.app.rerender(); toast(from ? 'Split created — edit any day' : 'Split created — tap a day to add exercises'); };
    const sh = sheet('Start from…', [
      h('button.option', { onclick: () => make(null) }, [h('div', [h('strong', 'Blank week'), h('small', 'Seven rest days — add exercises from your library')])]),
      h('p.section-label', 'Or copy a split'),
      ...Object.values(S.s.splits).map((x) => h('button.option', { onclick: () => make(x.id) }, [h('div', [
        h('strong', `Copy “${x.name}”` + (x.id === S.s.activeSplit ? ' · active' : '')),
        h('small', S.DAYS.map((d) => (x.plan[d].items.length ? d.slice(0, 3) : null)).filter(Boolean).join(' · ') || 'All rest days')
      ]), icon('copy', 16)]))
    ], { full: true });
  }

  // ---------- day / routine editor ----------
  function editItems(target) {
    const plan = target.kind === 'day' ? S.s.splits[target.splitId].plan : null;
    const src = target.kind === 'day' ? plan[target.day] : S.s.routines[target.id];
    const draft = S.clone(src); // edit a copy; Save commits
    const nameIn = h('input.field', { value: draft.name, placeholder: 'e.g. Back, Biceps, Rear Delts' });
    const list = h('div.edit-list');
    const muscleWrap = h('div.chips');

    const drawMuscles = () => {
      muscleWrap.innerHTML = '';
      [...S.s.muscles, 'Rest'].forEach((m) => { const on = (draft.muscles || []).includes(m);
        muscleWrap.append(h('button.mchip.toggle' + (on ? '.on' : ''), { style: { '--m': muscleColor(m) }, onclick: () => { draft.muscles = on ? draft.muscles.filter((x) => x !== m) : [...(draft.muscles || []), m]; drawMuscles(); } }, m)); });
    };
    const draw = () => {
      list.innerHTML = '';
      if (!draft.items.length) list.append(h('p.muted.small', 'No exercises — this is a rest day.'));
      const n = draft.items.length;
      draft.items.forEach((it, i) => {
        const ex = S.ex(it.exId);
        // move an item and keep focus on the same arrow so repeated taps keep moving it
        const move = (to, dir) => { const [x] = draft.items.splice(i, 1); draft.items.splice(to, 0, x); draw(); GT.ui.haptic(5);
          const row = list.children[to]; if (row) { row.classList.add('moved'); setTimeout(() => row.classList.remove('moved'), 600); row.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); const b = row.querySelector(dir < 0 ? '.mv-up' : '.mv-down'); if (b && !b.disabled) b.focus(); } };
        list.append(h('div.edit-row', { style: { '--m': muscleColor(ex.muscle) } }, [
          h('span.order-pos.mono', String(i + 1)),
          h('div.grow', [h('strong', ex.name), h('div.row.gap.small', [counter('sets', it, 'sets', 1, 10, draw), counter('reps', it, 'reps', 1, 50, draw)])]),
          h('div.order-btns', [
            h('button.icon-btn.sm.mv-up', { onclick: () => move(i - 1, -1), disabled: i === 0, 'aria-label': `Move ${ex.name} up` }, icon('up', 16)),
            h('button.icon-btn.sm.mv-down', { onclick: () => move(i + 1, 1), disabled: i === n - 1, 'aria-label': `Move ${ex.name} down` }, icon('down', 16))
          ]),
          h('button.icon-btn.sm', { onclick: () => renameSheet(it, draw), 'aria-label': 'Rename' }, icon('edit', 16)),
          h('button.icon-btn.sm.danger', { onclick: () => { draft.items.splice(i, 1); draw(); }, 'aria-label': 'Remove' }, icon('trash', 16))
        ]));
      });
    };
    const body = [h('label.field-label', 'Name'), nameIn];
    if (target.kind === 'day') body.push(h('label.field-label', 'Muscle groups'), muscleWrap);
    body.push(h('label.field-label', 'Exercises'), list, h('button.btn.ghost.wide', { onclick: () => GT.log.pickExercise('Add to ' + (draft.name || 'plan'), (id) => { draft.items.push({ exId: id, sets: 3, reps: 12 }); draw(); }) }, [icon('plus', 18), 'Add exercise']));
    if (target.kind === 'routine') body.push(h('button.btn.ghost.wide.danger', { onclick: async () => { if (!(await confirm(`Delete “${src.name}”?`, 'Delete', true))) return; delete S.s.routines[target.id]; S.save(); sh.close(); GT.app.rerender(); } }, [icon('trash', 16), 'Delete saved workout']));
    else body.push(h('button.btn.ghost.wide', { onclick: () => { copyDaySheet(plan, target.day, draft, draw, nameIn, drawMuscles); } }, [icon('copy', 16), 'Copy from another day']));

    const splitName = target.kind === 'day' ? S.s.splits[target.splitId].name : '';
    const sh = sheet(target.kind === 'day' ? `Edit ${target.day} · ${splitName}` : 'Edit saved workout', body, { full: true, footer: [h('button.btn.primary.wide', { onclick: () => {
      draft.name = nameIn.value.trim() || (draft.items.length ? draft.name : 'Rest Day');
      // only the active split feeds Log; editing another split doesn't touch today
      const live = target.kind === 'day' && target.splitId === S.s.activeSplit;
      if (target.kind === 'day') { plan[target.day] = draft; if (live) S.syncPlanToOpenWorkouts(); } else S.s.routines[target.id] = draft;
      S.save(); sh.close(); GT.app.rerender(); toast(target.kind === 'routine' || live ? 'Saved — Log is updated' : `Saved to ${splitName}`);
    } }, 'Save')] });
    drawMuscles(); draw();
  }

  function counter(label, obj, key, lo, hi, redraw) {
    return h('span.counter', [
      h('button', { onclick: () => { obj[key] = Math.max(lo, obj[key] - 1); redraw(); }, 'aria-label': `Fewer ${label}` }, '−'),
      h('span.mono', `${obj[key]} ${label}`),
      h('button', { onclick: () => { obj[key] = Math.min(hi, obj[key] + 1); redraw(); }, 'aria-label': `More ${label}` }, '+')
    ]);
  }

  // Renaming asks the question v1 left implicit: is this the same exercise
  // with a better name, or a new variation that deserves its own history?
  function renameSheet(item, redraw) {
    const ex = S.ex(item.exId); const nm = h('input.field', { value: ex.name });
    const sh = sheet('Rename exercise', [nm,
      h('button.option', { onclick: () => { const v = nm.value.trim(); if (!v) return; ex.name = v; S.save(); sh.close(); redraw(); toast('Renamed everywhere — history kept'); } }, [h('div', [h('strong', 'Rename (keep history)'), h('small', `Same exercise, new name. All ${S.history(ex.id).length} past sessions stay attached.`)])]),
      h('button.option', { onclick: () => { const v = nm.value.trim(); if (!v || S.canon(v) === S.canon(ex.name)) { toast('Use a different name for a variation', 'error'); return; } const nx = S.ensureExercise(v, ex.muscle); item.exId = nx.id; S.save(); sh.close(); redraw(); toast('Variation created with its own history'); } }, [h('div', [h('strong', 'Create variation (new history)'), h('small', 'e.g. “Barbell Curl Variation” — tracked separately from the original.')])])
    ]);
  }

  function copyDaySheet(plan, day, draft, draw, nameIn, drawMuscles) {
    const sh = sheet('Copy from…', S.DAYS.filter((d) => d !== day).map((d) => h('button.option', { onclick: () => { const p = plan[d]; draft.items = S.clone(p.items); draft.name = p.name; draft.muscles = S.clone(p.muscles || []); nameIn.value = p.name; draw(); drawMuscles(); sh.close(); } }, [h('div', [h('strong', d), h('small', `${plan[d].name} · ${plan[d].items.length} exercises`)])])));
  }

  // ---------- timer layout editor ----------
  function editLayout(id) {
    const cfg = S.s.timer; const draft = S.clone(cfg.layouts[id]);
    const nameIn = h('input.field', { value: draft.name, disabled: draft.locked });
    const list = h('div.edit-list'); const total = h('p.muted.small');
    const draw = () => {
      list.innerHTML = '';
      draft.phases.forEach((p, i) => {
        const n = h('input.field', { value: p.name, disabled: draft.locked, oninput: (e) => { p.name = e.target.value; } });
        const m = h('input.field.mono.w80', { type: 'number', inputmode: 'numeric', value: Math.round(p.sec / 60), disabled: draft.locked, oninput: (e) => { p.sec = Math.max(1, Number(e.target.value) || 1) * 60; total.textContent = `Total ${Math.round(draft.phases.reduce((a, x) => a + x.sec, 0) / 60)} min`; } });
        list.append(h('div.edit-row', [h('div.grow', n), m, h('span.muted.small', 'min'), draft.locked ? null : h('button.icon-btn.sm.danger', { onclick: () => { draft.phases.splice(i, 1); draw(); }, 'aria-label': 'Remove phase' }, icon('trash', 16))]));
      });
      total.textContent = `Total ${Math.round(draft.phases.reduce((a, x) => a + x.sec, 0) / 60)} min`;
    };
    const body = [h('label.field-label', 'Name'), nameIn, h('label.field-label', 'Phases'), list, total];
    if (draft.locked) body.unshift(h('p.muted.small', 'The default session is locked. Duplicate it to make your own.'));
    else body.push(h('button.btn.ghost.wide', { onclick: () => { draft.phases.push({ name: 'Phase', sec: 300 }); draw(); } }, [icon('plus', 18), 'Add phase']));
    const sh = sheet('Timer session', body, { full: true, footer: [
      h('button.btn.ghost.grow', { onclick: () => { cfg.selected = id; S.save(); sh.close(); GT.app.rerender(); toast(`${draft.name} is now active`); } }, 'Use this'),
      draft.locked ? h('button.btn.primary.grow', { onclick: () => { const nid = S.uid('tl'); cfg.layouts[nid] = Object.assign(S.clone(draft), { id: nid, name: draft.name + ' copy', locked: false }); S.save(); sh.close(); editLayout(nid); } }, 'Duplicate')
        : h('button.btn.primary.grow', { onclick: () => { draft.name = nameIn.value.trim() || 'Session'; draft.phases = draft.phases.filter((p) => p.name.trim()); if (!draft.phases.length) { toast('Add at least one phase', 'error'); return; } cfg.layouts[id] = draft; S.save(); sh.close(); GT.app.rerender(); } }, 'Save'),
      !draft.locked ? h('button.icon-btn.danger', { onclick: async () => { if (!(await confirm('Delete this timer session?', 'Delete', true))) return; delete cfg.layouts[id]; if (cfg.selected === id) cfg.selected = 'default'; S.save(); sh.close(); GT.app.rerender(); }, 'aria-label': 'Delete' }, icon('trash')) : null
    ] });
    draw();
  }

  GT.plan = { render, editLayout };
})();
