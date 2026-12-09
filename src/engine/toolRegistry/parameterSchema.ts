import { ParameterDefinition, ToolDefinition, ValidationResult } from '../../types/toolConfig';

export function validateParameterValue(paramDef: ParameterDefinition, value: any): { valid: boolean; value: any; error?: string } {
  if (value === undefined || value === null) {
    if (paramDef.validationRules?.required) {
      return { valid: false, value: paramDef.defaultValue, error: `Parameter ${paramDef.id} is required.` };
    }
    return { valid: true, value: paramDef.defaultValue };
  }

  switch (paramDef.dataType) {
    case 'float':
    case 'range': {
      const num = Number(value);
      if (!Number.isFinite(num)) {
        return { valid: false, value: paramDef.defaultValue, error: `Parameter ${paramDef.id} must be a valid number.` };
      }
      let clamped = num;
      if (paramDef.min !== undefined && clamped < paramDef.min) clamped = paramDef.min;
      if (paramDef.max !== undefined && clamped > paramDef.max) clamped = paramDef.max;
      return { valid: true, value: clamped };
    }
    case 'integer': {
      const intNum = Math.round(Number(value));
      if (!Number.isFinite(intNum)) {
        return { valid: false, value: paramDef.defaultValue, error: `Parameter ${paramDef.id} must be a valid integer.` };
      }
      let clampedInt = intNum;
      if (paramDef.min !== undefined && clampedInt < paramDef.min) clampedInt = paramDef.min;
      if (paramDef.max !== undefined && clampedInt > paramDef.max) clampedInt = paramDef.max;
      return { valid: true, value: clampedInt };
    }
    case 'boolean': {
      return { valid: true, value: Boolean(value) };
    }
    case 'enum': {
      if (paramDef.options && !paramDef.options.some((opt) => opt.value === value)) {
        return { valid: false, value: paramDef.defaultValue, error: `Invalid option value for ${paramDef.id}.` };
      }
      return { valid: true, value };
    }
    case 'color': {
      if (typeof value !== 'string' || !/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value)) {
        return { valid: false, value: paramDef.defaultValue, error: `Parameter ${paramDef.id} must be a valid hex color.` };
      }
      return { valid: true, value };
    }
    case 'vector2': {
      if (!Array.isArray(value) || value.length !== 2 || !value.every((v) => Number.isFinite(Number(v)))) {
        return { valid: false, value: paramDef.defaultValue, error: `Parameter ${paramDef.id} must be a [number, number] vector2.` };
      }
      return { valid: true, value: [Number(value[0]), Number(value[1])] };
    }
    case 'vector3': {
      if (!Array.isArray(value) || value.length !== 3 || !value.every((v) => Number.isFinite(Number(v)))) {
        return { valid: false, value: paramDef.defaultValue, error: `Parameter ${paramDef.id} must be a [number, number, number] vector3.` };
      }
      return { valid: true, value: [Number(value[0]), Number(value[1]), Number(value[2])] };
    }
    case 'curve':
    case 'points': {
      if (!Array.isArray(value)) {
        return { valid: false, value: paramDef.defaultValue, error: `Parameter ${paramDef.id} must be an array of points/curve coordinates.` };
      }
      return { valid: true, value };
    }
    case 'object':
    case 'file': {
      if (typeof value !== 'object' && typeof value !== 'string') {
        return { valid: false, value: paramDef.defaultValue, error: `Parameter ${paramDef.id} must be an object or reference string.` };
      }
      return { valid: true, value };
    }
    default:
      return { valid: true, value };
  }
}

export function validateToolConfiguration(toolDef: ToolDefinition, config: Record<string, any>): ValidationResult {
  const errors: Array<{ parameterId: string; message: string }> = [];
  const sanitizedConfiguration: Record<string, any> = { ...toolDef.defaultConfiguration };

  if (!config || typeof config !== 'object') {
    return {
      valid: false,
      errors: [{ parameterId: '_root', message: 'Configuration must be a valid object.' }],
      sanitizedConfiguration,
    };
  }

  // Reject unknown parameters
  for (const key of Object.keys(config)) {
    if (!toolDef.parameters[key]) {
      errors.push({ parameterId: key, message: `Unknown parameter '${key}' for tool ${toolDef.id}.` });
    }
  }

  // Validate each parameter defined in schema
  for (const [paramId, paramDef] of Object.entries(toolDef.parameters)) {
    const rawVal = config[paramId] !== undefined ? config[paramId] : toolDef.defaultConfiguration[paramId];
    const res = validateParameterValue(paramDef, rawVal);
    if (!res.valid) {
      errors.push({ parameterId: paramId, message: res.error ?? 'Invalid value.' });
    }
    sanitizedConfiguration[paramId] = res.value;

    // Run custom validator if present
    if (res.valid && paramDef.validationRules?.customValidator) {
      const isValidCustom = paramDef.validationRules.customValidator(res.value, sanitizedConfiguration);
      if (!isValidCustom) {
        errors.push({ parameterId: paramId, message: `Custom validation failed for parameter ${paramId}.` });
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitizedConfiguration,
  };
}

export function evaluateParameterVisibility(paramDef: ParameterDefinition, config: Record<string, any>): { visible: boolean; enabled: boolean } {
  let visible = true;
  let enabled = true;

  if (!paramDef.dependencies || paramDef.dependencies.length === 0) {
    return { visible, enabled };
  }

  for (const dep of paramDef.dependencies) {
    const sourceVal = config[dep.parameterId];
    let conditionMet = false;
    switch (dep.condition) {
      case 'equals':
        conditionMet = sourceVal === dep.targetValue;
        break;
      case 'not-equals':
        conditionMet = sourceVal !== dep.targetValue;
        break;
      case 'greater-than':
        conditionMet = Number(sourceVal) > Number(dep.targetValue);
        break;
      case 'less-than':
        conditionMet = Number(sourceVal) < Number(dep.targetValue);
        break;
      case 'contains':
        conditionMet = Array.isArray(sourceVal) && sourceVal.includes(dep.targetValue);
        break;
    }

    if (conditionMet) {
      if (dep.action === 'show') visible = true;
      if (dep.action === 'hide') visible = false;
      if (dep.action === 'enable') enabled = true;
      if (dep.action === 'disable') enabled = false;
    }
  }

  return { visible, enabled };
}
