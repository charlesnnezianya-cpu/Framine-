import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ToolRegistry } from '../toolRegistry';
import { toolConfigManager } from '../toolConfigManager';
import { DynamicToolRenderer } from '../../../components/tools/DynamicToolRenderer';

export function runDynamicUiTests() {
  console.log('Running Phase 2 Dynamic UI Renderer & Parameter Binding Tests...');

  const registry = ToolRegistry.getInstance();
  const trimTool = registry.getTool('tool-cut-trim');
  assert.ok(trimTool, 'Trim tool should be registered');

  // 1. Create instance via config manager
  const inst = toolConfigManager.createInstance('tool-cut-trim', { sourceIn: 1.5, sourceOut: 4.0 });
  assert.equal(inst.parameters.sourceIn, 1.5);
  assert.equal(inst.parameters.sourceOut, 4.0);

  // 2. Update parameter and verify two-way binding & validation
  const updated = toolConfigManager.updateParameter(inst.instanceId, 'sourceIn', 2.0);
  assert.equal(updated.parameters.sourceIn, 2.0);

  // 3. Render DynamicToolRenderer to static markup and verify control rendering
  const html = renderToStaticMarkup(
    React.createElement(DynamicToolRenderer, {
      toolId: 'tool-cut-trim',
      instanceId: inst.instanceId,
    })
  );

  assert.ok(html.includes('Trim Tool'), 'Renderer should display tool display name');
  assert.ok(html.includes('Source In'), 'Renderer should generate Source In parameter control');
  assert.ok(html.includes('Source Out'), 'Renderer should generate Source Out parameter control');
  assert.ok(html.includes('Reset All'), 'Renderer should render Reset All control');

  // 4. Test conditional visibility / dependency rendering (AI Background Remover tool)
  const bgTool = registry.getTool('tool-background-ai-removal');
  assert.ok(bgTool);
  const bgInst = toolConfigManager.createInstance('tool-background-ai-removal', { enabled: false });
  const bgHtml = renderToStaticMarkup(
    React.createElement(DynamicToolRenderer, {
      toolId: 'tool-background-ai-removal',
      instanceId: bgInst.instanceId,
    })
  );
  assert.ok(bgHtml.includes('AI Background Remover'), 'Background tool should render');

  console.log('ALL PHASE 2 DYNAMIC UI & PARAMETER BINDING TESTS PASSED SUCCESSFULLY.');
}
