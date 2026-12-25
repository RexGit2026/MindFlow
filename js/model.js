/* ==========================================================================
   MindFlow Studio — Data Model, Tree Operations, History & LocalStorage
   ========================================================================== */

(function (global) {
  'use strict';

  const MindFlow = (global.MindFlow = global.MindFlow || {});
  const STORAGE_DOCS_KEY = 'mindflow_studio_docs_v1';
  const STORAGE_ACTIVE_KEY = 'mindflow_studio_active_v1';

  let idCounter = 1;
  function uid(prefix) {
    idCounter += 1;
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6) + idCounter;
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createNode(text, opts) {
    opts = opts || {};
    return {
      id: opts.id || uid('n'),
      text: text != null ? String(text) : '新主題',
      side: opts.side || null,
      collapsed: !!opts.collapsed,
      priority: opts.priority != null ? opts.priority : null,
      progress: opts.progress != null ? opts.progress : null,
      icons: Array.isArray(opts.icons) ? opts.icons.slice() : [],
      tags: Array.isArray(opts.tags) ? opts.tags.slice() : [],
      note: opts.note || '',
      link: opts.link ? { url: opts.link.url || '', label: opts.link.label || '' } : null,
      image: opts.image && opts.image.dataUrl ? {
        dataUrl: opts.image.dataUrl,
        naturalW: Number(opts.image.naturalW) || 240,
        naturalH: Number(opts.image.naturalH) || 160,
        width: Number(opts.image.width) || 240
      } : null,
      style: Object.assign({ shape: '', fill: '', textColor: '', branchColor: '', fontSize: '', width: '' }, opts.style || {}),
      boundary: opts.boundary ? Object.assign({ enabled: true, label: '', style: 'dashed', color: '#3b82f6' }, opts.boundary) : null,
      children: Array.isArray(opts.children) ? opts.children : []
    };
  }

  function createBlankDoc(title) {
    const docTitle = title || '未命名心智圖';
    return {
      id: uid('doc'),
      title: docTitle,
      layout: 'mindmap',
      theme: 'classic',
      edgeStyle: 'bezier',
      root: createNode(docTitle, {
        children: [
          createNode('主要分支 1', { side: 'right', children: [createNode('子主題 1-1'), createNode('子主題 1-2')] }),
          createNode('主要分支 2', { side: 'right', children: [createNode('子主題 2-1')] }),
          createNode('主要分支 3', { side: 'left', children: [createNode('子主題 3-1'), createNode('子主題 3-2')] })
        ]
      }),
      relationships: [],
      updatedAt: Date.now()
    };
  }

  function createSampleDoc() {
    const nResearch = createNode('競品與需求訪談', {
      priority: 1,
      progress: 100,
      icons: ['🎯'],
      tags: ['PM', '已完成'],
      note: '## 訪談重點\n- 完成 15 位核心用戶深度訪談\n- 最受歡迎功能：**快速鍵編輯**與**進度追蹤**\n- 需支援離線自動存檔與高解析 PNG 匯出',
      link: { url: 'https://www.mindmanager.com', label: '參考產品研究' }
    });
    const nSpec = createNode('PRD 規格與原型確認', {
      priority: 1,
      progress: 75,
      icons: ['📌'],
      tags: ['設計', '本週重點'],
      note: '確認所有心智圖版面（經典、邏輯圖、組織圖、魚骨圖）與標記系統規格。'
    });
    const nArch = createNode('核心引擎開發', {
      priority: 1,
      progress: 50,
      icons: ['⚡'],
      tags: ['前端'],
      children: [
        createNode('多版面自動排版演算法', { progress: 100, icons: ['✅'] }),
        createNode('SVG 畫布拖曳與縮放', { progress: 75, priority: 2 }),
        createNode('外框與關聯箭頭系統', { progress: 50, icons: ['💡'] })
      ]
    });
    const nExport = createNode('匯入與匯出模組', {
      priority: 2,
      progress: 25,
      tags: ['交付'],
      children: [
        createNode('PNG / SVG 向量匯出', { progress: 50 }),
        createNode('Markdown 雙向轉換', { progress: 25 }),
        createNode('JSON 專案備份還原', { progress: 100 })
      ]
    });
    const nMarketing = createNode('上市推廣策略', {
      side: 'left',
      icons: ['🚀'],
      boundary: { enabled: true, label: '行銷推進階段', style: 'dashed', color: '#8b5cf6' },
      children: [
        createNode('官方介紹頁與展示影片', { priority: 2, progress: 50, tags: ['行銷'] }),
        createNode('Early Access 測試招募', { priority: 1, progress: 75, icons: ['👥'], tags: ['社群'] }),
        createNode('操作教學文件與快速鍵指南', { priority: 3, progress: 0 })
      ]
    });
    const nRisk = createNode('風險與資源控管', {
      side: 'left',
      icons: ['⚠️'],
      children: [
        createNode('大型心智圖效能壓測', { priority: 2, progress: 25, icons: ['⏱️'] }),
        createNode('跨瀏覽器匯出相容性驗證', { priority: 3, progress: 0 })
      ]
    });

    const nPhase1 = createNode('產品規劃與規格', {
      side: 'right',
      icons: ['💡'],
      boundary: { enabled: true, label: '第一階段：探索與定義', style: 'solid', color: '#3b82f6' },
      children: [nResearch, nSpec]
    });

    const nPhase2 = createNode('研發與功能實作', {
      side: 'right',
      icons: ['🔥'],
      children: [nArch, nExport]
    });

    return {
      id: uid('doc'),
      title: '2026 產品發表專案規劃',
      layout: 'mindmap',
      theme: 'classic',
      edgeStyle: 'bezier',
      root: createNode('2026 產品發表規劃', {
        icons: ['⭐'],
        note: '歡迎使用 **MindFlow Studio**！\n\n試試這些 MindManager 風格操作：\n- 按 `Tab` 新增子節點、`Enter` 新增同層節點\n- 雙擊節點直接編輯文字，或拖曳節點重新排列\n- 在右側屬性面板設定優先級、任務進度、標籤、筆記與外框\n- 切換上方版面（心智圖 / 向右邏輯圖 / 組織圖 / 魚骨圖）',
        children: [nPhase1, nPhase2, nMarketing, nRisk]
      }),
      relationships: [
        { id: uid('rel'), fromId: nSpec.id, toId: nArch.id, label: '規格交付開發', color: '' },
        { id: uid('rel'), fromId: nExport.id, toId: nMarketing.children[0].id, label: '素材支援', color: '' }
      ],
      updatedAt: Date.now()
    };
  }

  /* ------------------------------------------------------------------------
     Tree Query & Mutation Helpers
     ------------------------------------------------------------------------ */
  function traverse(node, fn, parent, depth, index) {
    if (!node) return;
    depth = depth || 0;
    fn(node, parent || null, depth, index || 0);
    if (Array.isArray(node.children)) {
      for (let i = 0; i < node.children.length; i++) {
        traverse(node.children[i], fn, node, depth + 1, i);
      }
    }
  }

  function findNode(root, id) {
    if (!root || !id) return null;
    if (root.id === id) return root;
    for (let i = 0; i < root.children.length; i++) {
      const found = findNode(root.children[i], id);
      if (found) return found;
    }
    return null;
  }

  function findParent(root, id) {
    if (!root || !id || root.id === id) return null;
    for (let i = 0; i < root.children.length; i++) {
      if (root.children[i].id === id) return { parent: root, index: i };
      const res = findParent(root.children[i], id);
      if (res) return res;
    }
    return null;
  }

  function findDepth(root, id, current) {
    current = current || 0;
    if (!root) return -1;
    if (root.id === id) return current;
    for (let i = 0; i < root.children.length; i++) {
      const d = findDepth(root.children[i], id, current + 1);
      if (d !== -1) return d;
    }
    return -1;
  }

  function isDescendant(root, ancestorId, targetId) {
    if (ancestorId === targetId) return true;
    const ancestor = findNode(root, ancestorId);
    if (!ancestor) return false;
    return !!findNode(ancestor, targetId);
  }

  function countNodes(node) {
    if (!node) return 0;
    let total = 1;
    for (let i = 0; i < node.children.length; i++) {
      total += countNodes(node.children[i]);
    }
    return total;
  }

  function countDescendants(node) {
    return Math.max(0, countNodes(node) - 1);
  }

  function cloneSubtreeWithNewIds(node) {
    const copy = deepClone(node);
    traverse(copy, function (n) {
      n.id = uid('n');
    });
    return copy;
  }

  function collectNodeIds(node, set) {
    set = set || new Set();
    if (!node) return set;
    set.add(node.id);
    for (let i = 0; i < node.children.length; i++) {
      collectNodeIds(node.children[i], set);
    }
    return set;
  }

  function cleanupRelationships(doc) {
    const validIds = collectNodeIds(doc.root);
    doc.relationships = (doc.relationships || []).filter(function (r) {
      return validIds.has(r.fromId) && validIds.has(r.toId) && r.fromId !== r.toId;
    });
  }

  /* ------------------------------------------------------------------------
     Store with Multi-Doc Management & Undo / Redo Stack
     ------------------------------------------------------------------------ */
  class MindMapStore {
    constructor() {
      this.docs = [];
      this.activeDocId = null;
      this.selectedNodeId = null;
      this.selectedRelId = null;
      this.history = {}; // docId -> { undo: [], redo: [] }
      this.clipboard = null;
      this.listeners = [];
      this.loadFromStorage();
    }

    subscribe(fn) {
      this.listeners.push(fn);
      return () => {
        this.listeners = this.listeners.filter(function (l) { return l !== fn; });
      };
    }

    emit(reason) {
      for (let i = 0; i < this.listeners.length; i++) {
        this.listeners[i](reason || 'change');
      }
    }

    getDoc() {
      return this.docs.find((d) => d.id === this.activeDocId) || this.docs[0];
    }

    getHistory(docId) {
      if (!this.history[docId]) {
        this.history[docId] = { undo: [], redo: [] };
      }
      return this.history[docId];
    }

    canUndo() {
      const doc = this.getDoc();
      return doc ? this.getHistory(doc.id).undo.length > 0 : false;
    }

    canRedo() {
      const doc = this.getDoc();
      return doc ? this.getHistory(doc.id).redo.length > 0 : false;
    }

    pushUndoSnapshot() {
      const doc = this.getDoc();
      if (!doc) return;
      const hist = this.getHistory(doc.id);
      hist.undo.push({
        doc: deepClone(doc),
        selectedNodeId: this.selectedNodeId
      });
      if (hist.undo.length > 60) hist.undo.shift();
      hist.redo = [];
    }

    undo() {
      const doc = this.getDoc();
      if (!doc) return false;
      const hist = this.getHistory(doc.id);
      if (!hist.undo.length) return false;
      hist.redo.push({
        doc: deepClone(doc),
        selectedNodeId: this.selectedNodeId
      });
      const prev = hist.undo.pop();
      const idx = this.docs.findIndex((d) => d.id === doc.id);
      this.docs[idx] = prev.doc;
      this.selectedNodeId = findNode(prev.doc.root, prev.selectedNodeId) ? prev.selectedNodeId : prev.doc.root.id;
      this.selectedRelId = null;
      this.saveToStorage();
      this.emit('undo');
      return true;
    }

    redo() {
      const doc = this.getDoc();
      if (!doc) return false;
      const hist = this.getHistory(doc.id);
      if (!hist.redo.length) return false;
      hist.undo.push({
        doc: deepClone(doc),
        selectedNodeId: this.selectedNodeId
      });
      const next = hist.redo.pop();
      const idx = this.docs.findIndex((d) => d.id === doc.id);
      this.docs[idx] = next.doc;
      this.selectedNodeId = findNode(next.doc.root, next.selectedNodeId) ? next.selectedNodeId : next.doc.root.id;
      this.selectedRelId = null;
      this.saveToStorage();
      this.emit('redo');
      return true;
    }

    mutate(fn, reason) {
      const doc = this.getDoc();
      if (!doc) return null;
      this.pushUndoSnapshot();
      const result = fn(doc);
      doc.updatedAt = Date.now();
      cleanupRelationships(doc);
      this.saveToStorage();
      this.emit(reason || 'mutate');
      return result;
    }

    loadFromStorage() {
      try {
        const raw = localStorage.getItem(STORAGE_DOCS_KEY);
        const activeId = localStorage.getItem(STORAGE_ACTIVE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.docs = parsed;
            this.activeDocId = this.docs.some((d) => d.id === activeId) ? activeId : this.docs[0].id;
            this.selectedNodeId = this.getDoc().root.id;
            return;
          }
        }
      } catch (e) {
        console.warn('Failed to load saved docs:', e);
      }
      const sample = createSampleDoc();
      this.docs = [sample];
      this.activeDocId = sample.id;
      this.selectedNodeId = sample.root.id;
      this.saveToStorage();
    }

    saveToStorage() {
      try {
        localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(this.docs));
        localStorage.setItem(STORAGE_ACTIVE_KEY, this.activeDocId || '');
        this.storageWarning = false;
      } catch (e) {
        console.warn('LocalStorage save error:', e);
        this.storageWarning = true;
      }
    }

    selectNode(id) {
      const doc = this.getDoc();
      if (!doc) return;
      if (id && !findNode(doc.root, id)) return;
      if (this.selectedNodeId === id && this.selectedRelId === null) return;
      this.selectedNodeId = id;
      this.selectedRelId = null;
      this.emit('select');
    }

    selectRelationship(relId) {
      if (this.selectedRelId === relId) return;
      this.selectedRelId = relId;
      this.emit('select');
    }

    switchDoc(docId) {
      if (!this.docs.some((d) => d.id === docId)) return;
      this.activeDocId = docId;
      this.selectedNodeId = this.getDoc().root.id;
      this.selectedRelId = null;
      this.saveToStorage();
      this.emit('doc-switch');
    }

    addDoc(docObj) {
      const doc = docObj || createBlankDoc('新心智圖 ' + (this.docs.length + 1));
      this.docs.push(doc);
      this.activeDocId = doc.id;
      this.selectedNodeId = doc.root.id;
      this.selectedRelId = null;
      this.saveToStorage();
      this.emit('doc-switch');
      return doc;
    }

    renameActiveDoc(newTitle) {
      const doc = this.getDoc();
      if (!doc || !newTitle.trim()) return;
      doc.title = newTitle.trim();
      doc.updatedAt = Date.now();
      this.saveToStorage();
      this.emit('doc-meta');
    }

    deleteActiveDoc() {
      if (this.docs.length <= 1) return false;
      const idx = this.docs.findIndex((d) => d.id === this.activeDocId);
      if (idx === -1) return false;
      const removed = this.docs.splice(idx, 1)[0];
      delete this.history[removed.id];
      const nextDoc = this.docs[Math.max(0, idx - 1)];
      this.activeDocId = nextDoc.id;
      this.selectedNodeId = nextDoc.root.id;
      this.selectedRelId = null;
      this.saveToStorage();
      this.emit('doc-switch');
      return true;
    }

    /* High-level Node Commands */
    addChild(parentId, text) {
      const targetId = parentId || this.selectedNodeId || this.getDoc().root.id;
      let created = null;
      this.mutate((doc) => {
        const parent = findNode(doc.root, targetId);
        if (!parent) return;
        parent.collapsed = false;
        let side = null;
        if (parent.id === doc.root.id) {
          // Balance left and right sides in radial mindmap
          let rightCount = 0;
          let leftCount = 0;
          parent.children.forEach((c, idx) => {
            const s = c.side || (idx % 2 === 0 ? 'right' : 'left');
            if (s === 'left') leftCount++;
            else rightCount++;
          });
          side = rightCount <= leftCount ? 'right' : 'left';
        }
        created = createNode(text || (parent.id === doc.root.id ? '主要主題' : '子主題'), { side: side });
        parent.children.push(created);
        this.selectedNodeId = created.id;
      }, 'add-node');
      return created;
    }

    addSibling(nodeId, before) {
      const doc = this.getDoc();
      const targetId = nodeId || this.selectedNodeId;
      if (!targetId || targetId === doc.root.id) {
        return this.addChild(doc.root.id);
      }
      let created = null;
      this.mutate((d) => {
        const info = findParent(d.root, targetId);
        if (!info) return;
        const siblingRef = info.parent.children[info.index];
        created = createNode(info.parent.id === d.root.id ? '主要主題' : '同層主題', {
          side: siblingRef.side || null
        });
        const insertIdx = before ? info.index : info.index + 1;
        info.parent.children.splice(insertIdx, 0, created);
        this.selectedNodeId = created.id;
      }, 'add-node');
      return created;
    }

    deleteSelected() {
      const doc = this.getDoc();
      if (this.selectedRelId) {
        const relId = this.selectedRelId;
        this.mutate((d) => {
          d.relationships = (d.relationships || []).filter((r) => r.id !== relId);
          this.selectedRelId = null;
        }, 'delete-rel');
        return true;
      }
      const targetId = this.selectedNodeId;
      if (!targetId || targetId === doc.root.id) return false;
      this.mutate((d) => {
        const info = findParent(d.root, targetId);
        if (!info) return;
        info.parent.children.splice(info.index, 1);
        // Select adjacent sibling or parent
        if (info.parent.children.length > 0) {
          const nextIdx = Math.min(info.index, info.parent.children.length - 1);
          this.selectedNodeId = info.parent.children[nextIdx].id;
        } else {
          this.selectedNodeId = info.parent.id;
        }
      }, 'delete-node');
      return true;
    }

    updateNode(nodeId, updater, reason) {
      const id = nodeId || this.selectedNodeId;
      if (!id) return;
      this.mutate((doc) => {
        const node = findNode(doc.root, id);
        if (node) updater(node, doc);
      }, reason || 'update-node');
    }

    moveNode(dragId, targetId, position) {
      // position: 'inside' | 'before' | 'after'
      const doc = this.getDoc();
      if (!dragId || !targetId || dragId === doc.root.id) return false;
      if (dragId === targetId || isDescendant(doc.root, dragId, targetId)) return false;
      if (targetId === doc.root.id && position !== 'inside') position = 'inside';

      let moved = false;
      this.mutate((d) => {
        const srcInfo = findParent(d.root, dragId);
        if (!srcInfo) return;
        const [dragged] = srcInfo.parent.children.splice(srcInfo.index, 1);

        if (position === 'inside') {
          const targetNode = findNode(d.root, targetId);
          if (!targetNode) {
            srcInfo.parent.children.splice(srcInfo.index, 0, dragged);
            return;
          }
          targetNode.collapsed = false;
          if (targetNode.id === d.root.id && !dragged.side) {
            dragged.side = 'right';
          }
          targetNode.children.push(dragged);
          moved = true;
        } else {
          const dstInfo = findParent(d.root, targetId);
          if (!dstInfo) {
            srcInfo.parent.children.splice(srcInfo.index, 0, dragged);
            return;
          }
          const targetNode = dstInfo.parent.children[dstInfo.index];
          if (dstInfo.parent.id === d.root.id) {
            dragged.side = targetNode.side || dragged.side || 'right';
          }
          const insertIdx = position === 'before' ? dstInfo.index : dstInfo.index + 1;
          dstInfo.parent.children.splice(insertIdx, 0, dragged);
          moved = true;
        }
        this.selectedNodeId = dragged.id;
      }, 'move-node');
      return moved;
    }

    copySelected() {
      const doc = this.getDoc();
      const node = findNode(doc.root, this.selectedNodeId);
      if (!node) return false;
      this.clipboard = deepClone(node);
      return true;
    }

    cutSelected() {
      const doc = this.getDoc();
      if (!this.selectedNodeId || this.selectedNodeId === doc.root.id) return false;
      if (!this.copySelected()) return false;
      return this.deleteSelected();
    }

    pasteToSelected() {
      if (!this.clipboard) return null;
      const targetId = this.selectedNodeId || this.getDoc().root.id;
      let pasted = null;
      this.mutate((doc) => {
        const parent = findNode(doc.root, targetId);
        if (!parent) return;
        parent.collapsed = false;
        pasted = cloneSubtreeWithNewIds(this.clipboard);
        if (parent.id === doc.root.id && !pasted.side) {
          pasted.side = 'right';
        }
        parent.children.push(pasted);
        this.selectedNodeId = pasted.id;
      }, 'paste-node');
      return pasted;
    }

    toggleCollapse(nodeId) {
      const id = nodeId || this.selectedNodeId;
      const doc = this.getDoc();
      const node = findNode(doc.root, id);
      if (!node || !node.children.length || node.id === doc.root.id) return;
      this.updateNode(id, (n) => {
        n.collapsed = !n.collapsed;
      }, 'collapse');
    }

    expandAll() {
      this.mutate((doc) => {
        traverse(doc.root, (n) => { n.collapsed = false; });
      }, 'expand-all');
    }

    collapseToLevel(level) {
      this.mutate((doc) => {
        traverse(doc.root, (n, _p, depth) => {
          if (depth >= level && n.children.length > 0) {
            n.collapsed = true;
          } else {
            n.collapsed = false;
          }
        });
      }, 'collapse-all');
    }

    addRelationship(fromId, toId, label) {
      if (!fromId || !toId || fromId === toId) return null;
      let created = null;
      this.mutate((doc) => {
        doc.relationships = doc.relationships || [];
        created = {
          id: uid('rel'),
          fromId: fromId,
          toId: toId,
          label: label || '關聯',
          color: ''
        };
        doc.relationships.push(created);
        this.selectedRelId = created.id;
      }, 'add-rel');
      return created;
    }

    updateRelationship(relId, patch) {
      this.mutate((doc) => {
        const rel = (doc.relationships || []).find((r) => r.id === relId);
        if (rel) Object.assign(rel, patch);
      }, 'update-rel');
    }

    deleteRelationship(relId) {
      this.mutate((doc) => {
        doc.relationships = (doc.relationships || []).filter((r) => r.id !== relId);
        if (this.selectedRelId === relId) this.selectedRelId = null;
      }, 'delete-rel');
    }
  }

  MindFlow.uid = uid;
  MindFlow.deepClone = deepClone;
  MindFlow.createNode = createNode;
  MindFlow.createBlankDoc = createBlankDoc;
  MindFlow.createSampleDoc = createSampleDoc;
  MindFlow.traverse = traverse;
  MindFlow.findNode = findNode;
  MindFlow.findParent = findParent;
  MindFlow.findDepth = findDepth;
  MindFlow.isDescendant = isDescendant;
  MindFlow.countNodes = countNodes;
  MindFlow.countDescendants = countDescendants;
  MindFlow.MindMapStore = MindMapStore;
})(window);
