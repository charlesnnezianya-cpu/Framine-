export type EditCategory =
  | 'cut'
  | 'effects'
  | 'adjust'
  | 'audio'
  | 'speed'
  | 'filters'
  | 'background'
  | 'enhance';

export type ToolType =
  | 'adjustment'
  | 'effect'
  | 'transition'
  | 'utility'
  | 'generator'
  | 'transformation';

export type ProcessingStatus =
  | 'fully-implemented'
  | 'partially-implemented'
  | 'interface-only'
  | 'processing-unavailable';

export type SupportedMediaType = 'video' | 'image' | 'audio' | 'all';
export type ApplicationTarget = 'clip' | 'track' | 'project';

export type ParameterDataType =
  | 'float'
  | 'integer'
  | 'boolean'
  | 'enum'
  | 'color'
  | 'vector2'
  | 'vector3'
  | 'range'
  | 'curve'
  | 'points'
  | 'object'
  | 'file';

export interface EnumOption {
  value: string | number;
  label: string;
  description?: string;
}

export type InterpolationMode = 'linear' | 'bezier' | 'ease-in' | 'ease-out' | 'hold';

export interface Keyframe {
  id: string;
  time: number; // in seconds relative to clip start
  value: any;
  interpolation: InterpolationMode;
  easingParams?: number[];
}

export interface ParameterDependency {
  parameterId: string;
  condition: 'equals' | 'not-equals' | 'greater-than' | 'less-than' | 'contains';
  targetValue: any;
  action: 'show' | 'hide' | 'enable' | 'disable';
}

export interface ParameterDefinition {
  id: string;
  displayName: string;
  description?: string;
  dataType: ParameterDataType;
  defaultValue: any;
  min?: number;
  max?: number;
  step?: number;
  units?: string;
  precision?: number;
  options?: EnumOption[]; // For enums
  validationRules?: {
    required?: boolean;
    customValidator?: (val: any, config: Record<string, any>) => boolean;
  };
  dependencies?: ParameterDependency[];
  animatability: boolean;
  animationDataType?: ParameterDataType;
  supportedInterpolationModes?: InterpolationMode[];
  defaultInterpolation?: InterpolationMode;
  animationMin?: number;
  animationMax?: number;
  animationStep?: number;
  animationType?: 'continuous' | 'discrete';
  animatableDuringPlayback?: boolean;
  previewUpdateBehavior: 'realtime' | 'on-release' | 'deferred';
}

export interface ToolCapabilities {
  adjustableParameters: string[];
  livePreviewSupport: boolean;
  supportedMediaTypes: SupportedMediaType[];
  clipLevelApplication: boolean;
  trackLevelApplication: boolean;
  keyframeSupport: boolean;
  parameterAnimationSupport: boolean;
  presetSupport: boolean;
  resetSupport: boolean;
  processingRequirements: string[];
  processingStatus: ProcessingStatus;
}

export interface ToolDefinition {
  id: string;
  displayName: string;
  category: EditCategory;
  toolType: ToolType;
  description: string;
  schemaVersion: number;
  supportedMediaTypes: SupportedMediaType[];
  supportedTargets: ApplicationTarget[];
  processingStatus: ProcessingStatus;
  capabilities: ToolCapabilities;
  parameters: Record<string, ParameterDefinition>;
  defaultConfiguration: Record<string, any>;
}

export interface ToolConfigurationInstance {
  instanceId: string;
  toolId: string;
  clipId?: string;
  trackId?: string;
  schemaVersion: number;
  parameters: Record<string, any>;
  keyframes?: Record<string, Keyframe[]>; // parameterId -> Keyframe[]
  createdAt: number;
  updatedAt: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: Array<{ parameterId: string; message: string }>;
  sanitizedConfiguration: Record<string, any>;
}

// Integration Adapter Interfaces
export interface PreviewAdapter {
  updatePreview(toolId: string, instanceId: string, config: Record<string, any>): void;
  invalidateCache(toolId: string): void;
}

export interface ApplicationManagerInterface {
  getSelectedTargetId(): string | null;
  getTargetType(): 'clip' | 'track' | null;
  applyToolConfiguration(toolId: string, config: Record<string, any>): void;
}

export interface AnimationAdapter {
  isAnimatable(toolId: string, parameterId: string): boolean;
  registerKeyframe(toolId: string, parameterId: string, time: number, value: any): void;
}

export interface ProcessingAdapter {
  executeProcessing(toolId: string, config: Record<string, any>, inputMediaRef: string): Promise<string>;
}

export interface HistoryAdapter {
  recordChange(description: string, undoAction: () => void, redoAction: () => void): void;
}
