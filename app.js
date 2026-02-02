/* Asset Bible Viewer - local-first, no deps */
(function () {
  "use strict";

  var STORAGE_KEY = "assetBibleData_v1";
  var DEFAULT_DATA_URL = "assetBible.sample.json";

  var state = {
    data: null,
    activeSceneId: null,
    activeTags: {},
    filters: {
      sceneSearch: "",
      assetSearch: "",
      pack: "all",
      category: "all",
      priority: "all"
    }
  };

  function $(id) { return document.getElementById(id); }
  function safeText(s) { return (s == null ? "" : String(s)).trim(); }
  function norm(s) { return safeText(s).toLowerCase(); }

  function uniq(arr) {
    var map = {};
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var k = arr[i];
      if (!map[k]) { map[k] = true; out.push(k); }
    }
    return out;
  }

  function clampStr(s, n) {
    s = safeText(s);
    return s.length > n ? s.slice(0, n - 1) + "…" : s;
  }

  function loadFromStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) { return null; }
  }

  function saveToStorage(data) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) {}
  }

  function resetStorage() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
  }

  function fetchJson(url) {
    return fetch(url, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("Failed to load " + url);
      return r.json();
    });
  }

  function validateData(d) {
    return !!(d && typeof d === "object" && Array.isArray(d.scenes) && Array.isArray(d.assets));
  }

  function init() {
    wireUi();
    var stored = loadFromStorage();
    if (stored && validateData(stored)) {
      state.data = stored;
      renderAll();
      return;
    }
    fetchJson(DEFAULT_DATA_URL).then(function (d) {
      state.data = d;
      renderAll();
    }).catch(function () {
      state.data = { meta: { name: "Empty" }, scenes: [], assets: [] };
      renderAll();
    });
  }

  function wireUi() {
    $("sceneSearch").addEventListener("input", function (e) {
      state.filters.sceneSearch = e.target.value || "";
      renderScenes();
    });

    $("assetSearch").addEventListener("input", function (e) {
      state.filters.assetSearch = e.target.value || "";
      renderAssets();
    });

    $("packFilter").addEventListener("change", function (e) {
      state.filters.pack = e.target.value || "all";
      renderAssets();
    });

    $("categoryFilter").addEventListener("change", function (e) {
      state.filters.category = e.target.value || "all";
      renderAssets();
    });

    $("priorityFilter").addEventListener("change", function (e) {
      state.filters.priority = e.target.value || "all";
      renderAssets();
    });

    $("btnExport").addEventListener("click", exportJson);

    $("btnReset").addEventListener("click", function () {
      state.activeSceneId = null;
      state.activeTags = {};
      state.filters.sceneSearch = "";
      state.filters.assetSearch = "";
      state.filters.pack = "all";
      state.filters.category = "all";
      state.filters.priority = "all";
      $("sceneSearch").value = "";
      $("assetSearch").value = "";
      $("packFilter").value = "all";
      $("categoryFilter").value = "all";
      $("priorityFilter").value = "all";
      resetStorage();
      fetchJson(DEFAULT_DATA_URL).then(function (d) {
        state.data = d;
        renderAll();
      });
    });

    $("fileImport").addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;

      var reader = new FileReader();
      reader.onload = function () {
        try {
          var d = JSON.parse(reader.result);
          if (!validateData(d)) throw new Error("Invalid schema");
          state.data = d;
          saveToStorage(d);
          state.activeSceneId = null;
          state.activeTags = {};
          renderAll();
        } catch (err) {
          alert("Import failed: " + err.message);
        } finally {
          $("fileImport").value = "";
        }
      };
      reader.readAsText(f);
    });
  }

  function renderAll() {
    renderFilterOptions();
    renderScenes();
    renderTags();
    renderAssets();
    renderMeta();
  }

  function renderMeta() {
    var meta = state.data.meta || {};
    var name = safeText(meta.name) || "Asset Bible";
    var updated = safeText(meta.updated) || "";
    var source = safeText(meta.source) || "";
    $("dataMeta").textContent = "Data: " + name + (updated ? " · " + updated : "") + (source ? " · " + source : "");
  }

  function getSceneById(sceneId) {
    var scenes = state.data.scenes;
    for (var i = 0; i < scenes.length; i++) {
      if (scenes[i].id === sceneId) return scenes[i];
    }
    return null;
  }

  function assetsForScene(sceneId) {
    var a = state.data.assets;
    var out = [];
    for (var i = 0; i < a.length; i++) {
      if (!sceneId || a[i].sceneId === sceneId) out.push(a[i]);
    }
    return out;
  }

  function sceneMatchesSearch(scene, q) {
    if (!q) return true;
    q = norm(q);
    return norm(scene.name).indexOf(q) !== -1 || norm(scene.notes).indexOf(q) !== -1 || norm(scene.beat).indexOf(q) !== -1;
  }

  function renderScenes() {
    var scenes = state.data.scenes.slice();
    var q = state.filters.sceneSearch;
    var list = $("sceneList");
    list.innerHTML = "";

    list.appendChild(makeSceneButton(null, "All scenes", "All assets across the bible", state.data.assets.length));

    var visibleCount = 0;
    for (var i = 0; i < scenes.length; i++) {
      if (!sceneMatchesSearch(scenes[i], q)) continue;
      visibleCount++;
      var count = assetsForScene(scenes[i].id).length;
      list.appendChild(makeSceneButton(scenes[i].id, scenes[i].name, scenes[i].beat || scenes[i].notes || "", count));
    }

    $("sceneCount").textContent = visibleCount + " scenes";
  }

  function makeSceneButton(sceneId, name, meta, count) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "scene" + ((state.activeSceneId === sceneId) ? " scene--active" : "");
    btn.setAttribute("aria-pressed", (state.activeSceneId === sceneId) ? "true" : "false");

    btn.addEventListener("click", function () {
      state.activeSceneId = sceneId;
      state.activeTags = {};
      renderTags();
      renderAssets();
      renderScenes();
    });

    var left = document.createElement("div");
    var title = document.createElement("div");
    title.className = "scene__name";
    title.textContent = clampStr(name, 46);

    var metaEl = document.createElement("div");
    metaEl.className = "scene__meta";
    metaEl.textContent = clampStr(meta, 60);

    left.appendChild(title);
    left.appendChild(metaEl);

    var right = document.createElement("div");
    right.className = "scene__count";
    right.textContent = String(count);

    btn.appendChild(left);
    btn.appendChild(right);
    return btn;
  }

  function renderFilterOptions() {
    var assets = state.data.assets;

    var packs = ["all"].concat(uniq(assets.map(function (a) { return safeText(a.pack); }).filter(Boolean)).sort());
    fillSelect($("packFilter"), packs, "All packs");

    var categories = ["all"].concat(uniq(assets.map(function (a) { return safeText(a.category); }).filter(Boolean)).sort());
    fillSelect($("categoryFilter"), categories, "All categories");

    var priorities = ["all"].concat(uniq(assets.map(function (a) { return safeText(a.priority); }).filter(Boolean)).sort());
    fillSelect($("priorityFilter"), priorities, "All priorities");
  }

  function fillSelect(select, values, labelAll) {
    select.innerHTML = "";
    for (var i = 0; i < values.length; i++) {
      var v = values[i];
      var opt = document.createElement("option");
      opt.value = v;
      opt.textContent = (v === "all") ? labelAll : v;
      select.appendChild(opt);
    }
    select.value = "all";
  }

  function renderTags() {
    var assets = filteredAssets({ includeTags: false, includeScene: true });
    var tags = [];
    for (var i = 0; i < assets.length; i++) {
      var t = assets[i].tags || [];
      for (var j = 0; j < t.length; j++) tags.push(t[j]);
    }
    tags = uniq(tags.map(safeText).filter(Boolean)).sort();

    var root = $("tagChips");
    root.innerHTML = "";

    for (var k = 0; k < tags.length; k++) {
      var tag = tags[k];
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip";
      var pressed = !!state.activeTags[tag];
      btn.setAttribute("aria-pressed", pressed ? "true" : "false");
      btn.textContent = tag;

      (function (tagName, el) {
        el.addEventListener("click", function () {
          if (state.activeTags[tagName]) delete state.activeTags[tagName];
          else state.activeTags[tagName] = true;
          renderTags();
          renderAssets();
        });
      })(tag, btn);

      root.appendChild(btn);
    }
  }

  function filteredAssets(opts) {
    opts = opts || {};
    var includeScene = opts.includeScene !== false;
    var includeTags = opts.includeTags !== false;

    var assets = state.data.assets.slice();

    if (includeScene && state.activeSceneId) {
      assets = assets.filter(function (a) { return a.sceneId === state.activeSceneId; });
    }

    var q = norm(state.filters.assetSearch);
    if (q) {
      assets = assets.filter(function (a) {
        return (
          norm(a.name).indexOf(q) !== -1 ||
          norm(a.pack).indexOf(q) !== -1 ||
          norm(a.category).indexOf(q) !== -1 ||
          norm((a.tags || []).join(" ")).indexOf(q) !== -1 ||
          norm(a.notes).indexOf(q) !== -1
        );
      });
    }

    if (state.filters.pack !== "all") {
      assets = assets.filter(function (a) { return safeText(a.pack) === state.filters.pack; });
    }

    if (state.filters.category !== "all") {
      assets = assets.filter(function (a) { return safeText(a.category) === state.filters.category; });
    }

    if (state.filters.priority !== "all") {
      assets = assets.filter(function (a) { return safeText(a.priority) === state.filters.priority; });
    }

    if (includeTags) {
      var activeTagNames = Object.keys(state.activeTags);
      if (activeTagNames.length) {
        assets = assets.filter(function (a) {
          var at = a.tags || [];
          for (var i = 0; i < activeTagNames.length; i++) {
            if (at.indexOf(activeTagNames[i]) !== -1) return true;
          }
          return false;
        });
      }
    }

    return assets;
  }

  function renderAssets() {
    var scene = state.activeSceneId ? getSceneById(state.activeSceneId) : null;
    $("activeSceneTitle").textContent = scene ? scene.name : "All assets";
    $("activeSceneMeta").textContent = scene ? (scene.beat || scene.notes || "") : "Filtered view across the full bible";

    var assets = filteredAssets();

    var total = state.data.assets.length;
    var sceneCount = state.activeSceneId ? assetsForScene(state.activeSceneId).length : total;

    var activeTagCount = Object.keys(state.activeTags).length;
    var parts = [];
    if (state.activeSceneId) parts.push("Scene assets: " + sceneCount);
    parts.push("Showing: " + assets.length);
    if (activeTagCount) parts.push("Tags: " + activeTagCount);
    $("resultMeta").textContent = parts.join(" · ");

    var grid = $("assetGrid");
    grid.innerHTML = "";

    if (!assets.length) {
      var empty = document.createElement("div");
      empty.className = "small";
      empty.textContent = "No results. Clear filters or change scene.";
      grid.appendChild(empty);
      return;
    }

    for (var i = 0; i < assets.length; i++) {
      grid.appendChild(makeAssetCard(assets[i]));
    }
  }

  function makeAssetCard(a) {
    var card = document.createElement("article");
    card.className = "card";

    var top = document.createElement("div");
    top.className = "card__top";

    var left = document.createElement("div");
    var title = document.createElement("h3");
    title.className = "card__title";
    title.textContent = a.name || "(unnamed)";
    left.appendChild(title);

    var meta = document.createElement("div");
    meta.className = "card__meta";
    meta.textContent = [a.pack, a.category].filter(Boolean).join(" · ");
    left.appendChild(meta);

    var badges = document.createElement("div");
    badges.className = "badges";
    if (a.priority) {
      var p = document.createElement("span");
      var pNorm = norm(a.priority);
      p.className = "badge " + (pNorm === "p1" ? "badge--p1" : (pNorm === "p2" ? "badge--p2" : ""));
      p.textContent = a.priority;
      badges.appendChild(p);
    }
    if (a.sceneId) {
      var s = getSceneById(a.sceneId);
      if (s) {
        var sb = document.createElement("span");
        sb.className = "badge";
        sb.textContent = s.id;
        badges.appendChild(sb);
      }
    }

    top.appendChild(left);
    top.appendChild(badges);
    card.appendChild(top);

    if (a.notes) {
      var notes = document.createElement("p");
      notes.className = "card__notes";
      notes.textContent = a.notes;
      card.appendChild(notes);
    }

    var tags = a.tags || [];
    if (tags.length) {
      var taglist = document.createElement("div");
      taglist.className = "taglist";
      for (var i = 0; i < tags.length; i++) {
        var t = document.createElement("span");
        t.className = "tag";
        t.textContent = tags[i];
        taglist.appendChild(t);
      }
      card.appendChild(taglist);
    }

    return card;
  }

  function exportJson() {
    var data = state.data;
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    var ts = new Date().toISOString().replace(/[:.]/g, "-");
    a.href = url;
    a.download = "assetBible.export." + ts + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  init();
})();