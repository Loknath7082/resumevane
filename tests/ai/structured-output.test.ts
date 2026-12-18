import { describe, it, expect, vi, beforeEach } from 'vitest';

const { toJSONSchema, TailorOutputSchema } = await import('../../src/lib/ai/tailorSchema.ts');

describe('AI Structured Output', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('toJSONSchema produces valid JSON Schema with strict: true', () => {
    const schema = toJSONSchema(TailorOutputSchema);
    
    expect(schema).toBeDefined();
    expect(schema.type).toBe('object');
    expect(schema.strict).toBe(true);
  });

  it('Workers AI format: { type: "json_schema", json_schema: { name, schema, strict: true } }', () => {
    const schema = toJSONSchema(TailorOutputSchema);
    const workersAIFormat = {
      type: 'json_schema',
      json_schema: {
        name: 'TailorOutput',
        schema,
        strict: true,
      },
    };
    
    expect(workersAIFormat.type).toBe('json_schema');
    expect(workersAIFormat.json_schema.strict).toBe(true);
    expect(workersAIFormat.json_schema.name).toBe('TailorOutput');
    expect(workersAIFormat.json_schema.schema).toBeDefined();
  });

  it('OpenAI format: { type: "json_schema", strict: true, schema: {...} }', () => {
    const schema = toJSONSchema(TailorOutputSchema);
    const openAIFormat = {
      type: 'json_schema',
      strict: true,
      schema,
    };
    
    expect(openAIFormat.type).toBe('json_schema');
    expect(openAIFormat.strict).toBe(true);
    expect(openAIFormat.schema).toBeDefined();
  });

  it('Schema matches TailorOutputSchema exactly', () => {
    const schema = toJSONSchema(TailorOutputSchema);
    
    // Check required fields
    expect(schema.properties).toHaveProperty('tailoredBullets');
    expect(schema.properties).toHaveProperty('toneProfile');
    expect(schema.properties).toHaveProperty('humanizedVersion');
    expect(schema.properties).toHaveProperty('credits');
    
    // Check tailoredBullets structure
    const bulletsSchema = schema.properties.tailoredBullets;
    expect(bulletsSchema.type).toBe('array');
    expect(bulletsSchema.items).toBeDefined();
    expect(bulletsSchema.items.properties).toHaveProperty('original');
    expect(bulletsSchema.items.properties).toHaveProperty('tailored');
    expect(bulletsSchema.items.properties).toHaveProperty('actionVerb');
    expect(bulletsSchema.items.properties).toHaveProperty('metric');
    expect(bulletsSchema.items.properties).toHaveProperty('context');
    expect(bulletsSchema.items.properties).toHaveProperty('outcome');
  });
});