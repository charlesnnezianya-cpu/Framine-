import { ToolDefinition } from '../../types/toolConfig';
import { validateToolConfiguration } from './parameterSchema';

export class ToolRegistry {
  private static instance: ToolRegistry;
  private tools = new Map<string, ToolDefinition>();

  private constructor() {
    this.registerBuiltinTools();
  }

  public static getInstance(): ToolRegistry {
    if (!ToolRegistry.instance) {
      ToolRegistry.instance = new ToolRegistry();
    }
    return ToolRegistry.instance;
  }

  public registerTool(tool: ToolDefinition): void {
    if (!tool || !tool.id) {
      throw new Error('Invalid tool definition: missing ID.');
    }
    if (this.tools.has(tool.id)) {
      throw new Error(`Tool with ID '${tool.id}' is already registered in the ToolRegistry.`);
    }

    // Validate capability declaration consistency
    for (const paramId of tool.capabilities.adjustableParameters) {
      if (!tool.parameters[paramId]) {
        throw new Error(`Tool ${tool.id} declares adjustable parameter '${paramId}' which is missing in parameter schema.`);
      }
    }

    this.tools.set(tool.id, tool);
  }

  public unregisterTool(toolId: string): boolean {
    return this.tools.delete(toolId);
  }

  public getTool(toolId: string): ToolDefinition | undefined {
    return this.tools.get(toolId);
  }

  public getAllTools(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  public getToolsByCategory(category: string): ToolDefinition[] {
    return this.getAllTools().filter((t) => t.category === category);
  }

  public validateConfig(toolId: string, config: Record<string, any>) {
    const tool = this.getTool(toolId);
    if (!tool) {
      return { valid: false, errors: [{ parameterId: '_tool', message: `Tool ID '${toolId}' not found in registry.` }], sanitizedConfiguration: config };
    }
    return validateToolConfiguration(tool, config);
  }

  private registerBuiltinTools() {
    // 1. Cut - Trim Tool
    this.registerTool({
      id: 'tool-cut-trim',
      displayName: 'Trim Tool',
      category: 'cut',
      toolType: 'utility',
      description: 'Adjust the beginning and ending points of a selected video or image clip.',
      schemaVersion: 1,
      supportedMediaTypes: ['video', 'image'],
      supportedTargets: ['clip'],
      processingStatus: 'fully-implemented',
      capabilities: {
        adjustableParameters: ['sourceIn', 'sourceOut'],
        livePreviewSupport: true,
        supportedMediaTypes: ['video', 'image'],
        clipLevelApplication: true,
        trackLevelApplication: false,
        keyframeSupport: false,
        parameterAnimationSupport: false,
        presetSupport: false,
        resetSupport: true,
        processingRequirements: ['timeline-duration-recalc'],
        processingStatus: 'fully-implemented',
      },
      parameters: {
        sourceIn: {
          id: 'sourceIn',
          displayName: 'Source In',
          dataType: 'float',
          defaultValue: 0,
          min: 0,
          max: 3600,
          step: 0.01,
          units: 's',
          animatability: false,
          previewUpdateBehavior: 'realtime',
        },
        sourceOut: {
          id: 'sourceOut',
          displayName: 'Source Out',
          dataType: 'float',
          defaultValue: 5,
          min: 0.1,
          max: 3600,
          step: 0.01,
          units: 's',
          animatability: false,
          previewUpdateBehavior: 'realtime',
        },
      },
      defaultConfiguration: {
        sourceIn: 0,
        sourceOut: 5,
      },
    });

    // 1b. Cut - Split Tool
    this.registerTool({
      id: 'tool-cut-split',
      displayName: 'Split Tool',
      category: 'cut',
      toolType: 'utility',
      description: 'Split a selected clip at the current playhead position.',
      schemaVersion: 1,
      supportedMediaTypes: ['video', 'image', 'audio'],
      supportedTargets: ['clip'],
      processingStatus: 'fully-implemented',
      capabilities: {
        adjustableParameters: ['splitTime'],
        livePreviewSupport: true,
        supportedMediaTypes: ['video', 'image', 'audio'],
        clipLevelApplication: true,
        trackLevelApplication: false,
        keyframeSupport: false,
        parameterAnimationSupport: false,
        presetSupport: false,
        resetSupport: false,
        processingRequirements: ['clip-segmentation'],
        processingStatus: 'fully-implemented',
      },
      parameters: {
        splitTime: {
          id: 'splitTime',
          displayName: 'Split Time',
          dataType: 'float',
          defaultValue: 0,
          min: 0,
          max: 3600,
          step: 0.01,
          units: 's',
          animatability: false,
          previewUpdateBehavior: 'realtime',
        },
      },
      defaultConfiguration: {
        splitTime: 0,
      },
    });

    // 2. Adjust - Brightness / Contrast
    this.registerTool({
      id: 'tool-adjust-brightness-contrast',
      displayName: 'Brightness & Contrast',
      category: 'adjust',
      toolType: 'adjustment',
      description: 'Adjust image and video luminance and contrast curves.',
      schemaVersion: 1,
      supportedMediaTypes: ['video', 'image'],
      supportedTargets: ['clip'],
      processingStatus: 'fully-implemented',
      capabilities: {
        adjustableParameters: ['brightness', 'contrast'],
        livePreviewSupport: true,
        supportedMediaTypes: ['video', 'image'],
        clipLevelApplication: true,
        trackLevelApplication: false,
        keyframeSupport: true,
        parameterAnimationSupport: true,
        presetSupport: true,
        resetSupport: true,
        processingRequirements: ['canvas-2d-filter'],
        processingStatus: 'fully-implemented',
      },
      parameters: {
        brightness: {
          id: 'brightness',
          displayName: 'Brightness',
          dataType: 'range',
          defaultValue: 0,
          min: -100,
          max: 100,
          step: 1,
          units: '%',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
        contrast: {
          id: 'contrast',
          displayName: 'Contrast',
          dataType: 'range',
          defaultValue: 0,
          min: -100,
          max: 100,
          step: 1,
          units: '%',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
      },
      defaultConfiguration: {
        brightness: 0,
        contrast: 0,
      },
    });

    // 2b. Adjust - Exposure
    this.registerTool({
      id: 'tool-adjust-exposure',
      displayName: 'Exposure & Highlights',
      category: 'adjust',
      toolType: 'adjustment',
      description: 'Adjust global exposure stops, highlights and shadows.',
      schemaVersion: 1,
      supportedMediaTypes: ['video', 'image'],
      supportedTargets: ['clip'],
      processingStatus: 'fully-implemented',
      capabilities: {
        adjustableParameters: ['exposure', 'highlights', 'shadows'],
        livePreviewSupport: true,
        supportedMediaTypes: ['video', 'image'],
        clipLevelApplication: true,
        trackLevelApplication: false,
        keyframeSupport: true,
        parameterAnimationSupport: true,
        presetSupport: true,
        resetSupport: true,
        processingRequirements: ['canvas-2d-filter'],
        processingStatus: 'fully-implemented',
      },
      parameters: {
        exposure: {
          id: 'exposure',
          displayName: 'Exposure',
          dataType: 'range',
          defaultValue: 0,
          min: -5,
          max: 5,
          step: 0.1,
          units: 'EV',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
        highlights: {
          id: 'highlights',
          displayName: 'Highlights',
          dataType: 'range',
          defaultValue: 0,
          min: -100,
          max: 100,
          step: 1,
          units: '%',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
        shadows: {
          id: 'shadows',
          displayName: 'Shadows',
          dataType: 'range',
          defaultValue: 0,
          min: -100,
          max: 100,
          step: 1,
          units: '%',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
      },
      defaultConfiguration: {
        exposure: 0,
        highlights: 0,
        shadows: 0,
      },
    });

    // 2c. Adjust - Color & HSL
    this.registerTool({
      id: 'tool-adjust-color',
      displayName: 'Color & Saturation',
      category: 'adjust',
      toolType: 'adjustment',
      description: 'Fine-tune saturation, hue, color temperature and tint.',
      schemaVersion: 1,
      supportedMediaTypes: ['video', 'image'],
      supportedTargets: ['clip'],
      processingStatus: 'fully-implemented',
      capabilities: {
        adjustableParameters: ['saturation', 'hue', 'temperature', 'tint'],
        livePreviewSupport: true,
        supportedMediaTypes: ['video', 'image'],
        clipLevelApplication: true,
        trackLevelApplication: false,
        keyframeSupport: true,
        parameterAnimationSupport: true,
        presetSupport: true,
        resetSupport: true,
        processingRequirements: ['canvas-color-matrix'],
        processingStatus: 'fully-implemented',
      },
      parameters: {
        saturation: {
          id: 'saturation',
          displayName: 'Saturation',
          dataType: 'range',
          defaultValue: 0,
          min: -100,
          max: 100,
          step: 1,
          units: '%',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
        hue: {
          id: 'hue',
          displayName: 'Hue Shift',
          dataType: 'range',
          defaultValue: 0,
          min: -180,
          max: 180,
          step: 1,
          units: '°',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
        temperature: {
          id: 'temperature',
          displayName: 'Temperature',
          dataType: 'range',
          defaultValue: 0,
          min: -100,
          max: 100,
          step: 1,
          units: 'K',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
        tint: {
          id: 'tint',
          displayName: 'Tint',
          dataType: 'range',
          defaultValue: 0,
          min: -100,
          max: 100,
          step: 1,
          units: '',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
      },
      defaultConfiguration: {
        saturation: 0,
        hue: 0,
        temperature: 0,
        tint: 0,
      },
    });

    // 3. Effects - Gaussian Blur
    this.registerTool({
      id: 'tool-effect-gaussian-blur',
      displayName: 'Gaussian Blur',
      category: 'effects',
      toolType: 'effect',
      description: 'Apply smooth spatial Gaussian blur to the visual clip.',
      schemaVersion: 1,
      supportedMediaTypes: ['video', 'image'],
      supportedTargets: ['clip'],
      processingStatus: 'fully-implemented',
      capabilities: {
        adjustableParameters: ['radius', 'edgeMode'],
        livePreviewSupport: true,
        supportedMediaTypes: ['video', 'image'],
        clipLevelApplication: true,
        trackLevelApplication: false,
        keyframeSupport: true,
        parameterAnimationSupport: true,
        presetSupport: true,
        resetSupport: true,
        processingRequirements: ['canvas-blur-filter'],
        processingStatus: 'fully-implemented',
      },
      parameters: {
        radius: {
          id: 'radius',
          displayName: 'Blur Radius',
          dataType: 'float',
          defaultValue: 10,
          min: 0,
          max: 100,
          step: 0.5,
          units: 'px',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
        edgeMode: {
          id: 'edgeMode',
          displayName: 'Edge Clamp',
          dataType: 'enum',
          defaultValue: 'clamp',
          options: [
            { value: 'clamp', label: 'Clamp Edges' },
            { value: 'wrap', label: 'Wrap Edges' },
            { value: 'transparent', label: 'Transparent' },
          ],
          animatability: false,
          previewUpdateBehavior: 'realtime',
        },
      },
      defaultConfiguration: {
        radius: 10,
        edgeMode: 'clamp',
      },
    });

    // 3b. Effects - Camera Shake
    this.registerTool({
      id: 'tool-effect-shake',
      displayName: 'Camera Shake',
      category: 'effects',
      toolType: 'effect',
      description: 'Simulate dynamic handheld camera shake and impact motion.',
      schemaVersion: 1,
      supportedMediaTypes: ['video', 'image'],
      supportedTargets: ['clip'],
      processingStatus: 'fully-implemented',
      capabilities: {
        adjustableParameters: ['intensity', 'speed', 'rotation'],
        livePreviewSupport: true,
        supportedMediaTypes: ['video', 'image'],
        clipLevelApplication: true,
        trackLevelApplication: false,
        keyframeSupport: true,
        parameterAnimationSupport: true,
        presetSupport: true,
        resetSupport: true,
        processingRequirements: ['transform-matrix'],
        processingStatus: 'fully-implemented',
      },
      parameters: {
        intensity: {
          id: 'intensity',
          displayName: 'Shake Intensity',
          dataType: 'range',
          defaultValue: 25,
          min: 0,
          max: 100,
          step: 1,
          units: '%',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
        speed: {
          id: 'speed',
          displayName: 'Shake Speed',
          dataType: 'range',
          defaultValue: 50,
          min: 10,
          max: 200,
          step: 1,
          units: '%',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
        rotation: {
          id: 'rotation',
          displayName: 'Max Rotation',
          dataType: 'float',
          defaultValue: 2.0,
          min: 0,
          max: 15,
          step: 0.5,
          units: '°',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
      },
      defaultConfiguration: {
        intensity: 25,
        speed: 50,
        rotation: 2.0,
      },
    });

    // 3c. Effects - Glow & Bloom
    this.registerTool({
      id: 'tool-effect-glow',
      displayName: 'Glow & Bloom',
      category: 'effects',
      toolType: 'effect',
      description: 'Add luminous highlight glow and atmospheric bloom effects.',
      schemaVersion: 1,
      supportedMediaTypes: ['video', 'image'],
      supportedTargets: ['clip'],
      processingStatus: 'fully-implemented',
      capabilities: {
        adjustableParameters: ['strength', 'threshold', 'radius'],
        livePreviewSupport: true,
        supportedMediaTypes: ['video', 'image'],
        clipLevelApplication: true,
        trackLevelApplication: false,
        keyframeSupport: true,
        parameterAnimationSupport: true,
        presetSupport: true,
        resetSupport: true,
        processingRequirements: ['canvas-composite'],
        processingStatus: 'fully-implemented',
      },
      parameters: {
        strength: {
          id: 'strength',
          displayName: 'Glow Strength',
          dataType: 'range',
          defaultValue: 40,
          min: 0,
          max: 100,
          step: 1,
          units: '%',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
        threshold: {
          id: 'threshold',
          displayName: 'Highlight Threshold',
          dataType: 'range',
          defaultValue: 75,
          min: 0,
          max: 100,
          step: 1,
          units: '%',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
        radius: {
          id: 'radius',
          displayName: 'Bloom Radius',
          dataType: 'float',
          defaultValue: 15,
          min: 0,
          max: 50,
          step: 1,
          units: 'px',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
      },
      defaultConfiguration: {
        strength: 40,
        threshold: 75,
        radius: 15,
      },
    });

    // 4. Filters - Cinematic Grade
    this.registerTool({
      id: 'tool-filter-cinematic',
      displayName: 'Cinematic Teal & Orange',
      category: 'filters',
      toolType: 'adjustment',
      description: 'Professional cinematic color grade preset with rich contrast and split toning.',
      schemaVersion: 1,
      supportedMediaTypes: ['video', 'image'],
      supportedTargets: ['clip'],
      processingStatus: 'fully-implemented',
      capabilities: {
        adjustableParameters: ['intensity', 'warmth'],
        livePreviewSupport: true,
        supportedMediaTypes: ['video', 'image'],
        clipLevelApplication: true,
        trackLevelApplication: false,
        keyframeSupport: false,
        parameterAnimationSupport: false,
        presetSupport: true,
        resetSupport: true,
        processingRequirements: ['color-recipe'],
        processingStatus: 'fully-implemented',
      },
      parameters: {
        intensity: {
          id: 'intensity',
          displayName: 'Filter Intensity',
          dataType: 'range',
          defaultValue: 80,
          min: 0,
          max: 100,
          step: 1,
          units: '%',
          animatability: false,
          previewUpdateBehavior: 'realtime',
        },
        warmth: {
          id: 'warmth',
          displayName: 'Color Warmth',
          dataType: 'range',
          defaultValue: 15,
          min: -50,
          max: 50,
          step: 1,
          units: '',
          animatability: false,
          previewUpdateBehavior: 'realtime',
        },
      },
      defaultConfiguration: {
        intensity: 80,
        warmth: 15,
      },
    });

    // 5. Background - AI Removal
    this.registerTool({
      id: 'tool-background-ai-removal',
      displayName: 'AI Background Remover',
      category: 'background',
      toolType: 'effect',
      description: 'Automatic subject matte extraction and background separation.',
      schemaVersion: 1,
      supportedMediaTypes: ['video', 'image'],
      supportedTargets: ['clip'],
      processingStatus: 'fully-implemented',
      capabilities: {
        adjustableParameters: ['enabled', 'edgeSoftness', 'model'],
        livePreviewSupport: true,
        supportedMediaTypes: ['video', 'image'],
        clipLevelApplication: true,
        trackLevelApplication: false,
        keyframeSupport: false,
        parameterAnimationSupport: false,
        presetSupport: false,
        resetSupport: true,
        processingRequirements: ['segmentation-model'],
        processingStatus: 'fully-implemented',
      },
      parameters: {
        enabled: {
          id: 'enabled',
          displayName: 'Enable AI Removal',
          dataType: 'boolean',
          defaultValue: false,
          animatability: false,
          previewUpdateBehavior: 'realtime',
        },
        edgeSoftness: {
          id: 'edgeSoftness',
          displayName: 'Edge Softness',
          dataType: 'float',
          defaultValue: 3,
          min: 0,
          max: 10,
          step: 0.5,
          units: 'px',
          animatability: false,
          previewUpdateBehavior: 'realtime',
          dependencies: [
            { parameterId: 'enabled', condition: 'equals', targetValue: true, action: 'enable' },
          ],
        },
        model: {
          id: 'model',
          displayName: 'Segmentation Model',
          dataType: 'enum',
          defaultValue: 'selfie',
          options: [
            { value: 'selfie', label: 'Selfie Matte' },
            { value: 'general', label: 'General Subject' },
            { value: 'chromakey', label: 'Chroma Key' },
          ],
          animatability: false,
          previewUpdateBehavior: 'realtime',
        },
      },
      defaultConfiguration: {
        enabled: false,
        edgeSoftness: 3,
        model: 'selfie',
      },
    });

    // 6. Enhance - Ultra AI Upscale
    this.registerTool({
      id: 'tool-enhance-upscale',
      displayName: 'Ultra AI 4K Upscale',
      category: 'enhance',
      toolType: 'effect',
      description: 'Super-resolution neural network upscaling for video and images.',
      schemaVersion: 1,
      supportedMediaTypes: ['video', 'image'],
      supportedTargets: ['clip'],
      processingStatus: 'partially-implemented',
      capabilities: {
        adjustableParameters: ['targetResolution', 'enhancementStrength'],
        livePreviewSupport: false,
        supportedMediaTypes: ['video', 'image'],
        clipLevelApplication: true,
        trackLevelApplication: false,
        keyframeSupport: false,
        parameterAnimationSupport: false,
        presetSupport: true,
        resetSupport: true,
        processingRequirements: ['neural-upscaler-worker'],
        processingStatus: 'partially-implemented',
      },
      parameters: {
        targetResolution: {
          id: 'targetResolution',
          displayName: 'Target Resolution',
          dataType: 'enum',
          defaultValue: '4k',
          options: [
            { value: '1080p', label: '1080p Full HD' },
            { value: '2k', label: '2K QHD' },
            { value: '4k', label: '4K UHD' },
          ],
          animatability: false,
          previewUpdateBehavior: 'deferred',
        },
        enhancementStrength: {
          id: 'enhancementStrength',
          displayName: 'Enhancement Strength',
          dataType: 'range',
          defaultValue: 75,
          min: 10,
          max: 100,
          step: 1,
          units: '%',
          animatability: false,
          previewUpdateBehavior: 'deferred',
        },
      },
      defaultConfiguration: {
        targetResolution: '4k',
        enhancementStrength: 75,
      },
    });

    // 7. Speed - Speed Control & Time Remapping
    this.registerTool({
      id: 'tool-speed-normal',
      displayName: 'Speed Control',
      category: 'speed',
      toolType: 'utility',
      description: 'Adjust playback speed multiplier and pitch correction.',
      schemaVersion: 1,
      supportedMediaTypes: ['video', 'audio'],
      supportedTargets: ['clip'],
      processingStatus: 'fully-implemented',
      capabilities: {
        adjustableParameters: ['speedMultiplier', 'pitchCorrection'],
        livePreviewSupport: true,
        supportedMediaTypes: ['video', 'audio'],
        clipLevelApplication: true,
        trackLevelApplication: false,
        keyframeSupport: false,
        parameterAnimationSupport: false,
        presetSupport: true,
        resetSupport: true,
        processingRequirements: ['time-stretching'],
        processingStatus: 'fully-implemented',
      },
      parameters: {
        speedMultiplier: {
          id: 'speedMultiplier',
          displayName: 'Speed Multiplier',
          dataType: 'float',
          defaultValue: 1.0,
          min: 0.1,
          max: 10.0,
          step: 0.1,
          units: 'x',
          animatability: false,
          previewUpdateBehavior: 'realtime',
        },
        pitchCorrection: {
          id: 'pitchCorrection',
          displayName: 'Maintain Audio Pitch',
          dataType: 'boolean',
          defaultValue: true,
          animatability: false,
          previewUpdateBehavior: 'realtime',
        },
      },
      defaultConfiguration: {
        speedMultiplier: 1.0,
        pitchCorrection: true,
      },
    });

    // 8. Audio - Volume & Mixer
    this.registerTool({
      id: 'tool-audio-mixer',
      displayName: 'Audio Mixer',
      category: 'audio',
      toolType: 'utility',
      description: 'Adjust clip audio volume, fade in/out and stereo balance.',
      schemaVersion: 1,
      supportedMediaTypes: ['audio', 'video'],
      supportedTargets: ['clip'],
      processingStatus: 'fully-implemented',
      capabilities: {
        adjustableParameters: ['volume', 'fadeIn', 'fadeOut'],
        livePreviewSupport: true,
        supportedMediaTypes: ['audio', 'video'],
        clipLevelApplication: true,
        trackLevelApplication: true,
        keyframeSupport: true,
        parameterAnimationSupport: true,
        presetSupport: false,
        resetSupport: true,
        processingRequirements: ['audio-gain'],
        processingStatus: 'fully-implemented',
      },
      parameters: {
        volume: {
          id: 'volume',
          displayName: 'Audio Volume',
          dataType: 'range',
          defaultValue: 100,
          min: 0,
          max: 200,
          step: 1,
          units: '%',
          animatability: true,
          previewUpdateBehavior: 'realtime',
        },
        fadeIn: {
          id: 'fadeIn',
          displayName: 'Fade In Duration',
          dataType: 'float',
          defaultValue: 0,
          min: 0,
          max: 10,
          step: 0.1,
          units: 's',
          animatability: false,
          previewUpdateBehavior: 'realtime',
        },
        fadeOut: {
          id: 'fadeOut',
          displayName: 'Fade Out Duration',
          dataType: 'float',
          defaultValue: 0,
          min: 0,
          max: 10,
          step: 0.1,
          units: 's',
          animatability: false,
          previewUpdateBehavior: 'realtime',
        },
      },
      defaultConfiguration: {
        volume: 100,
        fadeIn: 0,
        fadeOut: 0,
      },
    });
  }
}

export const toolRegistry = ToolRegistry.getInstance();
