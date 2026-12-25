/* ==========================================================================
   MindFlow Studio — Themes, Palettes & Marker Definitions
   ========================================================================== */

(function (global) {
  'use strict';

  const MindFlow = (global.MindFlow = global.MindFlow || {});

  MindFlow.THEMES = {
    classic: {
      id: 'classic',
      name: '經典商務',
      canvasBg: '#f6f8fc',
      rootFill: '#1d4ed8',
      rootText: '#ffffff',
      rootBorder: '#1e40af',
      mainFill: '#ffffff',
      mainText: '#1e293b',
      subFill: '#ffffff',
      subText: '#334155',
      subBorder: '#cbd5e1',
      branchColors: ['#2563eb', '#0891b2', '#059669', '#d97706', '#7c3aed', '#e11d48'],
      relationColor: '#f59e0b',
      selectionStroke: '#2563eb',
      tagBg: '#e0ebff',
      tagText: '#1d4ed8',
      defaultSubShape: 'rounded',
      isDark: false
    },
    midnight: {
      id: 'midnight',
      name: '極夜深色',
      canvasBg: '#0f172a',
      rootFill: '#3b82f6',
      rootText: '#ffffff',
      rootBorder: '#60a5fa',
      mainFill: '#1e293b',
      mainText: '#f8fafc',
      subFill: '#162033',
      subText: '#e2e8f0',
      subBorder: '#334155',
      branchColors: ['#60a5fa', '#22d3ee', '#34d399', '#fbbf24', '#a78bfa', '#fb7185'],
      relationColor: '#fbbf24',
      selectionStroke: '#60a5fa',
      tagBg: '#1e3a5f',
      tagText: '#93c5fd',
      defaultSubShape: 'rounded',
      isDark: true
    },
    emerald: {
      id: 'emerald',
      name: '森境翡翠',
      canvasBg: '#f3faf7',
      rootFill: '#047857',
      rootText: '#ffffff',
      rootBorder: '#065f46',
      mainFill: '#ffffff',
      mainText: '#064e3b',
      subFill: '#ffffff',
      subText: '#1f2937',
      subBorder: '#a7f3d0',
      branchColors: ['#059669', '#0d9488', '#16a34a', '#0284c7', '#ca8a04', '#65a30d'],
      relationColor: '#d97706',
      selectionStroke: '#059669',
      tagBg: '#d1fae5',
      tagText: '#065f46',
      defaultSubShape: 'rounded',
      isDark: false
    },
    sunset: {
      id: 'sunset',
      name: '暖陽活力',
      canvasBg: '#fdf8f4',
      rootFill: '#ea580c',
      rootText: '#ffffff',
      rootBorder: '#c2410c',
      mainFill: '#ffffff',
      mainText: '#431407',
      subFill: '#ffffff',
      subText: '#44403c',
      subBorder: '#fed7aa',
      branchColors: ['#ea580c', '#e11d48', '#d97706', '#9333ea', '#0284c7', '#059669'],
      relationColor: '#9333ea',
      selectionStroke: '#ea580c',
      tagBg: '#ffedd5',
      tagText: '#9a3412',
      defaultSubShape: 'pill',
      isDark: false
    },
    minimal: {
      id: 'minimal',
      name: '極簡純白',
      canvasBg: '#ffffff',
      rootFill: '#111827',
      rootText: '#ffffff',
      rootBorder: '#111827',
      mainFill: '#f9fafb',
      mainText: '#111827',
      subFill: '#ffffff',
      subText: '#374151',
      subBorder: '#d1d5db',
      branchColors: ['#374151', '#4b5563', '#1f2937', '#6b7280', '#111827', '#4b5563'],
      relationColor: '#2563eb',
      selectionStroke: '#111827',
      tagBg: '#f3f4f6',
      tagText: '#1f2937',
      defaultSubShape: 'underline',
      isDark: false
    }
  };

  MindFlow.PRIORITY_META = {
    1: { bg: '#ef4444', text: '#ffffff', label: 'P1' },
    2: { bg: '#f97316', text: '#ffffff', label: 'P2' },
    3: { bg: '#eab308', text: '#1f2937', label: 'P3' },
    4: { bg: '#3b82f6', text: '#ffffff', label: 'P4' },
    5: { bg: '#64748b', text: '#ffffff', label: 'P5' }
  };

  MindFlow.ICONS = [
    '⭐', '🔥', '💡', '🎯', '🚀', '📌', '⚡',
    '✅', '⚠️', '❓', '❗', '🚩', '📅', '⏱️',
    '💰', '📈', '👥', '💬', '📎', '🔒', '🎉'
  ];

  MindFlow.COLOR_SWATCHES = {
    fill: [
      '', '#ffffff', '#eff6ff', '#ecfdf5', '#fefce8', '#fff7ed', '#fef2f2', '#f5f3ff',
      '#1d4ed8', '#059669', '#d97706', '#dc2626', '#7c3aed', '#1e293b'
    ],
    text: [
      '', '#1e293b', '#ffffff', '#1d4ed8', '#047857', '#b45309', '#b91c1c', '#6d28d9'
    ],
    branch: [
      '', '#2563eb', '#0891b2', '#059669', '#d97706', '#e11d48', '#7c3aed', '#475569'
    ],
    boundary: [
      '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#64748b'
    ]
  };
})(window);
