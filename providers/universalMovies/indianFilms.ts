import type { Post, Info, Stream, ProviderContext } from "../types";
import { safeUrl } from "./common";

const WIKI='https://commons.wikimedia.org';
const WIKI_API=WIKI+'/w/api.php';
const IN_CACHE='indianClassicFilmsV14';
const IN_CREDITS='Archival film hosted by Wikimedia Commons. The linked file page identifies the film as public domain in India. Rights may differ in other countries; use only where permitted. See the file page for film credits and license details.';
type IndianFilm={title:string;year:number;language:'Hindi'|'Tamil'|'Telugu';file:string;credit:string;description:string};
const INDIAN_FILMS: IndianFilm[] = [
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
type WikiMedia={image:string;streams:Stream[];missing?:boolean};
type WikiMap=Record<string,WikiMedia>;

function wikiFilmLink(f:IndianFilm):string {
  return WIKI+'/wiki/File:'+encodeURIComponent(f.file.replace(/ /g,'_'));
}
export function indianFilm(link:string):IndianFilm|undefined {
  try{
    const u=new URL(link);
    if(u.origin!==WIKI) return;
    const match=/^\/wiki\/File:(.+)$/.exec(decodeURIComponent(u.pathname));
    if(!match) return;
    const name=match[1].replace(/_/g,' ');
    return INDIAN_FILMS.find(f=>f.file===name);
  }catch(_){return;}
}
function wikiUrl(value:unknown,image=false):string {
  const url=safeUrl(value,WIKI);
  if(!url) return '';
  const u=new URL(url);
  if(u.protocol!=='https:') return '';
  const host=u.hostname;
  return (host==='upload.wikimedia.org'||(image&&host==='thumb.wikimedia.org'))?url:'';
}
function wikiStreamType(url:string):string {
  try{
    const p=new URL(url).pathname.toLowerCase();
    return /\.webm$/.test(p)?'webm':/\.mp4$/.test(p)?'mp4':/\.m3u8$/.test(p)?'m3u8':'';
  }catch(_){return '';}
}
function wikiQuality(height:unknown):string {
  const h=Number(height);
  return Number.isInteger(h)&&h>0&&h<=4320?String(h):'Auto';
}
function wikiMedia(info:any):WikiMedia {
  const streams:Stream[]=[];
  const used=new Set<string>();
  const add=(value:unknown,height:unknown,original=false)=>{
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
  const rank=(s:Stream)=>s.type==='m3u8'?10000:Math.abs((Number(s.quality)||1080)-480);
  streams.sort((a,b)=>rank(a)-rank(b));
  add(info?.url,info?.height,true);
  return {image:wikiUrl(info?.thumburl,true),streams};
}
async function wikiFilms(ctx:ProviderContext,signal?:AbortSignal):Promise<WikiMap> {
  try{
    const cached:any=await ctx.kvStore?.get(IN_CACHE);
    if(cached&&Number(cached.expires)>Date.now()&&cached.media&&typeof cached.media==='object') return cached.media;
  }catch(_){}
  try{
    const titles=INDIAN_FILMS.map(f=>'File:'+f.file).join('|');
    const req=WIKI_API+'?action=query&format=json&formatversion=2&prop=videoinfo&viprop=url%7Csize%7Cmime%7Cderivatives&viurlwidth=330&vilimit=1&titles='+encodeURIComponent(titles);
    const response=await ctx.axios.get(req,{signal,timeout:10000,responseType:'json',headers:{Accept:'application/json','Api-User-Agent':'UniversalMovies/1.4 (https://github.com/shivamgond78356-create/vega-providers)'}});
    const payload=typeof response.data==='string'?JSON.parse(response.data):response.data;
    const raw=payload?.query?.pages;
    const pages=Array.isArray(raw)?raw:raw&&typeof raw==='object'?Object.values(raw):[];
    const media:WikiMap={};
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
function wikiTitle(f:IndianFilm):string {return f.title+' ('+f.year+')';}
function wikiFallback(f:IndianFilm):Stream{
  const link=WIKI+'/wiki/Special:Redirect/file/'+encodeURIComponent(f.file.replace(/ /g,'_'));
  return {server:'Wikimedia Original WebM',link,type:'webm',quality:'Auto'};
}
export async function indianPosts(ctx:ProviderContext,signal?:AbortSignal,filter='indian'):Promise<Post[]>{
  const media=await wikiFilms(ctx,signal);
  return INDIAN_FILMS.filter(f=>(filter==='hindi'?f.language==='Hindi':filter==='south'?f.language!=='Hindi':true)&&!media[f.file]?.missing)
    .map(f=>({title:wikiTitle(f),link:wikiFilmLink(f),image:media[f.file]?.image||'',tag:f.language,cornerTag:String(f.year)}));
}
export async function indianInfo(f:IndianFilm,ctx:ProviderContext):Promise<Info>{
  const media=(await wikiFilms(ctx))[f.file];
  const image=media?.image||'';
  const title=wikiTitle(f);
  const link=wikiFilmLink(f);
  return {title,image,poster:image,synopsis:f.description+'\n\nOriginal language: '+f.language+' | Film credits: '+f.credit+'\n\n'+IN_CREDITS,imdbId:'',type:'movie',webUrl:link,tags:[f.language,'Classic','Public domain (India)'],linkList:media?.missing?[]:[{title:'Full archival film',quality:'Auto',directLinks:[{title,link,type:'movie'}]}]};
}
export async function indianStreams(f:IndianFilm,ctx:ProviderContext,signal?:AbortSignal,isDownload=false):Promise<Stream[]>{
  const media=(await wikiFilms(ctx,signal))[f.file];
  if(media?.missing) return [];
  const streams=(media?.streams||[]).filter(s=>!!wikiUrl(s.link)&&wikiStreamType(s.link)===s.type&&(!isDownload||s.type!=='m3u8'));
  // The ordinary Wikimedia file redirect remains usable if metadata API is
  // unavailable. No alternate host or access-control bypass is attempted.
  return [...streams,wikiFallback(f)];
}
