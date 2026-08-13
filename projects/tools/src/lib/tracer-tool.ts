import { MicrotoolDefinition } from '@microtools/plugin-sdk';

export interface TracerInput {
  input: string;
}

export interface TracerOutput {
  uppercase: string;
  length: number;
}

export const tracerTool: MicrotoolDefinition<TracerInput, TracerOutput> = {
  id: 'tracer-text-tool',
  name: 'Tracer Text Tool',
  category: 'text',
  description: 'A tracer tool verifying end-to-end microtool registration and execution',
  icon: 'bolt',
  tags: ['tracer', 'text', 'demo'],
  inputs: [
    {
      id: 'input',
      label: 'Input Text',
      type: 'text',
      defaultValue: 'Hello Microtools',
      placeholder: 'Type text here...',
    },
  ],
  outputs: [
    {
      id: 'uppercase',
      label: 'Uppercase Text',
      type: 'text',
    },
    {
      id: 'length',
      label: 'Character Count',
      type: 'number',
    },
  ],
  execute: (inputs: TracerInput): TracerOutput => {
    const raw = inputs.input ?? '';
    return {
      uppercase: raw.toUpperCase(),
      length: raw.length,
    };
  },
};
