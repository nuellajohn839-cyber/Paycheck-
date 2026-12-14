import { createClient, SupabaseClient } from '@supabase/supabase-js';
import schemaSql from '../../supabase/schema.sql?raw';

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSupabaseKeyToken(token: string): boolean {
  // Matches Supabase publishable keys (sb_publishable_...) or legacy JWT anon keys (eyJ...)
  return (
    token.startsWith('sb_publishable_') ||
    (token.startsWith('eyJ') && token.split('.').length === 3)
  );
}

function extractCandidates(rawValues: Array<string | undefined>): {
  url: string;
  key: string;
} {
  const tokens: string[] = [];

  for (const raw of rawValues) {
    if (!raw) continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;

    // Split on whitespace in case multiple KEY=VALUE pairs were pasted into one Secret
    for (const part of trimmed.split(/\s+/)) {
      const eqIdx = part.indexOf('=');
      if (eqIdx > 0 && part.slice(0, eqIdx).includes('SUPABASE')) {
        tokens.push(part.slice(eqIdx + 1).replace(/^["']|["']$/g, '').trim());
      } else {
        tokens.push(part.replace(/^["']|["']$/g, '').trim());
      }
    }
  }

  let resolvedUrl = '';
  let resolvedKey = '';

  for (const token of tokens) {
    if (!resolvedUrl && isValidHttpUrl(token) && !token.includes('YOUR_SUPABASE')) {
      resolvedUrl = token.replace(/\/+$/, '');
    } else if (!resolvedKey && isSupabaseKeyToken(token)) {
      resolvedKey = token;
    }
  }

  // Fallback for non-standard test anon keys if no sb_publishable_/JWT matched (never accept sb_secret_ client-side)
  if (!resolvedKey) {
    for (const token of tokens) {
      if (
        !isValidHttpUrl(token) &&
        !token.startsWith('sb_secret_') &&
        token.length > 20 &&
        !token.includes('=')
      ) {
        resolvedKey = token;
        break;
      }
    }
  }

  return { url: resolvedUrl, key: resolvedKey };
}

const { url: supabaseUrl, key: supabaseAnonKey } = extractCandidates([
  import.meta.env.VITE_SUPABASE_URL as string | undefined,
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined,
  import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined,
  import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY as string | undefined,
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string | undefined,
]);

export const isSupabaseConfigured =
  isValidHttpUrl(supabaseUrl) &&
  supabaseAnonKey.length > 20 &&
  !supabaseUrl.includes('YOUR_SUPABASE');

export const configuredSupabaseUrl = isSupabaseConfigured ? supabaseUrl : '';
export const supabaseSchemaSql = schemaSql;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;
