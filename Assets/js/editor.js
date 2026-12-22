/* 理想之城 · 通用 JSON 数据编辑器 v2
 * ==================================================================
 * v1 只认咨询面板那一种结构（modules/children + 固定 4 列）。
 * v2 改为"先建模再渲染"：不再假定任何固定结构，任意 JSON 都能编。
 *
 * 建模规则（buildModel）：
 *  1. 自动发现"记录集合"——值为对象数组的字段（如 tasks / categories / modules），
 *     每个集合生成一个表格页签；嵌套集合（categories→achievements、
 *     modules→children→children）自动展开成同一张表，并带"父级"面包屑列；
 *  2. 列 = 集合内所有记录字段的并集，控件类型由值自动推断：
 *     string(短文本) / text(长文本) / number / bool / list(原始值数组) / json(对象或复杂数组)；
 *  3. 未在约定里的字段照常显示与编辑；保存时原地写回，只改你动过的值，
 *     instructions、未知字段等一律零丢失；
 *  4. editor-types.js 里的适配器只提供中文名/列序/下拉候选/专属校验，
 *     没有适配器的新类型文件走通用自动建模；
 *  5. 兜底"原始 JSON"页签：任何结构都能整档编辑，改完点"应用"。
 * 依赖：先加载 editor-types.js。
 * ==================================================================
 */
(function (global) {
  'use strict';

  /* ---------- 基础判定 ---------- */
  function isPlainObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function isArr(v) { return Array.isArray(v); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function isArrOfObjs(v) {
    if (!isArr(v) || !v.length) return false;
    var n = 0;
    for (var i = 0; i < v.length; i++) if (isPlainObj(v[i])) n++;
    return n >= Math.max(1, Math.ceil(v.length * 0.5));
  }
  function labelOf(o) {
    if (!isPlainObj(o)) return String(o);
    var cand = ['name', 'title', 'id', 'label', 'summary', 'content'];
    for (var i = 0; i < cand.length; i++) {
      var v = o[cand[i]];
      if (typeof v === 'string' && v.trim()) return v.length > 18 ? v.slice(0, 18) + '…' : v;
    }
    return '(未命名)';
  }
  // 全档 id 池，供唯一性与引用校验使用
  function idPool(doc) {
    var pool = {}, seen = [];
    (function walk(n) {
      if (!n || typeof n !== 'object' || seen.indexOf(n) >= 0) return;
      seen.push(n);
      if (typeof n.id === 'string') pool[n.id] = 1;
      Object.keys(n).forEach(function (k) { walk(n[k]); });
    })(doc);
    return pool;
  }
  function uniqueId(pool, base) {
    var i = 1, id;
    do { id = base + (i === 1 ? '' : '_' + i); i++; } while (pool[id]);
    pool[id] = 1;
    return id;
  }

  /* ---------- 层级命名：模块 / 一级子项 / 二级子项 / 三级子项 … ---------- */
  var SUB_LEVEL = ['', '一级子项', '二级子项', '三级子项', '四级子项',
                   '五级子项', '六级子项', '七级子项', '八级子项', '九级子项'];

  /* ---------- 列类型推断 ---------- */
  function inferKind(vals) {
    var kinds = {}, maxLen = 0, nl = false;
    vals.forEach(function (v) {
      if (v === undefined) return;
      if (v === null) { kinds.nullv = 1; return; }
      var t = typeof v;
      if (t === 'string') { kinds.string = 1; maxLen = Math.max(maxLen, v.length); if (v.indexOf('\n') >= 0) nl = true; }
      else if (t === 'number') kinds.number = 1;
      else if (t === 'boolean') kinds.bool = 1;
      else if (isArr(v)) {
        if (!v.length) kinds.list = 1;
        else if (v.every(function (x) { return x === null || ['string', 'number', 'boolean'].indexOf(typeof x) >= 0; })) kinds.list = 1;
        else kinds.json = 1;
      } else kinds.json = 1;
    });
    var keys = Object.keys(kinds);
    if (!keys.length) return 'string';
    if (keys.length === 2 && kinds.nullv) {
      return inferKind(vals.filter(function (v) { return v !== null; }));
    }
    if (keys.length === 1) {
      if (kinds.string) return (maxLen > 36 || nl) ? 'text' : 'string';
      if (kinds.number) return 'number';
      if (kinds.bool) return 'bool';
      if (kinds.list) return 'list';
      if (kinds.nullv) return 'string';
      return 'json';
    }
    if (kinds.string && keys.length === 2 && kinds.number) return 'string'; // 数字混字符串 → 当文本，避免类型漂移
    return 'json';   // 混合结构统一交给 JSON 结构化编辑框
  }

  /* ---------- 建模 ---------- */
  function buildModel(doc, fileName) {
    var adapters = global.EditorTypeAdapters || [];
    var dict = global.EditorFieldDictionary || {};
    var adapter = null;
    for (var i = 0; i < adapters.length; i++) {
      try { if (adapters[i].detect(doc, fileName)) { adapter = adapters[i]; break; } } catch (e) { /* 忽略坏适配器 */ }
    }

    // 1) 发现集合
    var descs = [], byId = {};
    function addDesc(d) { byId[d.id] = d; descs.push(d); return d; }
    function scan(obj, parentDesc, trail) {
      Object.keys(obj).forEach(function (k) {
        var v = obj[k];
        if (!isArrOfObjs(v)) return;
        var id = (parentDesc ? parentDesc.id : 'root') + '>' + k;
        var d = byId[id] || addDesc({ id: id, key: k, parent: parentDesc || null, trail: trail.concat(k) });
        v.forEach(function (item) { if (isPlainObj(item)) scan(item, d, trail.concat(k)); });
      });
    }
    if (isArrOfObjs(doc)) {
      var rootDesc = addDesc({ id: 'root>items', key: null, parent: null, trail: ['根数组'] });
      doc.forEach(function (item) { if (isPlainObj(item)) scan(item, rootDesc, ['根数组']); });
    } else if (isPlainObj(doc)) scan(doc, null, []);

    // 1.5) 层级显示名：只取最后一级。
    //      第一层用字段字典名；后续 key 为 children 或与前面重复时按深度叫“N 级子项”；
    //      其余（如 categories→achievements）仍用字典名。完整路径保留在 collection.trail。
    function trailTitle(trail) {
      var sub = 0, last = '';
      trail.forEach(function (k, idx) {
        if (idx === 0) { last = dict[k] || k; return; }
        if (k === 'children' || trail.indexOf(k) < idx) {
          sub++;
          last = SUB_LEVEL[sub] || (sub + '级子项');
        } else {
          last = dict[k] || k;
        }
      });
      return last;
    }

    // 2) 行（含父级面包屑）
    var memo = {};
    function rowsOf(d) {
      if (memo[d.id]) return memo[d.id];
      var rows = [];
      memo[d.id] = rows;                      // 先占位，防意外自引用
      if (!d.parent) {
        var arr = d.key === null ? doc : doc[d.key];
        if (isArr(arr)) arr.forEach(function (item, idx) {
          if (isPlainObj(item)) rows.push({ item: item, arr: arr, i: idx, depth: 0, crumb: '' });
        });
      } else {
        rowsOf(d.parent).forEach(function (p) {
          var sub = p.item[d.key];
          if (isArr(sub)) sub.forEach(function (item, idx) {
            if (isPlainObj(item)) rows.push({
              item: item, arr: sub, i: idx, depth: p.depth + 1,
              crumb: (p.crumb ? p.crumb + ' / ' : '') + labelOf(p.item)
            });
          });
        });
      }
      return rows;
    }

    // 3) 列（并集 + 类型推断 + 适配器修饰）
    function columnsOf(d) {
      var rows = rowsOf(d), order = [], seen = {};
      rows.forEach(function (r) {
        Object.keys(r.item).forEach(function (k) {
          if (!seen[k]) { seen[k] = { key: k, samples: [] }; order.push(k); }
          seen[k].samples.push(r.item[k]);
        });
      });
      var cols = order.map(function (k) {
        return { key: k, kind: inferKind(seen[k].samples), present: seen[k].samples.length };
      });
      var hidden = (adapter && adapter.hidden && adapter.hidden(d.key)) || [];
      cols = cols.filter(function (c) { return hidden.indexOf(c.key) < 0; });

      var pref = null;
      if (adapter && adapter.order) { try { pref = adapter.order(d.key); } catch (e) { pref = null; } }
      if (!pref) pref = ['id', 'title', 'name'];               // 通用优先级
      var head = [], tail = [];
      pref.forEach(function (k) {
        cols.forEach(function (c) { if (c.key === k) head.push(c); });
      });
      cols.forEach(function (c) { if (head.indexOf(c) < 0) tail.push(c); });
      cols = head.concat(tail);

      cols.forEach(function (c, idx) {
        var cn = null;
        if (adapter && adapter.label) { try { cn = adapter.label(d.key === null ? '(根数组)' : d.key, c.key); } catch (e) { } }
        c.label = cn || dict[c.key] || c.key;
        c.widget = null;
        if (adapter && adapter.widget) { try { c.widget = adapter.widget(d.key, c.key, c.kind); } catch (e) { } }
        c.first = idx === 0;
      });
      return cols;
    }

    var collections = descs.map(function (d) {
      var keyName = d.key === null ? '(根数组)' : d.key;
      return {
        id: d.id, key: keyName, parentId: d.parent ? d.parent.id : null,
        trail: d.trail.join(' → '),
        title: trailTitle(d.trail),          // 只显示最后一级：模块 / 一级子项 / 二级子项 ……
        rows: rowsOf(d), columns: columnsOf(d)
      };
    });

    // 4) 根级散字段（instructions / title / 版本…）单独成页，避免只能去原始 JSON 里改
    var collectionRootKeys = {};
    descs.forEach(function (d) { if (!d.parent && d.key) collectionRootKeys[d.key] = 1; });
    var meta = [];
    if (isPlainObj(doc)) {
      meta = Object.keys(doc).filter(function (k) { return !collectionRootKeys[k]; }).map(function (k) {
        return { key: k, label: dict[k] || k, kind: inferKind([doc[k]]) };
      });
    }

    function collection(key) {
      for (var j = 0; j < collections.length; j++) if (collections[j].key === key) return collections[j];
      return null;
    }
    function collectionById(id) {
      for (var j = 0; j < collections.length; j++) if (collections[j].id === id) return collections[j];
      return null;
    }

    // 5) 校验：通用重复 id + 适配器专属规则
    function validate() {
      var issues = [];
      collections.forEach(function (c) {
        if (!c.columns.some(function (col) { return col.key === 'id'; })) return;
        var seen = {};
        c.rows.forEach(function (r, idx) {
          var v = r.item.id;
          if (typeof v !== 'string' || !v) { issues.push({ level: 'warn', text: '「' + c.title + '」第 ' + (idx + 1) + ' 条缺少 id' }); return; }
          if (seen[v]) issues.push({ level: 'error', text: '「' + c.title + '」id 重复："' + v + '"' });
          else seen[v] = 1;
        });
      });
      if (adapter && adapter.validate) {
        try {
          issues = issues.concat(adapter.validate({
            doc: doc, fileName: fileName, collections: collections, collection: collection, idPool: idPool(doc)
          }) || []);
        } catch (e) { issues.push({ level: 'warn', text: '适配器校验执行出错：' + e.message }); }
      }
      return { adapterId: adapter ? adapter.id : 'auto', adapterName: adapter ? adapter.name : '通用自动建模', issues: issues };
    }

    var views = [];
    if (meta.length) views.push({ id: 'meta', title: '说明与元信息', type: 'meta', items: meta });
    collections.forEach(function (c) {
      if (!c.rows.length && c.key === '(根数组)') return;
      views.push({ id: 'col:' + c.id, title: c.title, sub: c.trail, type: 'table', col: c });
    });
    views.push({ id: 'raw', title: '原始 JSON', type: 'raw' });

    return {
      fileName: fileName, adapterId: adapter ? adapter.id : 'auto', adapterName: adapter ? adapter.name : '通用自动建模',
      collections: collections, collection: collection, collectionById: collectionById,
      meta: meta, views: views, validate: validate
    };
  }

  global.IdealCityEditor = {
    buildModel: buildModel, inferKind: inferKind, isArrOfObjs: isArrOfObjs,
    isPlainObj: isPlainObj, labelOf: labelOf, idPool: idPool, uniqueId: uniqueId
  };

  /* ================= 以下为界面层 ================= */
  if (typeof document === 'undefined') return;

  var PAGE_SIZE = 300;
  var el = {};
  ['fileInput','dropZone','fileAddBtn','clearBtn','exportAllBtn','fileList','search','filterCol','filterVal',
   'parentWrap','parentPick','addRowBtn','validateBtn','typeFilter','compact','keepName','saveBtn','status',
   'tabs','prevPage','nextPage','pageInfo','totalInfo','report','reportTitle','reportList','tableScroll',
   'metaWrap','rawWrap','rawBox','rawApply','rawFormat','rawMsg','grid','thead','tbody'
  ].forEach(function (id) { el[id] = document.getElementById(id); });
  if (!el.fileInput) return;

  var loaded = new Map();          // key -> {key,name,doc,model,dirty,dirtyViews}
  var currentKey = null, currentView = null, page = 1, searchTimer = null, rawStale = true;

  function setStatus(msg, dirty, bad) {
    el.status.textContent = msg;
    el.status.classList.toggle('dirty', !!dirty && !bad);
    el.status.classList.toggle('bad', !!bad);
  }
  function entry() { return loaded.get(currentKey); }
  function model() { var e = entry(); return e ? e.model : null; }
  function rebuild(keepView) {
    var e = entry(); if (!e) return;
    rawStale = true;
    e.model = buildModel(e.doc, e.name);
    var exists = e.model.views.some(function (v) { return v.id === currentView; });
    if (!exists || !keepView) {
      var first = e.model.views.filter(function (v) { return v.type === 'table'; })[0];
      currentView = first ? first.id : e.model.views[0].id;
    }
    render();
  }

  /* ---------- 上传与文件列表 ---------- */
  function makeKey(file) {
    var base = file.webkitRelativePath || file.name;
    if (loaded.has(base)) {
      var i = 2;
      while (loaded.has(base + ' #' + i)) i++;
      base = base + ' #' + i;
    }
    return base;
  }
  function handleFiles(fileList) {
    var files = Array.prototype.slice.call(fileList);
    var ok = 0, badParse = 0;
    (function next(idx) {
      if (idx >= files.length) return finish();
      var f = files[idx];
      f.text().then(function (text) {
        try {
          var doc = JSON.parse(text.replace(/^\uFEFF/, ''));
          var key = makeKey(f);
          loaded.set(key, { key: key, name: f.name, doc: doc, model: null, dirty: false, dirtyViews: {} });
          ok++;
        } catch (err) { badParse++; console.warn('解析失败:', f.name, err); }
        next(idx + 1);
      }, function () { badParse++; next(idx + 1); });
    })(0);
    function finish() {
      if (!ok && !loaded.size) { setStatus('没有可用的 JSON：解析失败 ' + badParse + ' 个', false, true); render(); return; }
      var e = entry();
      if (!e || !loaded.has(currentKey)) currentKey = loaded.keys().next().value;
      var cur = entry();
      cur.model = buildModel(cur.doc, cur.name);
      var firstTable = cur.model.views.filter(function (v) { return v.type === 'table'; })[0];
      currentView = firstTable ? firstTable.id : cur.model.views[0].id;
      page = 1;
      render();
      setStatus('本次新增 ' + ok + ' 个文件，列表共 ' + loaded.size + ' 个'
        + (badParse ? '，解析失败 ' + badParse : '')
        + '；识别为「' + cur.model.adapterName + '」，共 ' + cur.model.collections.length + ' 个可编辑集合', false, !!badParse);
    }
  }

  function activate(key) {
    var e = loaded.get(key); if (!e) return;
    currentKey = key; page = 1;
    if (!e.model) e.model = buildModel(e.doc, e.name);
    var t = e.model.views.filter(function (v) { return v.type === 'table'; })[0];
    currentView = t ? t.id : e.model.views[0].id;
    rawStale = true;
    render();
    setStatus('正在编辑：' + e.name + '（' + e.model.adapterName + '）', e.dirty);
  }

  /* 直接载入内置数据（供页面上的 [data-sample] 快捷按钮调用） */
  function ingestDoc(name, doc) {
    var key = loaded.has(name) ? name : makeKey({ name: name });
    loaded.set(key, { key: key, name: name, doc: doc, model: null, dirty: false, dirtyViews: {} });
    activate(key);
    var e = entry(), total = 0;
    e.model.collections.forEach(function (c) { total += c.rows.length; });
    setStatus('已载入内置数据：' + name + ' → 识别为「' + e.model.adapterName + '」，'
      + e.model.collections.length + ' 个集合 / ' + total + ' 条记录', false);
  }
  global.EditorLoadDoc = ingestDoc;

  function renderFileList() {
    el.fileList.innerHTML = '';
    if (!loaded.size) {
      el.fileList.innerHTML = '<div class="empty">还没有文件<br>点击虚线框选择任意结构的 JSON<br>（任务 / 成就 / 说明书 / 自定义都可）</div>';
      return;
    }
    loaded.forEach(function (e, key) {
      var li = document.createElement('li');
      li.className = (key === currentKey ? 'active ' : '') + (e.dirty ? 'dirty' : '');
      var fn = document.createElement('span'); fn.className = 'fn'; fn.textContent = e.name;
      var ft = document.createElement('span'); ft.className = 'ftype';
      ft.textContent = e.model ? (e.model.adapterId === 'auto' ? '自动' : e.model.adapterName) : '…';
      var dot = document.createElement('span'); dot.className = 'dirty-dot'; dot.title = '有未保存修改';
      li.appendChild(fn); li.appendChild(ft); li.appendChild(dot);
      li.title = e.name + '\n类型：' + ft.textContent;
      li.addEventListener('click', function () {
        el.saveBtn.disabled = false;
        activate(key);
      });
      el.fileList.appendChild(li);
    });
  }

  /* ---------- 页签与工具栏 ---------- */
  function currentViewObj() {
    var m = model(); if (!m) return null;
    for (var i = 0; i < m.views.length; i++) if (m.views[i].id === currentView) return m.views[i];
    return m.views[0];
  }
  function renderTabs() {
    var m = model(), e = entry();
    el.tabs.innerHTML = '';
    if (!m) return;
    m.views.forEach(function (v) {
      var b = document.createElement('button');
      b.textContent = v.title;
      if (v.type === 'table') {
        var n = document.createElement('span'); n.className = 'n'; n.textContent = '(' + v.col.rows.length + ')';
        b.appendChild(n);
      }
      if (v.id === currentView) b.className = 'on';
      if (e && e.dirtyViews[v.id]) b.className += ' mod';
      b.title = v.sub || '';
      b.addEventListener('click', function () { currentView = v.id; page = 1; render(); });
      el.tabs.appendChild(b);
    });
  }
  function visibleColumns(view) {
    var tf = el.typeFilter.value, cols = view.col.columns;
    if (tf === 'simple') cols = cols.filter(function (c) { return c.kind !== 'json'; });
    if (tf === 'filled') {
      cols = cols.filter(function (c) {
        return view.col.rows.some(function (r) {
          var v = r.item[c.key];
          return v !== undefined && v !== null && v !== '' && !(isArr(v) && !v.length);
        });
      });
    }
    return cols.length ? cols : view.col.columns;
  }
  function renderFilters() {
    var view = currentViewObj(), m = model(), e = entry();
    var isTable = !!(view && view.type === 'table');
    el.addRowBtn.style.display = isTable ? '' : 'none';
    el.parentWrap.style.display = 'none';
    el.filterCol.innerHTML = '';
    var optAll = document.createElement('option'); optAll.value = ''; optAll.textContent = '选择字段';
    el.filterCol.appendChild(optAll);
    if (isTable) {
      view.col.columns.forEach(function (c) {
        var o = document.createElement('option'); o.value = c.key; o.textContent = c.label + ' (' + c.key + ')';
        el.filterCol.appendChild(o);
      });
      if (view.col.parentId) {
        var parent = m.collectionById(view.col.parentId);
        if (parent) {
          el.parentWrap.style.display = '';
          el.parentPick.innerHTML = '';
          parent.rows.forEach(function (r, idx) {
            var o = document.createElement('option'); o.value = idx;
            // 面包屑 + 名称，深层同名子项也能分清挂到哪个父级下
            o.textContent = (r.crumb ? r.crumb + ' / ' : '') + labelOf(r.item);
            el.parentPick.appendChild(o);
          });
        }
      }
    }
    el.filterVal.innerHTML = '';
    el.filterVal.appendChild(new Option('选择值', ''));
    el.filterVal.disabled = true;
  }

  /* ---------- 控件工厂 ---------- */
  function markDirty() {
    var e = entry(); if (!e) return;
    e.dirty = true; e.dirtyViews[currentView] = 1; rawStale = true;
    setStatus('正在编辑：' + e.name + '（已修改，未保存副本）', true);
    renderFileList(); renderTabs();
    el.saveBtn.textContent = '保存当前文件副本 *';
  }
  function writeField(item, key, value) { item[key] = value; markDirty(); }

  function makeControl(kind, widget, getter, setter) {
    // 引用型下拉（候选来自同文件另一集合）
    if (widget && widget.type === 'refSelect') {
      var m = model(), src = m && m.collection(widget.source), sel = document.createElement('select');
      var cur = getter();
      var opts = [];
      if (src) src.rows.forEach(function (r) {
        var val = r.item[widget.valueField || 'id'];
        if (typeof val === 'string') opts.push({ v: val, t: val + ' — ' + (r.item[widget.labelField || 'name'] || '') });
      });
      if (typeof cur === 'string' && !opts.some(function (o) { return o.v === cur; }))
        opts.unshift({ v: cur, t: cur + ' ' + (widget.fallbackLabel || '') });
      if (cur === undefined || cur === null || cur === '') opts.unshift({ v: '', t: '（未设置）' });
      opts.forEach(function (o) { var op = new Option(o.t, o.v); if (o.v === (cur == null ? '' : cur)) op.selected = true; sel.appendChild(op); });
      sel.addEventListener('change', function () { setter(sel.value); });
      return sel;
    }
    if (kind === 'bool') {
      var sb = document.createElement('select');
      [['true', '是 (true)'], ['false', '否 (false)']].forEach(function (p) {
        var o = new Option(p[1], p[0]); if (String(getter()) === p[0]) o.selected = true; sb.appendChild(o);
      });
      if (getter() === undefined) sb.selectedIndex = 1;
      sb.addEventListener('change', function () { setter(sb.value === 'true'); });
      return sb;
    }
    if (kind === 'number') {
      var nb = document.createElement('input'); nb.type = 'number'; nb.step = 'any'; nb.style.width = '90px';
      var nv = getter(); nb.value = (nv === undefined || nv === null) ? '' : nv;
      nb.addEventListener('input', function () { setter(nb.value === '' ? null : Number(nb.value)); });
      return nb;
    }
    if (kind === 'list') {
      var lt = document.createElement('textarea'); lt.rows = 2; lt.placeholder = '用逗号或换行分隔';
      var arr = getter();
      var numOnly = isArr(arr) && arr.length > 0 && arr.every(function (x) { return typeof x === 'number'; });
      lt.value = isArr(arr) ? arr.join(', ') : (arr == null ? '' : String(arr));
      lt.addEventListener('input', function () {
        var parts = lt.value.split(/[,，\n]/).map(function (s) { return s.trim(); }).filter(function (s) { return s !== ''; });
        var out = parts.map(function (s) {
          if (numOnly && s !== '' && !isNaN(Number(s))) return Number(s);
          return s;
        });
        setter(out);
      });
      return lt;
    }
    if (kind === 'json') {
      var jt = document.createElement('textarea'); jt.className = 'json'; jt.spellcheck = false;
      var raw = getter();
      var txt;
      try { txt = JSON.stringify(raw === undefined ? null : raw, null, 1); } catch (err) { txt = String(raw); }
      jt.value = txt;
      jt.rows = Math.max(2, Math.min(9, txt.split('\n').length));
      var timer = null;
      function commit() {
        try { var v = JSON.parse(jt.value === '' ? 'null' : jt.value); jt.classList.remove('bad'); setter(v); }
        catch (err) { jt.classList.add('bad'); setStatus('结构字段 JSON 语法有误，暂未写回：' + err.message, true, true); }
      }
      jt.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(commit, 350); });
      jt.addEventListener('blur', commit);
      return jt;
    }
    if (kind === 'text') {
      var tt = document.createElement('textarea'); tt.rows = 2;
      tt.value = getter() == null ? '' : String(getter());
      tt.addEventListener('input', function () { setter(tt.value); });
      return tt;
    }
    var it = document.createElement('input'); it.type = 'text'; it.style.minWidth = '120px';
    it.value = getter() == null ? '' : String(getter());
    it.addEventListener('input', function () { setter(it.value); });
    return it;
  }

  /* ---------- 表格 ---------- */
  function columnWidth(kind) {
    return { string: '130px', text: '250px', number: '92px', bool: '86px', list: '150px', json: '230px' }[kind] || '150px';
  }
  function renderTable(view) {
    el.thead.innerHTML = ''; el.tbody.innerHTML = '';
    var cols = visibleColumns(view), rows = filterRows(view);
    var tr = document.createElement('tr');
    if (view.col.parentId) { var thc = document.createElement('th'); thc.textContent = '父级'; thc.style.minWidth = '120px'; tr.appendChild(thc); }
    cols.forEach(function (c) {
      var th = document.createElement('th'); th.style.minWidth = columnWidth(c.kind);
      th.appendChild(document.createTextNode(c.label));
      var k = document.createElement('span'); k.className = 'k';
      k.innerHTML = '<span class="badge b-' + c.kind + '">' + c.kind + '</span> ' + c.key;
      th.appendChild(k);
      if (c.present < view.col.rows.length) {
        var mk = document.createElement('span'); mk.className = 'miss'; mk.textContent = ' ' + (view.col.rows.length - c.present) + '条缺此字段';
        th.appendChild(mk);
      }
      tr.appendChild(th);
    });
    var tho = document.createElement('th'); tho.textContent = '操作'; tr.appendChild(tho);
    el.thead.appendChild(tr);

    var total = rows.length, totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (page > totalPages) page = totalPages; if (page < 1) page = 1;
    el.pageInfo.textContent = '第 ' + (total ? page : 0) + ' / ' + (total ? totalPages : 0) + ' 页';
    el.totalInfo.textContent = '当前页签共 ' + view.col.rows.length + ' 条，筛选后 ' + total + ' 条（字段 ' + cols.length + ' 个）';
    el.prevPage.disabled = page <= 1;
    el.nextPage.disabled = page >= totalPages || !total;

    var frag = document.createDocumentFragment();
    rows.slice((page - 1) * PAGE_SIZE, (page - 1) * PAGE_SIZE + PAGE_SIZE).forEach(function (r) {
      var trr = document.createElement('tr');
      if (view.col.parentId) {
        var tc = document.createElement('td'); tc.className = 'crumb'; tc.textContent = r.crumb || '(顶层)';
        trr.appendChild(tc);
      }
      cols.forEach(function (c) {
        var td = document.createElement('td');
        var has = c.key in r.item;
        var ctrl = makeControl(c.kind, c.widget,
          function () { return r.item[c.key]; },
          function (v) { writeField(r.item, c.key, v); });
        if (!has && c.kind !== 'bool') ctrl.classList.add('pin');
        if (!has) { td.title = '原记录没有这个字段，填写后会新增该字段'; ctrl.style.opacity = '.75'; }
        td.appendChild(ctrl);
        trr.appendChild(td);
      });
      var to = document.createElement('td'); to.className = 'ops';
      var bd = document.createElement('button'); bd.className = 'mini'; bd.textContent = '复制';
      bd.addEventListener('click', function () { copyRow(view, r); });
      var bx = document.createElement('button'); bx.className = 'mini'; bx.textContent = '删除';
      bx.addEventListener('click', function () { delRow(view, r); });
      to.appendChild(bd); to.appendChild(document.createTextNode(' ')); to.appendChild(bx);
      trr.appendChild(to);
      frag.appendChild(trr);
    });
    el.tbody.appendChild(frag);
    el.tableScroll.style.display = '';
  }
  function filterRows(view) {
    var q = el.search.value.trim().toLowerCase();
    var fv = el.filterVal.value, fc = el.filterCol.value;
    return view.col.rows.filter(function (r) {
      if (fv !== '' && fc) {
        var v = r.item[fc];
        if (fv === '__empty__') { if (v !== undefined && v !== null && v !== '') return false; }
        else if (String(v) !== fv) return false;
      }
      if (!q) return true;
      var hay;
      try { hay = JSON.stringify(r.item).toLowerCase(); } catch (e) { hay = labelOf(r.item).toLowerCase(); }
      return hay.indexOf(q) >= 0 || (r.crumb || '').toLowerCase().indexOf(q) >= 0;
    });
  }

  /* ---------- 增删行 ---------- */
  // allRows 传入当前集合全部行：只有“同级每条都有”的字段才预置默认值，
  // 个别记录才有的列不预置，避免新记录凭空多出空字段。
  function blankItem(cols, parentItem, allRows) {
    var o = {}, pool = idPool(entry().doc), maxOrder = 0;
    (model().collection('tasks') || { rows: [] }).rows.forEach(function (r) {
      if (typeof r.item.order === 'number') maxOrder = Math.max(maxOrder, r.item.order);
    });
    cols.forEach(function (c) {
      if (c.key === 'id') return;
      if (allRows && c.present < allRows.length) return;   // 非全量字段，不预置
      if (c.kind === 'number') o[c.key] = c.key === 'order' ? maxOrder + 10 : 0;
      else if (c.kind === 'bool') o[c.key] = false;
      else if (c.kind === 'list') o[c.key] = [];
      else if (c.kind === 'json') o[c.key] = {};
      else o[c.key] = '';
    });
    if (cols.some(function (c) { return c.key === 'id'; })) {
      var base = 'new_' + (parentItem ? labelOf(parentItem).replace(/[^\w\u4e00-\u9fa5]+/g, '_').slice(0, 8) : 'item') + '_';
      o.id = uniqueId(pool, base + (cols.length));
    }
    return o;
  }
  function addRow() {
    var view = currentViewObj(); if (!view || view.type !== 'table') return;
    var col = view.col, targetArr, parentItem = null;
    if (col.parentId) {
      var parent = model().collectionById(col.parentId);
      var idx = Number(el.parentPick.value || 0);
      parentItem = parent.rows[idx] ? parent.rows[idx].item : null;
      if (!parentItem) { setStatus('请先选择父级', false, true); return; }
      if (!isArr(parentItem[col.key])) parentItem[col.key] = [];
      targetArr = parentItem[col.key];
    } else {
      targetArr = col.key === '(根数组)' ? entry().doc : entry().doc[col.key];
      if (!isArr(targetArr)) { entry().doc[col.key] = []; targetArr = entry().doc[col.key]; }
    }
    var item = blankItem(col.columns, parentItem, col.rows);
    targetArr.push(item);                       // 与原数组同级并列
    page = Math.ceil(targetArr.length / PAGE_SIZE);
    markDirty(); rebuild(true);                 // rebuild 内部已 render
    setStatus('已新增一条记录（' + (parentItem ? '父级：' + labelOf(parentItem) : '顶层') + '），记得补全 id 与字段', true);
  }
  function copyRow(view, r) {
    var cp = clone(r.item);
    if ('id' in cp && typeof cp.id === 'string') cp.id = uniqueId(idPool(entry().doc), cp.id + '_copy');
    r.arr.splice(r.i + 1, 0, cp);               // 紧邻原记录插入，同级并列
    markDirty(); rebuild(true);
    setStatus('已复制一条记录', true);
  }
  function delRow(view, r) {
    var name = labelOf(r.item);
    if (!confirm('确定删除「' + name + '」？（只改内存中的副本，导出后才会替换原文件内容）')) return;
    r.arr.splice(r.i, 1);
    markDirty(); rebuild(true);
    setStatus('已删除「' + name + '」', true);
  }

  /* ---------- 元信息页签 / 原始 JSON ---------- */
  function renderMeta(view) {
    el.metaWrap.innerHTML = '';
    view.items.forEach(function (m) {
      var box = document.createElement('div'); box.className = 'meta-item';
      var lb = document.createElement('label');
      lb.appendChild(document.createTextNode(m.label));
      var kk = document.createElement('span'); kk.className = 'k'; kk.textContent = '　字段 ' + m.key + '（' + m.kind + '）';
      lb.appendChild(kk);
      box.appendChild(lb);
      var d = entry().doc;
      box.appendChild(makeControl(m.kind, null, function () { return d[m.key]; }, function (v) { d[m.key] = v; markDirty(); }));
      el.metaWrap.appendChild(box);
    });
    el.metaWrap.style.display = '';
  }
  function renderRaw(view) {
    var e = entry();
    if (rawStale || el.rawBox.dataset.for !== currentKey) {
      try { el.rawBox.value = JSON.stringify(e.doc, null, el.compact.checked ? 0 : 2); } catch (err) { el.rawBox.value = ''; }
      el.rawBox.dataset.for = currentKey; rawStale = false;
      el.rawMsg.textContent = '整档编辑兜底页：任何结构都能改；改完点"应用"。当前识别类型：' + e.model.adapterName;
    }
    el.rawWrap.style.display = '';
  }

  /* ---------- 校验报告 ---------- */
  function runValidate() {
    var m = model(); if (!m) return;
    var res = m.validate();
    el.report.hidden = false;
    el.reportList.innerHTML = '';
    el.reportTitle.textContent = '校验结果 · ' + entry().name + '（' + res.adapterName + '，' + m.collections.length + ' 个集合）';
    if (!res.issues.length) {
      var li = document.createElement('li'); li.className = 'ok'; li.textContent = '未发现问题：id 唯一、引用完整、结构符合规则。';
      el.reportList.appendChild(li);
    } else {
      res.issues.slice(0, 400).forEach(function (is) {
        var li = document.createElement('li');
        li.className = is.level === 'error' ? 'err' : 'warn';
        li.textContent = (is.level === 'error' ? '✗ ' : '! ') + is.text;
        el.reportList.appendChild(li);
      });
      if (res.issues.length > 400) {
        var li2 = document.createElement('li'); li2.textContent = '…另有 ' + (res.issues.length - 400) + ' 条未列出';
        el.reportList.appendChild(li2);
      }
    }
    setStatus('校验完成：' + res.issues.length + ' 条提示', false, res.issues.some(function (i) { return i.level === 'error'; }));
  }

  /* ---------- 导出 ---------- */
  function download(entryObj, silent) {
    var indent = el.compact.checked ? 0 : 2;
    var text = JSON.stringify(entryObj.doc, null, indent);
    var base = entryObj.name.replace(/\.(json|jsonc|json5|txt)$/i, '');
    var name = el.keepName.checked ? base + '.json' : base + '_copy.json';
    var url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    entryObj.dirty = false; entryObj.dirtyViews = {};
    if (!silent) { setStatus('已生成副本：' + name + '（原文件未被修改）'); }
  }

  /* ---------- 渲染总入口 ---------- */
  function render() {
    renderFileList();
    renderTabs();
    renderFilters();
    el.metaWrap.style.display = 'none'; el.rawWrap.style.display = 'none'; el.tableScroll.style.display = 'none';
    var view = currentViewObj();
    if (!view) { el.pageInfo.textContent = '第 0 / 0 页'; el.totalInfo.textContent = ''; return; }
    if (view.type === 'table') renderTable(view);
    else if (view.type === 'meta') renderMeta(view);
    else renderRaw(view);
    var e = entry();
    el.saveBtn.textContent = '保存当前文件副本' + (e && e.dirty ? ' *' : '');
    el.saveBtn.disabled = !e;
  }

  /* ---------- 事件绑定 ---------- */
  el.fileInput.addEventListener('change', function (ev) { handleFiles(ev.target.files); el.fileInput.value = ''; });
  el.fileAddBtn.addEventListener('click', function () { el.fileInput.click(); });
  el.dropZone.addEventListener('dragover', function (ev) { ev.preventDefault(); el.dropZone.style.borderColor = 'var(--gold-l)'; });
  el.dropZone.addEventListener('dragleave', function () { el.dropZone.style.borderColor = ''; });
  el.dropZone.addEventListener('drop', function (ev) {
    ev.preventDefault(); el.dropZone.style.borderColor = '';
    if (ev.dataTransfer.files.length) handleFiles(ev.dataTransfer.files);
  });
  el.clearBtn.addEventListener('click', function () {
    if (loaded.size && Array.prototype.slice.call(loaded.values()).some(function (x) { return x.dirty; }) &&
        !confirm('有未保存的修改，确定清空全部文件？')) return;
    loaded.clear(); currentKey = null; currentView = null; page = 1;
    el.report.hidden = true; render(); setStatus('已清空文件列表');
  });
  el.exportAllBtn.addEventListener('click', function () {
    if (!loaded.size) { setStatus('列表为空', false, true); return; }
    var list = Array.prototype.slice.call(loaded.values());
    list.forEach(function (e, i) { setTimeout(function () { download(e, true); }, i * 300); });
    setTimeout(function () { render(); setStatus('已导出 ' + list.length + ' 个文件副本'); }, list.length * 300);
  });
  el.search.addEventListener('input', function () { clearTimeout(searchTimer); searchTimer = setTimeout(function () { page = 1; render(); }, 180); });
  el.typeFilter.addEventListener('change', function () { page = 1; render(); });
  el.filterCol.addEventListener('change', function () {
    var view = currentViewObj();
    el.filterVal.innerHTML = ''; el.filterVal.appendChild(new Option('全部值', ''));
    if (view && view.type === 'table' && el.filterCol.value) {
      var key = el.filterCol.value, set = {}, vals = [];
      view.col.rows.forEach(function (r) {
        var v = r.item[key];
        if (v === undefined || v === null || v === '') { if (!set.__empty__) { set.__empty__ = 1; vals.push({ v: '__empty__', t: '（空）' }); } return; }
        if (isPlainObj(v) || isArr(v)) return;
        if (!set[v]) { set[v] = 1; vals.push({ v: String(v), t: String(v) }); }
      });
      vals.slice(0, 500).forEach(function (o) { el.filterVal.appendChild(new Option(o.t, o.v)); });
      el.filterVal.disabled = false;
    } else el.filterVal.disabled = true;
    page = 1; render();
  });
  el.filterVal.addEventListener('change', function () { page = 1; render(); });
  el.prevPage.addEventListener('click', function () { if (page > 1) { page--; render(); } });
  el.nextPage.addEventListener('click', function () { page++; render(); });
  el.addRowBtn.addEventListener('click', addRow);
  el.validateBtn.addEventListener('click', runValidate);
  el.saveBtn.addEventListener('click', function () { var e = entry(); if (e) { download(e); render(); } });
  el.rawApply.addEventListener('click', function () {
    var e = entry(); if (!e) return;
    try {
      e.doc = JSON.parse(el.rawBox.value);
      e.rawDirty = true; markDirty();
      rawStale = true;                    // 强制下次重渲染
      rebuild(true);
      setStatus('原始 JSON 已应用：识别为「' + e.model.adapterName + '」，' + e.model.collections.length + ' 个集合', true);
    } catch (err) { setStatus('原始 JSON 语法错误，未应用：' + err.message, false, true); }
  });
  el.rawFormat.addEventListener('click', function () {
    try { el.rawBox.value = JSON.stringify(JSON.parse(el.rawBox.value), null, el.compact.checked ? 0 : 2); setStatus('已格式化'); }
    catch (err) { setStatus('无法格式化：JSON 语法错误', false, true); }
  });
  el.compact.addEventListener('change', function () { rawStale = true; render(); });
  window.addEventListener('beforeunload', function (ev) {
    if (Array.prototype.slice.call(loaded.values()).some(function (x) { return x.dirty; })) { ev.preventDefault(); ev.returnValue = ''; }
  });

  /* ---------- 快捷载入内置数据（[data-sample] 按钮） ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('[data-sample]'), function (btn) {
    btn.addEventListener('click', function () {
      var url = btn.getAttribute('data-sample');
      var name = url.split('/').pop();
      if (loaded.has(name)) {
        var ex = loaded.get(name);
        activate(name);
        setStatus('已切换到：' + name + '（' + ex.model.adapterName + '）', ex.dirty);
        return;
      }
      setStatus('正在载入内置数据 ' + name + ' …');
      fetch(url).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      }).then(function (text) {
        ingestDoc(name, JSON.parse(text.replace(/^\uFEFF/, '')));
      }).catch(function (err) {
        setStatus('载入内置数据失败：' + err.message + '（请通过本地 HTTP 服务器访问本站，例如 python3 -m http.server）', false, true);
      });
    });
  });

  render();
})(typeof globalThis !== 'undefined' ? globalThis : window);