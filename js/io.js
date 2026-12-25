/* ==========================================================================
   MindFlow Studio — Import / Export Engine (JSON, Markdown, SVG, PNG)
   ========================================================================== */

(function (global) {
  'use strict';

  const MindFlow = (global.MindFlow = global.MindFlow || {});

  let exportDirHandle = null;

  function sanitizeFilename(name) {
    return (name || 'mindmap').replace(/[\\/:*?"<>|]/g, '_').trim() || 'mindmap';
  }

  function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function downloadBlobFallback(blob, filename) {
    const url = URL.createObjectURL(blob);
    triggerDownload(url, filename);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2500);
  }

  function supportsDirectoryPicker() {
    return typeof window.showDirectoryPicker === 'function' && window.isSecureContext;
  }

  function supportsSaveFilePicker() {
    return typeof window.showSaveFilePicker === 'function' && window.isSecureContext;
  }

  async function pickExportDirectory() {
    if (!supportsDirectoryPicker()) {
      return {
        status: 'unsupported',
        reason: window.location.protocol === 'file:' ? 'file-protocol' : 'browser'
      };
    }
    try {
      const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
      exportDirHandle = handle;
      return { status: 'picked', name: handle.name };
    } catch (err) {
      if (err && err.name === 'AbortError') return { status: 'cancelled' };
      if (err && err.name === 'SecurityError') return { status: 'unsupported', reason: 'file-protocol' };
      throw err;
    }
  }

  function clearExportDirectory() {
    exportDirHandle = null;
  }

  function getExportDirectoryName() {
    return exportDirHandle ? exportDirHandle.name : null;
  }

  async function writeBlobToHandle(fileHandle, blob) {
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
  }

  async function acquireTargetHandle(filename, mime, ext, description) {
    // 1. If user already picked a default export directory, create/overwrite file inside it
    if (exportDirHandle) {
      try {
        if (exportDirHandle.queryPermission) {
          let perm = await exportDirHandle.queryPermission({ mode: 'readwrite' });
          if (perm !== 'granted' && exportDirHandle.requestPermission) {
            perm = await exportDirHandle.requestPermission({ mode: 'readwrite' });
          }
          if (perm !== 'granted') {
            return { mode: 'cancelled' };
          }
        }
        const fh = await exportDirHandle.getFileHandle(filename, { create: true });
        return { mode: 'handle', handle: fh, location: exportDirHandle.name + '/' + filename };
      } catch (err) {
        if (err && err.name === 'AbortError') return { mode: 'cancelled' };
        // If directory handle became invalid, clear it and fall through to Save As picker
        exportDirHandle = null;
      }
    }

    // 2. Otherwise open native Windows Save As dialog so user can pick any directory
    if (supportsSaveFilePicker()) {
      try {
        const acceptObj = {};
        acceptObj[mime] = [ext];
        const fh = await window.showSaveFilePicker({
          suggestedName: filename,
          types: [{ description: description, accept: acceptObj }]
        });
        return { mode: 'handle', handle: fh, location: fh.name };
      } catch (err) {
        if (err && err.name === 'AbortError') return { mode: 'cancelled' };
        if (err && err.name !== 'SecurityError') throw err;
      }
    }

    // 3. Fallback when opened directly via file:// or unsupported browser
    return {
      mode: 'fallback',
      reason: window.location.protocol === 'file:' ? 'file-protocol' : 'browser'
    };
  }

  async function saveBlobWithPicker(blob, filename, mime, ext, description) {
    const target = await acquireTargetHandle(filename, mime, ext, description);
    if (target.mode === 'cancelled') return { status: 'cancelled' };
    if (target.mode === 'handle') {
      await writeBlobToHandle(target.handle, blob);
      return { status: 'saved', location: target.location };
    }
    downloadBlobFallback(blob, filename);
    return { status: 'fallback', location: filename, reason: target.reason };
  }

  /* ------------------------------------------------------------------------
     JSON Export & Import
     ------------------------------------------------------------------------ */
  async function exportJson(doc) {
    const payload = JSON.stringify(doc, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    return await saveBlobWithPicker(
      blob,
      sanitizeFilename(doc.title) + '.mindflow.json',
      'application/json',
      '.json',
      'MindFlow 專案檔案 (.json)'
    );
  }

  function normalizeNode(raw) {
    const node = MindFlow.createNode(raw && raw.text ? raw.text : '未命名主題', {
      id: raw && raw.id ? String(raw.id) : undefined,
      side: raw && raw.side ? raw.side : null,
      collapsed: !!(raw && raw.collapsed),
      priority: raw && raw.priority != null ? Number(raw.priority) : null,
      progress: raw && raw.progress != null ? Number(raw.progress) : null,
      icons: raw && Array.isArray(raw.icons) ? raw.icons.slice() : [],
      tags: raw && Array.isArray(raw.tags) ? raw.tags.slice() : [],
      note: raw && raw.note ? String(raw.note) : '',
      link: raw && raw.link && raw.link.url ? { url: String(raw.link.url), label: String(raw.link.label || '') } : null,
      image: raw && raw.image && raw.image.dataUrl ? {
        dataUrl: String(raw.image.dataUrl),
        naturalW: Number(raw.image.naturalW) || 240,
        naturalH: Number(raw.image.naturalH) || 160,
        width: Number(raw.image.width) || 240
      } : null,
      style: raw && raw.style ? raw.style : {},
      boundary: raw && raw.boundary ? raw.boundary : null,
      children: []
    });
    if (raw && Array.isArray(raw.children)) {
      node.children = raw.children.map(normalizeNode);
    }
    return node;
  }

  function parseJsonDoc(text) {
    const data = JSON.parse(text);
    if (!data || !data.root) {
      throw new Error('無效的心智圖 JSON 檔案（缺少 root 結構）');
    }
    return {
      id: MindFlow.uid('doc'),
      title: data.title || data.root.text || '匯入的心智圖',
      layout: ['mindmap', 'right', 'org', 'fishbone'].includes(data.layout) ? data.layout : 'mindmap',
      theme: MindFlow.THEMES[data.theme] ? data.theme : 'classic',
      edgeStyle: ['bezier', 'elbow', 'straight'].includes(data.edgeStyle) ? data.edgeStyle : 'bezier',
      root: normalizeNode(data.root),
      relationships: Array.isArray(data.relationships) ? data.relationships.map(function (r) {
        const item = {
          id: MindFlow.uid('rel'),
          fromId: r.fromId,
          toId: r.toId,
          label: r.label || '',
          color: r.color || ''
        };
        if (r.cp1 && typeof r.cp1.dx === 'number' && typeof r.cp1.dy === 'number') {
          item.cp1 = { dx: r.cp1.dx, dy: r.cp1.dy };
        }
        if (r.cp2 && typeof r.cp2.dx === 'number' && typeof r.cp2.dy === 'number') {
          item.cp2 = { dx: r.cp2.dx, dy: r.cp2.dy };
        }
        return item;
      }) : [],
      updatedAt: Date.now()
    };
  }

  /* ------------------------------------------------------------------------
     Markdown Export & Import
     ------------------------------------------------------------------------ */
  function formatNodeMetaMd(node) {
    const parts = [];
    if (node.priority != null) parts.push('[P' + node.priority + ']');
    if (node.progress != null) parts.push('[' + node.progress + '%]');
    if (node.icons && node.icons.length) parts.push(node.icons.join(''));
    let line = parts.length ? parts.join(' ') + ' ' + node.text : node.text;
    if (node.tags && node.tags.length) {
      line += ' ' + node.tags.map(function (t) { return '#' + t; }).join(' ');
    }
    if (node.link && node.link.url) {
      line += ' [' + (node.link.label || '連結') + '](' + node.link.url + ')';
    }
    return line;
  }

  async function exportMarkdown(doc) {
    const lines = [];
    function walk(node, depth) {
      const content = formatNodeMetaMd(node);
      if (depth === 0) {
        lines.push('# ' + content);
      } else if (depth === 1) {
        lines.push('');
        lines.push('## ' + content);
      } else {
        const indent = '  '.repeat(depth - 2);
        lines.push(indent + '- ' + content);
      }
      if (node.note && node.note.trim()) {
        const indent = depth >= 2 ? '  '.repeat(depth - 1) : '';
        node.note.trim().split('\n').forEach(function (nl) {
          lines.push(indent + '> ' + nl);
        });
      }
      for (let i = 0; i < node.children.length; i++) {
        walk(node.children[i], depth + 1);
      }
    }
    walk(doc.root, 0);
    const blob = new Blob([lines.join('\n') + '\n'], { type: 'text/markdown;charset=utf-8' });
    return await saveBlobWithPicker(
      blob,
      sanitizeFilename(doc.title) + '.md',
      'text/markdown',
      '.md',
      'Markdown 大綱檔案 (.md)'
    );
  }

  function extractInlineMeta(rawText) {
    let text = rawText.trim();
    let priority = null;
    let progress = null;
    let link = null;
    const tags = [];

    const prioMatch = text.match(/\[P([1-5])\]/i);
    if (prioMatch) {
      priority = parseInt(prioMatch[1], 10);
      text = text.replace(prioMatch[0], '').trim();
    }
    const progMatch = text.match(/\[(0|25|50|75|100)%\]/);
    if (progMatch) {
      progress = parseInt(progMatch[1], 10);
      text = text.replace(progMatch[0], '').trim();
    }
    const linkMatch = text.match(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/);
    if (linkMatch) {
      link = { label: linkMatch[1], url: linkMatch[2] };
      text = text.replace(linkMatch[0], '').trim();
    }
    const tagRegex = /(?:^|\s)#([^\s#]+)/g;
    let tm;
    while ((tm = tagRegex.exec(text)) !== null) {
      tags.push(tm[1]);
    }
    if (tags.length) {
      text = text.replace(/(?:^|\s)#([^\s#]+)/g, '').trim();
    }

    return { text: text || rawText.trim(), priority: priority, progress: progress, link: link, tags: tags };
  }

  function parseMarkdownToDoc(mdText, fallbackTitle) {
    const rawLines = (mdText || '').replace(/\r/g, '').split('\n');
    let root = null;
    const stack = []; // [{ level, node }]
    let lastNode = null;
    let currentHeadingDepth = 0;

    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      if (!line.trim()) continue;

      // Blockquote note attached to lastNode
      const quoteMatch = line.match(/^\s*>\s?(.*)$/);
      if (quoteMatch && lastNode) {
        lastNode.note = lastNode.note ? lastNode.note + '\n' + quoteMatch[1] : quoteMatch[1];
        continue;
      }

      let level = -1;
      let content = '';

      const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
      if (headingMatch) {
        level = headingMatch[1].length - 1; // # -> 0, ## -> 1
        currentHeadingDepth = level;
        content = headingMatch[2];
      } else {
        const listMatch = line.match(/^(\s*)(?:[-*+]|\d+\.)\s+(.*)$/);
        if (listMatch) {
          const spaces = listMatch[1].replace(/\t/g, '  ').length;
          const listIndent = Math.floor(spaces / 2);
          level = Math.max(1, currentHeadingDepth + 1 + listIndent);
          content = listMatch[2];
        } else if (!root) {
          level = 0;
          content = line.trim();
        } else {
          continue;
        }
      }

      const meta = extractInlineMeta(content);
      const node = MindFlow.createNode(meta.text, {
        priority: meta.priority,
        progress: meta.progress,
        tags: meta.tags,
        link: meta.link
      });

      if (!root) {
        if (level > 0) {
          root = MindFlow.createNode(fallbackTitle || 'Markdown 心智圖');
          stack.push({ level: 0, node: root });
        } else {
          root = node;
          stack.push({ level: 0, node: root });
          lastNode = root;
          continue;
        }
      }

      while (stack.length > 1 && stack[stack.length - 1].level >= level) {
        stack.pop();
      }
      const parentEntry = stack[stack.length - 1];
      if (parentEntry.node.id === root.id) {
        node.side = parentEntry.node.children.length % 2 === 0 ? 'right' : 'left';
      }
      parentEntry.node.children.push(node);
      stack.push({ level: level, node: node });
      lastNode = node;
    }

    if (!root) {
      throw new Error('未在 Markdown 內容中找到有效的標題或清單項目');
    }

    return {
      id: MindFlow.uid('doc'),
      title: root.text || fallbackTitle || 'Markdown 心智圖',
      layout: 'mindmap',
      theme: 'classic',
      edgeStyle: 'bezier',
      root: root,
      relationships: [],
      updatedAt: Date.now()
    };
  }

  /* ------------------------------------------------------------------------
     Standalone Vector SVG & High-DPI PNG Export
     ------------------------------------------------------------------------ */
  function buildStandaloneSvg(renderer, doc) {
    const theme = MindFlow.THEMES[doc.theme] || MindFlow.THEMES.classic;
    const b = renderer.layout.bounds;
    const pad = 48;
    const x = Math.floor(b.minX - pad);
    const y = Math.floor(b.minY - pad);
    const w = Math.ceil(b.width + pad * 2);
    const h = Math.ceil(b.height + pad * 2);

    const ns = 'http://www.w3.org/2000/svg';
    const exportSvg = document.createElementNS(ns, 'svg');
    exportSvg.setAttribute('xmlns', ns);
    exportSvg.setAttribute('width', String(w));
    exportSvg.setAttribute('height', String(h));
    exportSvg.setAttribute('viewBox', x + ' ' + y + ' ' + w + ' ' + h);

    const styleEl = document.createElementNS(ns, 'style');
    styleEl.textContent = 'text { font-family: "Segoe UI", "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif; }';
    exportSvg.appendChild(styleEl);

    // Clone defs
    exportSvg.appendChild(renderer.defs.cloneNode(true));

    // Background rect
    const bg = document.createElementNS(ns, 'rect');
    bg.setAttribute('x', String(x));
    bg.setAttribute('y', String(y));
    bg.setAttribute('width', String(w));
    bg.setAttribute('height', String(h));
    bg.setAttribute('fill', theme.canvasBg);
    exportSvg.appendChild(bg);

    // Clone visual layers without interactive chrome
    const layers = [
      renderer.boundariesLayer,
      renderer.edgesLayer,
      renderer.nodesLayer,
      renderer.relationshipsLayer
    ];
    for (let i = 0; i < layers.length; i++) {
      const clone = layers[i].cloneNode(true);
      clone.querySelectorAll('.node-quick-add, .node-selection-ring, .rel-control-ui, .node-resize-handle, .node-image-zoom').forEach(function (el) { el.remove(); });
      clone.querySelectorAll('.node-group.dimmed').forEach(function (el) { el.classList.remove('dimmed'); });
      exportSvg.appendChild(clone);
    }

    const serializer = new XMLSerializer();
    const svgString = '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(exportSvg);
    return { svgString: svgString, width: w, height: h };
  }

  async function exportSvg(renderer, doc) {
    const res = buildStandaloneSvg(renderer, doc);
    const blob = new Blob([res.svgString], { type: 'image/svg+xml;charset=utf-8' });
    return await saveBlobWithPicker(
      blob,
      sanitizeFilename(doc.title) + '.svg',
      'image/svg+xml',
      '.svg',
      'SVG 向量圖檔 (.svg)'
    );
  }

  function renderSvgToPngBlob(svgInfo) {
    return new Promise(function (resolve, reject) {
      const scale = 2; // 2x high-DPI crisp PNG
      const img = new Image();
      const dataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgInfo.svgString);

      img.onload = function () {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = Math.min(8192, svgInfo.width * scale);
          canvas.height = Math.min(8192, svgInfo.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.scale(canvas.width / svgInfo.width, canvas.height / svgInfo.height);
          ctx.drawImage(img, 0, 0, svgInfo.width, svgInfo.height);
          canvas.toBlob(function (blob) {
            if (blob) resolve(blob);
            else reject(new Error('PNG 編碼失敗'));
          }, 'image/png');
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = function (err) {
        reject(err || new Error('SVG 轉圖片載入失敗'));
      };
      img.src = dataUrl;
    });
  }

  async function exportPng(renderer, doc) {
    const filename = sanitizeFilename(doc.title) + '.png';
    // Acquire save handle FIRST while browser user-gesture activation is fresh
    const target = await acquireTargetHandle(filename, 'image/png', '.png', 'PNG 高解析圖片 (.png)');
    if (target.mode === 'cancelled') return { status: 'cancelled' };

    const svgInfo = buildStandaloneSvg(renderer, doc);
    const blob = await renderSvgToPngBlob(svgInfo);

    if (target.mode === 'handle') {
      await writeBlobToHandle(target.handle, blob);
      return { status: 'saved', location: target.location };
    }
    downloadBlobFallback(blob, filename);
    return { status: 'fallback', location: filename, reason: target.reason };
  }

  /* ------------------------------------------------------------------------
     MindManager (.mmap / .xmmap) & FreeMind (.mm) Importer (Zero Dependencies)
     ------------------------------------------------------------------------ */
  async function inflateRawBytes(compressedBytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('您的瀏覽器版本不支援內建解壓縮 API（DecompressionStream），請升級至最新版 Chrome / Edge / Firefox');
    }
    const stream = new Blob([compressedBytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(stream).text();
  }

  async function extractZipEntryText(arrayBuffer, matchFn) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);

    // Find End of Central Directory signature (0x06054b50)
    const minPos = Math.max(0, bytes.length - 65557);
    let eocdPos = -1;
    for (let i = bytes.length - 22; i >= minPos; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdPos = i;
        break;
      }
    }
    if (eocdPos === -1) {
      throw new Error('無法辨識 .mmap 壓縮檔結構（找不到 ZIP 目錄結尾）');
    }

    const totalEntries = view.getUint16(eocdPos + 10, true);
    const cdOffset = view.getUint32(eocdPos + 16, true);
    const decoder = new TextDecoder('utf-8');
    let pos = cdOffset;

    for (let i = 0; i < totalEntries; i++) {
      if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) break;
      const method = view.getUint16(pos + 10, true);
      const compSize = view.getUint32(pos + 20, true);
      const nameLen = view.getUint16(pos + 28, true);
      const extraLen = view.getUint16(pos + 30, true);
      const commentLen = view.getUint16(pos + 32, true);
      const localHeaderOffset = view.getUint32(pos + 42, true);
      const fileName = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));

      if (matchFn(fileName)) {
        if (view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
          throw new Error('ZIP 檔案項目標頭損毀');
        }
        const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
        const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
        const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
        const compBytes = bytes.subarray(dataStart, dataStart + compSize);

        if (method === 0) {
          return decoder.decode(compBytes);
        }
        if (method === 8) {
          return await inflateRawBytes(compBytes);
        }
        throw new Error('不支援的 ZIP 壓縮方式 (method=' + method + ')');
      }

      pos += 46 + nameLen + extraLen + commentLen;
    }

    throw new Error('在 .mmap 檔案中找不到 Document.xml 內容');
  }

  function directChildrenByName(el, localName) {
    const out = [];
    if (!el || !el.childNodes) return out;
    for (let i = 0; i < el.childNodes.length; i++) {
      const ch = el.childNodes[i];
      if (ch.nodeType === 1 && ch.localName === localName) out.push(ch);
    }
    return out;
  }

  function firstChildByName(el, localName) {
    if (!el || !el.childNodes) return null;
    for (let i = 0; i < el.childNodes.length; i++) {
      const ch = el.childNodes[i];
      if (ch.nodeType === 1 && ch.localName === localName) return ch;
    }
    return null;
  }

  function findDescendantByName(el, localName, stopNames) {
    if (!el || !el.childNodes) return null;
    for (let i = 0; i < el.childNodes.length; i++) {
      const ch = el.childNodes[i];
      if (ch.nodeType !== 1) continue;
      if (ch.localName === localName) return ch;
      if (stopNames && stopNames.includes(ch.localName)) continue;
      const found = findDescendantByName(ch, localName, stopNames);
      if (found) return found;
    }
    return null;
  }

  function parseMindJetColor(val) {
    if (!val) return '';
    const clean = val.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{8}$/.test(clean)) {
      const alpha = parseInt(clean.slice(0, 2), 16);
      if (alpha === 0) return '';
      return '#' + clean.slice(2).toLowerCase();
    }
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      return '#' + clean.toLowerCase();
    }
    return '';
  }

  function mapMindJetIcon(iconType) {
    if (!iconType) return null;
    const t = iconType.toLowerCase();
    if (t.includes('star')) return '⭐';
    if (t.includes('lightbulb') || t.includes('idea')) return '💡';
    if (t.includes('flag')) return '🚩';
    if (t.includes('exclamation') || t.includes('important')) return '❗';
    if (t.includes('question')) return '❓';
    if (t.includes('warning') || t.includes('caution') || t.includes('bomb')) return '⚠️';
    if (t.includes('check') || t.includes('tick') || t.includes('yes')) return '✅';
    if (t.includes('clock') || t.includes('time') || t.includes('hourglass')) return '⏱️';
    if (t.includes('calendar') || t.includes('date')) return '📅';
    if (t.includes('dollar') || t.includes('money') || t.includes('euro')) return '💰';
    if (t.includes('rocket')) return '🚀';
    if (t.includes('fire') || t.includes('hot')) return '🔥';
    if (t.includes('target') || t.includes('bullseye')) return '🎯';
    if (t.includes('lock') || t.includes('key')) return '🔒';
    if (t.includes('people') || t.includes('group') || t.includes('user')) return '👥';
    if (t.includes('speech') || t.includes('comment') || t.includes('chat')) return '💬';
    if (t.includes('pin')) return '📌';
    if (t.includes('lightning') || t.includes('bolt')) return '⚡';
    if (t.includes('clip') || t.includes('attach')) return '📎';
    if (t.includes('chart') || t.includes('graph')) return '📈';
    return null;
  }

  function extractXhtmlPlainText(xhtmlEl) {
    if (!xhtmlEl) return '';
    const preview = xhtmlEl.getAttribute('PreviewPlainText');
    if (preview && preview.trim()) return preview.trim();
    const lines = [];
    function walk(node) {
      if (node.nodeType === 3) {
        const s = node.nodeValue;
        if (s) lines.push(s);
      } else if (node.nodeType === 1) {
        const tag = (node.localName || '').toLowerCase();
        if (tag === 'br') {
          lines.push('\n');
          return;
        }
        const isBlock = ['p', 'div', 'li', 'h1', 'h2', 'h3', 'h4', 'tr'].includes(tag);
        if (tag === 'li') lines.push('- ');
        for (let i = 0; i < node.childNodes.length; i++) {
          walk(node.childNodes[i]);
        }
        if (isBlock) lines.push('\n');
      }
    }
    walk(xhtmlEl);
    return lines.join('').replace(/\n{3,}/g, '\n\n').trim();
  }

  function parseMindManagerXml(xmlDoc, fallbackTitle) {
    const mapEl = xmlDoc.documentElement;
    const oidMap = new Map();

    function parseTopic(topicEl, depth, siblingIndex) {
      const textEl = firstChildByName(topicEl, 'Text');
      let text = textEl ? (textEl.getAttribute('PlainText') || textEl.textContent || '') : '';
      text = text.trim() || (depth === 0 ? (fallbackTitle || 'MindManager 心智圖') : '未命名主題');

      let priority = null;
      let progress = null;
      const icons = [];
      const tags = [];
      let note = '';
      let link = null;
      let boundary = null;
      let collapsed = false;
      const style = {};

      // Task (Priority & Progress)
      const taskEl = firstChildByName(topicEl, 'Task');
      if (taskEl) {
        const pAttr = taskEl.getAttribute('TaskPriority') || '';
        const pm = pAttr.match(/Priority([1-5])/i);
        if (pm) priority = parseInt(pm[1], 10);

        const pctAttr = taskEl.getAttribute('TaskPercentage');
        if (pctAttr !== null && pctAttr !== '') {
          const pctNum = parseInt(pctAttr, 10);
          if (!isNaN(pctNum) && pctNum >= 0) {
            progress = Math.max(0, Math.min(100, Math.round(pctNum / 25) * 25));
          }
        }
      }

      // Icons (and fallback priority/progress markers)
      const iconsGroup = firstChildByName(topicEl, 'Icons');
      if (iconsGroup) {
        const iconEls = directChildrenByName(iconsGroup, 'Icon');
        for (let i = 0; i < iconEls.length; i++) {
          const it = iconEls[i].getAttribute('IconType') || '';
          const pm = it.match(/Priority([1-5])/i);
          if (pm && priority === null) {
            priority = parseInt(pm[1], 10);
            continue;
          }
          if (progress === null) {
            if (/TaskComplete|TaskDone|100/i.test(it)) { progress = 100; continue; }
            if (/Task3Quarter|ThreeQuarter|75/i.test(it)) { progress = 75; continue; }
            if (/TaskHalf|50/i.test(it)) { progress = 50; continue; }
            if (/TaskQuarter|25/i.test(it)) { progress = 25; continue; }
            if (/Task0|TaskNotStarted/i.test(it)) { progress = 0; continue; }
          }
          const emoji = mapMindJetIcon(it);
          if (emoji && !icons.includes(emoji) && icons.length < 4) {
            icons.push(emoji);
          }
        }
      }

      // TextLabels / Tags
      const labelsGroup = firstChildByName(topicEl, 'TextLabels');
      if (labelsGroup) {
        directChildrenByName(labelsGroup, 'TextLabel').forEach(function (lbl) {
          const name = (lbl.getAttribute('TextLabelName') || '').trim();
          if (name && !tags.includes(name)) tags.push(name);
        });
      }

      // Notes
      const notesGroup = firstChildByName(topicEl, 'NotesGroup');
      if (notesGroup) {
        const xhtml = firstChildByName(notesGroup, 'NotesXhtmlData') || notesGroup;
        note = extractXhtmlPlainText(xhtml);
      }

      // Hyperlink
      const linkEl = firstChildByName(topicEl, 'Hyperlink') ||
        (firstChildByName(topicEl, 'Hyperlinks') && firstChildByName(firstChildByName(topicEl, 'Hyperlinks'), 'Hyperlink'));
      if (linkEl) {
        const url = (linkEl.getAttribute('Url') || '').trim();
        if (url) {
          link = { url: url, label: (linkEl.getAttribute('Title') || '').trim() };
        }
      }

      // Color
      const colorEl = firstChildByName(topicEl, 'Color');
      if (colorEl) {
        const fill = parseMindJetColor(colorEl.getAttribute('FillColor'));
        if (fill && fill !== '#ffffff') style.fill = fill;
        const lineColor = parseMindJetColor(colorEl.getAttribute('LineColor'));
        if (lineColor && depth === 1) style.branchColor = lineColor;
      }

      // Boundary
      const boundaryEl = firstChildByName(topicEl, 'Boundary');
      if (boundaryEl) {
        const bColorEl = firstChildByName(boundaryEl, 'Color');
        const bColor = bColorEl ? (parseMindJetColor(bColorEl.getAttribute('LineColor')) || parseMindJetColor(bColorEl.getAttribute('FillColor'))) : '';
        const bShape = (boundaryEl.getAttribute('Shape') || '').toLowerCase();
        const bTextEl = firstChildByName(boundaryEl, 'Text');
        boundary = {
          enabled: true,
          label: bTextEl ? (bTextEl.getAttribute('PlainText') || '').trim() : '',
          style: bShape.includes('cloud') || bShape.includes('scallop') ? 'cloud' : 'dashed',
          color: bColor || '#3b82f6'
        };
      }

      // Collapsed state
      const viewGroup = firstChildByName(topicEl, 'TopicViewGroup');
      if (viewGroup) {
        const colEl = findDescendantByName(viewGroup, 'Collapsed', ['SubTopics']);
        if (colEl && colEl.getAttribute('Collapsed') === 'true') {
          collapsed = true;
        }
      }

      // SubTopics & CalloutTopics
      const children = [];
      const subTopicsEl = firstChildByName(topicEl, 'SubTopics');
      if (subTopicsEl) {
        const childEls = directChildrenByName(subTopicsEl, 'Topic');
        for (let i = 0; i < childEls.length; i++) {
          children.push(parseTopic(childEls[i], depth + 1, i));
        }
      }
      const calloutEl = firstChildByName(topicEl, 'CalloutTopics');
      if (calloutEl) {
        const callouts = directChildrenByName(calloutEl, 'Topic');
        for (let i = 0; i < callouts.length; i++) {
          children.push(parseTopic(callouts[i], depth + 1, children.length));
        }
      }

      const node = MindFlow.createNode(text, {
        side: depth === 1 ? (siblingIndex % 2 === 0 ? 'right' : 'left') : null,
        collapsed: collapsed,
        priority: priority,
        progress: progress,
        icons: icons,
        tags: tags,
        note: note,
        link: link,
        style: style,
        boundary: boundary,
        children: children
      });

      const oid = topicEl.getAttribute('OId');
      if (oid) oidMap.set(oid, node.id);
      return node;
    }

    const oneTopicEl = firstChildByName(mapEl, 'OneTopic');
    const rootTopicEl = oneTopicEl ? firstChildByName(oneTopicEl, 'Topic') : firstChildByName(mapEl, 'Topic');
    if (!rootTopicEl) {
      throw new Error('找不到 MindManager 中心主題（OneTopic / Topic）');
    }

    const rootNode = parseTopic(rootTopicEl, 0, 0);

    // Append FloatingTopics if any exist so no content is dropped
    const floatingEl = firstChildByName(mapEl, 'FloatingTopics');
    if (floatingEl) {
      const floats = directChildrenByName(floatingEl, 'Topic');
      for (let i = 0; i < floats.length; i++) {
        rootNode.children.push(parseTopic(floats[i], 1, rootNode.children.length));
      }
    }

    // Parse Relationships
    const relationships = [];
    const relsGroup = firstChildByName(mapEl, 'Relationships');
    if (relsGroup) {
      const relEls = directChildrenByName(relsGroup, 'Relationship');
      for (let i = 0; i < relEls.length; i++) {
        const relEl = relEls[i];
        const connGroups = directChildrenByName(relEl, 'ConnectionGroup');
        if (connGroups.length >= 2) {
          const refFrom = findDescendantByName(connGroups[0], 'ObjectReference');
          const refTo = findDescendantByName(connGroups[1], 'ObjectReference');
          const fromOid = refFrom ? refFrom.getAttribute('OIdRef') : null;
          const toOid = refTo ? refTo.getAttribute('OIdRef') : null;
          const fromId = fromOid ? oidMap.get(fromOid) : null;
          const toId = toOid ? oidMap.get(toOid) : null;
          if (fromId && toId && fromId !== toId) {
            const labelTextEl = findDescendantByName(relEl, 'Text');
            const label = labelTextEl ? (labelTextEl.getAttribute('PlainText') || '').trim() : '';
            relationships.push({
              id: MindFlow.uid('rel'),
              fromId: fromId,
              toId: toId,
              label: label,
              color: ''
            });
          }
        }
      }
    }

    return {
      id: MindFlow.uid('doc'),
      title: rootNode.text || fallbackTitle || 'MindManager 心智圖',
      layout: 'mindmap',
      theme: 'classic',
      edgeStyle: 'bezier',
      root: rootNode,
      relationships: relationships,
      updatedAt: Date.now()
    };
  }

  function parseFreeMindXml(xmlDoc, fallbackTitle) {
    const mapEl = xmlDoc.documentElement;
    const rootEl = firstChildByName(mapEl, 'node');
    if (!rootEl) {
      throw new Error('找不到 FreeMind 根節點 (<node>)');
    }
    const idMap = new Map();
    const pendingArrows = [];

    function walkNode(el, depth, idx) {
      const text = (el.getAttribute('TEXT') || '').trim() || (depth === 0 ? (fallbackTitle || '匯入的心智圖') : '未命名主題');
      const linkUrl = (el.getAttribute('LINK') || '').trim();
      const posAttr = (el.getAttribute('POSITION') || '').toLowerCase();
      const collapsed = el.getAttribute('FOLDED') === 'true';

      let priority = null;
      const icons = [];
      let note = '';
      let boundary = null;

      directChildrenByName(el, 'icon').forEach(function (ic) {
        const b = (ic.getAttribute('BUILTIN') || '').toLowerCase();
        const pm = b.match(/^full-([1-5])$/);
        if (pm) {
          priority = parseInt(pm[1], 10);
          return;
        }
        const emoji = mapMindJetIcon(b);
        if (emoji && !icons.includes(emoji) && icons.length < 4) icons.push(emoji);
      });

      directChildrenByName(el, 'richcontent').forEach(function (rc) {
        if ((rc.getAttribute('TYPE') || '').toUpperCase() === 'NOTE') {
          note = extractXhtmlPlainText(rc);
        }
      });

      const cloudEl = firstChildByName(el, 'cloud');
      if (cloudEl) {
        boundary = {
          enabled: true,
          label: '',
          style: 'cloud',
          color: parseMindJetColor(cloudEl.getAttribute('COLOR')) || '#3b82f6'
        };
      }

      const children = directChildrenByName(el, 'node').map(function (c, ci) {
        return walkNode(c, depth + 1, ci);
      });

      const node = MindFlow.createNode(text, {
        side: depth === 1 ? (posAttr === 'left' ? 'left' : posAttr === 'right' ? 'right' : (idx % 2 === 0 ? 'right' : 'left')) : null,
        collapsed: collapsed,
        priority: priority,
        icons: icons,
        note: note,
        link: linkUrl ? { url: linkUrl, label: '' } : null,
        boundary: boundary,
        children: children
      });

      const origId = el.getAttribute('ID');
      if (origId) idMap.set(origId, node.id);

      directChildrenByName(el, 'arrowlink').forEach(function (al) {
        const dest = al.getAttribute('DESTINATION');
        if (dest) pendingArrows.push({ fromId: node.id, toOrigId: dest });
      });

      return node;
    }

    const rootNode = walkNode(rootEl, 0, 0);
    const relationships = [];
    pendingArrows.forEach(function (pa) {
      const toId = idMap.get(pa.toOrigId);
      if (toId && toId !== pa.fromId) {
        relationships.push({ id: MindFlow.uid('rel'), fromId: pa.fromId, toId: toId, label: '', color: '' });
      }
    });

    return {
      id: MindFlow.uid('doc'),
      title: rootNode.text || fallbackTitle || '匯入的心智圖',
      layout: 'mindmap',
      theme: 'classic',
      edgeStyle: 'bezier',
      root: rootNode,
      relationships: relationships,
      updatedAt: Date.now()
    };
  }

  async function parseMindManagerFile(file) {
    const fallbackTitle = (file.name || 'MindManager').replace(/\.[^.]+$/, '');
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let xmlText = '';

    // Check ZIP magic bytes (PK\x03\x04) for .mmap files
    if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
      xmlText = await extractZipEntryText(buffer, function (name) {
        return /(^|\/)document\.xml$/i.test(name);
      });
    } else {
      xmlText = new TextDecoder('utf-8').decode(bytes);
    }

    xmlText = xmlText.replace(/^\uFEFF/, '').trim();
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
    if (xmlDoc.getElementsByTagName('parsererror').length > 0) {
      throw new Error('XML 格式解析失敗，請確認檔案未損毀');
    }

    const rootTag = (xmlDoc.documentElement && xmlDoc.documentElement.localName) || '';
    if (rootTag === 'map' && firstChildByName(xmlDoc.documentElement, 'node')) {
      return parseFreeMindXml(xmlDoc, fallbackTitle);
    }
    return parseMindManagerXml(xmlDoc, fallbackTitle);
  }

  /* ------------------------------------------------------------------------
     Topic Image Processing (Paste / Upload -> Smart Compressed Data URL)
     ------------------------------------------------------------------------ */
  function processImageFile(fileOrBlob) {
    return new Promise(function (resolve, reject) {
      if (!fileOrBlob || !(fileOrBlob.type || '').startsWith('image/')) {
        reject(new Error('請選擇有效的圖片檔案'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = function () { reject(new Error('讀取圖片失敗')); };
      reader.onload = function () {
        const rawUrl = reader.result;
        const img = new Image();
        img.onerror = function () { reject(new Error('無法解析圖片內容')); };
        img.onload = function () {
          const maxDim = 960;
          let w = img.naturalWidth || img.width || 240;
          let h = img.naturalHeight || img.height || 160;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.max(1, Math.round(w * ratio));
            h = Math.max(1, Math.round(h * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          // Prefer WebP/PNG to preserve sharp UI screenshots while keeping storage lean
          let outUrl = '';
          try {
            outUrl = canvas.toDataURL('image/webp', 0.88);
            if (!outUrl || !outUrl.startsWith('data:image/webp')) {
              outUrl = canvas.toDataURL('image/png');
            }
          } catch (e) {
            outUrl = rawUrl;
          }
          resolve({
            dataUrl: outUrl,
            naturalW: w,
            naturalH: h,
            width: Math.min(260, w)
          });
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(fileOrBlob);
    });
  }

  MindFlow.IO = {
    pickExportDirectory: pickExportDirectory,
    clearExportDirectory: clearExportDirectory,
    getExportDirectoryName: getExportDirectoryName,
    supportsSaveFilePicker: supportsSaveFilePicker,
    supportsDirectoryPicker: supportsDirectoryPicker,
    processImageFile: processImageFile,
    exportJson: exportJson,
    parseJsonDoc: parseJsonDoc,
    exportMarkdown: exportMarkdown,
    parseMarkdownToDoc: parseMarkdownToDoc,
    parseMindManagerFile: parseMindManagerFile,
    exportSvg: exportSvg,
    exportPng: exportPng
  };
})(window);
