// @vega-provider universalMovies
// @vega-version 1.4
                                                      
const KEY = 'movieLinks';
const EXTRA_KEY = 'addedWebsite';
const EXTRA_DEFAULT = 'MultiMovies | https://m1.multimovies.bar/';
const DEMO = 'Big Buck Bunny (open movie) | https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
function safeUrl(value         , base         )         {
  try {
    if (typeof value !== 'string' || !value.trim()) return '';
    const u = base ? new URL(value, base) : new URL(value);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return '';
    // Refuse loopback and private-network targets by literal hostname.
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[|0\.)/i.test(u.hostname)) return '';
    return u.href;
  } catch (_) { return ''; }
}
function titleFor(link        )         {
  const u = new URL(link);
  const tail = u.pathname.split('/').filter(Boolean).pop();
  if (!tail) return u.hostname;
  try { return decodeURIComponent(tail).replace(/\.(mp4|m3u8|webm|mkv)$/i,'').replace(/[-_]/g,' '); }
  catch (_) { return tail; }
}
function fileType(url        )         {
  try {
    const p = new URL(url).pathname.toLowerCase();
    return /\.m3u8$/.test(p) ? 'm3u8' : /\.mp4$/.test(p) ? 'mp4' : '';
  } catch (_) { return ''; }
}
async function items(ctx                 )                  {
  const raw = await ctx.kvStore.get(KEY);
  const extra = await ctx.kvStore.get(EXTRA_KEY);
  const setting = (typeof raw === 'string' ? raw : DEMO) + '\n' + (typeof extra === 'string' ? extra : EXTRA_DEFAULT);
  const result         = [];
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

                                                                    

const HOST = 'https://video.blender.org';
const API = HOST + '/api/v1';
const GOOGLE = 'https://storage.googleapis.com/gtv-videos-bucket/sample/';
// These unencrypted HLS alternatives are published in THEOplayer's own public
// Android SDK examples / Dolby documentation, featuring the same open films.
const DEMO_HLS                        = {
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
const FILM_TITLES                          = [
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
function movieTitle(title         )         {
  if (typeof title!=='string' || /making.of|behind.the.scenes|trailer|teaser|showreel|breakdown|featurette|production log|soundtrack|preview|\bclip\b|\btest\b|\bexcerpt\b|\bremix\b/i.test(title)) return '';
  return FILM_TITLES.find(([,regex])=>regex.test(title))?.[0] || '';
}
function blenderUrl(value         , base=HOST)         {
  const url=safeUrl(value,base);
  if(!url) return '';
  const parsed=new URL(url);
  return parsed.protocol==='https:' && (parsed.hostname==='blender.org'||parsed.hostname.endsWith('.blender.org')) ? url : '';
}
function publicBlenderVideo(v     )          {
  return !!v && v.isLocal!==false && v.isLive!==true && v.privacy?.id===1 &&
    v.account?.name==='blender' && v.account?.host==='video.blender.org' &&
    v.channel?.displayName==='Blender Open Movies';
}
function watchId(link        )         {
  try {
    const u=new URL(link);
    if(u.origin!==HOST) return '';
    return /^\/(?:w|videos\/watch)\/([\w-]{12,64})\/?$/.exec(u.pathname)?.[1] || '';
  } catch (_) { return ''; }
}
async function json(ctx                 , path       , signal             )               {
  const r=await ctx.axios.get(API+path,{signal,timeout:5000,headers:{Accept:'application/json'},responseType:'json'});
  return typeof r.data==='string' ? JSON.parse(r.data) : r.data;
}
function asPost(v     )                   {
  const title=movieTitle(v?.name);
  if(!title || !publicBlenderVideo(v)) return;
  const id=v.uuid || v.shortUUID;
  if(typeof id!=='string'|| !/^[\w-]{12,64}$/.test(id)) return;
  return {title,link:HOST+'/w/'+id,image:blenderUrl(v.thumbnailPath || v.previewPath),tag:'Open movie'};
}
async function channelFilms(ctx                 , signal             )                  {
  try {
    const cached    =await ctx.kvStore?.get(CACHE_KEY);
    if(cached && Number(cached.expires)>Date.now() && Array.isArray(cached.posts)) {
      return cached.posts.filter((p    )=>p && movieTitle(p.title) && watchId(p.link) && (p.image==='' || blenderUrl(p.image))).slice(0,100);
    }
  } catch (_) {}
  try {
    // Resolve the official channel from an independently verified public release.
    const anchor=await json(ctx,'/videos/'+ANCHOR,signal);
    if(!publicBlenderVideo(anchor) || !/^[\w.-]+$/.test(anchor.channel.name)) return [];
    const listing=await json(ctx,'/video-channels/'+encodeURIComponent(anchor.channel.name)+'/videos?start=0&count=100&sort=-publishedAt',signal);
    const posts        =[];
    const seen=new Set        ();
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
async function openFilms(ctx                ,signal             )                  {
  const remote=await channelFilms(ctx,signal);
  const seeded        =SEEDS.map(({title,link,image})=>({title,link,image:remote.find(x=>x.title===title)?.image||image,tag:'Open movie'}));
  const names=new Set(seeded.map(x=>x.title));
  return [...seeded,...remote.filter(x=>!names.has(x.title))];
}
function seedInfo(link       )                   {
  const f=SEEDS.find(x=>x.link===link);
  if(!f) return;
  return {title:f.title, image:f.image,poster:f.image,synopsis:f.synopsis+'\n\n'+CREDITS,imdbId:'',type:'movie',webUrl:f.webUrl,linkList:[{title:'Full open movie',quality:'Auto',directLinks:[{title:f.title,link:f.link,type:'movie'}]}]};
}
function isOfficialWatch(link       )          { return !!watchId(link); }
async function verifiedVideo(link       ,ctx                ,signal             )               {
  const id=watchId(link);
  if(!id) return null;
  try {
    const v=await json(ctx,'/videos/'+id,signal);
    return publicBlenderVideo(v) && movieTitle(v.name) ? v : null;
  } catch (_) { return null; }
}
async function officialInfo(link       ,ctx                )                {
  const v=await verifiedVideo(link,ctx);
  const title=movieTitle(v?.name)||'Open movie unavailable';
  const image=blenderUrl(v?.previewPath || v?.thumbnailPath);
  const synopsis=v && typeof v.description==='string'?v.description.slice(0,2000):'The official film source did not respond.';
  return {title,image,poster:image,imdbId:'',type:'movie',webUrl:link,synopsis:synopsis+'\n\n'+CREDITS,linkList:v?[{title:'Full open movie',quality:'Auto',directLinks:[{title,link,type:'movie'}]}]:[]};
}
async function officialStreams(link       ,ctx                ,signal             ,isDownload=false)                    {
  const v=await verifiedVideo(link,ctx,signal);
  if(!v) return [];
  const hls          =[];
  const mp4          =[];
  const seen=new Set        ();
  const add=(value        ,type       ,quality       ,list         )=>{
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
async function seedStreams(link       ,ctx                ,signal             ,isDownload=false)                                {
  const seed=SEEDS.find(x=>x.link===link);
  if(!seed) return undefined;
  const matching=(await channelFilms(ctx,signal)).find(x=>x.title===seed.title);
  const official=matching?await officialStreams(matching.link,ctx,signal,isDownload):[];
  const hls        ={server:'THEOplayer open film (HLS)',link:DEMO_HLS[seed.title],type:'m3u8',quality:'Auto'};
  const direct        ={server:'Google sample (MP4)',link:seed.link,type:'mp4',quality:'Auto'};
  // An additional public copy of the same CC-BY film is available from Archive.org.
  const archive           = seed.title==='Elephants Dream'?[{server:'Internet Archive (MP4)',link:'https://archive.org/download/ElephantsDream/ed_1024_512kb.mp4',type:'mp4',quality:'Auto'}]:[];
  const fallback=isDownload?[...archive,direct,hls]:[hls,...archive,direct];
  const seen=new Set        ();
  return [...official,...fallback].filter(x=>{
    if(!x.link||seen.has(x.link)) return false;
    seen.add(x.link);return true;
  });
}

                                                                    

const WIKI='https://commons.wikimedia.org';
const WIKI_API=WIKI+'/w/api.php';
const IN_CACHE='indianClassicFilmsV14';
const IN_CREDITS='Archival film hosted by Wikimedia Commons. The linked file page identifies the film as public domain in India. Rights may differ in other countries; use only where permitted. See the file page for film credits and license details.';
                                                                                                                          
const INDIAN_FILMS               = [
  {title:'Devdas',year:1935,language:'Hindi',file:'Devdas (1935).webm',credit:'Pramathesh Barua',description:'A classic romantic tragedy based on Sarat Chandra Chattopadhyay’s novel.'},
  {title:'Amrit Manthan',year:1934,language:'Hindi',file:'Amrit Manthan (1934).webm',credit:'V. Shantaram',description:'An early sound-era historical drama.'},
  {title:'Bahen',year:1941,language:'Hindi',file:'Bahen (1941) 1080p.webm',credit:'Mehboob Khan',description:'A vintage family drama.'},
  {title:'Taqdeer',year:1943,language:'Hindi',file:'Taqdeer (1943) 1080p.webm',credit:'Mehboob Khan',description:'A classic Hindi social drama.'},
  {title:'Chand',year:1944,language:'Hindi',file:'Chand (1944).webm',credit:'D. D. Kashyap',description:'A Prabhat Film Company social drama.'},
  {title:'Kismet',year:1943,language:'Hindi',file:'Kismet (1943).webm',credit:'Gyan Mukherjee',description:'A landmark Hindi crime and romance drama starring Ashok Kumar.'},
  {title:'Damad',year:1951,language:'Hindi',file:'Damad (1951).webm',credit:'Brij Rani',description:'A classic Hindi film featuring Bhagwan and Krishna Kumari.'},
  {title:'Chintamani',year:1937,language:'Tamil',file:'Chintamani (1937).webm',credit:'Y. V. Rao',description:'A devotional classic from early Tamil cinema.'},
  {title:'Thiruneelakantar',year:1939,language:'Tamil',file:'Thiruneelakantar (1939).webm',credit:'Raja Sandow',description:'A classic Tamil devotional drama.'},
  {title:'Uthama Puthiran',year:1940,language:'Tamil',file:'Uthama Puthiran (1940).webm',credit:'T. R. Sundaram',description:'An early Tamil historical adventure.'},
  {title:'Parasakthi',year:1952,language:'Tamil',file:'Parasakthi (1952, Krishnan-Panju).webm',credit:'Krishnan–Panju',description:'A celebrated Tamil social drama.'},
  {title:'Manthiri Kumari',year:1950,language:'Tamil',file:'Manthiri Kumari.webm',credit:'Ellis R. Dungan and T. R. Sundaram',description:'A Tamil historical adventure starring M. G. Ramachandran.'},
  {title:'Mala Pilla',year:1938,language:'Telugu',file:'Malapilla (1938).webm',credit:'Gudavalli Ramabrahmam',description:'A Telugu social drama about prejudice and caste discrimination.'},
  {title:'Bhoo Kailas',year:1940,language:'Telugu',file:'Bhoo Kailas (1940).webm',credit:'Sundar Rao Nadkarni',description:'An early Telugu mythological film.'},
  {title:'Kanyasulkam',year:1955,language:'Telugu',file:'Kanyasulkam (1955).webm',credit:'P. Pullaiah',description:'A Telugu social comedy-drama based on Gurajada Apparao’s play.'},
  {title:'Jayasimha',year:1955,language:'Telugu',file:'Jayasimha (1955).webm',credit:'D. Yoganand',description:'A Telugu period adventure starring N. T. Rama Rao.'}
];
                                                                
                                      

function wikiFilmLink(f           )        {
  return WIKI+'/wiki/File:'+encodeURIComponent(f.file.replace(/ /g,'_'));
}
function indianFilm(link       )                      {
  try{
    const u=new URL(link);
    if(u.origin!==WIKI) return;
    const match=/^\/wiki\/File:(.+)$/.exec(decodeURIComponent(u.pathname));
    if(!match) return;
    const name=match[1].replace(/_/g,' ');
    return INDIAN_FILMS.find(f=>f.file===name);
  }catch(_){return;}
}
function wikiUrl(value        ,image=false)        {
  const url=safeUrl(value,WIKI);
  if(!url) return '';
  const u=new URL(url);
  if(u.protocol!=='https:') return '';
  const host=u.hostname;
  return (host==='upload.wikimedia.org'||(image&&host==='thumb.wikimedia.org'))?url:'';
}
function wikiStreamType(url       )        {
  try{
    const p=new URL(url).pathname.toLowerCase();
    return /\.webm$/.test(p)?'webm':/\.mp4$/.test(p)?'mp4':/\.m3u8$/.test(p)?'m3u8':'';
  }catch(_){return '';}
}
function wikiQuality(height        )        {
  const h=Number(height);
  return Number.isInteger(h)&&h>0&&h<=4320?String(h):'Auto';
}
function wikiMedia(info    )           {
  const streams         =[];
  const used=new Set        ();
  const add=(value        ,height        ,original=false)=>{
    const link=wikiUrl(value);
    const type=wikiStreamType(link);
    if(!type||used.has(link)) return;
    used.add(link);
    const quality=wikiQuality(height);
    streams.push({server:'Wikimedia '+(original?'Original':(quality==='Auto'?'Auto':quality+'p'))+' '+type.toUpperCase(),link,type,quality});
  };
  const tracks=Array.isArray(info?.derivatives)?info.derivatives:[];
  for(const d of tracks){
    if(!d||/^audio\//i.test(String(d.type||d.mime||''))||Number(d.height)===0) continue;
    add(d.src||d.url,d.height);
  }
  // Prefer modest progressive resolutions (mobile data friendly), then other
  // progressive options, then advertised adaptive HLS.
  const rank=(s       )=>s.type==='m3u8'?10000:Math.abs((Number(s.quality)||1080)-480);
  streams.sort((a,b)=>rank(a)-rank(b));
  add(info?.url,info?.height,true);
  return {image:wikiUrl(info?.thumburl,true),streams};
}
async function wikiFilms(ctx                ,signal             )                  {
  try{
    const cached    =await ctx.kvStore?.get(IN_CACHE);
    if(cached&&Number(cached.expires)>Date.now()&&cached.media&&typeof cached.media==='object') return cached.media;
  }catch(_){}
  try{
    const titles=INDIAN_FILMS.map(f=>'File:'+f.file).join('|');
    const req=WIKI_API+'?action=query&format=json&formatversion=2&prop=videoinfo&viprop=url%7Csize%7Cmime%7Cderivatives&viurlwidth=330&vilimit=1&titles='+encodeURIComponent(titles);
    const response=await ctx.axios.get(req,{signal,timeout:10000,responseType:'json',headers:{Accept:'application/json','Api-User-Agent':'UniversalMovies/1.4 (https://github.com/shivamgond78356-create/vega-providers)'}});
    const payload=typeof response.data==='string'?JSON.parse(response.data):response.data;
    const raw=payload?.query?.pages;
    const pages=Array.isArray(raw)?raw:raw&&typeof raw==='object'?Object.values(raw):[];
    const media        ={};
    for(const p of pages){
      if(typeof p?.title!=='string') continue;
      const file=p.title.replace(/^File:/,'').replace(/_/g,' ');
      if(!INDIAN_FILMS.some(f=>f.file===file))continue;
      if(p.missing===true||p.missing===''||p.invalid===true||p.invalid===''){
        media[file]={image:'',streams:[],missing:true};
      }else if(p.videoinfo?.[0]){
        media[file]=wikiMedia(p.videoinfo[0]);
      }
    }
    if(Object.keys(media).length){
      try{await ctx.kvStore?.set(IN_CACHE,{expires:Date.now()+30*60*1000,media});}catch(_){}
    }
    return media;
  }catch(_){return {};}
}
function wikiTitle(f           )        {return f.title+' ('+f.year+')';}
function wikiFallback(f           )       {
  const link=WIKI+'/wiki/Special:Redirect/file/'+encodeURIComponent(f.file.replace(/ /g,'_'));
  return {server:'Wikimedia Original WebM',link,type:'webm',quality:'Auto'};
}
async function indianPosts(ctx                ,signal             ,filter='indian')                {
  const media=await wikiFilms(ctx,signal);
  return INDIAN_FILMS.filter(f=>(filter==='hindi'?f.language==='Hindi':filter==='south'?f.language!=='Hindi':true)&&!media[f.file]?.missing)
    .map(f=>({title:wikiTitle(f),link:wikiFilmLink(f),image:media[f.file]?.image||'',tag:f.language,cornerTag:String(f.year)}));
}
async function indianInfo(f           ,ctx                )              {
  const media=(await wikiFilms(ctx))[f.file];
  const image=media?.image||'';
  const title=wikiTitle(f);
  const link=wikiFilmLink(f);
  return {title,image,poster:image,synopsis:f.description+'\n\nOriginal language: '+f.language+' | Film credits: '+f.credit+'\n\n'+IN_CREDITS,imdbId:'',type:'movie',webUrl:link,tags:[f.language,'Classic','Public domain (India)'],linkList:media?.missing?[]:[{title:'Full archival film',quality:'Auto',directLinks:[{title,link,type:'movie'}]}]};
}
async function indianStreams(f           ,ctx                ,signal             ,isDownload=false)                  {
  const media=(await wikiFilms(ctx,signal))[f.file];
  if(media?.missing) return [];
  const streams=(media?.streams||[]).filter(s=>!!wikiUrl(s.link)&&wikiStreamType(s.link)===s.type&&(!isDownload||s.type!=='m3u8'));
  // The ordinary Wikimedia file redirect remains usable if metadata API is
  // unavailable. No alternate host or access-control bypass is attempted.
  return [...streams,wikiFallback(f)];
}

                                                        



const getStream = async ({link,signal,providerContext,isDownload}                                                                                          )                    => {
  const classic=indianFilm(link);
  if(classic) return indianStreams(classic,providerContext,signal,isDownload);
  if(isOfficialWatch(link)) return officialStreams(link,providerContext,signal,isDownload);
  const starter=await seedStreams(link,providerContext,signal,isDownload);
  if(starter) return starter;
  const url=safeUrl(link);
  if (!url) return [];
  const out          =[];
  const seen=new Set();
  function add(value         ,base         ,declared='') {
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

exports.getStream=getStream;
