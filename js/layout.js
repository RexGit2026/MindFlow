/* ==========================================================================
   MindFlow Studio — Multi-Layout Auto-Positioning Engine
   Supports: mindmap (radial), right (logic tree), org (top-down), fishbone
   ========================================================================== */

(function (global) {
  'use strict';

  const MindFlow = (global.MindFlow = global.MindFlow || {});

  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d');
  const FONT_FAMILY = '"Segoe UI", "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';

  function measureTextWidth(text, fontSize, fontWeight) {
    measureCtx.font = (fontWeight || '500') + ' ' + fontSize + 'px ' + FONT_FAMILY;
    return measureCtx.measureText(text).width;
  }

  function wrapText(text, maxWidth, fontSize, fontWeight) {
    const raw = (text || ' ').replace(/\r/g, '');
    const paragraphs = raw.split('\n');
    const lines = [];

    for (let p = 0; p < paragraphs.length; p++) {
      const para = paragraphs[p];
      if (!para) {
        lines.push('');
        continue;
      }
      let current = '';
      // Split into tokens that preserve CJK chars individually and Latin words together
      const tokens = para.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]|[^\s\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+\s*|\s+/g) || [para];
      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        const test = current + tok;
        if (current && measureTextWidth(test, fontSize, fontWeight) > maxWidth) {
          lines.push(current.trimEnd());
          current = tok.trimStart();
        } else {
          current = test;
        }
        // Break overly long single Latin words so they never overflow a narrowed box
        while (current.length > 1 && measureTextWidth(current, fontSize, fontWeight) > maxWidth) {
          let cut = current.length - 1;
          while (cut > 1 && measureTextWidth(current.slice(0, cut), fontSize, fontWeight) > maxWidth) {
            cut--;
          }
          lines.push(current.slice(0, cut));
          current = current.slice(cut);
        }
      }
      if (current) lines.push(current.trimEnd());
    }
    return lines.length ? lines : [''];
  }

  function measureNode(node, depth, theme) {
    const customFont = node.style && node.style.fontSize ? parseInt(node.style.fontSize, 10) : 0;
    const fontSize = customFont || (depth === 0 ? 18 : depth === 1 ? 14.5 : 13);
    const fontWeight = depth === 0 ? '700' : depth === 1 ? '600' : '400';

    // Calculate prefix badges (priority, progress, icons)
    let leftExtra = 0;
    if (node.priority != null) leftExtra += 24;
    if (node.progress != null) leftExtra += 22;
    if (node.icons && node.icons.length) leftExtra += node.icons.length * 19 + 4;
    if (leftExtra > 0) leftExtra += 4;

    // Calculate suffix icons (note, link)
    let rightExtra = 0;
    if (node.note && node.note.trim()) rightExtra += 20;
    if (node.link && node.link.url) rightExtra += 20;
    if (rightExtra > 0) rightExtra += 4;

    // Tags row at bottom
    let tagsW = 0;
    let tagsH = 0;
    if (node.tags && node.tags.length) {
      tagsH = 22;
      for (let t = 0; t < node.tags.length; t++) {
        tagsW += measureTextWidth('#' + node.tags[t], 10.5, '600') + 14;
      }
      tagsW += Math.max(0, node.tags.length - 1) * 4;
    }

    const padX = depth === 0 ? 24 : depth === 1 ? 16 : 13;
    const padY = depth === 0 ? 14 : depth === 1 ? 10 : 8;

    const customWidth = node.style && Number(node.style.width) > 0
      ? Math.max(80, Math.min(640, Math.round(Number(node.style.width))))
      : 0;
    const defaultMaxTextWidth = depth === 0 ? 240 : depth === 1 ? 210 : 200;
    const maxTextWidth = customWidth
      ? Math.max(36, customWidth - padX * 2 - leftExtra - rightExtra)
      : defaultMaxTextWidth;

    const lines = wrapText(node.text || '新主題', maxTextWidth, fontSize, fontWeight);
    let textW = 0;
    for (let i = 0; i < lines.length; i++) {
      textW = Math.max(textW, measureTextWidth(lines[i], fontSize, fontWeight));
    }
    textW = Math.max(textW, customWidth ? 36 : (depth === 0 ? 80 : 44));
    const lineHeight = Math.round(fontSize * 1.38);
    const textH = lines.length * lineHeight;

    // Embedded topic image sizing
    let imgW = 0;
    let imgH = 0;
    let imgGap = 0;
    if (node.image && node.image.dataUrl) {
      const natW = Number(node.image.naturalW) || 240;
      const natH = Number(node.image.naturalH) || 160;
      const aspect = natH / Math.max(1, natW);
      const desiredW = Math.max(60, Math.min(560, Number(node.image.width) || Math.min(240, natW)));
      imgW = customWidth ? Math.min(desiredW, Math.max(54, customWidth - padX * 2)) : desiredW;
      imgH = Math.max(36, Math.round(imgW * aspect));
      imgGap = 8;
    }

    const mainRowW = leftExtra + textW + rightExtra;
    const contentW = Math.max(mainRowW, tagsW, imgW);
    const autoWidth = Math.ceil(contentW + padX * 2);
    const width = customWidth ? Math.max(customWidth, Math.ceil(leftExtra + 36 + rightExtra + padX * 2)) : autoWidth;
    const mainAreaH = Math.max(textH, 20);
    const height = Math.ceil(mainAreaH + (imgH ? imgGap + imgH : 0) + tagsH + padY * 2);

    const shape = (node.style && node.style.shape) || (depth === 0 ? 'rounded' : depth === 1 ? 'rounded' : theme.defaultSubShape || 'rounded');

    return {
      width: width,
      height: height,
      fontSize: fontSize,
      fontWeight: fontWeight,
      lineHeight: lineHeight,
      lines: lines,
      textW: textW,
      textH: textH,
      mainAreaH: mainAreaH,
      imgW: imgW,
      imgH: imgH,
      imgGap: imgGap,
      padX: padX,
      padY: padY,
      leftExtra: leftExtra,
      rightExtra: rightExtra,
      tagsH: tagsH,
      shape: shape
    };
  }

  function resolveBranchColors(root, theme) {
    const map = new Map();
    map.set(root.id, theme.rootFill);
    const palette = theme.branchColors;

    function walk(node, depth, inheritedColor) {
      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        let color = inheritedColor;
        if (depth === 0) {
          color = (child.style && child.style.branchColor) || palette[i % palette.length];
        } else if (child.style && child.style.branchColor) {
          color = child.style.branchColor;
        }
        map.set(child.id, color);
        walk(child, depth + 1, color);
      }
    }
    walk(root, 0, theme.rootFill);
    return map;
  }

  function hasBoundary(node) {
    return !!(node && node.boundary && node.boundary.enabled);
  }

  /* ------------------------------------------------------------------------
     Horizontal Tree Layout (used by both 'mindmap' radial & 'right' logic)
     ------------------------------------------------------------------------ */
  function computeHorizontalLayout(doc, theme, isRadial) {
    const root = doc.root;
    const colorMap = resolveBranchColors(root, theme);
    const layoutMap = new Map();
    const edges = [];

    const H_GAP_ROOT = 68;
    const H_GAP_SUB = 46;
    const V_GAP = 16;
    const BOUNDARY_PAD = 18;

    const metrics = new Map();
    function preMeasure(node, depth) {
      metrics.set(node.id, measureNode(node, depth, theme));
      if (!node.collapsed) {
        for (let i = 0; i < node.children.length; i++) {
          preMeasure(node.children[i], depth + 1);
        }
      }
    }
    preMeasure(root, 0);

    // Measure subtree height recursively
    const subHeight = new Map();
    function calcSubtreeHeight(node, depth) {
      const m = metrics.get(node.id);
      const bExtra = hasBoundary(node) ? BOUNDARY_PAD * 2 + (node.boundary.label ? 16 : 0) : 0;
      if (node.collapsed || !node.children.length) {
        const h = m.height + bExtra;
        subHeight.set(node.id, h);
        return h;
      }
      let total = 0;
      for (let i = 0; i < node.children.length; i++) {
        total += calcSubtreeHeight(node.children[i], depth + 1);
        if (i < node.children.length - 1) total += V_GAP;
      }
      const h = Math.max(m.height, total) + bExtra;
      subHeight.set(node.id, h);
      return h;
    }

    const rootM = metrics.get(root.id);
    const rootItem = {
      id: root.id,
      node: root,
      depth: 0,
      dir: 0,
      x: -rootM.width / 2,
      y: -rootM.height / 2,
      width: rootM.width,
      height: rootM.height,
      metrics: rootM,
      branchColor: colorMap.get(root.id),
      parentId: null
    };
    layoutMap.set(root.id, rootItem);

    function placeSubtree(node, parentItem, depth, dir, centerY) {
      const m = metrics.get(node.id);
      const gap = depth === 1 ? H_GAP_ROOT : H_GAP_SUB;
      const bPadX = hasBoundary(node) ? 10 : 0;
      const x = dir === 1
        ? parentItem.x + parentItem.width + gap + bPadX
        : parentItem.x - gap - bPadX - m.width;
      const y = centerY - m.height / 2;

      const item = {
        id: node.id,
        node: node,
        depth: depth,
        dir: dir,
        x: x,
        y: y,
        width: m.width,
        height: m.height,
        metrics: m,
        branchColor: colorMap.get(node.id),
        parentId: parentItem.id
      };
      layoutMap.set(node.id, item);

      edges.push({
        from: parentItem,
        to: item,
        color: item.branchColor,
        depth: depth,
        dir: dir
      });

      if (!node.collapsed && node.children.length) {
        let childrenTotalH = 0;
        for (let i = 0; i < node.children.length; i++) {
          childrenTotalH += subHeight.get(node.children[i].id);
          if (i < node.children.length - 1) childrenTotalH += V_GAP;
        }
        let curY = centerY - childrenTotalH / 2;
        for (let i = 0; i < node.children.length; i++) {
          const child = node.children[i];
          const ch = subHeight.get(child.id);
          placeSubtree(child, item, depth + 1, dir, curY + ch / 2);
          curY += ch + V_GAP;
        }
      }
    }

    if (!root.collapsed && root.children.length) {
      const rightChildren = [];
      const leftChildren = [];
      root.children.forEach((c, idx) => {
        if (!isRadial) {
          rightChildren.push(c);
        } else {
          const s = c.side || (idx % 2 === 0 ? 'right' : 'left');
          if (s === 'left') leftChildren.push(c);
          else rightChildren.push(c);
        }
      });

      function placeSide(list, dir) {
        if (!list.length) return;
        let total = 0;
        for (let i = 0; i < list.length; i++) {
          total += calcSubtreeHeight(list[i], 1);
          if (i < list.length - 1) total += V_GAP + 8;
        }
        let curY = -total / 2;
        for (let i = 0; i < list.length; i++) {
          const h = subHeight.get(list[i].id);
          placeSubtree(list[i], rootItem, 1, dir, curY + h / 2);
          curY += h + V_GAP + 8;
        }
      }

      placeSide(rightChildren, 1);
      placeSide(leftChildren, -1);
    }

    return finalizeLayout(doc, layoutMap, edges, null);
  }

  /* ------------------------------------------------------------------------
     Org Chart Layout (Top-Down)
     ------------------------------------------------------------------------ */
  function computeOrgLayout(doc, theme) {
    const root = doc.root;
    const colorMap = resolveBranchColors(root, theme);
    const layoutMap = new Map();
    const edges = [];

    const H_GAP = 24;
    const V_GAP = 56;
    const BOUNDARY_PAD = 18;

    const metrics = new Map();
    function preMeasure(node, depth) {
      metrics.set(node.id, measureNode(node, depth, theme));
      if (!node.collapsed) {
        for (let i = 0; i < node.children.length; i++) {
          preMeasure(node.children[i], depth + 1);
        }
      }
    }
    preMeasure(root, 0);

    const subWidth = new Map();
    function calcSubtreeWidth(node) {
      const m = metrics.get(node.id);
      const bExtra = hasBoundary(node) ? BOUNDARY_PAD * 2 : 0;
      if (node.collapsed || !node.children.length) {
        const w = m.width + bExtra;
        subWidth.set(node.id, w);
        return w;
      }
      let total = 0;
      for (let i = 0; i < node.children.length; i++) {
        total += calcSubtreeWidth(node.children[i]);
        if (i < node.children.length - 1) total += H_GAP;
      }
      const w = Math.max(m.width, total) + bExtra;
      subWidth.set(node.id, w);
      return w;
    }
    calcSubtreeWidth(root);

    function placeOrg(node, parentItem, depth, centerX, topY) {
      const m = metrics.get(node.id);
      const item = {
        id: node.id,
        node: node,
        depth: depth,
        dir: 2, // down
        x: centerX - m.width / 2,
        y: topY,
        width: m.width,
        height: m.height,
        metrics: m,
        branchColor: colorMap.get(node.id),
        parentId: parentItem ? parentItem.id : null
      };
      layoutMap.set(node.id, item);

      if (parentItem) {
        edges.push({
          from: parentItem,
          to: item,
          color: item.branchColor,
          depth: depth,
          dir: 2
        });
      }

      if (!node.collapsed && node.children.length) {
        let total = 0;
        for (let i = 0; i < node.children.length; i++) {
          total += subWidth.get(node.children[i].id);
          if (i < node.children.length - 1) total += H_GAP;
        }
        let curX = centerX - total / 2;
        const nextY = topY + m.height + V_GAP + (hasBoundary(node) ? 14 : 0);
        for (let i = 0; i < node.children.length; i++) {
          const child = node.children[i];
          const cw = subWidth.get(child.id);
          placeOrg(child, item, depth + 1, curX + cw / 2, nextY);
          curX += cw + H_GAP;
        }
      }
    }

    placeOrg(root, null, 0, 0, -180);
    return finalizeLayout(doc, layoutMap, edges, null);
  }

  /* ------------------------------------------------------------------------
     Fishbone (Ishikawa) Layout
     ------------------------------------------------------------------------ */
  function computeFishboneLayout(doc, theme) {
    const root = doc.root;
    const colorMap = resolveBranchColors(root, theme);
    const layoutMap = new Map();
    const edges = [];

    const metrics = new Map();
    function preMeasure(node, depth) {
      metrics.set(node.id, measureNode(node, depth, theme));
      if (!node.collapsed) {
        for (let i = 0; i < node.children.length; i++) {
          preMeasure(node.children[i], depth + 1);
        }
      }
    }
    preMeasure(root, 0);

    const rootM = metrics.get(root.id);
    const rootItem = {
      id: root.id,
      node: root,
      depth: 0,
      dir: 0,
      x: 240,
      y: -rootM.height / 2,
      width: rootM.width,
      height: rootM.height,
      metrics: rootM,
      branchColor: colorMap.get(root.id),
      parentId: null
    };
    layoutMap.set(root.id, rootItem);

    let spineStartX = rootItem.x - 120;

    if (!root.collapsed && root.children.length) {
      const topBranches = [];
      const bottomBranches = [];
      root.children.forEach((c, idx) => {
        if (idx % 2 === 0) topBranches.push(c);
        else bottomBranches.push(c);
      });

      const subHeight = new Map();
      function calcSubH(node) {
        const m = metrics.get(node.id);
        if (node.collapsed || !node.children.length) {
          subHeight.set(node.id, m.height);
          return m.height;
        }
        let h = 0;
        for (let i = 0; i < node.children.length; i++) {
          h += calcSubH(node.children[i]) + 14;
        }
        const total = Math.max(m.height, h);
        subHeight.set(node.id, total);
        return total;
      }

      function calcSubMaxW(node) {
        const m = metrics.get(node.id);
        let w = m.width;
        if (!node.collapsed && node.children.length) {
          let maxChildW = 0;
          for (let i = 0; i < node.children.length; i++) {
            maxChildW = Math.max(maxChildW, calcSubMaxW(node.children[i]) + 34);
          }
          w = Math.max(w, maxChildW);
        }
        return w;
      }

      function placeFishSub(node, parentItem, depth, boneSign, yPos, anchorX) {
        const m = metrics.get(node.id);
        const x = anchorX - m.width;
        const y = yPos - m.height / 2;
        const item = {
          id: node.id,
          node: node,
          depth: depth,
          dir: -1,
          x: x,
          y: y,
          width: m.width,
          height: m.height,
          metrics: m,
          branchColor: colorMap.get(node.id),
          parentId: parentItem.id
        };
        layoutMap.set(node.id, item);

        edges.push({
          from: parentItem,
          to: item,
          color: item.branchColor,
          depth: depth,
          dir: -1,
          fishboneRib: depth === 2 ? { x: anchorX + 22, y: yPos } : null
        });

        if (!node.collapsed && node.children.length) {
          let totalH = 0;
          for (let i = 0; i < node.children.length; i++) {
            totalH += subHeight.get(node.children[i].id) + 12;
          }
          totalH -= 12;
          let cy = yPos - totalH / 2;
          for (let i = 0; i < node.children.length; i++) {
            const ch = subHeight.get(node.children[i].id);
            placeFishSub(node.children[i], item, depth + 1, boneSign, cy + ch / 2, x - 34);
            cy += ch + 12;
          }
        }
      }

      function layoutRow(list, boneSign, xOffset) {
        let curSpineX = rootItem.x - 100 - xOffset;
        for (let i = 0; i < list.length; i++) {
          const branch = list[i];
          const m = metrics.get(branch.id);
          let childrenH = 0;
          let maxChildW = 120;
          if (!branch.collapsed && branch.children.length) {
            for (let j = 0; j < branch.children.length; j++) {
              childrenH += calcSubH(branch.children[j]) + 18;
              maxChildW = Math.max(maxChildW, calcSubMaxW(branch.children[j]));
            }
          }
          const boneHeight = Math.max(115, childrenH + 55);
          const boneSlopeDx = Math.round(boneHeight * 0.42);
          const headX = curSpineX - boneSlopeDx - m.width / 2;
          const headY = boneSign * boneHeight - m.height / 2;

          const item = {
            id: branch.id,
            node: branch,
            depth: 1,
            dir: boneSign < 0 ? -2 : 2,
            x: headX,
            y: headY,
            width: m.width,
            height: m.height,
            metrics: m,
            branchColor: colorMap.get(branch.id),
            parentId: rootItem.id,
            spineJoinX: curSpineX
          };
          layoutMap.set(branch.id, item);

          edges.push({
            from: rootItem,
            to: item,
            color: item.branchColor,
            depth: 1,
            dir: boneSign,
            isFishboneMain: true,
            spineJoinX: curSpineX,
            spineJoinY: 0
          });

          if (!branch.collapsed && branch.children.length) {
            let cy = boneSign * 42;
            for (let j = 0; j < branch.children.length; j++) {
              const child = branch.children[j];
              const ch = subHeight.get(child.id);
              const targetY = cy + boneSign * (ch / 2);
              const t = Math.abs(targetY) / boneHeight;
              const boneXAtY = curSpineX - t * boneSlopeDx;
              placeFishSub(child, item, 2, boneSign, targetY, boneXAtY - 24);
              cy += boneSign * (ch + 18);
            }
          }

          spineStartX = Math.min(spineStartX, curSpineX - Math.max(maxChildW + 70, m.width + 60));
          curSpineX -= Math.max(maxChildW + 115, m.width + 110);
        }
      }

      layoutRow(topBranches, -1, 0);
      layoutRow(bottomBranches, 1, 70);
    }

    const fishSpine = {
      x1: spineStartX - 30,
      y1: 0,
      x2: rootItem.x,
      y2: 0,
      color: theme.rootFill
    };

    return finalizeLayout(doc, layoutMap, edges, fishSpine);
  }

  /* ------------------------------------------------------------------------
     Compute Boundaries & Overall Canvas Bounds
     ------------------------------------------------------------------------ */
  function finalizeLayout(doc, layoutMap, edges, fishSpine) {
    const boundaries = [];

    function collectSubtreeBounds(node, acc) {
      const item = layoutMap.get(node.id);
      if (!item) return acc;
      acc.minX = Math.min(acc.minX, item.x);
      acc.minY = Math.min(acc.minY, item.y);
      acc.maxX = Math.max(acc.maxX, item.x + item.width);
      acc.maxY = Math.max(acc.maxY, item.y + item.height);
      if (!node.collapsed) {
        for (let i = 0; i < node.children.length; i++) {
          collectSubtreeBounds(node.children[i], acc);
        }
      }
      return acc;
    }

    MindFlow.traverse(doc.root, function (node) {
      if (!hasBoundary(node) || !layoutMap.has(node.id)) return;
      const acc = collectSubtreeBounds(node, {
        minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity
      });
      if (acc.minX === Infinity) return;
      const pad = 16;
      const topExtra = node.boundary.label ? 20 : 0;
      boundaries.push({
        nodeId: node.id,
        x: acc.minX - pad,
        y: acc.minY - pad - topExtra,
        width: (acc.maxX - acc.minX) + pad * 2,
        height: (acc.maxY - acc.minY) + pad * 2 + topExtra,
        label: node.boundary.label || '',
        style: node.boundary.style || 'dashed',
        color: node.boundary.color || '#3b82f6'
      });
    });

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const list = Array.from(layoutMap.values());
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + n.height);
    }
    for (let i = 0; i < boundaries.length; i++) {
      const b = boundaries[i];
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
    }
    if (fishSpine) {
      minX = Math.min(minX, fishSpine.x1);
    }
    if (minX === Infinity) {
      minX = -200; minY = -100; maxX = 200; maxY = 100;
    }

    return {
      nodes: layoutMap,
      list: list,
      edges: edges,
      boundaries: boundaries,
      fishSpine: fishSpine,
      bounds: {
        minX: minX,
        minY: minY,
        maxX: maxX,
        maxY: maxY,
        width: maxX - minX,
        height: maxY - minY
      }
    };
  }

  MindFlow.measureTextWidth = measureTextWidth;

  MindFlow.computeLayout = function (doc, theme) {
    const t = theme || MindFlow.THEMES[doc.theme] || MindFlow.THEMES.classic;
    switch (doc.layout) {
      case 'right':
        return computeHorizontalLayout(doc, t, false);
      case 'org':
        return computeOrgLayout(doc, t);
      case 'fishbone':
        return computeFishboneLayout(doc, t);
      case 'mindmap':
      default:
        return computeHorizontalLayout(doc, t, true);
    }
  };
})(window);
