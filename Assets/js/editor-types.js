/* 理想之城 · 数据类型适配器（必须先于 editor.js 加载）
 * ------------------------------------------------------------------
 * 适配器只做"锦上添花"：中文列名、列顺序、下拉候选、该类型专属校验。
 * 没有任何适配器的新数据文件，editor.js 依然会自动建模出可编辑表格，
 * 所以新增数据类型时什么都不用改也能编；想更好用再往这里加一条即可。
 *
 * 适配器协议：
 *   id / name                     唯一标识 / 显示在文件列表与状态栏的类型名
 *   detect(doc, fileName)         是否属于该类型
 *   label(colKey, fieldKey)       字段中文名（返回空则回落到通用词典）
 *   order(colKey)                 字段优先顺序（未列出的字段自动追加在后）
 *   hidden(colKey)                不显示的字段（默认 []）
 *   widget(colKey, fieldKey)      覆盖控件，如 {type:'refSelect',source:'categories',
 *                                 labelField:'name',valueField:'id'} = 候选取自同文件另一集合的下拉
 *   validate(ctx)                 专属校验，返回 [{level:'error'|'warn', text}]
 *                                 ctx = {doc, fileName, collections, collection(key)}
 */
(function (global) {
  'use strict';

  // 通用字段词典：没有适配器时也能给出可读的中文表头
  var FIELD_CN = {
    id: 'ID', title: '标题', name: '名称', description: '描述', summary: '概述',
    order: '排序', category: '分类', categories: '分类表', hidden: '隐藏',
    trigger: '触发条件', completion: '完成条件', condition: '条件', conditions: '条件列表',
    prerequisites: '前置任务', mutually_exclusive: '互斥项', successors: '后续任务',
    event: '事件', events: '事件列表', action: '操作', content: '内容', extra: '补充',
    children: '子项', modules: '模块', tasks: '任务', achievements: '成就',
    instructions: '编辑说明', type: '类型', value: '值', min: '下限', max: '上限',
    path: '路径', effect: '效果'
  };

  var adapters = [

    /* ---------- 任务配置 tasks.json ---------- */
    {
      id: 'tasks',
      name: '任务配置',
      detect: function (doc) { return !!(doc && Array.isArray(doc.tasks)); },
      label: function (col, key) {
        var m = {
          tasks: { title: '任务名称', description: '任务描述', category: '所属分类', trigger: '触发条件',
                   completion: '完成条件', prerequisites: '前置任务', mutually_exclusive: '互斥任务',
                   successors: '后续任务', order: '排序' },
          categories: { name: '分类名称', order: '排序权重' }
        };
        return (m[col] && m[col][key]) || FIELD_CN[key] || key;
      },
      order: function (col) {
        if (col === 'tasks') return ['id', 'title', 'description', 'category', 'order', 'trigger',
                                     'completion', 'prerequisites', 'mutually_exclusive', 'successors'];
        if (col === 'categories') return ['id', 'name', 'order'];
        return null;
      },
      widget: function (col, key) {
        if (col === 'tasks' && key === 'category')
          return { type: 'refSelect', source: 'categories', labelField: 'name', valueField: 'id',
                   fallbackLabel: '（非分类表 id）' };
        return null;
      },
      validate: function (ctx) {
        var out = [];
        var tasks = ctx.collection('tasks');
        if (!tasks) return out;
        var cats = ctx.collection('categories');
        var ids = {};
        tasks.rows.forEach(function (r) { if (typeof r.item.id === 'string') ids[r.item.id] = 1; });
        var catIds = {};
        ((cats && cats.rows) || []).forEach(function (r) { if (typeof r.item.id === 'string') catIds[r.item.id] = 1; });

        function who(r) { return (r.item.id || '(缺 id)') + '｜' + (r.item.title || ''); }
        function findTask(id) {
          for (var i = 0; i < tasks.rows.length; i++) if (tasks.rows[i].item.id === id) return tasks.rows[i].item;
          return null;
        }
        tasks.rows.forEach(function (r) {
          var t = r.item;
          if (cats && t.category && !catIds[t.category])
            out.push({ level: 'error', text: '任务 ' + who(r) + ' 的分类 "' + t.category + '" 不在 categories 中' });
          ['prerequisites', 'mutually_exclusive', 'successors'].forEach(function (k) {
            (Array.isArray(t[k]) ? t[k] : []).forEach(function (ref) {
              if (!ids[ref]) out.push({ level: 'error', text: '任务 ' + who(r) + ' 的 ' + k + ' 引用了不存在的任务 id "' + ref + '"' });
            });
          });
          (Array.isArray(t.successors) ? t.successors : []).forEach(function (s) {
            var target = findTask(s);
            if (target && Array.isArray(target.prerequisites) && target.prerequisites.indexOf(t.id) < 0)
              out.push({ level: 'warn', text: '任务 ' + who(r) + ' 的后继 "' + s + '" 没把自身写进 prerequisites，链路不对称' });
          });
          var c = t.completion;
          if (c && c.type === 'counter' && !(c.min > 0) && !(c.value > 0))
            out.push({ level: 'warn', text: '任务 ' + who(r) + ' 的 counter 完成条件缺少 min/value' });
        });
        return out;
      }
    },

    /* ---------- 成就配置 achievements.json（categories → achievements 嵌套） ---------- */
    {
      id: 'achievements',
      name: '成就配置',
      detect: function (doc) {
        return !!(doc && Array.isArray(doc.categories) &&
          doc.categories.some(function (c) { return c && Array.isArray(c.achievements); }));
      },
      label: function (col, key) {
        var m = {
          achievements: { title: '成就名称', description: '成就描述', hidden: '是否隐藏', trigger: '触发条件', id: '成就 ID' },
          categories: { name: '分类名称' }
        };
        return (m[col] && m[col][key]) || FIELD_CN[key] || key;
      },
      order: function (col) {
        if (col === 'achievements') return ['id', 'title', 'description', 'hidden', 'trigger'];
        if (col === 'categories') return ['name', 'achievements'];
        return null;
      },
      hidden: function (col) { return col === 'categories' ? ['achievements'] : []; },
      validate: function (ctx) {
        var out = [];
        var ach = ctx.collection('achievements');
        if (!ach) return out;
        var seen = {};
        ach.rows.forEach(function (r) {
          var a = r.item;
          var who = (a.id || '(缺 id)') + '｜' + (a.title || '') + '（' + (r.crumb || '未分类') + '）';
          if (typeof a.id === 'string') {
            if (seen[a.id]) out.push({ level: 'error', text: '成就 id 重复："' + a.id + '"（出现在「' + seen[a.id] + '」与「' + r.crumb + '」）' });
            else seen[a.id] = r.crumb || '未分类';
          }
          var tg = a.trigger;
          if (!tg || typeof tg !== 'object') { out.push({ level: 'error', text: '成就 ' + who + ' 缺少 trigger 结构' }); return; }
          if (!tg.condition && !tg.type) out.push({ level: 'warn', text: '成就 ' + who + ' 的 trigger 既无 condition 也非条件树' });
          if (tg.event && Array.isArray(tg.events)) out.push({ level: 'warn', text: '成就 ' + who + ' 同时写了 event 与 events，应二选一' });
        });
        return out;
      }
    },

    /* ---------- 项目文件说明 fs_data.json（modules → children 递归树，节点带 res:// 路径） ---------- */
    {
      id: 'fs_manual',
      name: '文件说明',
      detect: function (doc) {
        return !!(doc && Array.isArray(doc.modules) && doc.modules.some(function (m) {
          return m && (m.id === 'fs_content' || (typeof m.path === 'string' && m.path.indexOf('res://') === 0));
        }));
      },
      label: function (col, key) {
        var m = {
          path: '文件路径', description: '功能描述', effect: '作用与影响',
          extra: '补充说明', summary: '概述', title: '标题', action: '操作方式'
        };
        return m[key] || FIELD_CN[key] || key;
      },
      order: function () { return ['title', 'path', 'summary', 'description', 'effect', 'extra']; },
      hidden: function () { return ['children']; },
      validate: function (ctx) {
        var out = [];
        ctx.collections.forEach(function (c) {
          var hasPath = c.rows.some(function (r) { return typeof r.item.path === 'string' && r.item.path; });
          if (!hasPath) return;
          var seen = {};
          c.rows.forEach(function (r) {
            var it = r.item;
            var who = (it.title || '(缺标题)') + '（' + (r.crumb || '顶层') + '）';
            if (!it.title || !String(it.title).trim())
              out.push({ level: 'warn', text: '「' + c.title + '」第 ' + (r.i + 1) + ' 条（' + (r.crumb || '顶层') + '）缺少标题' });
            if (typeof it.path === 'string' && it.path) {
              if (seen[it.path]) out.push({ level: 'error', text: '文件路径重复："' + it.path + '"（' + seen[it.path] + ' 与 ' + who + '）' });
              else seen[it.path] = who;
            } else if (!Array.isArray(it.children) && !it.description && !it.summary) {
              out.push({ level: 'warn', text: '节点 ' + who + ' 既无 path，也无 description / summary' });
            }
          });
        });
        return out;
      }
    },

    /* ---------- 旧版咨询面板 sample.json（第一轮交付的结构，保持兼容） ---------- */
    {
      id: 'consult',
      name: '咨询面板',
      detect: function (doc) {
        if (!(doc && Array.isArray(doc.modules) && JSON.stringify(doc).indexOf('"path"') >= 0)) return false;
        return JSON.stringify(doc).indexOf('"res://') < 0;
      },
      label: function (col, key) {
        var m = { description: '内容说明', effect: '作用效果', path: '文件路径' };
        return m[key] || FIELD_CN[key] || key;
      },
      order: function () { return ['title', 'path', 'description', 'effect', 'action', 'content', 'extra', 'summary']; },
      hidden: function () { return ['children']; }
    },
    /* ---------- 玩法说明书 game_data.json（modules → children → children 递归树） ---------- */
    {
      id: 'game_manual',
      name: '玩法说明书',
      detect: function (doc) { return !!(doc && Array.isArray(doc.modules)); },
      label: function (col, key) {
        var m = { action: '操作方式', content: '说明内容', extra: '补充提示', summary: '章节概述', title: '标题' };
        return m[key] || FIELD_CN[key] || key;
      },
      order: function () { return ['title', 'action', 'content', 'extra', 'summary']; },
      hidden: function () { return ['children']; },
      validate: function (ctx) {
        var out = [];
        ctx.collections.forEach(function (c) {
          var hasTitle = c.rows.some(function (r) { return typeof r.item.title === 'string' && r.item.title; });
          if (!hasTitle) return;
          c.rows.forEach(function (r) {
            if (!r.item.title || !String(r.item.title).trim())
              out.push({ level: 'warn', text: '「' + c.title + '」第 ' + (r.i + 1) + ' 条（' + (r.crumb || '顶层') + '）没有标题' });
          });
        });
        return out;
      }
    },

  ];

  global.EditorTypeAdapters = adapters;
  global.EditorFieldDictionary = FIELD_CN;
})(typeof globalThis !== 'undefined' ? globalThis : window);
