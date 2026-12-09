import { ToolConfigurationInstance, Keyframe } from '../../types/toolConfig';
import { toolRegistry } from './toolRegistry';
import { evaluateEasingProgress } from '../../utils/easing';

export class ToolConfigManager {
  private instances = new Map<string, ToolConfigurationInstance>();

  public createInstance(toolId: string, customConfig?: Record<string, any>): ToolConfigurationInstance {
    const toolDef = toolRegistry.getTool(toolId);
    if (!toolDef) {
      throw new Error(`Cannot create configuration instance: Tool ID '${toolId}' not found.`);
    }

    const instanceId = `tool-inst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const initialParameters = customConfig
      ? toolRegistry.validateConfig(toolId, customConfig).sanitizedConfiguration
      : { ...toolDef.defaultConfiguration };

    const instance: ToolConfigurationInstance = {
      instanceId,
      toolId,
      schemaVersion: toolDef.schemaVersion,
      parameters: initialParameters,
      keyframes: {},
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.instances.set(instanceId, instance);
    return instance;
  }

  public getInstance(instanceId: string): ToolConfigurationInstance | undefined {
    return this.instances.get(instanceId);
  }

  public setClipAndTrack(instanceId: string, clipId?: string, trackId?: string): ToolConfigurationInstance {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Instance '${instanceId}' not found.`);
    }
    const updated: ToolConfigurationInstance = {
      ...instance,
      clipId,
      trackId,
      updatedAt: Date.now(),
    };
    this.instances.set(instanceId, updated);
    return updated;
  }

  public updateParameter(instanceId: string, parameterId: string, value: any): ToolConfigurationInstance {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Instance '${instanceId}' not found.`);
    }

    const toolDef = toolRegistry.getTool(instance.toolId);
    if (!toolDef) {
      throw new Error(`Tool definition for '${instance.toolId}' not found.`);
    }

    if (!toolDef.parameters[parameterId]) {
      throw new Error(`Parameter '${parameterId}' is not valid for tool '${instance.toolId}'.`);
    }

    const nextParams = { ...instance.parameters, [parameterId]: value };
    const validation = toolRegistry.validateConfig(instance.toolId, nextParams);

    const updated: ToolConfigurationInstance = {
      ...instance,
      parameters: validation.sanitizedConfiguration,
      updatedAt: Date.now(),
    };

    this.instances.set(instanceId, updated);
    return updated;
  }

  public resetParameter(instanceId: string, parameterId: string): ToolConfigurationInstance {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Instance '${instanceId}' not found.`);
    }

    const toolDef = toolRegistry.getTool(instance.toolId);
    if (!toolDef || !toolDef.parameters[parameterId]) {
      throw new Error(`Parameter '${parameterId}' not found.`);
    }

    const defaultVal = toolDef.defaultConfiguration[parameterId];
    return this.updateParameter(instanceId, parameterId, defaultVal);
  }

  public resetInstance(instanceId: string): ToolConfigurationInstance {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Instance '${instanceId}' not found.`);
    }

    const toolDef = toolRegistry.getTool(instance.toolId);
    if (!toolDef) {
      throw new Error(`Tool definition not found.`);
    }

    const resetInstance: ToolConfigurationInstance = {
      ...instance,
      parameters: { ...toolDef.defaultConfiguration },
      keyframes: {},
      updatedAt: Date.now(),
    };

    this.instances.set(instanceId, resetInstance);
    return resetInstance;
  }

  public cloneInstance(instanceId: string): ToolConfigurationInstance {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Instance '${instanceId}' not found.`);
    }

    const cloneId = `tool-inst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const clonedKeyframes: Record<string, Keyframe[]> = {};
    if (instance.keyframes) {
      for (const [paramId, kfs] of Object.entries(instance.keyframes)) {
        clonedKeyframes[paramId] = kfs.map(kf => ({ ...kf }));
      }
    }

    const cloned: ToolConfigurationInstance = {
      ...instance,
      instanceId: cloneId,
      parameters: JSON.parse(JSON.stringify(instance.parameters)),
      keyframes: clonedKeyframes,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.instances.set(cloneId, cloned);
    return cloned;
  }

  public serializeInstance(instanceId: string): string {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Instance '${instanceId}' not found.`);
    }
    return JSON.stringify(instance);
  }

  public restoreInstance(serializedData: string): ToolConfigurationInstance {
    const data = JSON.parse(serializedData) as ToolConfigurationInstance;
    if (!data.instanceId || !data.toolId) {
      throw new Error('Invalid serialized tool configuration payload.');
    }

    const toolDef = toolRegistry.getTool(data.toolId);
    if (!toolDef) {
      throw new Error(`Cannot restore instance: Tool ID '${data.toolId}' is not registered.`);
    }

    // Validate and sanitize against current schema version
    const validation = toolRegistry.validateConfig(data.toolId, data.parameters);
    const restored: ToolConfigurationInstance = {
      instanceId: data.instanceId,
      toolId: data.toolId,
      clipId: data.clipId,
      trackId: data.trackId,
      schemaVersion: toolDef.schemaVersion,
      parameters: validation.sanitizedConfiguration,
      keyframes: data.keyframes || {},
      createdAt: data.createdAt || Date.now(),
      updatedAt: Date.now(),
    };

    this.instances.set(restored.instanceId, restored);
    return restored;
  }

  // --- Keyframe & Animation Contracts ---

  public hasAnimation(instanceId: string, parameterId: string): boolean {
    const instance = this.instances.get(instanceId);
    if (!instance || !instance.keyframes) return false;
    const kfs = instance.keyframes[parameterId];
    return Array.isArray(kfs) && kfs.length > 0;
  }

  public getKeyframes(instanceId: string, parameterId: string): Keyframe[] {
    const instance = this.instances.get(instanceId);
    if (!instance || !instance.keyframes) return [];
    return instance.keyframes[parameterId] ? [...instance.keyframes[parameterId]] : [];
  }

  public addKeyframe(instanceId: string, parameterId: string, keyframeData: Omit<Keyframe, 'id'>): Keyframe {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Instance '${instanceId}' not found.`);
    }

    const toolDef = toolRegistry.getTool(instance.toolId);
    if (!toolDef || !toolDef.parameters[parameterId]) {
      throw new Error(`Parameter '${parameterId}' not found for tool.`);
    }

    const paramDef = toolDef.parameters[parameterId];
    if (!paramDef.animatability) {
      throw new Error(`Parameter '${parameterId}' does not support animation.`);
    }

    const keyframeId = `kf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newKf: Keyframe = {
      id: keyframeId,
      time: keyframeData.time,
      value: keyframeData.value,
      interpolation: keyframeData.interpolation || paramDef.defaultInterpolation || 'linear',
      easingParams: keyframeData.easingParams,
    };

    const keyframes = instance.keyframes || {};
    const paramKfs = keyframes[parameterId] ? [...keyframes[parameterId]] : [];
    
    // Insert and sort by time
    paramKfs.push(newKf);
    paramKfs.sort((a, b) => a.time - b.time);

    const updated: ToolConfigurationInstance = {
      ...instance,
      keyframes: {
        ...keyframes,
        [parameterId]: paramKfs,
      },
      updatedAt: Date.now(),
    };

    this.instances.set(instanceId, updated);
    return newKf;
  }

  public removeKeyframe(instanceId: string, parameterId: string, keyframeId: string): ToolConfigurationInstance {
    const instance = this.instances.get(instanceId);
    if (!instance || !instance.keyframes || !instance.keyframes[parameterId]) {
      throw new Error(`Instance or keyframes not found.`);
    }

    const paramKfs = instance.keyframes[parameterId].filter((kf) => kf.id !== keyframeId);
    const updated: ToolConfigurationInstance = {
      ...instance,
      keyframes: {
        ...instance.keyframes,
        [parameterId]: paramKfs,
      },
      updatedAt: Date.now(),
    };

    this.instances.set(instanceId, updated);
    return updated;
  }

  public updateKeyframe(instanceId: string, parameterId: string, keyframeId: string, updates: Partial<Keyframe>): ToolConfigurationInstance {
    const instance = this.instances.get(instanceId);
    if (!instance || !instance.keyframes || !instance.keyframes[parameterId]) {
      throw new Error(`Instance or keyframes not found.`);
    }

    const paramKfs = instance.keyframes[parameterId].map((kf) => {
      if (kf.id === keyframeId) {
        return { ...kf, ...updates };
      }
      return kf;
    });

    paramKfs.sort((a, b) => a.time - b.time);

    const updated: ToolConfigurationInstance = {
      ...instance,
      keyframes: {
        ...instance.keyframes,
        [parameterId]: paramKfs,
      },
      updatedAt: Date.now(),
    };

    this.instances.set(instanceId, updated);
    return updated;
  }

  public clearKeyframes(instanceId: string, parameterId: string): ToolConfigurationInstance {
    const instance = this.instances.get(instanceId);
    if (!instance || !instance.keyframes) return instance!;

    const keyframes = { ...instance.keyframes };
    delete keyframes[parameterId];

    const updated: ToolConfigurationInstance = {
      ...instance,
      keyframes,
      updatedAt: Date.now(),
    };

    this.instances.set(instanceId, updated);
    return updated;
  }

  public evaluateAtTime(instanceId: string, parameterId: string, time: number): any {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Instance '${instanceId}' not found.`);
    }

    const baseVal = instance.parameters[parameterId];
    if (!instance.keyframes || !instance.keyframes[parameterId] || instance.keyframes[parameterId].length === 0) {
      return baseVal;
    }

    const kfs = instance.keyframes[parameterId];
    if (kfs.length === 1 || time <= kfs[0].time) {
      return kfs[0].value;
    }
    if (time >= kfs[kfs.length - 1].time) {
      return kfs[kfs.length - 1].value;
    }

    // Find surrounding keyframes
    let kf1 = kfs[0];
    let kf2 = kfs[1];
    for (let i = 0; i < kfs.length - 1; i++) {
      if (time >= kfs[i].time && time <= kfs[i + 1].time) {
        kf1 = kfs[i];
        kf2 = kfs[i + 1];
        break;
      }
    }

    if (kf1.interpolation === 'hold' || kf1.time === kf2.time) {
      return kf1.value;
    }

    // Interpolation for numbers / ranges using easing engine
    if (typeof kf1.value === 'number' && typeof kf2.value === 'number') {
      const linearRatio = (time - kf1.time) / (kf2.time - kf1.time);
      const easedRatio = evaluateEasingProgress(linearRatio, kf1.interpolation, kf1.easingParams);
      return kf1.value + easedRatio * (kf2.value - kf1.value);
    }

    // Default fallback to kf1 value
    return kf1.value;
  }

  public evaluateTimelineTime(instanceId: string, time: number): Record<string, any> {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Instance '${instanceId}' not found.`);
    }

    const evaluated: Record<string, any> = { ...instance.parameters };
    const toolDef = toolRegistry.getTool(instance.toolId);
    if (!toolDef) return evaluated;

    for (const paramId of Object.keys(toolDef.parameters)) {
      if (this.hasAnimation(instanceId, paramId)) {
        evaluated[paramId] = this.evaluateAtTime(instanceId, paramId, time);
      }
    }

    return evaluated;
  }
}

export const toolConfigManager = new ToolConfigManager();
