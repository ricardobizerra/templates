#!/usr/bin/env bun
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, resolveConfig } from './prompts';
import { composeProject } from './compose';
import { installLockedSkills, writeAgentDocs } from './agents-config';
import { TEMPLATE_ROOT_SENTINEL, cleanupTemplateScaffolding, configureGitHooks } from './cleanup';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TEMPLATE_ROOT = path.resolve(__dirname, '..');

async function main(): Promise<void> {
  const parsed = parseArgs(process.argv);
  if (parsed.command !== 'init') {
    throw new Error(`Unknown command "${parsed.command}". Usage: templates init [target-dir] [flags]`);
  }

  const cwd = process.cwd();
  const isInPlace =
    !parsed.targetDir &&
    path.resolve(cwd) === TEMPLATE_ROOT &&
    existsSync(path.join(TEMPLATE_ROOT, TEMPLATE_ROOT_SENTINEL));

  const targetDir = isInPlace ? TEMPLATE_ROOT : path.resolve(cwd, parsed.targetDir ?? 'my-app');
  const cfg = await resolveConfig(parsed, { targetDir, inPlace: isInPlace });

  composeProject(TEMPLATE_ROOT, cfg);
  writeAgentDocs(cfg);
  installLockedSkills(cfg);
  if (cfg.inPlace) {
    cleanupTemplateScaffolding(TEMPLATE_ROOT);
  }
  configureGitHooks(cfg.targetDir);

  console.log(`Initialized "${cfg.name}" (${cfg.slug}) at ${cfg.targetDir}`);
  console.log(`  composition=${cfg.composition} web=${cfg.web ?? 'none'} api=${cfg.api ?? 'none'} visibility=${cfg.visibility}`);
}

main().catch((err) => {
  console.error(`[templates] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
