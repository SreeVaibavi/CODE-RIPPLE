import React, { useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

export default function DependencyGraph({ rippleData, onNodeInspect }) {
  const nodes = useMemo(() => {
    return (rippleData?.nodes || []).map((n) => {
      const status = n.data?.status || 'normal';
      let borderColor = '#2a3040';
      let bgColor = '#151820';
      let textColor = '#e2e8f0';

      if (status === 'target') {
        borderColor = '#36D6C5';
        bgColor = '#0f2928';
        textColor = '#36D6C5';
      } else if (status === 'direct') {
        borderColor = '#f59e0b';
        bgColor = '#2b2112';
        textColor = '#fbbf24';
      } else if (status === 'indirect') {
        borderColor = '#9275FF';
        bgColor = '#1f1933';
        textColor = '#c4b5fd';
      }

      return {
        ...n,
        data: {
          ...n.data,
          label: (
            <div className="text-left">
              <div className="font-mono text-xs font-semibold" style={{ color: textColor }}>
                {n.data.label}
              </div>
              <div className="text-[10px] text-slate-400">{n.data.file}</div>
            </div>
          ),
        },
        style: {
          background: bgColor,
          border: `1.5px solid ${borderColor}`,
          borderRadius: '8px',
          padding: '8px 12px',
          minWidth: 165,
          boxShadow: status !== 'normal' ? `0 0 12px ${borderColor}33` : 'none',
        },
      };
    });
  }, [rippleData]);

  const edges = useMemo(() => {
    return (rippleData?.edges || []).map((e) => ({
      ...e,
      style: {
        stroke: e.isRipple ? '#36D6C5' : '#475569',
        strokeWidth: e.isRipple ? 2 : 1.2,
      },
      labelStyle: { fill: '#94a3b8', fontSize: 10 },
      labelBgStyle: { fill: '#111318' },
    }));
  }, [rippleData]);

  return (
    <div className="w-full h-full bg-[#101319] relative">
      <div className="absolute top-3 left-3 z-10 flex items-center gap-3 bg-[#151820]/90 backdrop-blur border border-[#232733] px-3 py-1.5 rounded-md text-[11px]">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#36D6C5]" />
          <span className="text-slate-300">Target</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
          <span className="text-slate-300">Direct Ripple</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#9275FF]" />
          <span className="text-slate-300">Indirect Ripple</span>
        </span>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodeClick={(_, node) => onNodeInspect?.(node)}
        fitView
        colorMode="dark"
      >
        <Background color="#1e222d" gap={20} />
        <Controls />
        <MiniMap
          nodeColor={(n) => {
            const s = n.data?.status;
            if (s === 'target') return '#36D6C5';
            if (s === 'direct') return '#f59e0b';
            if (s === 'indirect') return '#9275FF';
            return '#334155';
          }}
          style={{ backgroundColor: '#151820' }}
        />
      </ReactFlow>
    </div>
  );
}
