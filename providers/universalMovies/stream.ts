import type { Stream, ProviderContext } from "../types";
import { safeUrl, fileType } from "./common";
import { isOfficialWatch, officialStreams, seedStreams } from "./openFilms";
import { indianFilm, indianStreams } from "./indianFilms";
export const getStream = async ({link,signal,providerContext,isDownload}: {link: string;signal?: AbortSignal;providerContext: ProviderContext;isDownload?:boolean}): Promise<Stream[]> => {
  const classic=indianFilm(link);
  if(classic) return indianStreams(classic,providerContext,signal,isDownload);
  if(isOfficialWatch(link)) return officialStreams(link,providerContext,signal,isDownload);
  const starter=await seedStreams(link,providerContext,signal,isDownload);
  if(starter) return starter;
  const url=safeUrl(link);
  if (!url) return [];
  const out: Stream[]=[];
  const seen=new Set();
  function add(value: unknown,base?: string,declared='') {
    const target=safeUrl(value,base);
    if(!target || seen.has(target)) return;
    const type=fileType(target) || (/^(application\/(?:vnd\.apple\.mpegurl|x-mpegurl))$/i.test(declared)?'m3u8':/^video\/mp4$/i.test(declared)?'mp4':'');
    if (!type) return;
    seen.add(target);
    out.push({server:'Direct '+(out.length+1),link:target,type,quality:'Auto'});
  }
  if (fileType(url)) {add(url);return out;}
  // Only attempt a single ordinary publicly accessible HTML video page.
  // No script execution, credential forwarding, login, DRM or access-control bypass.
  try {
    const res=await providerContext.axios.get(url,{signal,timeout:12000,headers:{...providerContext.commonHeaders,Accept:'text/html, application/xhtml+xml'},responseType:'text'});
    const ct=String(res.headers?.['content-type'] || '');
    if(ct && !/html/i.test(ct)) return [];
    if(typeof res.data!=='string' || res.data.length>2_000_000) return [];
    const $=providerContext.cheerio.load(res.data);
    $('video[src],video source[src]').each((_,el)=>{
      const node=$(el);
      add(node.attr('src'),url,node.attr('type')||'');
    });
    $('meta[property="og:video"],meta[property="og:video:url"],meta[property="og:video:secure_url"]').each((_,el)=>add($(el).attr('content'),url));
    $('a[href]').each((_,el)=>add($(el).attr('href'),url));
  } catch (_) { return []; }
  return out.slice(0,30);
};
