import type { Post, ProviderContext, Info, Stream } from "../types";
import { safeUrl, fileType } from "./common";

const HOST = 'https://video.blender.org';
const API = HOST + '/api/v1';
const GOOGLE = 'https://storage.googleapis.com/gtv-videos-bucket/sample/';
// These unencrypted HLS alternatives are published in THEOplayer's own public
// Android SDK examples / Dolby documentation, featuring the same open films.
const DEMO_HLS: Record<string,string> = {
  'Big Buck Bunny':'https://cdn.theoplayer.com/video/big_buck_bunny/big_buck_bunny_metadata.m3u8',
  'Elephants Dream':'https://cdn.theoplayer.com/video/elephants-dream/playlist.m3u8',
  'Sintel':'https://cdn.theoplayer.com/video/sintel/nosubs.m3u8',
  'Tears of Steel':'https://cdn.theoplayer.com/video/tears_of_steel/index.m3u8'
};
const CREDITS = 'Open film by Blender Foundation / Blender Studio. Film and image: Creative Commons attribution; original work, unmodified. See the linked official project for the specific license and credits.';
const ANCHOR = 'pkDDcE7HiLU3UTGmRV1nJG'; // Official WING IT! video; used to discover its channel.
const CACHE_KEY = 'openFilmsChannelCacheV12';
const SEEDS = [
  { title:'Big Buck Bunny', file:'BigBuckBunny', project:'big-buck-bunny', synopsis:'A gentle rabbit confronts a trio of troublesome woodland creatures.' },
  { title:'Elephants Dream', file:'ElephantsDream', project:'elephants-dream', synopsis:'Two characters explore a strange mechanical world.' },
  { title:'Sintel', file:'Sintel', project:'sintel', synopsis:'A young traveler searches for her missing dragon companion.' },
  { title:'Tears of Steel', file:'TearsOfSteel', project:'tears-of-steel', synopsis:'In a science-fiction future, a team attempts to avert a disaster.' }
].map(x=>({ title:x.title,link:GOOGLE+x.file+'.mp4',image:GOOGLE+'images/'+x.file+'.jpg',webUrl:'https://studio.blender.org/projects/'+x.project+'/',synopsis:x.synopsis }));

// Keep the built-in channel limited to actual released open films (not tutorials,
// trailers, production diaries, or arbitrary videos from federated servers).
const FILM_TITLES: Array<[string, RegExp]> = [
  ['Big Buck Bunny', /^big buck bunny\b/i],
  ['Elephants Dream', /^elephants? dream\b/i],
  ['Sintel', /^sintel\b/i],
  ['Tears of Steel', /^tears of steel\b/i],
  ['Wing It!', /^wing it\b/i],
  ['Charge', /^charge\b/i],
  ['Sprite Fright', /^sprite fright\b/i],
  ['Coffee Run', /^coffee run\b/i],
  ['Spring', /^spring\b/i],
  ['Hero', /^hero\b/i],
  ['The Daily Dweebs', /^(the )?daily dweebs\b/i],
  ['Agent 327: Operation Barbershop', /^agent 327\b/i],
  ['Caminandes 3: Llamigos', /^["“]?(caminandes\s*3|caminandes[: ]+llamigos)\b/i],
  ['Caminandes 2: Gran Dillama', /^["“]?(caminandes\s*2|caminandes[: ]+gran dillama)\b/i],
  ['Caminandes: Llama Drama', /^["“]?(caminandes\s*1|caminandes[: ]+llama drama)\b/i],
  ['Glass Half', /^glass half\b/i],
  ['Cosmos Laundromat', /^cosmos laundromat\b/i],
  ['Singularity', /^singularity\b/i]
];
function movieTitle(title: unknown): string {
  if (typeof title!=='string' || /making.of|behind.the.scenes|trailer|teaser|showreel|breakdown|featurette|production log|soundtrack|preview|\bclip\b|\btest\b|\bexcerpt\b|\bremix\b/i.test(title)) return '';
  return FILM_TITLES.find(([,regex])=>regex.test(title))?.[0] || '';
}
function blenderUrl(value: unknown, base=HOST): string {
  const url=safeUrl(value,base);
  if(!url) return '';
  const parsed=new URL(url);
  return parsed.protocol==='https:' && (parsed.hostname==='blender.org'||parsed.hostname.endsWith('.blender.org')) ? url : '';
}
function publicBlenderVideo(v: any): boolean {
  return !!v && v.isLocal!==false && v.isLive!==true && v.privacy?.id===1 &&
    v.account?.name==='blender' && v.account?.host==='video.blender.org' &&
    v.channel?.displayName==='Blender Open Movies';
}
function watchId(link: string): string {
  try {
    const u=new URL(link);
    if(u.origin!==HOST) return '';
    return /^\/(?:w|videos\/watch)\/([\w-]{12,64})\/?$/.exec(u.pathname)?.[1] || '';
  } catch (_) { return ''; }
}
async function json(ctx: ProviderContext, path:string, signal?:AbortSignal): Promise<any> {
  const r=await ctx.axios.get(API+path,{signal,timeout:5000,headers:{Accept:'application/json'},responseType:'json'});
  return typeof r.data==='string' ? JSON.parse(r.data) : r.data;
}
function asPost(v: any): Post | undefined {
  const title=movieTitle(v?.name);
  if(!title || !publicBlenderVideo(v)) return;
  const id=v.uuid || v.shortUUID;
  if(typeof id!=='string'|| !/^[\w-]{12,64}$/.test(id)) return;
  return {title,link:HOST+'/w/'+id,image:blenderUrl(v.thumbnailPath || v.previewPath),tag:'Open movie'};
}
async function channelFilms(ctx: ProviderContext, signal?:AbortSignal): Promise<Post[]> {
  try {
    const cached:any=await ctx.kvStore?.get(CACHE_KEY);
    if(cached && Number(cached.expires)>Date.now() && Array.isArray(cached.posts)) {
      return cached.posts.filter((p:any)=>p && movieTitle(p.title) && watchId(p.link) && (p.image==='' || blenderUrl(p.image))).slice(0,100);
    }
  } catch (_) {}
  try {
    // Resolve the official channel from an independently verified public release.
    const anchor=await json(ctx,'/videos/'+ANCHOR,signal);
    if(!publicBlenderVideo(anchor) || !/^[\w.-]+$/.test(anchor.channel.name)) return [];
    const listing=await json(ctx,'/video-channels/'+encodeURIComponent(anchor.channel.name)+'/videos?start=0&count=100&sort=-publishedAt',signal);
    const posts: Post[]=[];
    const seen=new Set<string>();
    for(const v of Array.isArray(listing?.data)?listing.data:[]) {
      const p=asPost(v);
      if(!p || seen.has(p.title)) continue;
      seen.add(p.title);
      posts.push(p);
    }
    if(posts.length) {
      try { await ctx.kvStore?.set(CACHE_KEY,{expires:Date.now()+30*60*1000,posts}); } catch (_) {}
    }
    return posts;
  } catch (_) { return []; }
}
export async function openFilms(ctx:ProviderContext,signal?:AbortSignal): Promise<Post[]> {
  const remote=await channelFilms(ctx,signal);
  const seeded: Post[]=SEEDS.map(({title,link,image})=>({title,link,image:remote.find(x=>x.title===title)?.image||image,tag:'Open movie'}));
  const names=new Set(seeded.map(x=>x.title));
  return [...seeded,...remote.filter(x=>!names.has(x.title))];
}
export function seedInfo(link:string): Info | undefined {
  const f=SEEDS.find(x=>x.link===link);
  if(!f) return;
  return {title:f.title, image:f.image,poster:f.image,synopsis:f.synopsis+'\n\n'+CREDITS,imdbId:'',type:'movie',webUrl:f.webUrl,linkList:[{title:'Full open movie',quality:'Auto',directLinks:[{title:f.title,link:f.link,type:'movie'}]}]};
}
export function isOfficialWatch(link:string): boolean { return !!watchId(link); }
async function verifiedVideo(link:string,ctx:ProviderContext,signal?:AbortSignal): Promise<any> {
  const id=watchId(link);
  if(!id) return null;
  try {
    const v=await json(ctx,'/videos/'+id,signal);
    return publicBlenderVideo(v) && movieTitle(v.name) ? v : null;
  } catch (_) { return null; }
}
export async function officialInfo(link:string,ctx:ProviderContext): Promise<Info> {
  const v=await verifiedVideo(link,ctx);
  const title=movieTitle(v?.name)||'Open movie unavailable';
  const image=blenderUrl(v?.previewPath || v?.thumbnailPath);
  const synopsis=v && typeof v.description==='string'?v.description.slice(0,2000):'The official film source did not respond.';
  return {title,image,poster:image,imdbId:'',type:'movie',webUrl:link,synopsis:synopsis+'\n\n'+CREDITS,linkList:v?[{title:'Full open movie',quality:'Auto',directLinks:[{title,link,type:'movie'}]}]:[]};
}
export async function officialStreams(link:string,ctx:ProviderContext,signal?:AbortSignal,isDownload=false): Promise<Stream[]> {
  const v=await verifiedVideo(link,ctx,signal);
  if(!v) return [];
  const hls: Stream[]=[];
  const mp4: Stream[]=[];
  const seen=new Set<string>();
  const add=(value:unknown,type:string,quality:string,list:Stream[])=>{
    const url=blenderUrl(value);
    if(!url||fileType(url)!==type||seen.has(url)) return;
    seen.add(url);
    list.push({server:'Blender Studio '+(type==='m3u8'?'HLS':'MP4 '+quality),link:url,type,quality});
  };
  for(const p of Array.isArray(v.streamingPlaylists)?v.streamingPlaylists:[]) add(p.playlistUrl,'m3u8','Auto',hls);
  // Only whole progressive MP4 files. Do not expose HLS fragmented segments.
  for(const f of Array.isArray(v.files)?v.files:[]) add(f.fileUrl,'mp4',String(f.resolution?.id || 'Auto'),mp4);
  mp4.sort((a,b)=>(Number(b.quality)||0)-(Number(a.quality)||0));
  return isDownload?[...mp4,...hls]:[...hls,...mp4];
}

// Keep existing catalogue and saved URLs stable, but resolve the corresponding
// publisher-hosted stream before trying older demo links.
export async function seedStreams(link:string,ctx:ProviderContext,signal?:AbortSignal,isDownload=false): Promise<Stream[] | undefined> {
  const seed=SEEDS.find(x=>x.link===link);
  if(!seed) return undefined;
  const matching=(await channelFilms(ctx,signal)).find(x=>x.title===seed.title);
  const official=matching?await officialStreams(matching.link,ctx,signal,isDownload):[];
  const hls: Stream={server:'THEOplayer open film (HLS)',link:DEMO_HLS[seed.title],type:'m3u8',quality:'Auto'};
  const direct: Stream={server:'Google sample (MP4)',link:seed.link,type:'mp4',quality:'Auto'};
  // An additional public copy of the same CC-BY film is available from Archive.org.
  const archive: Stream[] = seed.title==='Elephants Dream'?[{server:'Internet Archive (MP4)',link:'https://archive.org/download/ElephantsDream/ed_1024_512kb.mp4',type:'mp4',quality:'Auto'}]:[];
  const fallback=isDownload?[...archive,direct,hls]:[hls,...archive,direct];
  const seen=new Set<string>();
  return [...official,...fallback].filter(x=>{
    if(!x.link||seen.has(x.link)) return false;
    seen.add(x.link);return true;
  });
}
