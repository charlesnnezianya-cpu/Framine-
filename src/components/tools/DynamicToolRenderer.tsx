import React, { useState, useEffect, useCallback, useRef } from 'react';
import { RotateCcw, Sliders, Check, HelpCircle, Sparkles } from 'lucide-react';
import { ToolDefinition, ToolConfigurationInstance, ParameterDefinition } from '../../types/toolConfig';
import { toolRegistry } from '../../engine/toolRegistry/toolRegistry';
import { toolConfigManager } from '../../engine/toolRegistry/toolConfigManager';
import { evaluateParameterVisibility } from '../../engine/toolRegistry/parameterSchema';

interface DynamicToolRendererProps {
  toolId: string;
  instanceId?: string;
  initialConfig?: Record<string, any>;
  onConfigChange?: (instance: ToolConfigurationInstance) => void;
  onApply?: () => void;
  onBack?: () => void;
}

export const DynamicToolRenderer: React.FC<DynamicToolRendererProps> = ({
  toolId,
  instanceId: externalInstanceId,
  initialConfig,
  onConfigChange,
  onApply,
  onBack,
}) => {
  const toolDef = toolRegistry.getTool(toolId);
  
  // Manage instance state internally if externalInstanceId not provided
  const [instanceId] = useState<string>(() => {
    if (externalInstanceId) return externalInstanceId;
    const inst = toolConfigManager.createInstance(toolId, initialConfig);
    return inst.instanceId;
  });

  const [configInstance, setConfigInstance] = useState<ToolConfigurationInstance>(() => {
    return toolConfigManager.getInstance(instanceId) ?? toolConfigManager.createInstance(toolId, initialConfig);
  });

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const containerRef = useRef<HTMLDivElement>(null);

  // Smooth scroll into view on mount
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [toolId]);

  const handleParameterChange = useCallback((paramId: string, value: any) => {
    try {
      const updated = toolConfigManager.updateParameter(instanceId, paramId, value);
      setConfigInstance(updated);
      onConfigChange?.(updated);

      // Validate
      const valResult = toolRegistry.validateConfig(toolId, updated.parameters);
      const errMap: Record<string, string> = {};
      if (!valResult.valid) {
        for (const err of valResult.errors) {
          errMap[err.parameterId] = err.message;
        }
      }
      setValidationErrors(errMap);
    } catch (err) {
      console.error('Failed to update parameter:', err);
    }
  }, [instanceId, toolId, onConfigChange]);

  const handleResetParameter = useCallback((paramId: string) => {
    const updated = toolConfigManager.resetParameter(instanceId, paramId);
    setConfigInstance(updated);
    onConfigChange?.(updated);
    setValidationErrors((prev) => {
      const next = { ...prev };
      delete next[paramId];
      return next;
    });
  }, [instanceId, onConfigChange]);

  const handleResetAll = useCallback(() => {
    const updated = toolConfigManager.resetInstance(instanceId);
    setConfigInstance(updated);
    onConfigChange?.(updated);
    setValidationErrors({});
  }, [instanceId, onConfigChange]);

  if (!toolDef) {
    return (
      <div className="p-4 rounded-lg bg-[#0E131E] border border-rose-500/30 text-rose-200 text-xs">
        Error: Tool schema not found for ID &ldquo;{toolId}&rdquo;.
      </div>
    );
  }

  const renderParameterControl = (paramId: string, paramDef: ParameterDefinition) => {
    const val = configInstance.parameters[paramId] !== undefined ? configInstance.parameters[paramId] : paramDef.defaultValue;
    const err = validationErrors[paramId];
    const visibility = evaluateParameterVisibility(paramDef, configInstance.parameters);

    if (!visibility.visible) return null;

    const disabled = !visibility.enabled;

    switch (paramDef.dataType) {
      case 'float':
      case 'integer':
      case 'range': {
        const isRange = paramDef.min !== undefined && paramDef.max !== undefined;
        return (
          <div key={paramId} className="space-y-1.5 p-2 rounded-md bg-[#0C1019] border border-[#182132]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200 flex items-center gap-1.5">
                {paramDef.displayName}
                {paramDef.animatability && (
                  <span title="Keyframe animatable parameter" className="text-[#38BDF8] text-[10px] font-mono">◆</span>
                )}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  disabled={disabled}
                  min={paramDef.min}
                  max={paramDef.max}
                  step={paramDef.step ?? (paramDef.dataType === 'integer' ? 1 : 0.01)}
                  value={val}
                  onChange={(e) => handleParameterChange(paramId, Number(e.target.value))}
                  className="w-16 px-1.5 py-0.5 rounded bg-[#05070B] border border-[#222E44] text-right text-xs font-mono text-white tabular-nums focus:outline-none focus:border-[#38BDF8] disabled:opacity-50"
                />
                {paramDef.units && <span className="text-[11px] text-slate-400">{paramDef.units}</span>}
                <button
                  type="button"
                  onClick={() => handleResetParameter(paramId)}
                  title="Reset parameter"
                  className="text-slate-500 hover:text-slate-300 p-0.5"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
              </div>
            </div>

            {isRange && (
              <input
                type="range"
                disabled={disabled}
                min={paramDef.min}
                max={paramDef.max}
                step={paramDef.step ?? 0.01}
                value={val}
                onChange={(e) => handleParameterChange(paramId, Number(e.target.value))}
                className="w-full studio-slider disabled:opacity-50"
              />
            )}
            {err && <p className="text-[10px] text-rose-400">{err}</p>}
          </div>
        );
      }
      case 'boolean': {
        return (
          <div key={paramId} className="flex items-center justify-between p-2 rounded-md bg-[#0C1019] border border-[#182132]">
            <span className="text-xs font-medium text-slate-200">{paramDef.displayName}</span>
            <input
              type="checkbox"
              disabled={disabled}
              checked={Boolean(val)}
              onChange={(e) => handleParameterChange(paramId, e.target.checked)}
              className="accent-[#1D9BF0] w-4 h-4 cursor-pointer disabled:opacity-50"
            />
          </div>
        );
      }
      case 'enum': {
        return (
          <div key={paramId} className="space-y-1 p-2 rounded-md bg-[#0C1019] border border-[#182132]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200">{paramDef.displayName}</span>
              <button
                type="button"
                onClick={() => handleResetParameter(paramId)}
                title="Reset parameter"
                className="text-slate-500 hover:text-slate-300 p-0.5"
              >
                <RotateCcw className="w-2.5 h-2.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {paramDef.options?.map((opt) => {
                const active = val === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleParameterChange(paramId, opt.value)}
                    className={`py-1.5 px-2 rounded text-xs font-medium border transition-colors truncate ${
                      active
                        ? 'bg-[#1D9BF0]/25 border-[#38BDF8] text-[#7DD3FC]'
                        : 'bg-[#101622] border-[#1D283C] text-slate-300 hover:text-white'
                    } disabled:opacity-50`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      }
      case 'color': {
        return (
          <div key={paramId} className="flex items-center justify-between p-2 rounded-md bg-[#0C1019] border border-[#182132]">
            <span className="text-xs font-medium text-slate-200">{paramDef.displayName}</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                disabled={disabled}
                value={val || '#ffffff'}
                onChange={(e) => handleParameterChange(paramId, e.target.value)}
                className="w-7 h-6 rounded bg-[#05070B] border border-[#222E44] cursor-pointer disabled:opacity-50"
              />
              <span className="text-xs font-mono text-slate-300">{val}</span>
            </div>
          </div>
        );
      }
      default: {
        return (
          <div key={paramId} className="space-y-1 p-2 rounded-md bg-[#0C1019] border border-[#182132]">
            <div className="text-xs font-medium text-slate-200">{paramDef.displayName}</div>
            <input
              type="text"
              disabled={disabled}
              value={String(val ?? '')}
              onChange={(e) => handleParameterChange(paramId, e.target.value)}
              className="w-full px-2 py-1 rounded bg-[#05070B] border border-[#222E44] text-xs font-mono text-white focus:outline-none focus:border-[#38BDF8] disabled:opacity-50"
            />
          </div>
        );
      }
    }
  };

  return (
    <div ref={containerRef} className="space-y-3 p-3 rounded-xl bg-[#090D15] border border-[#172134] select-none">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-[#162032]">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#111927] border border-[#1F2C42] flex items-center justify-center shrink-0">
            <Sliders className="w-3.5 h-3.5 text-[#38BDF8]" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-white truncate">{toolDef.displayName}</h3>
            <p className="text-[10px] text-slate-400 truncate">{toolDef.description}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleResetAll}
            title="Reset All Parameters"
            className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white px-2 py-1 rounded bg-[#121A28] border border-[#1E2B40] transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Reset All
          </button>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="text-[11px] text-slate-400 hover:text-white px-2 py-1 rounded bg-[#121A28] border border-[#1E2B40]"
            >
              Done
            </button>
          )}
        </div>
      </div>

      {/* Capabilities Badge Bar */}
      <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-400 pb-1">
        <span className="px-1.5 py-0.5 rounded bg-[#111826] border border-[#1D293D] text-[#7DD3FC]">
          v{toolDef.schemaVersion}
        </span>
        <span className="px-1.5 py-0.5 rounded bg-[#111826] border border-[#1D293D]">
          {toolDef.processingStatus}
        </span>
        {toolDef.capabilities.keyframeSupport && (
          <span className="px-1.5 py-0.5 rounded bg-[#111826] border border-[#1D293D] text-[#38BDF8]">
            Keyframe Ready
          </span>
        )}
      </div>

      {/* Dynamic Parameters List */}
      <div className="space-y-2 max-h-[360px] overflow-y-auto pr-0.5">
        {Object.entries(toolDef.parameters).map(([paramId, paramDef]) =>
          renderParameterControl(paramId, paramDef)
        )}
      </div>

      {/* Footer Apply */}
      {onApply && (
        <div className="pt-2 border-t border-[#162032] flex justify-end">
          <button
            type="button"
            onClick={onApply}
            className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            Apply Tool Configuration
          </button>
        </div>
      )}
    </div>
  );
};
