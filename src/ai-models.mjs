// Argon selections retain the same permission when moved to Google's successor.
export function canonicalModel(provider, model) {
 return provider === 'gemini' && model === 'gemini-4-argon' ? 'gemini-4-carbon' : model;
}
export function permittedModels(provider, models) {
 return Array.isArray(models) ? [...new Set(models.map(model => canonicalModel(provider, model)))] : [];
}
export function aiRequestTimeout(provider, model) {
 return provider !== 'openai' && (!model || canonicalModel('gemini', model) === 'gemini-4-carbon') ? 135000 : 55000;
}
