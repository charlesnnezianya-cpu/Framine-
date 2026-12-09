import assert from 'node:assert/strict';
import { ToolRegistry } from '../toolRegistry';
import { toolConfigManager } from '../toolConfigManager';
import { validateToolConfiguration, validateParameterValue } from '../parameterSchema';
import { ToolDefinition } from '../../../types/toolConfig';

export function runToolRegistryTests() {
  console.log('Running Tool Registry & Configuration Engine Unit Tests...');

  const registry = ToolRegistry.getInstance();

  // 1. Tool Registration & Duplicate Rejection
  const testTool: ToolDefinition = {
    id: 'test-tool-blur',
    displayName: 'Test Blur Tool',
    category: 'effects',
    toolType: 'effect',
    description: 'Gaussian blur test tool.',
    schemaVersion: 1,
    supportedMediaTypes: ['video', 'image'],
    supportedTargets: ['clip'],
    processingStatus: 'fully-implemented',
    capabilities: {
      adjustableParameters: ['radius'],
      livePreviewSupport: true,
      supportedMediaTypes: ['video', 'image'],
      clipLevelApplication: true,
      trackLevelApplication: false,
      keyframeSupport: true,
      parameterAnimationSupport: true,
      presetSupport: false,
      resetSupport: true,
      processingRequirements: ['blur-filter'],
      processingStatus: 'fully-implemented',
    },
    parameters: {
      radius: {
        id: 'radius',
        displayName: 'Blur Radius',
        dataType: 'float',
        defaultValue: 5,
        min: 0,
        max: 50,
        step: 0.5,
        units: 'px',
        animatability: true,
        previewUpdateBehavior: 'realtime',
      },
    },
    defaultConfiguration: {
      radius: 5,
    },
  };

  registry.registerTool(testTool);
  assert.equal(registry.getTool('test-tool-blur')?.displayName, 'Test Blur Tool');

  // Duplicate registration should throw
  let duplicateCaught = false;
  try {
    registry.registerTool(testTool);
  } catch {
    duplicateCaught = true;
  }
  assert.equal(duplicateCaught, true, 'Registering duplicate tool ID must be rejected');

  // 2. Schema Validation & Parameter Constraints
  const validRes = registry.validateConfig('test-tool-blur', { radius: 12 });
  assert.equal(validRes.valid, true);
  assert.equal(validRes.sanitizedConfiguration.radius, 12);

  // Out of bounds should be clamped by validator
  const clampedRes = registry.validateConfig('test-tool-blur', { radius: 999 });
  assert.equal(clampedRes.sanitizedConfiguration.radius, 50, 'Values exceeding max must be clamped');

  const negativeRes = registry.validateConfig('test-tool-blur', { radius: -20 });
  assert.equal(negativeRes.sanitizedConfiguration.radius, 0, 'Values below min must be clamped');

  // Unknown parameter rejection
  const unknownRes = registry.validateConfig('test-tool-blur', { radius: 10, invalidParam: 123 });
  assert.equal(unknownRes.valid, false);
  assert.ok(unknownRes.errors.some((e) => e.parameterId === 'invalidParam'));

  // 3. Configuration State Management & Independent Instances
  const inst1 = toolConfigManager.createInstance('test-tool-blur');
  const inst2 = toolConfigManager.createInstance('test-tool-blur');

  assert.equal(inst1.parameters.radius, 5);
  assert.equal(inst2.parameters.radius, 5);

  toolConfigManager.updateParameter(inst1.instanceId, 'radius', 25);
  assert.equal(toolConfigManager.getInstance(inst1.instanceId)?.parameters.radius, 25);
  assert.equal(toolConfigManager.getInstance(inst2.instanceId)?.parameters.radius, 5, 'Instances must maintain independent state');

  // 4. Cloning, Serialization & Restoration
  const cloned = toolConfigManager.cloneInstance(inst1.instanceId);
  assert.equal(cloned.parameters.radius, 25);
  assert.notEqual(cloned.instanceId, inst1.instanceId);

  const serialized = toolConfigManager.serializeInstance(inst1.instanceId);
  const restored = toolConfigManager.restoreInstance(serialized);
  assert.equal(restored.parameters.radius, 25);
  assert.equal(restored.toolId, 'test-tool-blur');

  // 5. Unsupported Capability Rejection / Inspection
  const builtinTool = registry.getTool('tool-enhance-upscale');
  assert.ok(builtinTool);
  assert.equal(builtinTool.capabilities.processingStatus, 'partially-implemented');

  // 6. Keyframe & Time-Based Evaluation Contracts
  const kfInst = toolConfigManager.createInstance('test-tool-blur');
  assert.equal(toolConfigManager.hasAnimation(kfInst.instanceId, 'radius'), false);

  const kf1 = toolConfigManager.addKeyframe(kfInst.instanceId, 'radius', { time: 0, value: 0, interpolation: 'linear' });
  const kf2 = toolConfigManager.addKeyframe(kfInst.instanceId, 'radius', { time: 4, value: 40, interpolation: 'linear' });

  assert.equal(toolConfigManager.hasAnimation(kfInst.instanceId, 'radius'), true);
  assert.equal(toolConfigManager.getKeyframes(kfInst.instanceId, 'radius').length, 2);

  // Test linear interpolation at time 2.0 (midway between 0 and 40)
  const evalMid = toolConfigManager.evaluateAtTime(kfInst.instanceId, 'radius', 2.0);
  assert.equal(evalMid, 20, 'Linear interpolation at midpoint should yield 20');

  // Test timeline time evaluation across all parameters
  const timelineEval = toolConfigManager.evaluateTimelineTime(kfInst.instanceId, 2.0);
  assert.equal(timelineEval.radius, 20);

  // Test serialization and restoration preserves keyframes
  const serializedKf = toolConfigManager.serializeInstance(kfInst.instanceId);
  const restoredKf = toolConfigManager.restoreInstance(serializedKf);
  assert.equal(toolConfigManager.hasAnimation(restoredKf.instanceId, 'radius'), true);
  assert.equal(toolConfigManager.evaluateAtTime(restoredKf.instanceId, 'radius', 2.0), 20);

  // 7. Phase 3 Complete Tool Catalogue Verification
  const splitTool = registry.getTool('tool-cut-split');
  const exposureTool = registry.getTool('tool-adjust-exposure');
  const shakeTool = registry.getTool('tool-effect-shake');
  const filterTool = registry.getTool('tool-filter-cinematic');
  const speedTool = registry.getTool('tool-speed-normal');
  const audioTool = registry.getTool('tool-audio-mixer');

  assert.ok(splitTool, 'Split tool must be registered');
  assert.ok(exposureTool, 'Exposure adjustment tool must be registered');
  assert.ok(shakeTool, 'Camera shake effect tool must be registered');
  assert.ok(filterTool, 'Cinematic filter tool must be registered');
  assert.ok(speedTool, 'Speed control tool must be registered');
  assert.ok(audioTool, 'Audio mixer tool must be registered');

  assert.equal(splitTool.category, 'cut');
  assert.equal(exposureTool.category, 'adjust');
  assert.equal(shakeTool.category, 'effects');
  assert.equal(filterTool.category, 'filters');
  assert.equal(speedTool.category, 'speed');
  assert.equal(audioTool.category, 'audio');

  console.log('ALL TOOL REGISTRY & CONFIGURATION ENGINE UNIT TESTS PASSED SUCCESSFULLY.');
}
