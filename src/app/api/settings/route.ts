import { NextResponse } from 'next/server';
import { z } from 'zod';
import { readSettings, toPublicSettings, writeSettings } from '@/lib/store';
import type { PromptSegmentKey } from '@/lib/types';

const PromptOverrideSchema = z.object({
  enabled: z.boolean(),
  content: z.string().max(12000),
});

const UpdateSettingsSchema = z.object({
  provider: z.enum(['demo', 'openai', 'anthropic', 'gemini', 'custom']).optional(),
  model: z.string().min(1).max(120).optional(),
  apiKey: z.string().max(400).optional(),
  clearApiKey: z.boolean().optional(),
  customBaseUrl: z.string().max(400).optional(),
  theme: z.enum(['dark', 'paper']).optional(),
  autoExtractGraph: z.boolean().optional(),
  prompts: z
    .record(
      z.enum(['base', 'prober', 'planner', 'teacher', 'practice', 'side_helper', 'extractor']),
      PromptOverrideSchema
    )
    .optional(),
});

export async function GET() {
  const settings = readSettings();
  return NextResponse.json({ settings: toPublicSettings(settings) });
}

export async function PUT(req: Request) {
  try {
    const patch = UpdateSettingsSchema.parse(await req.json());
    const current = readSettings();

    const nextPrompts = { ...current.prompts };
    if (patch.prompts) {
      for (const [key, value] of Object.entries(patch.prompts)) {
        if (value) {
          nextPrompts[key as PromptSegmentKey] = value;
        }
      }
    }

    const updated = writeSettings({
      ...current,
      provider: patch.provider ?? current.provider,
      model: patch.model ?? current.model,
      customBaseUrl: patch.customBaseUrl ?? current.customBaseUrl,
      theme: patch.theme ?? current.theme,
      autoExtractGraph: patch.autoExtractGraph ?? current.autoExtractGraph,
      apiKey: patch.clearApiKey
        ? ''
        : patch.apiKey !== undefined && patch.apiKey.trim().length > 0
          ? patch.apiKey.trim()
          : current.apiKey,
      prompts: nextPrompts,
    });

    return NextResponse.json({ settings: toPublicSettings(updated) });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid settings payload';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
