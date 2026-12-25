/* ==========================================================================
   MindFlow Studio — Pure SVG Interactive Renderer & Minimap Engine
   ========================================================================== */

(function (global) {
  'use strict';

  const MindFlow = (global.MindFlow = global.MindFlow || {});
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs, parent) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const k in attrs) {
        if (attrs[k] !== undefined && attrs[k] !== null) {
          el.setAttribute(k, String(attrs[k]));
        }
      }
    }
    if (parent) parent.appendChild(el);
    return el;
  }

  function hexToRgba(hex, alpha) {
    if (!hex || hex[0] !== '#') return 'rgba(59,130,246,' + alpha + ')';
    let h = hex.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function buildCloudPath(x, y, w, h) {
    const step = 28;
    const pts = [];
    const topSteps = Math.max(2, Math.round(w / step));
    const sideSteps = Math.max(2, Math.round(h / step));

    // Top edge left -> right
    for (let i = 0; i < topSteps; i++) {
      pts.push({ x1: x + (w * i) / topSteps, y1: y, x2: x + (w * (i + 1)) / topSteps, y2: y, nx: 0, ny: -1 });
    }
    // Right edge top -> bottom
    for (let i = 0; i < sideSteps; i++) {
      pts.push({ x1: x + w, y1: y + (h * i) / sideSteps, x2: x + w, y2: y + (h * (i + 1)) / sideSteps, nx: 1, ny: 0 });
    }
    // Bottom edge right -> left
    for (let i = 0; i < topSteps; i++) {
      pts.push({ x1: x + w - (w * i) / topSteps, y1: y + h, x2: x + w - (w * (i + 1)) / topSteps, y2: y + h, nx: 0, ny: 1 });
    }
    // Left edge bottom -> top
    for (let i = 0; i < sideSteps; i++) {
      pts.push({ x1: x, y1: y + h - (h * i) / sideSteps, x2: x, y2: y + h - (h * (i + 1)) / sideSteps, nx: -1, ny: 0 });
    }

    let d = 'M ' + pts[0].x1.toFixed(1) + ' ' + pts[0].y1.toFixed(1);
    for (let i = 0; i < pts.length; i++) {
      const seg = pts[i];
      const mx = (seg.x1 + seg.x2) / 2 + seg.nx * 10;
      const my = (seg.y1 + seg.y2) / 2 + seg.ny * 10;
      d += ' Q ' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + seg.x2.toFixed(1) + ' ' + seg.y2.toFixed(1);
    }
    return d + ' Z';
  }

  function buildEdgePath(edge, layoutType, edgeStyle) {
    const a = edge.from;
    const b = edge.to;

    if (layoutType === 'fishbone') {
      if (edge.isFishboneMain) {
        const tx = b.x + b.width / 2;
        const ty = edge.dir < 0 ? b.y + b.height : b.y;
        return 'M ' + edge.spineJoinX + ' ' + edge.spineJoinY + ' L ' + tx + ' ' + ty;
      }
      if (edge.fishboneRib) {
        const bx = b.x + b.width;
        const by = b.y + b.height / 2;
        return 'M ' + edge.fishboneRib.x + ' ' + edge.fishboneRib.y + ' L ' + bx + ' ' + by;
      }
      const ax = a.x;
      const ay = a.y + a.height / 2;
      const bx = b.x + b.width;
      const by = b.y + b.height / 2;
      const mx = (ax + bx) / 2;
      return 'M ' + ax + ' ' + ay + ' C ' + mx + ' ' + ay + ', ' + mx + ' ' + by + ', ' + bx + ' ' + by;
    }

    if (layoutType === 'org') {
      const x1 = a.x + a.width / 2;
      const y1 = a.y + a.height;
      const x2 = b.x + b.width / 2;
      const y2 = b.y;
      const midY = (y1 + y2) / 2;
      if (edgeStyle === 'straight') {
        return 'M ' + x1 + ' ' + y1 + ' L ' + x2 + ' ' + y2;
      }
      if (edgeStyle === 'elbow') {
        return 'M ' + x1 + ' ' + y1 + ' L ' + x1 + ' ' + midY + ' L ' + x2 + ' ' + midY + ' L ' + x2 + ' ' + y2;
      }
      return 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + midY + ', ' + x2 + ' ' + midY + ', ' + x2 + ' ' + y2;
    }

    // Horizontal (mindmap or right)
    const dir = edge.dir || 1;
    const x1 = a.depth === 0 ? (dir === 1 ? a.x + a.width - 8 : a.x + 8) : (dir === 1 ? a.x + a.width : a.x);
    const y1 = a.metrics.shape === 'underline' ? a.y + a.height - 1 : a.y + a.height / 2;
    const x2 = dir === 1 ? b.x : b.x + b.width;
    const y2 = b.metrics.shape === 'underline' ? b.y + b.height - 1 : b.y + b.height / 2;

    if (edgeStyle === 'straight') {
      return 'M ' + x1 + ' ' + y1 + ' L ' + x2 + ' ' + y2;
    }
    if (edgeStyle === 'elbow') {
      const midX = x1 + (x2 - x1) * 0.45;
      return 'M ' + x1 + ' ' + y1 + ' L ' + midX + ' ' + y1 + ' L ' + midX + ' ' + y2 + ' L ' + x2 + ' ' + y2;
    }
    const dx = Math.abs(x2 - x1);
    const c1x = x1 + dir * Math.max(24, dx * 0.45);
    const c2x = x2 - dir * Math.max(24, dx * 0.45);
    return 'M ' + x1 + ' ' + y1 + ' C ' + c1x + ' ' + y1 + ', ' + c2x + ' ' + y2 + ', ' + x2 + ' ' + y2;
  }

  function buildRelationshipGeometry(fromItem, toItem, rel) {
    const cx1 = fromItem.x + fromItem.width / 2;
    const cy1 = fromItem.y + fromItem.height / 2;
    const cx2 = toItem.x + toItem.width / 2;
    const cy2 = toItem.y + toItem.height / 2;

    const dx = cx2 - cx1;
    const dy = cy2 - cy1;
    const dist = Math.hypot(dx, dy) || 1;

    // Anchor on outer edge of box along direction (vx, vy), with fallback (fbx, fby)
    function boxAnchor(item, vx, vy, fbx, fby) {
      let len = Math.hypot(vx, vy);
      let ux = vx;
      let uy = vy;
      if (len < 1) {
        len = Math.hypot(fbx, fby) || 1;
        ux = fbx;
        uy = fby;
      }
      ux /= len;
      uy /= len;
      const hw = item.width / 2 + 4;
      const hh = item.height / 2 + 4;
      const scale = Math.min(
        Math.abs(ux) > 0.001 ? hw / Math.abs(ux) : Infinity,
        Math.abs(uy) > 0.001 ? hh / Math.abs(uy) : Infinity
      );
      return {
        x: item.x + item.width / 2 + ux * scale,
        y: item.y + item.height / 2 + uy * scale
      };
    }

    // Default cubic Bezier control offsets relative to each node center
    const curveOffset = Math.min(100, Math.max(44, dist * 0.28));
    const nx = -dy / dist;
    const ny = dx / dist;
    const cp1 = (rel && rel.cp1 && typeof rel.cp1.dx === 'number' && typeof rel.cp1.dy === 'number')
      ? { dx: rel.cp1.dx, dy: rel.cp1.dy }
      : { dx: dx * 0.25 + nx * curveOffset, dy: dy * 0.25 + ny * curveOffset };
    const cp2 = (rel && rel.cp2 && typeof rel.cp2.dx === 'number' && typeof rel.cp2.dy === 'number')
      ? { dx: rel.cp2.dx, dy: rel.cp2.dy }
      : { dx: -dx * 0.25 + nx * curveOffset, dy: -dy * 0.25 + ny * curveOffset };

    const c1 = { x: cx1 + cp1.dx, y: cy1 + cp1.dy };
    const c2 = { x: cx2 + cp2.dx, y: cy2 + cp2.dy };

    const p1 = boxAnchor(fromItem, cp1.dx, cp1.dy, dx, dy);
    const p2 = boxAnchor(toItem, cp2.dx, cp2.dy, -dx, -dy);

    // Midpoint on cubic Bezier at t=0.5
    const labelX = 0.125 * p1.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * p2.x;
    const labelY = 0.125 * p1.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * p2.y;

    return {
      d: 'M ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) +
        ' C ' + c1.x.toFixed(1) + ' ' + c1.y.toFixed(1) +
        ', ' + c2.x.toFixed(1) + ' ' + c2.y.toFixed(1) +
        ', ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1),
      p1: p1,
      p2: p2,
      c1: c1,
      c2: c2,
      cp1: cp1,
      cp2: cp2,
      cx1: cx1,
      cy1: cy1,
      cx2: cx2,
      cy2: cy2,
      labelX: labelX,
      labelY: labelY
    };
  }

  function renderProgressPie(parent, cx, cy, progress, isDark) {
    const r = 7;
    if (progress === 100) {
      svgEl('circle', { cx: cx, cy: cy, r: r, fill: '#10b981' }, parent);
      svgEl('path', {
        d: 'M ' + (cx - 3.3) + ' ' + (cy + 0.2) + ' L ' + (cx - 1) + ' ' + (cy + 2.6) + ' L ' + (cx + 3.6) + ' ' + (cy - 2.5),
        fill: 'none', stroke: '#ffffff', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
      }, parent);
      return;
    }
    svgEl('circle', {
      cx: cx, cy: cy, r: r,
      fill: isDark ? '#0f172a' : '#ffffff',
      stroke: progress === 0 ? '#94a3b8' : '#3b82f6',
      'stroke-width': 1.7
    }, parent);

    if (progress > 0) {
      const angle = (progress / 100) * Math.PI * 2 - Math.PI / 2;
      const x = cx + r * Math.cos(angle);
      const y = cy + r * Math.sin(angle);
      const largeArc = progress > 50 ? 1 : 0;
      const d = 'M ' + cx + ' ' + cy + ' L ' + cx + ' ' + (cy - r) +
        ' A ' + r + ' ' + r + ' 0 ' + largeArc + ' 1 ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' Z';
      svgEl('path', { d: d, fill: '#3b82f6' }, parent);
    }
  }

  /* ------------------------------------------------------------------------
     Interactive Canvas Controller
     ------------------------------------------------------------------------ */
  class MindMapRenderer {
    constructor(store, callbacks) {
      this.store = store;
      this.cb = callbacks || {};

      this.container = document.getElementById('canvasContainer');
      this.svg = document.getElementById('mindmapSvg');
      this.defs = document.getElementById('svgDefs');
      this.viewportGroup = document.getElementById('viewportGroup');
      this.boundariesLayer = document.getElementById('boundariesLayer');
      this.edgesLayer = document.getElementById('edgesLayer');
      this.relationshipsLayer = document.getElementById('relationshipsLayer');
      this.nodesLayer = document.getElementById('nodesLayer');
      this.dragLayer = document.getElementById('dragLayer');

      this.minimapSvg = document.getElementById('minimapSvg');
      this.minimapContent = document.getElementById('minimapContent');
      this.minimapViewport = document.getElementById('minimapViewport');

      this.tx = 0;
      this.ty = 0;
      this.scale = 1;
      this.layout = null;
      this.filterMatches = null; // null = no filter active, Set<id> = matched node ids
      this.activeMatchId = null;

      this.isPanning = false;
      this.panStart = null;
      this.dragState = null;
      this.resizeState = null;
      this.relDragState = null;
      this.lastClickNodeId = null;
      this.lastClickTime = 0;
      this.lastClickPos = null;
      this.pendingDblClickNodeId = null;
      this.lastClickRelId = null;
      this.lastClickRelTime = 0;
      this.minimapDragging = false;
      this.minimapTransform = { scale: 1, ox: 0, oy: 0 };

      this.bindCanvasEvents();
      this.bindMinimapEvents();
    }

    screenToWorld(clientX, clientY) {
      const rect = this.svg.getBoundingClientRect();
      return {
        x: (clientX - rect.left - this.tx) / this.scale,
        y: (clientY - rect.top - this.ty) / this.scale
      };
    }

    worldToScreen(wx, wy) {
      const rect = this.svg.getBoundingClientRect();
      return {
        x: wx * this.scale + this.tx + rect.left,
        y: wy * this.scale + this.ty + rect.top
      };
    }

    applyTransform() {
      this.viewportGroup.setAttribute('transform', 'translate(' + this.tx.toFixed(1) + ',' + this.ty.toFixed(1) + ') scale(' + this.scale.toFixed(4) + ')');
      this.updateMinimapViewport();
      if (this.cb.onZoomChange) this.cb.onZoomChange(this.scale);
    }

    setZoom(newScale, pivotClientX, pivotClientY) {
      const clamped = Math.max(0.25, Math.min(2.2, newScale));
      const rect = this.svg.getBoundingClientRect();
      const px = pivotClientX != null ? pivotClientX - rect.left : rect.width / 2;
      const py = pivotClientY != null ? pivotClientY - rect.top : rect.height / 2;

      const wx = (px - this.tx) / this.scale;
      const wy = (py - this.ty) / this.scale;
      this.scale = clamped;
      this.tx = px - wx * this.scale;
      this.ty = py - wy * this.scale;
      this.applyTransform();
    }

    fitToView(padding) {
      if (!this.layout) return;
      const rect = this.svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const pad = padding || 64;
      const b = this.layout.bounds;
      const contentW = Math.max(b.width, 200);
      const contentH = Math.max(b.height, 140);
      const sx = (rect.width - pad * 2) / contentW;
      const sy = (rect.height - pad * 2) / contentH;
      this.scale = Math.max(0.3, Math.min(1.15, Math.min(sx, sy)));
      const cx = b.minX + b.width / 2;
      const cy = b.minY + b.height / 2;
      this.tx = rect.width / 2 - cx * this.scale;
      this.ty = rect.height / 2 - cy * this.scale;
      this.applyTransform();
    }

    centerOnNode(nodeId) {
      if (!this.layout) return;
      const item = this.layout.nodes.get(nodeId);
      if (!item) return;
      const rect = this.svg.getBoundingClientRect();
      const cx = item.x + item.width / 2;
      const cy = item.y + item.height / 2;
      this.tx = rect.width / 2 - cx * this.scale;
      this.ty = rect.height / 2 - cy * this.scale;
      this.applyTransform();
    }

    setFilterState(matchSet, activeMatchId) {
      this.filterMatches = matchSet;
      this.activeMatchId = activeMatchId || null;
      this.render();
    }

    render() {
      const doc = this.store.getDoc();
      if (!doc) return;
      const theme = MindFlow.THEMES[doc.theme] || MindFlow.THEMES.classic;
      this.layout = MindFlow.computeLayout(doc, theme);

      this.renderDefs(theme);
      this.renderBoundaries(theme);
      this.renderEdges(doc, theme);
      this.renderRelationships(doc, theme);
      this.renderNodes(doc, theme);
      this.renderMinimap(theme);
      this.applyTransform();
    }

    renderDefs(theme) {
      this.defs.innerHTML = '';

      // Arrowhead marker for relationships
      const marker = svgEl('marker', {
        id: 'relArrow', viewBox: '0 0 10 10', refX: 8, refY: 5,
        markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse'
      }, this.defs);
      svgEl('path', { d: 'M 0 1 L 10 5 L 0 9 z', fill: theme.relationColor }, marker);

      const markerSel = svgEl('marker', {
        id: 'relArrowSelected', viewBox: '0 0 10 10', refX: 8, refY: 5,
        markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse'
      }, this.defs);
      svgEl('path', { d: 'M 0 1 L 10 5 L 0 9 z', fill: theme.selectionStroke }, markerSel);

      // Subtle card shadow filter
      const filter = svgEl('filter', { id: 'cardShadow', x: '-15%', y: '-20%', width: '130%', height: '150%' }, this.defs);
      svgEl('feDropShadow', {
        dx: 0, dy: 2, stdDeviation: 3,
        'flood-color': theme.isDark ? '#000000' : '#0f172a',
        'flood-opacity': theme.isDark ? '0.45' : '0.1'
      }, filter);
    }

    renderBoundaries(theme) {
      this.boundariesLayer.innerHTML = '';
      const boundaries = this.layout.boundaries;
      for (let i = 0; i < boundaries.length; i++) {
        const b = boundaries[i];
        const g = svgEl('g', { class: 'boundary-group', 'data-node-id': b.nodeId }, this.boundariesLayer);
        const fill = hexToRgba(b.color, theme.isDark ? 0.14 : 0.08);
        const stroke = hexToRgba(b.color, theme.isDark ? 0.72 : 0.58);

        if (b.style === 'cloud') {
          svgEl('path', {
            d: buildCloudPath(b.x, b.y, b.width, b.height),
            fill: fill, stroke: stroke, 'stroke-width': 2
          }, g);
        } else {
          svgEl('rect', {
            x: b.x, y: b.y, width: b.width, height: b.height, rx: 14, ry: 14,
            fill: fill, stroke: stroke, 'stroke-width': 2,
            'stroke-dasharray': b.style === 'dashed' ? '7 5' : null
          }, g);
        }

        if (b.label) {
          const pillW = Math.ceil(MindFlow.measureTextWidth(b.label, 11.5, '700') + 22);
          svgEl('rect', {
            x: b.x + 12, y: b.y - 10, width: Math.max(56, pillW), height: 22, rx: 11,
            fill: b.color
          }, g);
          const lbl = svgEl('text', {
            x: b.x + 23, y: b.y + 4.5,
            fill: '#ffffff', 'font-size': 11.5, 'font-weight': '700'
          }, g);
          lbl.textContent = b.label;
        }
      }
    }

    renderEdges(doc, theme) {
      this.edgesLayer.innerHTML = '';
      if (this.layout.fishSpine) {
        const sp = this.layout.fishSpine;
        svgEl('line', {
          x1: sp.x1, y1: sp.y1, x2: sp.x2, y2: sp.y2,
          stroke: sp.color, 'stroke-width': 4, 'stroke-linecap': 'round'
        }, this.edgesLayer);
        // Fish tail triangle
        svgEl('polygon', {
          points: (sp.x1 - 18) + ',-16 ' + sp.x1 + ',0 ' + (sp.x1 - 18) + ',16',
          fill: sp.color, opacity: 0.85
        }, this.edgesLayer);
      }

      const edges = this.layout.edges;
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const d = buildEdgePath(e, doc.layout, doc.edgeStyle || 'bezier');
        const sw = e.depth === 1 ? 3.2 : e.depth === 2 ? 2.1 : 1.6;
        svgEl('path', {
          d: d,
          fill: 'none',
          stroke: e.color,
          'stroke-width': sw,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        }, this.edgesLayer);
      }
    }

    renderRelationships(doc, theme) {
      this.relationshipsLayer.innerHTML = '';
      const rels = doc.relationships || [];
      for (let i = 0; i < rels.length; i++) {
        const rel = rels[i];
        const fromItem = this.layout.nodes.get(rel.fromId);
        const toItem = this.layout.nodes.get(rel.toId);
        if (!fromItem || !toItem) continue;

        const geom = buildRelationshipGeometry(fromItem, toItem, rel);
        const isSel = this.store.selectedRelId === rel.id;
        const strokeColor = isSel ? theme.selectionStroke : (rel.color || theme.relationColor);

        const g = svgEl('g', {
          class: 'relationship-group' + (isSel ? ' selected' : ''),
          'data-rel-id': rel.id
        }, this.relationshipsLayer);

        // Wide invisible hit area
        const hitPath = svgEl('path', {
          d: geom.d, fill: 'none', stroke: 'transparent', 'stroke-width': 16
        }, g);

        const mainPath = svgEl('path', {
          class: 'relationship-path',
          d: geom.d,
          fill: 'none',
          stroke: strokeColor,
          'stroke-width': isSel ? 3 : 2.2,
          'stroke-dasharray': '6 4',
          'marker-end': isSel ? 'url(#relArrowSelected)' : 'url(#relArrow)'
        }, g);

        let labelRect = null;
        let labelText = null;
        let pillW = 0;
        if (rel.label) {
          pillW = Math.max(44, Math.ceil(MindFlow.measureTextWidth(rel.label, 11, '700') + 20));
          labelRect = svgEl('rect', {
            x: geom.labelX - pillW / 2,
            y: geom.labelY - 11,
            width: pillW,
            height: 22,
            rx: 11,
            fill: theme.isDark ? '#1e293b' : '#ffffff',
            stroke: strokeColor,
            'stroke-width': 1.4
          }, g);
          labelText = svgEl('text', {
            x: geom.labelX,
            y: geom.labelY + 4,
            'text-anchor': 'middle',
            fill: strokeColor,
            'font-size': 11,
            'font-weight': '700'
          }, g);
          labelText.textContent = rel.label;
        }

        let ctrlLine1 = null;
        let ctrlLine2 = null;
        let handle1 = null;
        let handle2 = null;

        if (isSel) {
          const ctrlUi = svgEl('g', { class: 'rel-control-ui' }, g);
          ctrlLine1 = svgEl('line', {
            x1: geom.p1.x, y1: geom.p1.y, x2: geom.c1.x, y2: geom.c1.y,
            stroke: theme.selectionStroke, 'stroke-width': 1.2, 'stroke-dasharray': '3 3', opacity: 0.7
          }, ctrlUi);
          ctrlLine2 = svgEl('line', {
            x1: geom.p2.x, y1: geom.p2.y, x2: geom.c2.x, y2: geom.c2.y,
            stroke: theme.selectionStroke, 'stroke-width': 1.2, 'stroke-dasharray': '3 3', opacity: 0.7
          }, ctrlUi);

          handle1 = svgEl('circle', {
            class: 'rel-control-handle',
            cx: geom.c1.x, cy: geom.c1.y, r: 6.5,
            fill: '#facc15', stroke: theme.selectionStroke, 'stroke-width': 2
          }, ctrlUi);
          svgEl('title', {}, handle1).textContent = '拖曳調整起點曲線弧度（雙擊重設）';

          handle2 = svgEl('circle', {
            class: 'rel-control-handle',
            cx: geom.c2.x, cy: geom.c2.y, r: 6.5,
            fill: '#facc15', stroke: theme.selectionStroke, 'stroke-width': 2
          }, ctrlUi);
          svgEl('title', {}, handle2).textContent = '拖曳調整終點曲線弧度（雙擊重設）';

          const bindHandle = (el, mode) => {
            el.addEventListener('mousedown', (ev) => {
              if (ev.button !== 0) return;
              ev.stopPropagation();
              ev.preventDefault();
              this.startRelDrag(ev, rel, fromItem, toItem, geom, mode, {
                hitPath, mainPath, labelRect, labelText, pillW, ctrlLine1, ctrlLine2, handle1, handle2
              });
            });
            el.addEventListener('dblclick', (ev) => {
              ev.stopPropagation();
              this.store.updateRelationship(rel.id, { cp1: null, cp2: null });
            });
          };
          bindHandle(handle1, 'cp1');
          bindHandle(handle2, 'cp2');
        }

        // Click / Drag / Double-Click on Relationship Path or Label
        g.addEventListener('mousedown', (ev) => {
          if (ev.button !== 0) return;
          ev.stopPropagation();
          const now = Date.now();
          if (this.lastClickRelId === rel.id && (now - this.lastClickRelTime) < 380) {
            this.lastClickRelId = null;
            this.lastClickRelTime = 0;
            const next = prompt('編輯關聯線標籤：', rel.label || '');
            if (next !== null) {
              this.store.updateRelationship(rel.id, { label: next.trim() });
            }
            return;
          }
          this.lastClickRelId = rel.id;
          this.lastClickRelTime = now;

          if (!isSel) {
            this.store.selectRelationship(rel.id);
          } else {
            this.startRelDrag(ev, rel, fromItem, toItem, geom, 'both', {
              hitPath, mainPath, labelRect, labelText, pillW, ctrlLine1, ctrlLine2, handle1, handle2
            });
          }
        });
      }
    }

    renderNodes(doc, theme) {
      this.nodesLayer.innerHTML = '';
      const list = this.layout.list;
      const selectedId = this.store.selectedNodeId;

      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const node = item.node;
        const m = item.metrics;
        const isSelected = node.id === selectedId;
        const isMatch = this.filterMatches && this.filterMatches.has(node.id);
        const isDimmed = this.filterMatches && !isMatch;
        const isActiveMatch = this.activeMatchId === node.id;

        const g = svgEl('g', {
          class: 'node-group' + (isSelected ? ' selected' : '') + (isDimmed ? ' dimmed' : ''),
          'data-node-id': node.id,
          transform: 'translate(' + item.x.toFixed(1) + ',' + item.y.toFixed(1) + ')'
        }, this.nodesLayer);

        // Resolve colors
        const fill = (node.style && node.style.fill) || (
          item.depth === 0 ? theme.rootFill : item.depth === 1 ? theme.mainFill : theme.subFill
        );
        const textColor = (node.style && node.style.textColor) || (
          item.depth === 0 ? theme.rootText : item.depth === 1 ? theme.mainText : theme.subText
        );
        const strokeColor = item.depth === 0
          ? theme.rootBorder
          : item.depth === 1
            ? item.branchColor
            : (theme.subBorder || item.branchColor);
        const strokeW = item.depth === 0 ? 2 : item.depth === 1 ? 2.2 : 1.3;

        // Selection or Search Glow Ring
        if (isSelected || isActiveMatch || isMatch) {
          const ringColor = isActiveMatch ? '#f59e0b' : isMatch && !isSelected ? '#eab308' : theme.selectionStroke;
          svgEl('rect', {
            class: 'node-selection-ring',
            x: -4, y: -4, width: item.width + 8, height: item.height + 8,
            rx: m.shape === 'pill' ? (item.height + 8) / 2 : m.shape === 'rect' ? 4 : 13,
            fill: 'none',
            stroke: ringColor,
            'stroke-width': isSelected || isActiveMatch ? 2.6 : 1.8,
            'stroke-dasharray': isMatch && !isSelected ? '4 2' : null
          }, g);
        }

        // Main Topic Shape
        if (m.shape === 'underline') {
          svgEl('rect', {
            class: 'node-box',
            x: 0, y: 0, width: item.width, height: item.height, rx: 4,
            fill: (node.style && node.style.fill) || 'transparent'
          }, g);
          svgEl('line', {
            x1: 2, y1: item.height - 1, x2: item.width - 2, y2: item.height - 1,
            stroke: item.branchColor, 'stroke-width': 2.2, 'stroke-linecap': 'round'
          }, g);
        } else {
          const rx = m.shape === 'pill' ? item.height / 2 : m.shape === 'rect' ? 3 : (item.depth === 0 ? 14 : 10);
          svgEl('rect', {
            class: 'node-box',
            x: 0, y: 0, width: item.width, height: item.height, rx: rx, ry: rx,
            fill: fill,
            stroke: strokeColor,
            'stroke-width': strokeW,
            filter: item.depth <= 1 ? 'url(#cardShadow)' : null
          }, g);

          // MindManager-style colored left accent bar on level-1 cards
          if (item.depth === 1 && m.shape === 'rounded' && !(node.style && node.style.fill)) {
            svgEl('rect', {
              x: 0, y: 4, width: 4.5, height: Math.max(8, item.height - 8), rx: 2,
              fill: item.branchColor
            }, g);
          }
        }

        // Content Row Vertical Center (Top text/badge band)
        const mainAreaH = m.mainAreaH || Math.max(m.textH, 20);
        const rowCy = m.padY + mainAreaH / 2;
        let curX = m.padX;

        // Priority Badge
        if (node.priority != null && MindFlow.PRIORITY_META[node.priority]) {
          const pm = MindFlow.PRIORITY_META[node.priority];
          svgEl('rect', {
            x: curX, y: rowCy - 9.5, width: 19, height: 19, rx: 5.5,
            fill: pm.bg
          }, g);
          const pt = svgEl('text', {
            x: curX + 9.5, y: rowCy + 4,
            'text-anchor': 'middle', fill: pm.text, 'font-size': 11, 'font-weight': '800'
          }, g);
          pt.textContent = String(node.priority);
          curX += 24;
        }

        // Progress Pie
        if (node.progress != null) {
          renderProgressPie(g, curX + 8, rowCy, node.progress, theme.isDark);
          curX += 22;
        }

        // Emoji Icons
        if (node.icons && node.icons.length) {
          for (let ic = 0; ic < node.icons.length; ic++) {
            const it = svgEl('text', {
              x: curX, y: rowCy + 5, 'font-size': 14
            }, g);
            it.textContent = node.icons[ic];
            curX += 19;
          }
          curX += 4;
        }

        if (m.leftExtra > 0) curX += 4;

        // Multi-line Topic Text (explicit y per line preserves blank lines identically to textarea)
        const textBlockTop = rowCy - (m.lines.length * m.lineHeight) / 2;
        const baseY = textBlockTop + m.fontSize * 0.92;
        const textEl = svgEl('text', {
          x: curX,
          y: baseY.toFixed(1),
          fill: textColor,
          'font-size': m.fontSize,
          'font-weight': m.fontWeight,
          'xml:space': 'preserve'
        }, g);
        for (let ln = 0; ln < m.lines.length; ln++) {
          const lineStr = m.lines[ln];
          const tsp = svgEl('tspan', {
            x: curX,
            y: (baseY + ln * m.lineHeight).toFixed(1)
          }, textEl);
          tsp.textContent = lineStr === '' ? '\u00A0' : lineStr;
        }

        // Embedded Topic Image (below text, above tags)
        if (node.image && node.image.dataUrl && m.imgW > 0 && m.imgH > 0) {
          const imgX = Math.round((item.width - m.imgW) / 2);
          const imgY = Math.round(m.padY + mainAreaH + m.imgGap);
          const clipId = 'imgClip_' + node.id.replace(/[^a-zA-Z0-9_-]/g, '');
          const cp = svgEl('clipPath', { id: clipId }, g);
          svgEl('rect', { x: imgX, y: imgY, width: m.imgW, height: m.imgH, rx: 6, ry: 6 }, cp);

          svgEl('image', {
            href: node.image.dataUrl,
            x: imgX,
            y: imgY,
            width: m.imgW,
            height: m.imgH,
            preserveAspectRatio: 'xMidYMid meet',
            'clip-path': 'url(#' + clipId + ')'
          }, g);

          svgEl('rect', {
            x: imgX,
            y: imgY,
            width: m.imgW,
            height: m.imgH,
            rx: 6,
            ry: 6,
            fill: 'none',
            stroke: theme.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)',
            'stroke-width': 1
          }, g);

          // Hover zoom button to inspect pasted image full-size
          const zoomG = svgEl('g', {
            class: 'node-image-zoom',
            transform: 'translate(' + (imgX + m.imgW - 22) + ',' + (imgY + 6) + ')'
          }, g);
          svgEl('title', {}, zoomG).textContent = '點擊放大檢視圖片';
          svgEl('rect', { x: 0, y: 0, width: 18, height: 18, rx: 5, fill: 'rgba(15,23,42,0.72)' }, zoomG);
          svgEl('circle', { cx: 8, cy: 8, r: 3.6, fill: 'none', stroke: '#ffffff', 'stroke-width': 1.4 }, zoomG);
          svgEl('line', { x1: 10.8, y1: 10.8, x2: 14, y2: 14, stroke: '#ffffff', 'stroke-width': 1.5, 'stroke-linecap': 'round' }, zoomG);
          zoomG.addEventListener('mousedown', (ev) => {
            ev.stopPropagation();
            ev.preventDefault();
          });
          zoomG.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (this.cb.onPreviewImage) this.cb.onPreviewImage(node.image.dataUrl, node.text);
          });
        }

        // Right Action Indicators (Notes & Hyperlink)
        let rightX = item.width - m.padX;
        if (node.link && node.link.url) {
          rightX -= 16;
          const linkG = svgEl('g', { class: 'node-icon-action', transform: 'translate(' + rightX + ',' + (rowCy - 8) + ')' }, g);
          svgEl('title', {}, linkG).textContent = '開啟連結：' + (node.link.label || node.link.url);
          svgEl('circle', { cx: 8, cy: 8, r: 8.5, fill: hexToRgba(theme.selectionStroke, 0.14) }, linkG);
          svgEl('path', {
            d: 'M6.5 9.5l3-3M7.5 5.2h3.3v3.3M9.8 10.5H5.5V6.2',
            fill: 'none', stroke: item.depth === 0 ? '#ffffff' : theme.selectionStroke,
            'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
          }, linkG);
          linkG.addEventListener('mousedown', (ev) => ev.stopPropagation());
          linkG.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const url = /^https?:\/\//i.test(node.link.url) ? node.link.url : 'https://' + node.link.url;
            window.open(url, '_blank', 'noopener,noreferrer');
          });
          rightX -= 4;
        }

        if (node.note && node.note.trim()) {
          rightX -= 16;
          const noteG = svgEl('g', { class: 'node-icon-action', transform: 'translate(' + rightX + ',' + (rowCy - 8) + ')' }, g);
          svgEl('title', {}, noteG).textContent = '檢視節點筆記';
          svgEl('rect', { x: 1, y: 1, width: 14, height: 14, rx: 3, fill: '#fef3c7', stroke: '#f59e0b', 'stroke-width': 1.2 }, noteG);
          svgEl('path', { d: 'M4 5.5h8M4 8.5h8M4 11.5h5', stroke: '#b45309', 'stroke-width': 1.2, 'stroke-linecap': 'round' }, noteG);
          noteG.addEventListener('mousedown', (ev) => ev.stopPropagation());
          noteG.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this.store.selectNode(node.id);
            if (this.cb.onOpenNotes) this.cb.onOpenNotes(node.id);
          });
        }

        // Tags Pills Row
        if (node.tags && node.tags.length) {
          let tagX = m.padX;
          const tagY = item.height - m.padY - 16;
          for (let t = 0; t < node.tags.length; t++) {
            const label = '#' + node.tags[t];
            const tw = Math.ceil(MindFlow.measureTextWidth(label, 10.5, '600') + 14);
            svgEl('rect', {
              x: tagX, y: tagY, width: tw, height: 16, rx: 8,
              fill: item.depth === 0 ? 'rgba(255,255,255,0.22)' : theme.tagBg
            }, g);
            const tt = svgEl('text', {
              x: tagX + tw / 2, y: tagY + 11.5,
              'text-anchor': 'middle',
              fill: item.depth === 0 ? '#ffffff' : theme.tagText,
              'font-size': 10, 'font-weight': '600'
            }, g);
            tt.textContent = label;
            tagX += tw + 4;
          }
        }

        // Collapse / Expand Button (when node has children & is not root)
        if (item.depth > 0 && node.children && node.children.length > 0) {
          let bx, by;
          if (doc.layout === 'org') {
            bx = item.width / 2;
            by = item.height + 10;
          } else if (item.dir === -1) {
            bx = -11;
            by = item.height / 2;
          } else {
            bx = item.width + 11;
            by = item.height / 2;
          }
          const colG = svgEl('g', {
            class: 'node-collapse-btn',
            transform: 'translate(' + bx + ',' + by + ')'
          }, g);
          const count = node.collapsed ? MindFlow.countDescendants(node) : 0;
          svgEl('title', {}, colG).textContent = node.collapsed ? '展開子節點' : '折疊子節點';
          svgEl('circle', { cx: 0, cy: 0, r: 12, fill: 'transparent' }, colG);
          svgEl('circle', {
            cx: 0, cy: 0, r: node.collapsed ? 10 : 8,
            fill: node.collapsed ? item.branchColor : (theme.isDark ? '#1e293b' : '#ffffff'),
            stroke: item.branchColor, 'stroke-width': 1.6
          }, colG);
          const ct = svgEl('text', {
            x: 0, y: 3.5, 'text-anchor': 'middle',
            fill: node.collapsed ? '#ffffff' : item.branchColor,
            'font-size': node.collapsed ? 9.5 : 12, 'font-weight': '800',
            'pointer-events': 'none'
          }, colG);
          ct.textContent = node.collapsed ? '+' + count : '−';
          colG.addEventListener('mousedown', (ev) => {
            ev.stopPropagation();
            ev.preventDefault();
          });
          colG.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this.store.toggleCollapse(node.id);
          });
        }

        // Quick Add Child '+' Button on Hover/Select
        if (!node.collapsed) {
          let qx, qy;
          if (doc.layout === 'org') {
            qx = item.width + 11;
            qy = item.height / 2;
          } else if (item.dir === -1) {
            qx = node.children.length ? -28 : -13;
            qy = item.height / 2;
          } else {
            qx = item.width + (item.depth > 0 && node.children.length ? 28 : 13);
            qy = item.height / 2;
          }
          const qG = svgEl('g', {
            class: 'node-quick-add',
            transform: 'translate(' + qx + ',' + qy + ')'
          }, g);
          svgEl('title', {}, qG).textContent = '新增子節點 (Tab)';
          svgEl('circle', { cx: 0, cy: 0, r: 8.5, fill: theme.selectionStroke }, qG);
          const qt = svgEl('text', {
            x: 0, y: 4, 'text-anchor': 'middle', fill: '#ffffff', 'font-size': 13, 'font-weight': '700'
          }, qG);
          qt.textContent = '+';
          qG.addEventListener('mousedown', (ev) => ev.stopPropagation());
          qG.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (this.cb.onQuickAddChild) this.cb.onQuickAddChild(node.id);
          });
        }

        // Left & Right Edge Resize Handles (drag horizontally to widen/narrow text box)
        const gripH = Math.max(10, Math.min(20, item.height - 14));
        const gripY = (item.height - gripH) / 2;
        const addResizeHandle = (side) => {
          const hitX = side === 'right' ? item.width - 5 : -3;
          const barX = side === 'right' ? item.width - 1.8 : -1.8;
          const hG = svgEl('g', { class: 'node-resize-handle', 'data-resize-side': side }, g);
          svgEl('title', {}, hG).textContent = '左右拖曳調整方格寬度（雙擊重設自動寬度）';
          svgEl('rect', {
            x: hitX, y: 4, width: 8, height: Math.max(12, item.height - 8),
            fill: 'transparent'
          }, hG);
          svgEl('rect', {
            class: 'node-resize-bar',
            x: barX, y: gripY, width: 3.6, height: gripH, rx: 1.8,
            fill: theme.selectionStroke
          }, hG);
          hG.addEventListener('mousedown', (ev) => {
            if (ev.button !== 0) return;
            ev.stopPropagation();
            ev.preventDefault();
            this.store.selectNode(node.id);
            this.startNodeResize(ev, item, side, doc.layout);
          });
          hG.addEventListener('dblclick', (ev) => {
            ev.stopPropagation();
            ev.preventDefault();
            this.store.updateNode(node.id, (n) => {
              n.style.width = '';
            }, 'resize-node');
          });
        };
        addResizeHandle('left');
        addResizeHandle('right');

        // Node Mouse Interactions (with reliable double-click across SVG re-renders)
        g.addEventListener('mousedown', (ev) => {
          if (ev.button !== 0) return;
          ev.stopPropagation();
          if (this.cb.isRelationMode && this.cb.isRelationMode()) {
            this.cb.onRelationClick(node.id);
            return;
          }

          const now = Date.now();
          const isSecondClick =
            this.lastClickNodeId === node.id &&
            (now - this.lastClickTime) < 420 &&
            this.lastClickPos &&
            Math.hypot(ev.clientX - this.lastClickPos.x, ev.clientY - this.lastClickPos.y) < 10;

          if (isSecondClick) {
            ev.preventDefault();
            this.lastClickNodeId = null;
            this.lastClickTime = 0;
            this.lastClickPos = null;
            this.pendingDblClickNodeId = node.id;
            this.store.selectNode(node.id);
            return;
          }

          this.lastClickNodeId = node.id;
          this.lastClickTime = now;
          this.lastClickPos = { x: ev.clientX, y: ev.clientY };
          this.pendingDblClickNodeId = null;

          this.store.selectNode(node.id);
          if (item.depth > 0) {
            this.startNodeDrag(ev, item);
          }
        });

        g.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          this.store.selectNode(node.id);
          if (this.cb.onContextMenu) this.cb.onContextMenu(ev, node.id);
        });
      }
    }

    /* ----------------------------------------------------------------------
       Drag & Drop Node Reparenting / Reordering
       ---------------------------------------------------------------------- */
    startNodeDrag(ev, item) {
      this.dragState = {
        nodeId: item.id,
        item: item,
        startX: ev.clientX,
        startY: ev.clientY,
        active: false,
        dropTargetId: null,
        dropPosition: null
      };
    }

    updateNodeDrag(ev) {
      const ds = this.dragState;
      if (!ds) return;
      const dist = Math.hypot(ev.clientX - ds.startX, ev.clientY - ds.startY);
      if (!ds.active) {
        if (dist < 6) return;
        ds.active = true;
        const orig = this.nodesLayer.querySelector('[data-node-id="' + ds.nodeId + '"]');
        if (orig) orig.classList.add('dragging');
      }

      const world = this.screenToWorld(ev.clientX, ev.clientY);
      this.dragLayer.innerHTML = '';

      // Hit-test target node
      const doc = this.store.getDoc();
      let foundTarget = null;
      let dropPos = null;

      for (let i = 0; i < this.layout.list.length; i++) {
        const cand = this.layout.list[i];
        if (cand.id === ds.nodeId) continue;
        if (MindFlow.isDescendant(doc.root, ds.nodeId, cand.id)) continue;

        const pad = 10;
        if (
          world.x >= cand.x - pad && world.x <= cand.x + cand.width + pad &&
          world.y >= cand.y - pad && world.y <= cand.y + cand.height + pad
        ) {
          foundTarget = cand;
          if (cand.depth === 0) {
            dropPos = 'inside';
          } else {
            const relY = (world.y - cand.y) / cand.height;
            if (relY < 0.25) dropPos = 'before';
            else if (relY > 0.75) dropPos = 'after';
            else dropPos = 'inside';
          }
          break;
        }
      }

      ds.dropTargetId = foundTarget ? foundTarget.id : null;
      ds.dropPosition = dropPos;

      // Render drop indicator
      if (foundTarget) {
        if (dropPos === 'inside') {
          svgEl('rect', {
            x: foundTarget.x - 5, y: foundTarget.y - 5,
            width: foundTarget.width + 10, height: foundTarget.height + 10,
            rx: 12, fill: 'rgba(16, 185, 129, 0.14)', stroke: '#10b981', 'stroke-width': 2.6
          }, this.dragLayer);
        } else {
          const lineY = dropPos === 'before' ? foundTarget.y - 6 : foundTarget.y + foundTarget.height + 6;
          svgEl('line', {
            x1: foundTarget.x, y1: lineY, x2: foundTarget.x + foundTarget.width, y2: lineY,
            stroke: '#10b981', 'stroke-width': 3.5, 'stroke-linecap': 'round'
          }, this.dragLayer);
          svgEl('circle', { cx: foundTarget.x, cy: lineY, r: 4, fill: '#10b981' }, this.dragLayer);
        }
      }

      // Render floating ghost
      const g = svgEl('g', {
        transform: 'translate(' + (world.x - ds.item.width / 2) + ',' + (world.y - ds.item.height / 2) + ')',
        opacity: 0.88
      }, this.dragLayer);
      svgEl('rect', {
        x: 0, y: 0, width: ds.item.width, height: ds.item.height, rx: 10,
        fill: '#2563eb', stroke: '#ffffff', 'stroke-width': 2
      }, g);
      const t = svgEl('text', {
        x: ds.item.width / 2, y: ds.item.height / 2 + 5,
        'text-anchor': 'middle', fill: '#ffffff', 'font-size': 13, 'font-weight': '600'
      }, g);
      t.textContent = (ds.item.node.text || '').slice(0, 18);
    }

    endNodeDrag() {
      const ds = this.dragState;
      this.dragState = null;
      this.dragLayer.innerHTML = '';
      if (!ds || !ds.active) return;
      const orig = this.nodesLayer.querySelector('[data-node-id="' + ds.nodeId + '"]');
      if (orig) orig.classList.remove('dragging');
      if (ds.dropTargetId && ds.dropPosition) {
        this.store.moveNode(ds.nodeId, ds.dropTargetId, ds.dropPosition);
      }
    }

    /* ----------------------------------------------------------------------
       Relationship Curve Control Handle Dragging
       ---------------------------------------------------------------------- */
    startRelDrag(ev, rel, fromItem, toItem, geom, mode, refs) {
      const startWorld = this.screenToWorld(ev.clientX, ev.clientY);
      this.relDragState = {
        relId: rel.id,
        fromItem: fromItem,
        toItem: toItem,
        mode: mode, // 'cp1' | 'cp2' | 'both'
        startClientX: ev.clientX,
        startClientY: ev.clientY,
        startWorld: startWorld,
        initCp1: { dx: geom.cp1.dx, dy: geom.cp1.dy },
        initCp2: { dx: geom.cp2.dx, dy: geom.cp2.dy },
        curCp1: { dx: geom.cp1.dx, dy: geom.cp1.dy },
        curCp2: { dx: geom.cp2.dx, dy: geom.cp2.dy },
        refs: refs,
        moved: false
      };
    }

    updateRelDrag(ev) {
      const rd = this.relDragState;
      if (!rd) return;
      if (!rd.moved && Math.hypot(ev.clientX - rd.startClientX, ev.clientY - rd.startClientY) < 3) {
        return;
      }
      rd.moved = true;
      const world = this.screenToWorld(ev.clientX, ev.clientY);
      const cx1 = rd.fromItem.x + rd.fromItem.width / 2;
      const cy1 = rd.fromItem.y + rd.fromItem.height / 2;
      const cx2 = rd.toItem.x + rd.toItem.width / 2;
      const cy2 = rd.toItem.y + rd.toItem.height / 2;

      if (rd.mode === 'cp1') {
        rd.curCp1 = { dx: world.x - cx1, dy: world.y - cy1 };
      } else if (rd.mode === 'cp2') {
        rd.curCp2 = { dx: world.x - cx2, dy: world.y - cy2 };
      } else {
        const ddx = world.x - rd.startWorld.x;
        const ddy = world.y - rd.startWorld.y;
        rd.curCp1 = { dx: rd.initCp1.dx + ddx * 1.25, dy: rd.initCp1.dy + ddy * 1.25 };
        rd.curCp2 = { dx: rd.initCp2.dx + ddx * 1.25, dy: rd.initCp2.dy + ddy * 1.25 };
      }

      const liveGeom = buildRelationshipGeometry(rd.fromItem, rd.toItem, { cp1: rd.curCp1, cp2: rd.curCp2 });
      const r = rd.refs;
      if (r.hitPath) r.hitPath.setAttribute('d', liveGeom.d);
      if (r.mainPath) r.mainPath.setAttribute('d', liveGeom.d);
      if (r.labelRect) {
        r.labelRect.setAttribute('x', (liveGeom.labelX - r.pillW / 2).toFixed(1));
        r.labelRect.setAttribute('y', (liveGeom.labelY - 11).toFixed(1));
      }
      if (r.labelText) {
        r.labelText.setAttribute('x', liveGeom.labelX.toFixed(1));
        r.labelText.setAttribute('y', (liveGeom.labelY + 4).toFixed(1));
      }
      if (r.ctrlLine1) {
        r.ctrlLine1.setAttribute('x1', liveGeom.p1.x.toFixed(1));
        r.ctrlLine1.setAttribute('y1', liveGeom.p1.y.toFixed(1));
        r.ctrlLine1.setAttribute('x2', liveGeom.c1.x.toFixed(1));
        r.ctrlLine1.setAttribute('y2', liveGeom.c1.y.toFixed(1));
      }
      if (r.ctrlLine2) {
        r.ctrlLine2.setAttribute('x1', liveGeom.p2.x.toFixed(1));
        r.ctrlLine2.setAttribute('y1', liveGeom.p2.y.toFixed(1));
        r.ctrlLine2.setAttribute('x2', liveGeom.c2.x.toFixed(1));
        r.ctrlLine2.setAttribute('y2', liveGeom.c2.y.toFixed(1));
      }
      if (r.handle1) {
        r.handle1.setAttribute('cx', liveGeom.c1.x.toFixed(1));
        r.handle1.setAttribute('cy', liveGeom.c1.y.toFixed(1));
      }
      if (r.handle2) {
        r.handle2.setAttribute('cx', liveGeom.c2.x.toFixed(1));
        r.handle2.setAttribute('cy', liveGeom.c2.y.toFixed(1));
      }
    }

    endRelDrag() {
      const rd = this.relDragState;
      this.relDragState = null;
      if (!rd || !rd.moved) return;
      this.store.updateRelationship(rd.relId, {
        cp1: { dx: Math.round(rd.curCp1.dx * 10) / 10, dy: Math.round(rd.curCp1.dy * 10) / 10 },
        cp2: { dx: Math.round(rd.curCp2.dx * 10) / 10, dy: Math.round(rd.curCp2.dy * 10) / 10 }
      });
    }

    /* ----------------------------------------------------------------------
       Horizontal Node Box Resize (Live Re-wrap & Single Undo Commit)
       ---------------------------------------------------------------------- */
    startNodeResize(ev, item, side, layoutType) {
      const origWidth = (item.node.style && item.node.style.width) ? item.node.style.width : '';
      const isCentered = item.depth === 0 || layoutType === 'org';
      this.resizeState = {
        nodeId: item.id,
        node: item.node,
        side: side,
        isCentered: isCentered,
        startClientX: ev.clientX,
        startWidth: item.width,
        origWidth: origWidth,
        curWidth: item.width,
        moved: false
      };
      this.container.classList.add('resizing');
    }

    updateNodeResize(ev) {
      const rs = this.resizeState;
      if (!rs) return;
      const dxPx = ev.clientX - rs.startClientX;
      if (!rs.moved && Math.abs(dxPx) < 3) return;
      rs.moved = true;

      const deltaWorld = dxPx / this.scale;
      const dirSign = rs.side === 'right' ? 1 : -1;
      const factor = rs.isCentered ? 2 : 1;
      const nextW = Math.max(80, Math.min(640, Math.round(rs.startWidth + deltaWorld * dirSign * factor)));
      if (nextW === rs.curWidth) return;

      rs.curWidth = nextW;
      rs.node.style.width = nextW;
      this.render();

      // Draw live width indicator pill above the resized node
      this.dragLayer.innerHTML = '';
      const updatedItem = this.layout && this.layout.nodes.get(rs.nodeId);
      if (updatedItem) {
        const pillW = 58;
        const px = updatedItem.x + updatedItem.width / 2 - pillW / 2;
        const py = updatedItem.y - 26;
        svgEl('rect', {
          x: px, y: py, width: pillW, height: 20, rx: 10,
          fill: '#1e293b', opacity: 0.9
        }, this.dragLayer);
        const t = svgEl('text', {
          x: px + pillW / 2, y: py + 13.5,
          'text-anchor': 'middle', fill: '#ffffff', 'font-size': 11, 'font-weight': '700'
        }, this.dragLayer);
        t.textContent = updatedItem.width + ' px';
      }
    }

    endNodeResize() {
      const rs = this.resizeState;
      this.resizeState = null;
      this.container.classList.remove('resizing');
      this.dragLayer.innerHTML = '';
      if (!rs || !rs.moved) return;

      const finalWidth = rs.curWidth;
      // Restore original value before mutate() so Undo returns to exact pre-resize width
      rs.node.style.width = rs.origWidth;
      this.store.updateNode(rs.nodeId, (n) => {
        n.style.width = finalWidth;
      }, 'resize-node');
    }

    /* ----------------------------------------------------------------------
       Canvas Pan & Wheel Zoom
       ---------------------------------------------------------------------- */
    bindCanvasEvents() {
      this.svg.addEventListener('mousedown', (ev) => {
        if (ev.button === 0 || ev.button === 1) {
          this.isPanning = true;
          this.panStart = { x: ev.clientX - this.tx, y: ev.clientY - this.ty };
          this.container.classList.add('panning');
          if (this.cb.onCanvasClick) this.cb.onCanvasClick();
        }
      });

      window.addEventListener('mousemove', (ev) => {
        if (this.resizeState) {
          this.updateNodeResize(ev);
          return;
        }
        if (this.relDragState) {
          this.updateRelDrag(ev);
          return;
        }
        if (this.dragState) {
          this.updateNodeDrag(ev);
          return;
        }
        if (this.isPanning && this.panStart) {
          this.tx = ev.clientX - this.panStart.x;
          this.ty = ev.clientY - this.panStart.y;
          this.applyTransform();
        }
      });

      window.addEventListener('mouseup', () => {
        if (this.resizeState) {
          this.endNodeResize();
        }
        if (this.relDragState) {
          this.endRelDrag();
        }
        if (this.dragState) {
          this.endNodeDrag();
        }
        if (this.pendingDblClickNodeId) {
          const editId = this.pendingDblClickNodeId;
          this.pendingDblClickNodeId = null;
          setTimeout(() => {
            if (this.cb.onEditNode) this.cb.onEditNode(editId);
          }, 0);
        }
        if (this.isPanning) {
          this.isPanning = false;
          this.panStart = null;
          this.container.classList.remove('panning');
        }
      });

      this.svg.addEventListener('wheel', (ev) => {
        ev.preventDefault();
        const factor = ev.deltaY < 0 ? 1.1 : 0.9;
        this.setZoom(this.scale * factor, ev.clientX, ev.clientY);
      }, { passive: false });
    }

    /* ----------------------------------------------------------------------
       Interactive Minimap
       ---------------------------------------------------------------------- */
    renderMinimap(theme) {
      if (!this.layout) return;
      this.minimapContent.innerHTML = '';
      const b = this.layout.bounds;
      const pad = 40;
      const bw = Math.max(b.width + pad * 2, 300);
      const bh = Math.max(b.height + pad * 2, 200);
      const mw = 220;
      const mh = 140;
      const s = Math.min((mw - 12) / bw, (mh - 12) / bh);
      const ox = (mw - bw * s) / 2 - (b.minX - pad) * s;
      const oy = (mh - bh * s) / 2 - (b.minY - pad) * s;
      this.minimapTransform = { scale: s, ox: ox, oy: oy };

      // Boundaries
      for (let i = 0; i < this.layout.boundaries.length; i++) {
        const bd = this.layout.boundaries[i];
        svgEl('rect', {
          x: bd.x * s + ox, y: bd.y * s + oy,
          width: Math.max(4, bd.width * s), height: Math.max(4, bd.height * s),
          rx: 2, fill: hexToRgba(bd.color, 0.16), stroke: bd.color, 'stroke-width': 0.8
        }, this.minimapContent);
      }

      // Edges
      for (let i = 0; i < this.layout.edges.length; i++) {
        const e = this.layout.edges[i];
        svgEl('line', {
          x1: (e.from.x + e.from.width / 2) * s + ox,
          y1: (e.from.y + e.from.height / 2) * s + oy,
          x2: (e.to.x + e.to.width / 2) * s + ox,
          y2: (e.to.y + e.to.height / 2) * s + oy,
          stroke: e.color, 'stroke-width': 0.9, opacity: 0.7
        }, this.minimapContent);
      }

      // Nodes
      for (let i = 0; i < this.layout.list.length; i++) {
        const n = this.layout.list[i];
        svgEl('rect', {
          x: n.x * s + ox, y: n.y * s + oy,
          width: Math.max(4, n.width * s), height: Math.max(2.5, n.height * s),
          rx: 1.2,
          fill: n.id === this.store.selectedNodeId ? theme.selectionStroke : (n.depth === 0 ? theme.rootFill : n.branchColor)
        }, this.minimapContent);
      }
      this.updateMinimapViewport();
    }

    updateMinimapViewport() {
      const rect = this.svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const mt = this.minimapTransform;
      const vx1 = (0 - this.tx) / this.scale;
      const vy1 = (0 - this.ty) / this.scale;
      const vw = rect.width / this.scale;
      const vh = rect.height / this.scale;

      this.minimapViewport.setAttribute('x', (vx1 * mt.scale + mt.ox).toFixed(1));
      this.minimapViewport.setAttribute('y', (vy1 * mt.scale + mt.oy).toFixed(1));
      this.minimapViewport.setAttribute('width', Math.max(8, vw * mt.scale).toFixed(1));
      this.minimapViewport.setAttribute('height', Math.max(8, vh * mt.scale).toFixed(1));
    }

    bindMinimapEvents() {
      const panFromMinimap = (ev) => {
        const rect = this.minimapSvg.getBoundingClientRect();
        const mx = ((ev.clientX - rect.left) / rect.width) * 220;
        const my = ((ev.clientY - rect.top) / rect.height) * 140;
        const mt = this.minimapTransform;
        const wx = (mx - mt.ox) / mt.scale;
        const wy = (my - mt.oy) / mt.scale;
        const canvasRect = this.svg.getBoundingClientRect();
        this.tx = canvasRect.width / 2 - wx * this.scale;
        this.ty = canvasRect.height / 2 - wy * this.scale;
        this.applyTransform();
      };

      this.minimapSvg.addEventListener('mousedown', (ev) => {
        ev.stopPropagation();
        this.minimapDragging = true;
        panFromMinimap(ev);
      });
      window.addEventListener('mousemove', (ev) => {
        if (this.minimapDragging) panFromMinimap(ev);
      });
      window.addEventListener('mouseup', () => {
        this.minimapDragging = false;
      });
    }
  }

  MindFlow.MindMapRenderer = MindMapRenderer;
})(window);
