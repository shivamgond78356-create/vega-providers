// @vega-provider universalMovies
// @vega-version 1.1
const KEY = 'movieLinks';
const EXTRA_KEY = 'addedWebsite';
const EXTRA_DEFAULT = 'MultiMovies | https://m1.multimovies.bar/';
const DEMO = 'Big Buck Bunny (open movie) | https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
function safeUrl(value, base) {
  try {
    if (typeof value !== 'string' || !value.trim()) return '';
    const u = base ? new URL(value, base) : new URL(value);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return '';
    // Refuse loopback and private-network targets by literal hostname.
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[|0\.)/i.test(u.hostname)) return '';
    return u.href;
  } catch (_) { return ''; }
}
function titleFor(link) {
  const u = new URL(link);
  const tail = u.pathname.split('/').filter(Boolean).pop();
  if (!tail) return u.hostname;
  try { return decodeURIComponent(tail).replace(/\.(mp4|m3u8|webm|mkv)$/i,'').replace(/[-_]/g,' '); }
  catch (_) { return tail; }
}
function fileType(url) {
  try {
    const p = new URL(url).pathname.toLowerCase();
    return /\.m3u8$/.test(p) ? 'm3u8' : /\.mp4$/.test(p) ? 'mp4' : '';
  } catch (_) { return ''; }
}
async function items(ctx) {
  const raw = await ctx.kvStore.get(KEY);
  const extra = await ctx.kvStore.get(EXTRA_KEY);
  const setting = (typeof raw === 'string' ? raw : DEMO) + '\n' + (typeof extra === 'string' ? extra : EXTRA_DEFAULT);
  const result = [];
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

exports.getMeta = async ({link,providerContext}) => {
  const entry=(await items(providerContext)).find(x=>x.link===link);
  const url=safeUrl(link);
  const title=entry?.title || (url?titleFor(url):'Invalid link');
  return {title,image:'',imdbId:'',webUrl:url||undefined,synopsis:'Saved link. Playback requires an accessible direct MP4/HLS stream or a supported plain HTML video page. '+(url||''),type:'movie',linkList:url?[{title:'Play',quality:'Auto',directLinks:[{title,link:url,type:'movie'}]}]:[]};
};
