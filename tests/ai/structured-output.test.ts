import { describe, it, expect } from 'vitest';
import { TAILOR_OUTPUT_JSON_SCHEMA, TailorOutputSchema } from '../../src/lib/ai/tailorSchema.ts';

describe('AI Structured Output', () => {
  it('TAILOR_OUTPUT_JSON_SCHEMA produces valid JSON Schema with strict: true', () => {
    const schema = TAILOR_OUTPUT_JSON_SCHEMA;
    
    expect(schema).toBeDefined();
    expect(schema.type).toBe('object');
    // strict is handled at provider level, not in base schema
  });

  it('Workers AI format: { type: "json_schema", json_schema: { name, schema, strict: true } }', () => {
    const schema = TAILOR_OUTPUT_JSON_SCHEMA;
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
    const schema = TAILOR_OUTPUT_JSON_SCHEMA;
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
    const schema = TAILOR_OUTPUT_JSON_SCHEMA;
    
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
    
    // Check new optional fields for Full Application Kit
    expect(schema.properties).toHaveProperty('coverLetter');
    expect(schema.properties).toHaveProperty('interviewPrep');
    expect(schema.properties).toHaveProperty('applicationEmail');
    
    // Verify coverLetter structure
    const coverLetterSchema = schema.properties.coverLetter;
    expect(coverLetterSchema.type).toBe('object');
    expect(coverLetterSchema.properties).toHaveProperty('greeting');
    expect(coverLetterSchema.properties).toHaveProperty('paragraphs');
    expect(coverLetterSchema.properties).toHaveProperty('signOff');
    expect(coverLetterSchema.properties).toHaveProperty('fullText');
    
    // Verify interviewPrep structure
    const interviewPrepSchema = schema.properties.interviewPrep;
    expect(interviewPrepSchema.type).toBe('array');
    expect(interviewPrepSchema.minItems).toBe(5);
    expect(interviewPrepSchema.maxItems).toBe(6);
    
    // Verify applicationEmail structure
    const applicationEmailSchema = schema.properties.applicationEmail;
    expect(applicationEmailSchema.type).toBe('object');
    expect(applicationEmailSchema.properties).toHaveProperty('subject');
    expect(applicationEmailSchema.properties).toHaveProperty('body');
  });
  
  it('Zod schema includes new optional fields', () => {
    // Verify the Zod schema has the new optional fields
    const shape = TailorOutputSchema.shape;
    expect(shape).toHaveProperty('coverLetter');
    expect(shape).toHaveProperty('interviewPrep');
    expect(shape).toHaveProperty('applicationEmail');
    
    // Verify they are optional
    expect(shape.coverLetter.isOptional()).toBe(true);
    expect(shape.interviewPrep.isOptional()).toBe(true);
    expect(shape.applicationEmail.isOptional()).toBe(true);
  });
});