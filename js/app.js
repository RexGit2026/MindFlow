/* ==========================================================================
   MindFlow Studio — Main UI Controller, Inspector, Search & Shortcuts
   ========================================================================== */

(function (global) {
  'use strict';

  const MindFlow = (global.MindFlow = global.MindFlow || {});

  function escapeHtml(str) {
    return (str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderSimpleMarkdown(md) {
    if (!md || !md.trim()) return '<span class="empty-hint">（尚無筆記內容）</span>';
    const lines = md.replace(/\r/g, '').split('\n');
    let html = '';
    let inList = false;

    function inlineFmt(s) {
      return escapeHtml(s)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>');
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^###\s+/.test(line)) {
        if (inList) { html += '</ul>'; inList = false; }
        html += '<h3>' + inlineFmt(line.replace(/^###\s+/, '')) + '</h3>';
      } else if (/^##\s+/.test(line)) {
        if (inList) { html += '</ul>'; inList = false; }
        html += '<h2>' + inlineFmt(line.replace(/^##\s+/, '')) + '</h2>';
      } else if (/^#\s+/.test(line)) {
        if (inList) { html += '</ul>'; inList = false; }
        html += '<h1>' + inlineFmt(line.replace(/^#\s+/, '')) + '</h1>';
      } else if (/^\s*[-*]\s+/.test(line)) {
        if (!inList) { html += '<ul>'; inList = true; }
        html += '<li>' + inlineFmt(line.replace(/^\s*[-*]\s+/, '')) + '</li>';
      } else if (!line.trim()) {
        if (inList) { html += '</ul>'; inList = false; }
      } else {
        if (inList) { html += '</ul>'; inList = false; }
        html += '<p>' + inlineFmt(line) + '</p>';
      }
    }
    if (inList) html += '</ul>';
    return html;
  }

  class MindFlowApp {
    constructor() {
      this.store = new MindFlow.MindMapStore();
      this.relationSourceId = null;
      this.editingNodeId = null;
      this.notePreviewMode = false;
      this.searchMatchIds = [];
      this.searchMatchIndex = -1;

      this.renderer = new MindFlow.MindMapRenderer(this.store, {
        onEditNode: (id) => this.startInlineEdit(id),
        onQuickAddChild: (id) => {
          const created = this.store.addChild(id);
          if (created) setTimeout(() => this.startInlineEdit(created.id), 20);
        },
        onContextMenu: (ev, id) => this.showContextMenu(ev, id),
        onCanvasClick: () => {
          this.hideContextMenu();
          this.hideExportDropdown();
          if (this.editingNodeId) this.commitInlineEdit();
          if (this.store.selectedRelId) this.store.selectRelationship(null);
        },
        onOpenNotes: () => {
          this.openInspectorTab('notes');
        },
        onPreviewImage: (dataUrl, title) => {
          this.openImagePreview(dataUrl, title);
        },
        onZoomChange: (scale) => this.syncZoomUI(scale),
        isRelationMode: () => !!this.relationSourceId,
        onRelationClick: (targetId) => this.completeRelation(targetId)
      });

      this.cacheElements();
      this.buildStaticPickers();
      this.bindToolbarEvents();
      this.bindInspectorEvents();
      this.bindSearchEvents();
      this.bindInlineEditorEvents();
      this.bindContextMenuEvents();
      this.bindModalEvents();
      this.bindKeyboardShortcuts();

      this.store.subscribe((reason) => this.onStoreUpdate(reason));

      // Initial render & fit to view
      this.applyThemeClass();
      this.syncAllUI();
      this.renderer.render();
      requestAnimationFrame(() => this.renderer.fitToView(60));
    }

    cacheElements() {
      this.el = {
        docSelect: document.getElementById('docSelect'),
        btnNewDoc: document.getElementById('btnNewDoc'),
        btnRenameDoc: document.getElementById('btnRenameDoc'),
        btnDeleteDoc: document.getElementById('btnDeleteDoc'),
        btnUndo: document.getElementById('btnUndo'),
        btnRedo: document.getElementById('btnRedo'),
        btnAddChild: document.getElementById('btnAddChild'),
        btnAddSibling: document.getElementById('btnAddSibling'),
        btnBoundary: document.getElementById('btnBoundary'),
        btnRelation: document.getElementById('btnRelation'),
        btnDeleteNode: document.getElementById('btnDeleteNode'),
        layoutSelect: document.getElementById('layoutSelect'),
        themeSelect: document.getElementById('themeSelect'),
        edgeStyleSelect: document.getElementById('edgeStyleSelect'),
        btnSearch: document.getElementById('btnSearch'),
        btnFitView: document.getElementById('btnFitView'),
        btnExpandAll: document.getElementById('btnExpandAll'),
        btnCollapseAll: document.getElementById('btnCollapseAll'),
        btnExportMenu: document.getElementById('btnExportMenu'),
        exportDropdown: document.getElementById('exportDropdown'),
        exportDirStatus: document.getElementById('exportDirStatus'),
        btnClearExportDir: document.getElementById('btnClearExportDir'),
        btnToggleInspector: document.getElementById('btnToggleInspector'),
        btnHelp: document.getElementById('btnHelp'),

        canvasContainer: document.getElementById('canvasContainer'),
        modeBanner: document.getElementById('modeBanner'),
        modeBannerText: document.getElementById('modeBannerText'),
        btnCancelMode: document.getElementById('btnCancelMode'),

        searchBar: document.getElementById('searchBar'),
        searchInput: document.getElementById('searchInput'),
        searchCount: document.getElementById('searchCount'),
        btnSearchPrev: document.getElementById('btnSearchPrev'),
        btnSearchNext: document.getElementById('btnSearchNext'),
        btnCloseSearch: document.getElementById('btnCloseSearch'),
        filterPriority: document.getElementById('filterPriority'),
        filterProgress: document.getElementById('filterProgress'),
        btnClearFilter: document.getElementById('btnClearFilter'),

        inlineEditorWrap: document.getElementById('inlineEditorWrap'),
        inlineEditor: document.getElementById('inlineEditor'),
        minimapWrap: document.getElementById('minimapWrap'),
        btnToggleMinimap: document.getElementById('btnToggleMinimap'),
        statusNodes: document.getElementById('statusNodes'),
        statusSave: document.getElementById('statusSave'),
        btnZoomOut: document.getElementById('btnZoomOut'),
        btnZoomIn: document.getElementById('btnZoomIn'),
        zoomSlider: document.getElementById('zoomSlider'),
        btnZoomReset: document.getElementById('btnZoomReset'),

        inspectorPanel: document.getElementById('inspectorPanel'),
        inspectorEmpty: document.getElementById('inspectorEmpty'),
        inspectorBody: document.getElementById('inspectorBody'),
        selectedNodeLevel: document.getElementById('selectedNodeLevel'),
        inspectorTitleInput: document.getElementById('inspectorTitleInput'),
        priorityPicker: document.getElementById('priorityPicker'),
        btnClearPriority: document.getElementById('btnClearPriority'),
        progressPicker: document.getElementById('progressPicker'),
        btnClearProgress: document.getElementById('btnClearProgress'),
        iconPicker: document.getElementById('iconPicker'),
        btnClearIcons: document.getElementById('btnClearIcons'),
        tagInput: document.getElementById('tagInput'),
        btnAddTag: document.getElementById('btnAddTag'),
        tagList: document.getElementById('tagList'),
        btnInspectorAddRel: document.getElementById('btnInspectorAddRel'),
        relationList: document.getElementById('relationList'),

        noteTextarea: document.getElementById('noteTextarea'),
        notePreview: document.getElementById('notePreview'),
        btnToggleNotePreview: document.getElementById('btnToggleNotePreview'),
        btnUploadImage: document.getElementById('btnUploadImage'),
        btnClearImage: document.getElementById('btnClearImage'),
        inspectorImagePreviewWrap: document.getElementById('inspectorImagePreviewWrap'),
        inspectorImageThumb: document.getElementById('inspectorImageThumb'),
        nodeImgWidthSlider: document.getElementById('nodeImgWidthSlider'),
        nodeImgWidthVal: document.getElementById('nodeImgWidthVal'),
        linkUrlInput: document.getElementById('linkUrlInput'),
        linkLabelInput: document.getElementById('linkLabelInput'),
        btnSaveLink: document.getElementById('btnSaveLink'),
        btnOpenLink: document.getElementById('btnOpenLink'),
        btnClearLink: document.getElementById('btnClearLink'),

        nodeShapeSelect: document.getElementById('nodeShapeSelect'),
        nodeFontSizeSelect: document.getElementById('nodeFontSizeSelect'),
        nodeWidthSlider: document.getElementById('nodeWidthSlider'),
        nodeWidthVal: document.getElementById('nodeWidthVal'),
        btnAutoWidth: document.getElementById('btnAutoWidth'),
        btnResetStyle: document.getElementById('btnResetStyle'),
        fillColorSwatches: document.getElementById('fillColorSwatches'),
        textColorSwatches: document.getElementById('textColorSwatches'),
        branchColorSwatches: document.getElementById('branchColorSwatches'),
        boundaryToggle: document.getElementById('boundaryToggle'),
        boundaryOptions: document.getElementById('boundaryOptions'),
        boundaryLabelInput: document.getElementById('boundaryLabelInput'),
        boundaryStyleSelect: document.getElementById('boundaryStyleSelect'),
        boundaryColorSwatches: document.getElementById('boundaryColorSwatches'),

        contextMenu: document.getElementById('contextMenu'),
        helpModal: document.getElementById('helpModal'),
        mdModal: document.getElementById('mdModal'),
        imageModal: document.getElementById('imageModal'),
        imageModalTitle: document.getElementById('imageModalTitle'),
        imageModalImg: document.getElementById('imageModalImg'),
        mdPasteInput: document.getElementById('mdPasteInput'),
        btnConfirmMdPaste: document.getElementById('btnConfirmMdPaste'),
        fileInputImage: document.getElementById('fileInputImage'),
        fileInputMmap: document.getElementById('fileInputMmap'),
        fileInputJson: document.getElementById('fileInputJson'),
        fileInputMd: document.getElementById('fileInputMd'),
        toastContainer: document.getElementById('toastContainer')
      };
    }

    toast(msg) {
      const div = document.createElement('div');
      div.className = 'toast';
      div.textContent = msg;
      this.el.toastContainer.appendChild(div);
      setTimeout(() => {
        div.style.opacity = '0';
        div.style.transition = 'opacity 0.25s';
        setTimeout(() => div.remove(), 260);
      }, 2200);
    }

    buildStaticPickers() {
      // Icon picker
      MindFlow.ICONS.forEach((icon) => {
        const btn = document.createElement('button');
        btn.className = 'emoji-btn';
        btn.dataset.icon = icon;
        btn.textContent = icon;
        btn.title = '切換圖示 ' + icon;
        btn.addEventListener('click', () => {
          this.store.updateNode(null, (n) => {
            const idx = n.icons.indexOf(icon);
            if (idx >= 0) n.icons.splice(idx, 1);
            else if (n.icons.length < 4) n.icons.push(icon);
            else this.toast('每個節點最多可放 4 個圖示');
          });
        });
        this.el.iconPicker.appendChild(btn);
      });

      const makeSwatches = (container, colors, onPick) => {
        colors.forEach((c) => {
          const btn = document.createElement('button');
          btn.className = 'swatch' + (c === '' ? ' swatch-auto' : '');
          btn.dataset.color = c;
          if (c) btn.style.backgroundColor = c;
          btn.title = c || '預設自動';
          btn.addEventListener('click', () => onPick(c));
          container.appendChild(btn);
        });
      };

      makeSwatches(this.el.fillColorSwatches, MindFlow.COLOR_SWATCHES.fill, (c) => {
        this.store.updateNode(null, (n) => { n.style.fill = c; });
      });
      makeSwatches(this.el.textColorSwatches, MindFlow.COLOR_SWATCHES.text, (c) => {
        this.store.updateNode(null, (n) => { n.style.textColor = c; });
      });
      makeSwatches(this.el.branchColorSwatches, MindFlow.COLOR_SWATCHES.branch, (c) => {
        this.store.updateNode(null, (n) => { n.style.branchColor = c; });
      });
      makeSwatches(this.el.boundaryColorSwatches, MindFlow.COLOR_SWATCHES.boundary, (c) => {
        this.store.updateNode(null, (n) => {
          if (!n.boundary) n.boundary = { enabled: true, label: '', style: 'dashed', color: c };
          else n.boundary.color = c;
        });
      });
    }

    onStoreUpdate(reason) {
      this.applyThemeClass();
      this.syncAllUI();
      if (this.isFilterActive()) {
        this.runSearchAndFilter(false);
      } else {
        this.renderer.render();
      }
      if (reason === 'doc-switch' || reason === 'layout') {
        requestAnimationFrame(() => this.renderer.fitToView(60));
      }
      if (reason !== 'select') {
        if (this.store.storageWarning) {
          this.el.statusSave.textContent = '儲存空間接近上限（建議匯出 JSON 備份）';
          this.el.statusSave.style.color = '#f59e0b';
        } else {
          this.el.statusSave.textContent = '已自動儲存';
          this.el.statusSave.style.color = '';
        }
      }
    }

    applyThemeClass() {
      const doc = this.store.getDoc();
      if (!doc) return;
      document.body.className = 'theme-' + (doc.theme || 'classic');
    }

    syncAllUI() {
      const doc = this.store.getDoc();
      if (!doc) return;

      // Document select
      this.el.docSelect.innerHTML = '';
      this.store.docs.forEach((d) => {
        const opt = document.createElement('option');
        opt.value = d.id;
        opt.textContent = d.title;
        if (d.id === doc.id) opt.selected = true;
        this.el.docSelect.appendChild(opt);
      });

      this.el.layoutSelect.value = doc.layout || 'mindmap';
      this.el.themeSelect.value = doc.theme || 'classic';
      this.el.edgeStyleSelect.value = doc.edgeStyle || 'bezier';

      this.el.btnUndo.disabled = !this.store.canUndo();
      this.el.btnRedo.disabled = !this.store.canRedo();

      const selNode = MindFlow.findNode(doc.root, this.store.selectedNodeId);
      const isRoot = selNode && selNode.id === doc.root.id;
      this.el.btnDeleteNode.disabled = !this.store.selectedRelId && (!selNode || isRoot);
      this.el.btnAddSibling.disabled = !selNode || isRoot;
      this.el.btnBoundary.classList.toggle('active', !!(selNode && selNode.boundary && selNode.boundary.enabled));

      this.el.statusNodes.textContent = '節點: ' + MindFlow.countNodes(doc.root);
      this.syncInspector(doc, selNode);
    }

    syncZoomUI(scale) {
      const pct = Math.round(scale * 100);
      this.el.zoomSlider.value = String(Math.max(25, Math.min(200, pct)));
      this.el.btnZoomReset.textContent = pct + '%';
    }

    syncInspector(doc, node) {
      if (!node) {
        this.el.inspectorEmpty.classList.remove('hidden');
        this.el.inspectorBody.classList.add('hidden');
        return;
      }
      this.el.inspectorEmpty.classList.add('hidden');
      this.el.inspectorBody.classList.remove('hidden');

      const depth = MindFlow.findDepth(doc.root, node.id);
      this.el.selectedNodeLevel.textContent = depth === 0 ? '中心主題' : depth === 1 ? '主要分支' : '第 ' + depth + ' 層子主題';

      if (document.activeElement !== this.el.inspectorTitleInput) {
        this.el.inspectorTitleInput.value = node.text || '';
      }

      // Priority
      this.el.priorityPicker.querySelectorAll('.prio-btn').forEach((btn) => {
        btn.classList.toggle('selected', Number(btn.dataset.prio) === node.priority);
      });

      // Progress
      this.el.progressPicker.querySelectorAll('.prog-btn').forEach((btn) => {
        btn.classList.toggle('selected', node.progress !== null && Number(btn.dataset.prog) === node.progress);
      });

      // Icons
      this.el.iconPicker.querySelectorAll('.emoji-btn').forEach((btn) => {
        btn.classList.toggle('selected', (node.icons || []).includes(btn.dataset.icon));
      });

      // Tags
      this.el.tagList.innerHTML = '';
      if (!node.tags || !node.tags.length) {
        this.el.tagList.innerHTML = '<span class="empty-hint">尚未加入標籤</span>';
      } else {
        node.tags.forEach((tag) => {
          const chip = document.createElement('span');
          chip.className = 'tag-chip';
          chip.innerHTML = '#' + escapeHtml(tag) + ' <button title="移除">×</button>';
          chip.querySelector('button').addEventListener('click', () => {
            this.store.updateNode(node.id, (n) => {
              n.tags = n.tags.filter((t) => t !== tag);
            });
          });
          this.el.tagList.appendChild(chip);
        });
      }

      // Relationships connected to this node
      const rels = (doc.relationships || []).filter((r) => r.fromId === node.id || r.toId === node.id);
      this.el.relationList.innerHTML = '';
      if (!rels.length) {
        this.el.relationList.innerHTML = '<span class="empty-hint">此節點目前無關聯箭頭</span>';
      } else {
        rels.forEach((rel) => {
          const otherId = rel.fromId === node.id ? rel.toId : rel.fromId;
          const other = MindFlow.findNode(doc.root, otherId);
          const dirLabel = rel.fromId === node.id ? '指向 → ' : '來自 ← ';
          const card = document.createElement('div');
          card.className = 'relation-card';
          card.innerHTML =
            '<div class="relation-card-top"><span>' + dirLabel + '<strong>' + escapeHtml(other ? other.text : '未知節點') + '</strong></span>' +
            '<span style="display:flex;gap:8px;flex-shrink:0;">' +
            '<button class="btn-link-xs btn-rel-reset" title="將關聯線恢復為預設弧度">重設曲線</button>' +
            '<button class="btn-link-xs btn-rel-del" style="color:var(--danger)">刪除</button>' +
            '</span></div>' +
            '<input class="relation-label-input" type="text" placeholder="關聯說明文字..." />';
          const input = card.querySelector('input');
          input.value = rel.label || '';
          input.addEventListener('change', () => {
            this.store.updateRelationship(rel.id, { label: input.value.trim() });
          });
          card.querySelector('.btn-rel-reset').addEventListener('click', () => {
            this.store.updateRelationship(rel.id, { cp1: null, cp2: null });
            this.toast('已重設關聯線曲線');
          });
          card.querySelector('.btn-rel-del').addEventListener('click', () => {
            this.store.deleteRelationship(rel.id);
          });
          this.el.relationList.appendChild(card);
        });
      }

      // Image
      if (node.image && node.image.dataUrl) {
        this.el.inspectorImagePreviewWrap.classList.remove('hidden');
        this.el.inspectorImageThumb.src = node.image.dataUrl;
        const iw = Math.max(60, Math.min(560, Math.round(Number(node.image.width) || 240)));
        this.el.nodeImgWidthSlider.value = String(iw);
        this.el.nodeImgWidthVal.textContent = iw + ' px';
      } else {
        this.el.inspectorImagePreviewWrap.classList.add('hidden');
        this.el.inspectorImageThumb.removeAttribute('src');
      }

      // Notes
      if (document.activeElement !== this.el.noteTextarea) {
        this.el.noteTextarea.value = node.note || '';
      }
      if (this.notePreviewMode) {
        this.el.notePreview.innerHTML = renderSimpleMarkdown(node.note || '');
      }

      // Link
      if (document.activeElement !== this.el.linkUrlInput) {
        this.el.linkUrlInput.value = node.link ? (node.link.url || '') : '';
      }
      if (document.activeElement !== this.el.linkLabelInput) {
        this.el.linkLabelInput.value = node.link ? (node.link.label || '') : '';
      }
      if (node.link && node.link.url) {
        const safeUrl = /^https?:\/\//i.test(node.link.url) ? node.link.url : 'https://' + node.link.url;
        this.el.btnOpenLink.href = safeUrl;
        this.el.btnOpenLink.classList.remove('hidden');
      } else {
        this.el.btnOpenLink.classList.add('hidden');
      }

      // Style
      const st = node.style || {};
      this.el.nodeShapeSelect.value = st.shape || '';
      this.el.nodeFontSizeSelect.value = st.fontSize || '';
      const layoutItem = this.renderer.layout && this.renderer.layout.nodes.get(node.id);
      const curBoxW = st.width ? Number(st.width) : (layoutItem ? layoutItem.width : 160);
      this.el.nodeWidthSlider.value = String(Math.max(80, Math.min(640, Math.round(curBoxW))));
      this.el.nodeWidthVal.textContent = st.width ? (Math.round(Number(st.width)) + ' px') : '自動';

      const syncSwatches = (container, val) => {
        container.querySelectorAll('.swatch').forEach((s) => {
          s.classList.toggle('selected', s.dataset.color === (val || ''));
        });
      };
      syncSwatches(this.el.fillColorSwatches, st.fill);
      syncSwatches(this.el.textColorSwatches, st.textColor);
      syncSwatches(this.el.branchColorSwatches, st.branchColor);

      // Boundary
      const bEnabled = !!(node.boundary && node.boundary.enabled);
      this.el.boundaryToggle.checked = bEnabled;
      this.el.boundaryOptions.classList.toggle('hidden', !bEnabled);
      if (bEnabled) {
        if (document.activeElement !== this.el.boundaryLabelInput) {
          this.el.boundaryLabelInput.value = node.boundary.label || '';
        }
        this.el.boundaryStyleSelect.value = node.boundary.style || 'dashed';
        syncSwatches(this.el.boundaryColorSwatches, node.boundary.color || '#3b82f6');
      }
    }

    openInspectorTab(tabName) {
      this.el.inspectorPanel.classList.remove('closed');
      this.el.btnToggleInspector.classList.add('active');
      document.querySelectorAll('.inspector-tab').forEach((t) => {
        t.classList.toggle('active', t.dataset.tab === tabName);
      });
      document.querySelectorAll('.tab-pane').forEach((p) => {
        p.classList.toggle('active', p.dataset.pane === tabName);
      });
    }

    /* ----------------------------------------------------------------------
       Toolbar & File Management Events
       ---------------------------------------------------------------------- */
    bindToolbarEvents() {
      this.el.docSelect.addEventListener('change', () => {
        this.store.switchDoc(this.el.docSelect.value);
      });

      this.el.btnNewDoc.addEventListener('click', () => {
        const name = prompt('請輸入新心智圖名稱：', '新專案心智圖');
        if (name === null) return;
        const doc = MindFlow.createBlankDoc(name.trim() || '未命名心智圖');
        this.store.addDoc(doc);
        this.toast('已建立心智圖「' + doc.title + '」');
      });

      this.el.btnRenameDoc.addEventListener('click', () => {
        const doc = this.store.getDoc();
        const next = prompt('重新命名目前心智圖：', doc.title);
        if (next && next.trim()) {
          this.store.renameActiveDoc(next.trim());
          this.toast('已更新檔案名稱');
        }
      });

      this.el.btnDeleteDoc.addEventListener('click', () => {
        if (this.store.docs.length <= 1) {
          this.toast('至少需保留一份心智圖檔案');
          return;
        }
        const doc = this.store.getDoc();
        if (confirm('確定要刪除心智圖「' + doc.title + '」嗎？此動作無法復原。')) {
          this.store.deleteActiveDoc();
          this.toast('已刪除檔案');
        }
      });

      this.el.btnUndo.addEventListener('click', () => this.store.undo());
      this.el.btnRedo.addEventListener('click', () => this.store.redo());

      this.el.btnAddChild.addEventListener('click', () => {
        const created = this.store.addChild();
        if (created) setTimeout(() => this.startInlineEdit(created.id), 20);
      });

      this.el.btnAddSibling.addEventListener('click', () => {
        const created = this.store.addSibling();
        if (created) setTimeout(() => this.startInlineEdit(created.id), 20);
      });

      this.el.btnBoundary.addEventListener('click', () => this.toggleSelectedBoundary());

      this.el.btnRelation.addEventListener('click', () => {
        if (this.relationSourceId) {
          this.cancelRelationMode();
        } else {
          this.startRelationMode(this.store.selectedNodeId);
        }
      });

      this.el.btnCancelMode.addEventListener('click', () => this.cancelRelationMode());

      this.el.btnDeleteNode.addEventListener('click', () => {
        if (!this.store.deleteSelected()) {
          this.toast('中心主題不可刪除');
        }
      });

      this.el.layoutSelect.addEventListener('change', () => {
        const val = this.el.layoutSelect.value;
        this.store.mutate((d) => { d.layout = val; }, 'layout');
      });

      this.el.themeSelect.addEventListener('change', () => {
        const val = this.el.themeSelect.value;
        this.store.mutate((d) => { d.theme = val; }, 'theme');
      });

      this.el.edgeStyleSelect.addEventListener('change', () => {
        const val = this.el.edgeStyleSelect.value;
        this.store.mutate((d) => { d.edgeStyle = val; }, 'edge-style');
      });

      this.el.btnSearch.addEventListener('click', () => this.toggleSearchBar());
      this.el.btnFitView.addEventListener('click', () => this.renderer.fitToView(60));
      this.el.btnExpandAll.addEventListener('click', () => this.store.expandAll());
      this.el.btnCollapseAll.addEventListener('click', () => this.store.collapseToLevel(1));

      this.el.btnToggleInspector.addEventListener('click', () => {
        const closed = this.el.inspectorPanel.classList.toggle('closed');
        this.el.btnToggleInspector.classList.toggle('active', !closed);
      });

      this.el.btnHelp.addEventListener('click', () => {
        this.el.helpModal.classList.remove('hidden');
      });

      // Zoom Controls & Minimap toggle
      this.el.btnZoomOut.addEventListener('click', () => this.renderer.setZoom(this.renderer.scale - 0.15));
      this.el.btnZoomIn.addEventListener('click', () => this.renderer.setZoom(this.renderer.scale + 0.15));
      this.el.btnZoomReset.addEventListener('click', () => this.renderer.setZoom(1));
      this.el.zoomSlider.addEventListener('input', () => {
        this.renderer.setZoom(Number(this.el.zoomSlider.value) / 100);
      });
      this.el.btnToggleMinimap.addEventListener('click', () => {
        const collapsed = this.el.minimapWrap.classList.toggle('collapsed');
        this.el.btnToggleMinimap.textContent = collapsed ? '+' : '—';
      });

      // Export/Import Dropdown
      this.el.btnExportMenu.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.syncExportDirUI();
        const rect = this.el.btnExportMenu.getBoundingClientRect();
        this.el.exportDropdown.style.top = (rect.bottom + 6) + 'px';
        this.el.exportDropdown.style.right = Math.max(12, window.innerWidth - rect.right) + 'px';
        this.el.exportDropdown.classList.toggle('hidden');
      });

      this.el.exportDropdown.addEventListener('click', (ev) => {
        ev.stopPropagation();
      });

      this.el.exportDropdown.querySelectorAll('[data-action]').forEach((item) => {
        item.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const action = item.dataset.action;
          if (action !== 'clear-export-dir') {
            this.hideExportDropdown();
          }
          this.handleIOAction(action);
        });
      });

      this.el.fileInputImage.addEventListener('change', async (ev) => {
        const file = ev.target.files[0];
        if (!file) return;
        await this.attachImageToNode(file, this.store.selectedNodeId);
        ev.target.value = '';
      });

      this.el.fileInputMmap.addEventListener('change', async (ev) => {
        const file = ev.target.files[0];
        if (!file) return;
        try {
          const doc = await MindFlow.IO.parseMindManagerFile(file);
          this.store.addDoc(doc);
          this.toast('已成功匯入 MindManager 檔案「' + doc.title + '」');
        } catch (err) {
          alert('匯入 MindManager 檔案失敗：' + (err && err.message ? err.message : '未知錯誤'));
        }
        ev.target.value = '';
      });

      this.el.fileInputJson.addEventListener('change', (ev) => {
        const file = ev.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const doc = MindFlow.IO.parseJsonDoc(reader.result);
            this.store.addDoc(doc);
            this.toast('已成功匯入專案「' + doc.title + '」');
          } catch (err) {
            alert('匯入 JSON 失敗：' + err.message);
          }
        };
        reader.readAsText(file, 'utf-8');
        ev.target.value = '';
      });

      this.el.fileInputMd.addEventListener('change', (ev) => {
        const file = ev.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const doc = MindFlow.IO.parseMarkdownToDoc(reader.result, file.name.replace(/\.[^.]+$/, ''));
            this.store.addDoc(doc);
            this.toast('已從 Markdown 建立「' + doc.title + '」');
          } catch (err) {
            alert('匯入 Markdown 失敗：' + err.message);
          }
        };
        reader.readAsText(file, 'utf-8');
        ev.target.value = '';
      });

      document.addEventListener('click', () => {
        this.hideExportDropdown();
        this.hideContextMenu();
      });
    }

    hideExportDropdown() {
      this.el.exportDropdown.classList.add('hidden');
    }

    syncExportDirUI() {
      const dirName = MindFlow.IO.getExportDirectoryName();
      if (dirName) {
        this.el.exportDirStatus.textContent = '📁 預設目錄：' + dirName;
        this.el.btnClearExportDir.classList.remove('hidden');
      } else if (MindFlow.IO.supportsSaveFilePicker()) {
        this.el.exportDirStatus.textContent = '每次匯出彈出「另存新檔」選擇目錄';
        this.el.btnClearExportDir.classList.add('hidden');
      } else {
        this.el.exportDirStatus.textContent = 'file:// 模式（改用「啟動 MindFlow.bat」可選目錄）';
        this.el.btnClearExportDir.classList.add('hidden');
      }
    }

    reportExportResult(res, label) {
      if (!res || res.status === 'cancelled') return;
      if (res.status === 'saved') {
        this.toast('已儲存' + label + '：' + res.location);
      } else if (res.status === 'fallback') {
        if (res.reason === 'file-protocol') {
          this.toast('已下載' + label + '（改由「啟動 MindFlow.bat」開啟即可直接選擇儲存目錄）');
        } else {
          this.toast('已下載' + label);
        }
      }
    }

    async handleIOAction(action) {
      const doc = this.store.getDoc();
      try {
        if (action === 'pick-export-dir') {
          const res = await MindFlow.IO.pickExportDirectory();
          this.syncExportDirUI();
          if (res.status === 'picked') {
            this.toast('已設定預設匯出目錄：' + res.name);
          } else if (res.status === 'unsupported') {
            alert(
              '瀏覽器在直接開啟本機 HTML (file://) 時，基於安全性限制不允許網頁開啟資料夾選擇視窗。\n\n' +
              '解決方式（擇一即可）：\n' +
              '1. 雙擊 Mindmap 資料夾內的「啟動 MindFlow.bat」（免安裝任何程式），即可在匯出時自由選擇儲存目錄或設定預設目錄。\n' +
              '2. 或於 Edge / Chrome 設定 → 下載 → 開啟「每次下載前詢問每個檔案的儲存位置」。'
            );
          }
        } else if (action === 'clear-export-dir') {
          MindFlow.IO.clearExportDirectory();
          this.syncExportDirUI();
          this.toast('已恢復每次匯出時詢問儲存目錄');
        } else if (action === 'export-json') {
          const res = await MindFlow.IO.exportJson(doc);
          this.reportExportResult(res, '專案 JSON');
        } else if (action === 'export-md') {
          const res = await MindFlow.IO.exportMarkdown(doc);
          this.reportExportResult(res, ' Markdown 大綱');
        } else if (action === 'export-svg') {
          const res = await MindFlow.IO.exportSvg(this.renderer, doc);
          this.reportExportResult(res, ' SVG 向量圖檔');
        } else if (action === 'export-png') {
          const res = await MindFlow.IO.exportPng(this.renderer, doc);
          this.reportExportResult(res, '高解析 PNG 圖片');
        } else if (action === 'import-mmap') {
          this.el.fileInputMmap.click();
        } else if (action === 'import-json') {
          this.el.fileInputJson.click();
        } else if (action === 'import-md') {
          this.el.fileInputMd.click();
        } else if (action === 'import-md-paste') {
          this.el.mdPasteInput.value = '';
          this.el.mdModal.classList.remove('hidden');
          setTimeout(() => this.el.mdPasteInput.focus(), 50);
        }
      } catch (err) {
        alert('檔案操作發生錯誤：' + (err && err.message ? err.message : '未知錯誤'));
      }
    }

    /* ----------------------------------------------------------------------
       Inspector Panel Events
       ---------------------------------------------------------------------- */
    bindInspectorEvents() {
      document.querySelectorAll('.inspector-tab').forEach((tab) => {
        tab.addEventListener('click', () => this.openInspectorTab(tab.dataset.tab));
      });

      this.el.inspectorTitleInput.addEventListener('change', () => {
        const val = this.el.inspectorTitleInput.value.trim();
        if (val) this.store.updateNode(null, (n) => { n.text = val; });
      });

      // Priority buttons
      this.el.priorityPicker.querySelectorAll('.prio-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const prio = Number(btn.dataset.prio);
          this.store.updateNode(null, (n) => {
            n.priority = n.priority === prio ? null : prio;
          });
        });
      });
      this.el.btnClearPriority.addEventListener('click', () => {
        this.store.updateNode(null, (n) => { n.priority = null; });
      });

      // Progress buttons
      this.el.progressPicker.querySelectorAll('.prog-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const prog = Number(btn.dataset.prog);
          this.store.updateNode(null, (n) => {
            n.progress = n.progress === prog ? null : prog;
          });
        });
      });
      this.el.btnClearProgress.addEventListener('click', () => {
        this.store.updateNode(null, (n) => { n.progress = null; });
      });

      this.el.btnClearIcons.addEventListener('click', () => {
        this.store.updateNode(null, (n) => { n.icons = []; });
      });

      // Tags
      const addTag = () => {
        const raw = this.el.tagInput.value.trim().replace(/^#/, '');
        if (!raw) return;
        this.store.updateNode(null, (n) => {
          if (!n.tags.includes(raw)) n.tags.push(raw);
        });
        this.el.tagInput.value = '';
      };
      this.el.btnAddTag.addEventListener('click', addTag);
      this.el.tagInput.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          addTag();
        }
      });

      // Add Relationship from inspector
      this.el.btnInspectorAddRel.addEventListener('click', () => {
        this.startRelationMode(this.store.selectedNodeId);
      });

      // Topic Image controls
      this.el.btnUploadImage.addEventListener('click', () => {
        this.el.fileInputImage.click();
      });

      this.el.btnClearImage.addEventListener('click', () => {
        this.store.updateNode(null, (n) => { n.image = null; });
        this.toast('已移除節點圖片');
      });

      this.el.inspectorImageThumb.addEventListener('click', () => {
        const doc = this.store.getDoc();
        const node = MindFlow.findNode(doc.root, this.store.selectedNodeId);
        if (node && node.image && node.image.dataUrl) {
          this.openImagePreview(node.image.dataUrl, node.text);
        }
      });

      let imgSliderOrigW = null;
      this.el.nodeImgWidthSlider.addEventListener('pointerdown', () => {
        const doc = this.store.getDoc();
        const node = MindFlow.findNode(doc.root, this.store.selectedNodeId);
        imgSliderOrigW = (node && node.image) ? node.image.width : null;
      });

      this.el.nodeImgWidthSlider.addEventListener('input', () => {
        const w = Number(this.el.nodeImgWidthSlider.value);
        this.el.nodeImgWidthVal.textContent = w + ' px';
        const doc = this.store.getDoc();
        const node = MindFlow.findNode(doc.root, this.store.selectedNodeId);
        if (node && node.image) {
          node.image.width = w;
          this.renderer.render();
        }
      });

      this.el.nodeImgWidthSlider.addEventListener('change', () => {
        const w = Number(this.el.nodeImgWidthSlider.value);
        const doc = this.store.getDoc();
        const node = MindFlow.findNode(doc.root, this.store.selectedNodeId);
        if (node && node.image && imgSliderOrigW !== null) {
          node.image.width = imgSliderOrigW;
        }
        imgSliderOrigW = null;
        this.store.updateNode(null, (n) => {
          if (n.image) n.image.width = w;
        }, 'resize-image');
      });

      // Notes
      this.el.noteTextarea.addEventListener('change', () => {
        const val = this.el.noteTextarea.value;
        this.store.updateNode(null, (n) => { n.note = val; });
      });

      this.el.btnToggleNotePreview.addEventListener('click', () => {
        this.notePreviewMode = !this.notePreviewMode;
        this.el.btnToggleNotePreview.textContent = this.notePreviewMode ? '編輯' : '預覽';
        this.el.noteTextarea.classList.toggle('hidden', this.notePreviewMode);
        this.el.notePreview.classList.toggle('hidden', !this.notePreviewMode);
        if (this.notePreviewMode) {
          this.el.notePreview.innerHTML = renderSimpleMarkdown(this.el.noteTextarea.value);
        }
      });

      // Hyperlink
      this.el.btnSaveLink.addEventListener('click', () => {
        const url = this.el.linkUrlInput.value.trim();
        const label = this.el.linkLabelInput.value.trim();
        if (!url) {
          this.store.updateNode(null, (n) => { n.link = null; });
          this.toast('已移除超連結');
          return;
        }
        this.store.updateNode(null, (n) => { n.link = { url: url, label: label }; });
        this.toast('已套用超連結');
      });

      this.el.btnClearLink.addEventListener('click', () => {
        this.el.linkUrlInput.value = '';
        this.el.linkLabelInput.value = '';
        this.store.updateNode(null, (n) => { n.link = null; });
        this.toast('已移除超連結');
      });

      // Style
      this.el.nodeShapeSelect.addEventListener('change', () => {
        this.store.updateNode(null, (n) => { n.style.shape = this.el.nodeShapeSelect.value; });
      });

      this.el.nodeFontSizeSelect.addEventListener('change', () => {
        this.store.updateNode(null, (n) => { n.style.fontSize = this.el.nodeFontSizeSelect.value; });
      });

      let sliderOrigWidth = null;
      this.el.nodeWidthSlider.addEventListener('pointerdown', () => {
        const doc = this.store.getDoc();
        const node = MindFlow.findNode(doc.root, this.store.selectedNodeId);
        sliderOrigWidth = node ? (node.style.width || '') : '';
      });

      this.el.nodeWidthSlider.addEventListener('input', () => {
        const w = Number(this.el.nodeWidthSlider.value);
        this.el.nodeWidthVal.textContent = w + ' px';
        const doc = this.store.getDoc();
        const node = MindFlow.findNode(doc.root, this.store.selectedNodeId);
        if (node) {
          node.style.width = w;
          this.renderer.render();
        }
      });

      this.el.nodeWidthSlider.addEventListener('change', () => {
        const w = Number(this.el.nodeWidthSlider.value);
        const doc = this.store.getDoc();
        const node = MindFlow.findNode(doc.root, this.store.selectedNodeId);
        if (node && sliderOrigWidth !== null) {
          node.style.width = sliderOrigWidth;
        }
        sliderOrigWidth = null;
        this.store.updateNode(null, (n) => { n.style.width = w; }, 'resize-node');
      });

      this.el.btnAutoWidth.addEventListener('click', () => {
        this.store.updateNode(null, (n) => { n.style.width = ''; }, 'resize-node');
        this.toast('已恢復自動方格寬度');
      });

      this.el.btnResetStyle.addEventListener('click', () => {
        this.store.updateNode(null, (n) => {
          n.style = { shape: '', fill: '', textColor: '', branchColor: '', fontSize: '', width: '' };
        });
        this.toast('已重設節點外觀');
      });

      // Boundary
      this.el.boundaryToggle.addEventListener('change', () => {
        const enabled = this.el.boundaryToggle.checked;
        this.store.updateNode(null, (n) => {
          if (enabled) {
            n.boundary = Object.assign({ label: '', style: 'dashed', color: '#3b82f6' }, n.boundary || {}, { enabled: true });
          } else if (n.boundary) {
            n.boundary.enabled = false;
          }
        });
      });

      this.el.boundaryLabelInput.addEventListener('change', () => {
        const lbl = this.el.boundaryLabelInput.value.trim();
        this.store.updateNode(null, (n) => {
          if (n.boundary) n.boundary.label = lbl;
        });
      });

      this.el.boundaryStyleSelect.addEventListener('change', () => {
        const st = this.el.boundaryStyleSelect.value;
        this.store.updateNode(null, (n) => {
          if (n.boundary) n.boundary.style = st;
        });
      });
    }

    toggleSelectedBoundary() {
      const doc = this.store.getDoc();
      const node = MindFlow.findNode(doc.root, this.store.selectedNodeId);
      if (!node) return;
      const next = !(node.boundary && node.boundary.enabled);
      this.store.updateNode(node.id, (n) => {
        if (next) {
          n.boundary = Object.assign({ label: '', style: 'dashed', color: '#3b82f6' }, n.boundary || {}, { enabled: true });
        } else if (n.boundary) {
          n.boundary.enabled = false;
        }
      });
      this.toast(next ? '已為節點加上外框' : '已移除節點外框');
    }

    /* ----------------------------------------------------------------------
       Relationship Interactive Mode
       ---------------------------------------------------------------------- */
    startRelationMode(fromId) {
      const doc = this.store.getDoc();
      const node = MindFlow.findNode(doc.root, fromId || this.store.selectedNodeId);
      if (!node) {
        this.toast('請先選取起始節點');
        return;
      }
      this.relationSourceId = node.id;
      this.el.modeBannerText.textContent = '關聯線模式：由「' + node.text + '」出發，請點擊目標節點';
      this.el.modeBanner.classList.remove('hidden');
      this.el.canvasContainer.classList.add('relation-mode');
      this.el.btnRelation.classList.add('active');
    }

    completeRelation(targetId) {
      const fromId = this.relationSourceId;
      this.cancelRelationMode();
      if (!fromId || !targetId || fromId === targetId) {
        this.toast('請選擇不同的目標節點');
        return;
      }
      const label = prompt('請輸入關聯線標籤（可留白）：', '關聯');
      if (label === null) return;
      this.store.addRelationship(fromId, targetId, label.trim());
      this.toast('已建立節點關聯箭頭');
    }

    cancelRelationMode() {
      this.relationSourceId = null;
      this.el.modeBanner.classList.add('hidden');
      this.el.canvasContainer.classList.remove('relation-mode');
      this.el.btnRelation.classList.remove('active');
    }

    /* ----------------------------------------------------------------------
       Inline On-Canvas Text Editor
       ---------------------------------------------------------------------- */
    startInlineEdit(nodeId) {
      const id = nodeId || this.store.selectedNodeId;
      if (!id || !this.renderer.layout) return;
      const item = this.renderer.layout.nodes.get(id);
      if (!item) return;

      this.editingNodeId = id;
      const scale = this.renderer.scale;
      const containerRect = this.el.canvasContainer.getBoundingClientRect();
      const screenPos = this.renderer.worldToScreen(item.x, item.y);

      const boxW = Math.max(48, Math.round(item.width * scale));
      const textAreaH = (item.metrics.mainAreaH || Math.max(item.metrics.textH, 20)) + item.metrics.padY * 2;
      const boxH = Math.max(28, Math.round(textAreaH * scale));
      const padX = Math.max(6, Math.round(item.metrics.padX * scale));
      const padY = Math.max(4, Math.round(item.metrics.padY * scale));

      const wrap = this.el.inlineEditorWrap;
      const ed = this.el.inlineEditor;
      wrap.style.left = (screenPos.x - containerRect.left) + 'px';
      wrap.style.top = (screenPos.y - containerRect.top) + 'px';
      ed.style.width = boxW + 'px';
      ed.style.minHeight = boxH + 'px';
      ed.style.height = boxH + 'px';
      ed.style.padding = padY + 'px ' + padX + 'px';
      ed.style.fontSize = Math.max(10, item.metrics.fontSize * scale).toFixed(1) + 'px';
      ed.style.lineHeight = (item.metrics.lineHeight * scale).toFixed(1) + 'px';
      ed.style.fontWeight = item.metrics.fontWeight || '400';
      ed.value = item.node.text || '';
      ed.dataset.minHeight = String(boxH);

      wrap.classList.remove('hidden');
      this.syncInlineEditorHeight();
      ed.focus();
      ed.select();
    }

    syncInlineEditorHeight() {
      const ed = this.el.inlineEditor;
      const minH = Number(ed.dataset.minHeight) || 32;
      ed.style.height = 'auto';
      ed.style.height = Math.max(minH, ed.scrollHeight) + 'px';
    }

    commitInlineEdit() {
      if (!this.editingNodeId) return;
      const id = this.editingNodeId;
      const val = this.el.inlineEditor.value.trim();
      this.editingNodeId = null;
      this.el.inlineEditorWrap.classList.add('hidden');
      if (val) {
        const doc = this.store.getDoc();
        const node = MindFlow.findNode(doc.root, id);
        if (node && node.text !== val) {
          this.store.updateNode(id, (n) => { n.text = val; }, 'edit-text');
        }
      }
    }

    cancelInlineEdit() {
      this.editingNodeId = null;
      this.el.inlineEditorWrap.classList.add('hidden');
    }

    bindInlineEditorEvents() {
      this.el.inlineEditor.addEventListener('input', () => {
        this.syncInlineEditorHeight();
      });

      this.el.inlineEditor.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' && !ev.shiftKey) {
          ev.preventDefault();
          this.commitInlineEdit();
        } else if (ev.key === 'Escape') {
          ev.preventDefault();
          this.cancelInlineEdit();
        } else if (ev.key === 'Tab') {
          ev.preventDefault();
          const curId = this.editingNodeId;
          this.commitInlineEdit();
          const child = this.store.addChild(curId);
          if (child) setTimeout(() => this.startInlineEdit(child.id), 20);
        }
      });

      this.el.inlineEditor.addEventListener('blur', () => {
        if (this.editingNodeId) this.commitInlineEdit();
      });
    }

    /* ----------------------------------------------------------------------
       Search & Filter Bar
       ---------------------------------------------------------------------- */
    isFilterActive() {
      return !!(
        this.el.searchInput.value.trim() ||
        this.el.filterPriority.value ||
        this.el.filterProgress.value
      );
    }

    toggleSearchBar() {
      const opening = this.el.searchBar.classList.contains('hidden');
      this.el.searchBar.classList.toggle('hidden', !opening);
      this.el.btnSearch.classList.toggle('active', opening);
      if (opening) {
        this.el.searchInput.focus();
        this.el.searchInput.select();
      } else {
        this.clearSearchAndFilter();
      }
    }

    clearSearchAndFilter() {
      this.el.searchInput.value = '';
      this.el.filterPriority.value = '';
      this.el.filterProgress.value = '';
      this.searchMatchIds = [];
      this.searchMatchIndex = -1;
      this.el.searchCount.textContent = '0 / 0';
      this.renderer.setFilterState(null, null);
    }

    runSearchAndFilter(jumpToFirst) {
      const doc = this.store.getDoc();
      const q = this.el.searchInput.value.trim().toLowerCase();
      const prio = this.el.filterPriority.value ? Number(this.el.filterPriority.value) : null;
      const prog = this.el.filterProgress.value !== '' ? Number(this.el.filterProgress.value) : null;

      if (!q && prio === null && prog === null) {
        this.searchMatchIds = [];
        this.searchMatchIndex = -1;
        this.el.searchCount.textContent = '0 / 0';
        this.renderer.setFilterState(null, null);
        return;
      }

      const matches = [];
      MindFlow.traverse(doc.root, (node) => {
        if (prio !== null && node.priority !== prio) return;
        if (prog !== null && node.progress !== prog) return;
        if (q) {
          const hay = (node.text + ' ' + (node.note || '') + ' ' + (node.tags || []).join(' ')).toLowerCase();
          if (!hay.includes(q)) return;
        }
        matches.push(node.id);
      });

      this.searchMatchIds = matches;
      if (matches.length === 0) {
        this.searchMatchIndex = -1;
        this.el.searchCount.textContent = '0 / 0';
        this.renderer.setFilterState(new Set(), null);
        return;
      }

      if (jumpToFirst || this.searchMatchIndex < 0 || this.searchMatchIndex >= matches.length) {
        this.searchMatchIndex = 0;
      }
      this.focusSearchMatch(jumpToFirst);
    }

    focusSearchMatch(shouldCenter) {
      if (!this.searchMatchIds.length) return;
      const id = this.searchMatchIds[this.searchMatchIndex];
      this.el.searchCount.textContent = (this.searchMatchIndex + 1) + ' / ' + this.searchMatchIds.length;
      this.renderer.setFilterState(new Set(this.searchMatchIds), id);
      if (shouldCenter) {
        this.store.selectNode(id);
        this.renderer.centerOnNode(id);
      }
    }

    bindSearchEvents() {
      this.el.searchInput.addEventListener('input', () => this.runSearchAndFilter(true));
      this.el.filterPriority.addEventListener('change', () => this.runSearchAndFilter(true));
      this.el.filterProgress.addEventListener('change', () => this.runSearchAndFilter(true));

      this.el.btnSearchNext.addEventListener('click', () => {
        if (!this.searchMatchIds.length) return;
        this.searchMatchIndex = (this.searchMatchIndex + 1) % this.searchMatchIds.length;
        this.focusSearchMatch(true);
      });
      this.el.btnSearchPrev.addEventListener('click', () => {
        if (!this.searchMatchIds.length) return;
        this.searchMatchIndex = (this.searchMatchIndex - 1 + this.searchMatchIds.length) % this.searchMatchIds.length;
        this.focusSearchMatch(true);
      });
      this.el.btnClearFilter.addEventListener('click', () => this.clearSearchAndFilter());
      this.el.btnCloseSearch.addEventListener('click', () => this.toggleSearchBar());
    }

    /* ----------------------------------------------------------------------
       Context Menu & Modals
       ---------------------------------------------------------------------- */
    openImagePreview(dataUrl, title) {
      this.el.imageModalTitle.textContent = (title || '圖片預覽').split('\n')[0].slice(0, 40);
      this.el.imageModalImg.src = dataUrl;
      this.el.imageModal.classList.remove('hidden');
    }

    async attachImageToNode(fileOrBlob, nodeId) {
      const targetId = nodeId || this.store.selectedNodeId || this.store.getDoc().root.id;
      try {
        const imgData = await MindFlow.IO.processImageFile(fileOrBlob);
        this.store.updateNode(targetId, (n) => {
          n.image = imgData;
        }, 'attach-image');
        this.toast('已將圖片貼入節點');
      } catch (err) {
        alert('插入圖片失敗：' + (err && err.message ? err.message : '未知錯誤'));
      }
    }

    showContextMenu(ev, nodeId) {
      const doc = this.store.getDoc();
      const isRoot = nodeId === doc.root.id;
      const node = MindFlow.findNode(doc.root, nodeId);
      const hasImg = !!(node && node.image && node.image.dataUrl);
      const menu = this.el.contextMenu;
      menu.querySelector('[data-ctx="add-sibling"]').style.display = isRoot ? 'none' : 'flex';
      menu.querySelector('[data-ctx="delete"]').style.display = isRoot ? 'none' : 'flex';
      menu.querySelector('[data-ctx="toggle-collapse"]').style.display = isRoot ? 'none' : 'flex';
      menu.querySelector('[data-ctx="remove-image"]').style.display = hasImg ? 'flex' : 'none';

      menu.style.left = Math.min(ev.clientX, window.innerWidth - 220) + 'px';
      menu.style.top = Math.min(ev.clientY, window.innerHeight - 330) + 'px';
      menu.classList.remove('hidden');
    }

    hideContextMenu() {
      this.el.contextMenu.classList.add('hidden');
    }

    bindContextMenuEvents() {
      this.el.contextMenu.querySelectorAll('.ctx-item').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const act = btn.dataset.ctx;
          this.hideContextMenu();
          if (act === 'add-child') {
            const c = this.store.addChild();
            if (c) setTimeout(() => this.startInlineEdit(c.id), 20);
          } else if (act === 'add-sibling') {
            const s = this.store.addSibling();
            if (s) setTimeout(() => this.startInlineEdit(s.id), 20);
          } else if (act === 'edit') {
            this.startInlineEdit();
          } else if (act === 'copy') {
            if (this.store.copySelected()) this.toast('已複製節點分支');
          } else if (act === 'paste') {
            if (this.store.pasteToSelected()) this.toast('已貼上為子節點');
            else this.toast('剪貼簿目前沒有複製的節點');
          } else if (act === 'toggle-collapse') {
            this.store.toggleCollapse();
          } else if (act === 'toggle-boundary') {
            this.toggleSelectedBoundary();
          } else if (act === 'start-relation') {
            this.startRelationMode(this.store.selectedNodeId);
          } else if (act === 'insert-image') {
            this.el.fileInputImage.click();
          } else if (act === 'remove-image') {
            this.store.updateNode(null, (n) => { n.image = null; });
            this.toast('已移除節點圖片');
          } else if (act === 'delete') {
            this.store.deleteSelected();
          }
        });
      });
    }

    bindModalEvents() {
      document.querySelectorAll('[data-close-modal]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const modal = document.getElementById(btn.dataset.closeModal);
          if (modal) modal.classList.add('hidden');
        });
      });
      [this.el.helpModal, this.el.mdModal, this.el.imageModal].forEach((m) => {
        m.addEventListener('click', (ev) => {
          if (ev.target === m) m.classList.add('hidden');
        });
      });
      this.el.btnConfirmMdPaste.addEventListener('click', () => {
        const text = this.el.mdPasteInput.value;
        try {
          const doc = MindFlow.IO.parseMarkdownToDoc(text, 'Markdown 心智圖');
          this.store.addDoc(doc);
          this.el.mdModal.classList.add('hidden');
          this.toast('已從 Markdown 建立「' + doc.title + '」');
        } catch (err) {
          alert('匯入失敗：' + err.message);
        }
      });
    }

    /* ----------------------------------------------------------------------
       Spatial Arrow Navigation & MindManager Keyboard Shortcuts
       ---------------------------------------------------------------------- */
    navigateSpatial(direction) {
      if (!this.renderer.layout || !this.store.selectedNodeId) return;
      const cur = this.renderer.layout.nodes.get(this.store.selectedNodeId);
      if (!cur) return;

      const cx = cur.x + cur.width / 2;
      const cy = cur.y + cur.height / 2;
      let bestId = null;
      let bestScore = Infinity;

      for (let i = 0; i < this.renderer.layout.list.length; i++) {
        const cand = this.renderer.layout.list[i];
        if (cand.id === cur.id) continue;
        const dx = (cand.x + cand.width / 2) - cx;
        const dy = (cand.y + cand.height / 2) - cy;

        let valid = false;
        let primary = 0;
        let secondary = 0;
        if (direction === 'ArrowRight' && dx > 12) { valid = true; primary = dx; secondary = Math.abs(dy); }
        if (direction === 'ArrowLeft' && dx < -12) { valid = true; primary = -dx; secondary = Math.abs(dy); }
        if (direction === 'ArrowDown' && dy > 10) { valid = true; primary = dy; secondary = Math.abs(dx); }
        if (direction === 'ArrowUp' && dy < -10) { valid = true; primary = -dy; secondary = Math.abs(dx); }

        if (!valid) continue;
        const score = primary + secondary * 2.4;
        if (score < bestScore) {
          bestScore = score;
          bestId = cand.id;
        }
      }
      if (bestId) this.store.selectNode(bestId);
    }

    bindKeyboardShortcuts() {
      window.addEventListener('keydown', (ev) => {
        const tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : '';
        const isInput = tag === 'input' || tag === 'textarea' || tag === 'select';

        // Global shortcuts even inside inputs
        if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'f') {
          ev.preventDefault();
          if (this.el.searchBar.classList.contains('hidden')) this.toggleSearchBar();
          else this.el.searchInput.focus();
          return;
        }

        if (ev.key === 'Escape') {
          if (this.relationSourceId) this.cancelRelationMode();
          this.hideContextMenu();
          this.hideExportDropdown();
          this.el.helpModal.classList.add('hidden');
          this.el.mdModal.classList.add('hidden');
          this.el.imageModal.classList.add('hidden');
          if (!this.el.searchBar.classList.contains('hidden') && ev.target === this.el.searchInput) {
            this.toggleSearchBar();
          }
          return;
        }

        if (isInput || this.editingNodeId) return;

        // Ctrl/Meta combos
        if (ev.ctrlKey || ev.metaKey) {
          const k = ev.key.toLowerCase();
          if (k === 'z' && !ev.shiftKey) {
            ev.preventDefault();
            this.store.undo();
          } else if (k === 'y' || (k === 'z' && ev.shiftKey)) {
            ev.preventDefault();
            this.store.redo();
          } else if (k === 'c') {
            ev.preventDefault();
            if (this.store.copySelected()) {
              const doc = this.store.getDoc();
              const sel = MindFlow.findNode(doc.root, this.store.selectedNodeId);
              if (sel && navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(sel.text || '').catch(() => {});
              }
              this.toast('已複製分支');
            }
          } else if (k === 'x') {
            ev.preventDefault();
            if (this.store.cutSelected()) this.toast('已剪下分支');
          } else if (k === 'v') {
            // Let native 'paste' event handle both OS clipboard images and copied node subtrees
            return;
          } else if (k === '0') {
            ev.preventDefault();
            this.renderer.fitToView(60);
          } else if (k === '=' || k === '+') {
            ev.preventDefault();
            this.renderer.setZoom(this.renderer.scale + 0.15);
          } else if (k === '-') {
            ev.preventDefault();
            this.renderer.setZoom(this.renderer.scale - 0.15);
          }
          return;
        }

        // MindManager Single-Key Shortcuts
        if (ev.key === 'Tab' || ev.key === 'Insert') {
          ev.preventDefault();
          const c = this.store.addChild();
          if (c) setTimeout(() => this.startInlineEdit(c.id), 20);
        } else if (ev.key === 'Enter') {
          ev.preventDefault();
          const s = this.store.addSibling(null, ev.shiftKey);
          if (s) setTimeout(() => this.startInlineEdit(s.id), 20);
        } else if (ev.key === ' ' || ev.key === 'F2') {
          ev.preventDefault();
          this.startInlineEdit();
        } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
          ev.preventDefault();
          if (!this.store.deleteSelected()) {
            this.toast('中心主題不可刪除');
          }
        } else if (ev.key === '/' || ev.key === '-') {
          ev.preventDefault();
          this.store.toggleCollapse();
        } else if (ev.key === '?') {
          ev.preventDefault();
          this.el.helpModal.classList.toggle('hidden');
        } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.key)) {
          ev.preventDefault();
          this.navigateSpatial(ev.key);
        }
      });

      // Global Paste Handler: supports pasting screenshots/images directly into selected node
      window.addEventListener('paste', (ev) => {
        const tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : '';
        const isInline = ev.target === this.el.inlineEditor;
        const isOtherInput = !isInline && (tag === 'input' || tag === 'textarea' || tag === 'select');
        if (isOtherInput) return;

        const items = (ev.clipboardData && ev.clipboardData.items) ? Array.from(ev.clipboardData.items) : [];
        const imgItem = items.find((it) => it.type && it.type.startsWith('image/'));
        if (imgItem) {
          ev.preventDefault();
          const blob = imgItem.getAsFile();
          if (blob) {
            const targetId = this.editingNodeId || this.store.selectedNodeId;
            if (this.editingNodeId) this.commitInlineEdit();
            this.attachImageToNode(blob, targetId);
          }
          return;
        }

        // If not editing text and no image in clipboard, paste copied mindmap branch
        if (!isInline && !this.editingNodeId && this.store.clipboard) {
          ev.preventDefault();
          if (this.store.pasteToSelected()) this.toast('已貼上分支');
        }
      });

      // Drag & Drop image files onto canvas to embed into selected/target node
      this.el.canvasContainer.addEventListener('dragover', (ev) => {
        if (ev.dataTransfer && ev.dataTransfer.types && Array.from(ev.dataTransfer.types).includes('Files')) {
          ev.preventDefault();
        }
      });
      this.el.canvasContainer.addEventListener('drop', (ev) => {
        const files = ev.dataTransfer && ev.dataTransfer.files ? Array.from(ev.dataTransfer.files) : [];
        const imgFile = files.find((f) => f.type && f.type.startsWith('image/'));
        if (!imgFile) return;
        ev.preventDefault();
        const nodeEl = ev.target && ev.target.closest ? ev.target.closest('.node-group') : null;
        const targetId = (nodeEl && nodeEl.getAttribute('data-node-id')) || this.store.selectedNodeId;
        this.attachImageToNode(imgFile, targetId);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    MindFlow.app = new MindFlowApp();
  });
})(window);
