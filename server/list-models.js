require('dotenv').config();

async function main() {
  const response = await fetch('https://api.aicredits.in/api/models', {
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Catalog is unavailable.');
  const { data } = await response.json();
  const { models } = require('./ai/provider.ts');
  const ids = new Set(Object.values(models()));
  const selected = data.filter((model) => ids.has(model.id) && model.is_active && model.supported_apis.includes('chat_completions'));
  console.table(selected.map((model) => ({
    id: model.id,
    inputUsdPerMillion: model.input_cost_per_token * 1e6,
    outputUsdPerMillion: model.output_cost_per_token * 1e6,
  })));
  if (selected.length !== ids.size) process.exitCode = 1;
}

main().catch(() => {
  console.error('Could not verify the configured AICredits model IDs.');
  process.exitCode = 1;
});
