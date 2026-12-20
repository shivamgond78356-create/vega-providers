import type { Post, ProviderContext } from "../types";
const KEY = 'movieLinks';
const EXTRA_KEY = 'addedWebsite';
const EXTRA_DEFAULT = 'MultiMovies | https://m1.multimovies.bar/';
const DEMO = 'Big Buck Bunny (open movie) | https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
export function safeUrl(value: unknown, base?: string): string {
  try {
    if (typeof value !== 'string' || !value.trim()) return '';
    const u = base ? new URL(value, base) : new URL(value);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return '';
    // Refuse loopback and private-network targets by literal hostname.
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[|0\.)/i.test(u.hostname)) return '';
    return u.href;
  } catch (_) { return ''; }
}
export function titleFor(link: string): string {
  const u = new URL(link);
  const tail = u.pathname.split('/').filter(Boolean).pop();
  if (!tail) return u.hostname;
  try { return decodeURIComponent(tail).replace(/\.(mp4|m3u8|webm|mkv)$/i,'').replace(/[-_]/g,' '); }
  catch (_) { return tail; }
}
export function fileType(url: string): string {
  try {
    const p = new URL(url).pathname.toLowerCase();
    return /\.m3u8$/.test(p) ? 'm3u8' : /\.mp4$/.test(p) ? 'mp4' : '';
  } catch (_) { return ''; }
}
export async function items(ctx: ProviderContext): Promise<Post[]> {
  const raw = await ctx.kvStore.get(KEY);
  const extra = await ctx.kvStore.get(EXTRA_KEY);
  const setting = (typeof raw === 'string' ? raw : DEMO) + '\n' + (typeof extra === 'string' ? extra : EXTRA_DEFAULT);
  const result: Post[] = [];
  const seen = new Set();
  // Split new lines; semicolon followed by whitespace can also delimit entries.
  const entries = setting.split(/\r?\n|;\s+(?=[^;\n]+(?:\|\s*)?https?:\/\/)/i);
  for(const entry of entries) {
    const line=entry.trim();
    if (!line) continue;
    const pipe=line.indexOf('|');
    const label=pipe>=0 ? line.slice(0,pipe).trim() : '';
    const link=safeUrl(pipe>=0 ? line.slice(pipe+1).trim() : line);
    if (!link || seen.has(link)) continue;
    seen.add(link);
    result.push({title: label || titleFor(link),link,image:''});
    if(result.length>=500) break;
  }
  return result;
}
