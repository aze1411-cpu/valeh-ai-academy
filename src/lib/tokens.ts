// Rough, provider-independent estimate (≈4 chars per token). Real quota is NOT available and is never shown.
export const estimateTokens = (chars: number) => Math.ceil(chars / 4);
export const formatTokens = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
