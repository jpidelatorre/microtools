import { describe, it, expect } from 'vitest';
import {
  toCamelCase,
  toPascalCase,
  toSnakeCase,
  toConstantCase,
  toKebabCase,
  toTitleCase,
  toSentenceCase,
  toDotCase,
  toSlug,
  transformCase,
} from './case-transformer';

describe('CaseTransformer', () => {
  const samples = [
    'hello world',
    'HelloWorld',
    'hello_world',
    'hello-world',
    'HELLO_WORLD',
    'hello.world',
  ];

  it('should transform to camelCase', () => {
    samples.forEach((s) => {
      expect(toCamelCase(s)).toBe('helloWorld');
    });
    expect(toCamelCase('JSONParser')).toBe('jsonParser');
  });

  it('should transform to PascalCase', () => {
    samples.forEach((s) => {
      expect(toPascalCase(s)).toBe('HelloWorld');
    });
  });

  it('should transform to snake_case', () => {
    samples.forEach((s) => {
      expect(toSnakeCase(s)).toBe('hello_world');
    });
  });

  it('should transform to CONSTANT_CASE', () => {
    samples.forEach((s) => {
      expect(toConstantCase(s)).toBe('HELLO_WORLD');
    });
  });

  it('should transform to kebab-case', () => {
    samples.forEach((s) => {
      expect(toKebabCase(s)).toBe('hello-world');
    });
  });

  it('should transform to Title Case', () => {
    expect(toTitleCase('hello world')).toBe('Hello World');
    expect(toTitleCase('hello_world_example')).toBe('Hello World Example');
  });

  it('should transform to Sentence case', () => {
    expect(toSentenceCase('hello WORLD. how ARE you?')).toBe('Hello world. How are you?');
  });

  it('should transform to dot.case', () => {
    samples.forEach((s) => {
      expect(toDotCase(s)).toBe('hello.world');
    });
  });

  it('should dispatch via transformCase helper', () => {
    expect(transformCase('hello world', 'camel')).toBe('helloWorld');
    expect(transformCase('hello world', 'snake')).toBe('hello_world');
    expect(transformCase('hello world', 'constant')).toBe('HELLO_WORLD');
    expect(transformCase('hello world', 'kebab')).toBe('hello-world');
    expect(transformCase('hello world', 'pascal')).toBe('HelloWorld');
  });

  it('should handle empty input gracefully', () => {
    expect(toCamelCase('')).toBe('');
    expect(toSnakeCase('')).toBe('');
    expect(toKebabCase('')).toBe('');
  });

  it('should slugify strings to URL-safe ASCII with diacritic stripping', () => {
    expect(toSlug('Crème Brûlée & Café!')).toBe('creme-brulee-cafe');
    expect(toSlug('  Hello___World  2026  ')).toBe('hello-world-2026');
    expect(toSlug('')).toBe('');
  });

  it('should transform multi-line input line-by-line', () => {
    expect(transformCase('hello_world\nfoo_bar', 'camel')).toBe('helloWorld\nfooBar');
    expect(transformCase('Café One\nCafé Two', 'slug')).toBe('cafe-one\ncafe-two');
  });
});
