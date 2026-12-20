const assert=require('node:assert/strict');
const {test}=require('node:test');
const dir='../dist/universalMovies/';
const posts=require(dir+'posts.js'),meta=require(dir+'meta.js'),stream=require(dir+'stream.js'),settings=require(dir+'settings.js');
const providerContext={kvStore:{get:async(key)=> key==='addedWebsite'?'':'My film | https://example.com/a.mp4; Second | https://example.org/live.m3u8\nhttps://example.net/watch\nhttps://example.com/a.mp4\nhttp://localhost/test\njavascript:alert(1)'}};
test('settings, list, filter, deduplication and unsafe literal URLs',async()=>{
 assert.equal((await settings.getSettingsSchema())[0].key,'movieLinks');
 const result=await posts.getPosts({providerContext,page:1});
 assert.equal(result.length,3);
 assert.equal(result[0].title,'My film');
 assert.equal((await posts.getSearchPosts({providerContext,searchQuery:'second'})).length,1);
 assert.equal((await posts.getPosts({providerContext,page:2})).length,0);
 const detail=await meta.getMeta({providerContext,link:result[0].link});
 assert.equal(detail.linkList[0].directLinks[0].link,result[0].link);
});
test('direct MP4 and HLS playback descriptors, malformed and inaccessible links',async()=>{
 for (const [link,type] of [['https://example.com/movie.mp4?x=1','mp4'],['https://example.org/live.m3u8','m3u8']]) {
  assert.equal((await stream.getStream({link,providerContext}))[0].type,type);
 }
 assert.deepEqual(await stream.getStream({link:'javascript:alert(1)',providerContext}),[]);
 assert.deepEqual(await stream.getStream({link:'https://example.com/page',providerContext:{axios:{get:async()=>{throw Error('blocked')}}}}),[]);
});
test('plain video page uses only accessible directly linked media',async()=>{
 const node={attrs:{src:'/film.mp4'}};
 const htmlContext={axios:{get:async()=>({headers:{'content-type':'text/html'},data:'<video src="/film.mp4">'})},cheerio:{load:()=>Object.assign(el=>typeof el==='string'?{each:fn=>{if(el.startsWith('video'))fn(0,node)}}:{attr:key=>el.attrs[key]}, {})}};
 const res=await stream.getStream({link:'https://example.com/watch',providerContext:htmlContext});
 assert.equal(res[0].link,'https://example.com/film.mp4');
});

test('new website is visible for existing and new users, and can be removed',async()=>{
 const ctx={kvStore:{get:async(key)=>key==='movieLinks'?'My film | https://example.com/a.mp4':undefined}};
 const data=await posts.getPosts({providerContext:ctx});
 assert.equal(data.length,2);assert.equal(data[1].title,'MultiMovies');assert.equal(data[1].link,'https://m1.multimovies.bar/');
 const cleared={kvStore:{get:async(key)=>key==='addedWebsite'?'':undefined}};
 assert.equal((await posts.getPosts({providerContext:cleared})).length,1);
 const fields=await settings.getSettingsSchema();assert.equal(fields[1].key,'addedWebsite');
});

const catalog=require(dir+'catalog.js');
const host='https://video.blender.org';
const openVideo=(name,uuid,extra={})=>({
  name,uuid,isLocal:true,isLive:false,privacy:{id:1},
  channel:{name:'blender_open_movies',displayName:'Blender Open Movies'},
  account:{name:'blender',host:'video.blender.org'},
  thumbnailPath:'/lazy-static/thumbnails/'+uuid+'.jpg',
  previewPath:'/lazy-static/previews/'+uuid+'.jpg',
  description:'Open film',
  streamingPlaylists:[{playlistUrl:host+'/object-storage/hls/'+uuid+'-master.m3u8',files:[{fileUrl:host+'/fragmented.mp4'}]}],
  files:[{fileUrl:host+'/object-storage/video/'+uuid+'.mp4',resolution:{id:720}}],
  ...extra
});
const wing=openVideo('WING IT! - Blender Open Movie','11111111-1111-4111-8111-111111111111');
const spring=openVideo('Spring - Blender Open Movie','22222222-2222-4222-8222-222222222222');
function mockContext() {
  const store=new Map([['movieLinks','My film | https://example.com/a.mp4'],['addedWebsite','Saved page | https://example.com/watch']]);
  const calls=[];
  return {
    calls,
    kvStore:{get:async key=>store.get(key),set:async(key,value)=>store.set(key,value)},
    axios:{get:async url=>{
      calls.push(url);
      if(url.endsWith('/videos/pkDDcE7HiLU3UTGmRV1nJG')) return {data:wing};
      if(url.includes('/video-channels/')&&url.includes('/videos?')) return {data:{data:[
        wing,spring,
        openVideo('Making of Spring','33333333-3333-4333-8333-333333333333'),
        openVideo('Spring Trailer','44444444-4444-4444-8444-444444444444'),
        openVideo('Spring','55555555-5555-4555-8555-555555555555',{account:{name:'other',host:'video.blender.org'}}),
        openVideo('Charge','66666666-6666-4666-8666-666666666666',{privacy:{id:2}}),
      ]}};
      if(url.endsWith(wing.uuid)) return {data:wing};
      if(url.endsWith(spring.uuid)) return {data:spring};
      throw Error('unavailable');
    }}
  };
}
test('open catalogue merges real starter films and only official released movies; saved links remain separate',async()=>{
  const ctx=mockContext();
  assert.equal(catalog.catalog[0].filter,'open');
  const data=await posts.getPosts({filter:'open',providerContext:ctx});
  assert.equal(data.length,6);
  assert.equal(data[0].title,'Big Buck Bunny');
  assert.ok(data.every(x=>x.image.startsWith('https://')));
  assert.ok(data.some(x=>x.title==='Wing It!'));
  assert.ok(!data.some(x=>x.title==='Charge'));
  const saved=await posts.getPosts({filter:'all',providerContext:ctx});
  assert.deepEqual(saved.map(x=>x.title),['My film','Saved page']);
  assert.equal((await posts.getSearchPosts({searchQuery:'spring',providerContext:ctx}))[0].title,'Spring');
  assert.equal(ctx.calls.filter(x=>x.startsWith(host)).length,2,'cache avoids repeated Blender network listing');
});
test('official movie metadata and proper HLS / progressive MP4 streams',async()=>{
  const ctx=mockContext();
  const link=host+'/w/'+wing.uuid;
  const detail=await meta.getMeta({link,providerContext:ctx});
  assert.equal(detail.title,'Wing It!');
  assert.ok(detail.image.includes('/previews/'));
  assert.equal(detail.linkList[0].directLinks[0].link,link);
  const res=await stream.getStream({link,providerContext:ctx});
  assert.equal(res.length,2);
  assert.equal(res[0].type,'m3u8');
  assert.equal(res[1].quality,'720');
  assert.ok(!res.some(x=>x.link.includes('fragmented')));
  assert.equal((await stream.getStream({link,providerContext:ctx,isDownload:true}))[0].type,'mp4');
});
test('offline starter catalogue, direct test stream, and graceful API failure',async()=>{
  const ctx={kvStore:{get:async()=>undefined},axios:{get:async()=>{throw Error('offline')}}};
  const data=await posts.getPosts({filter:'open',providerContext:ctx});
  assert.equal(data.length,4);
  for(const p of data){
    const detail=await meta.getMeta({link:p.link,providerContext:ctx});
    assert.equal(detail.title,p.title);
    assert.equal(detail.poster,p.image);
    assert.match(detail.synopsis,/Blender Foundation/);
    const streams=await stream.getStream({link:p.link,providerContext:ctx});
    assert.equal(streams[0].type,'m3u8');
    assert.ok(streams.some(x=>x.type==='mp4'));
  }
  assert.deepEqual(await stream.getStream({link:host+'/w/'+wing.uuid,providerContext:ctx}),[]);
});
test('reject private, unrelated and off-domain playback from purported official API',async()=>{
  const link=host+'/w/'+wing.uuid;
  let v={...wing,privacy:{id:3}};
  const ctx={axios:{get:async()=>({data:v})}};
  assert.deepEqual(await stream.getStream({link,providerContext:ctx}),[]);
  v={...wing,streamingPlaylists:[{playlistUrl:'https://example.org/bad.m3u8'}],files:[{fileUrl:'https://example.org/bad.mp4'}]};
  assert.deepEqual(await stream.getStream({link,providerContext:ctx}),[]);
});

test('Elephants Dream uses official publisher streams first and alternate hosts when a legacy Google URL fails',async()=>{
  const ctx=mockContext();
  const elephant=openVideo('Elephants Dream','77777777-7777-4777-8777-777777777777');
  const oldGet=ctx.axios.get;
  ctx.axios.get=async url=>{
    if(url.includes('/video-channels/')) {
      const response=await oldGet(url);
      response.data.data.push(elephant);
      return response;
    }
    if(url.endsWith(elephant.uuid)) return {data:elephant};
    return oldGet(url);
  };
  const google='https://storage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4';
  const results=await stream.getStream({link:google,providerContext:ctx});
  assert.equal(results.length,5);
  assert.ok(results[0].link.startsWith(host));
  assert.ok(results[1].link.startsWith(host));
  assert.equal(results[2].link,'https://cdn.theoplayer.com/video/elephants-dream/playlist.m3u8');
  assert.ok(results[3].link.startsWith('https://archive.org/'));
  assert.equal(results[4].link,google);
  const offline={kvStore:{get:async()=>undefined},axios:{get:async()=>{throw Error('offline')}}};
  const fallback=await stream.getStream({link:google,providerContext:offline});
  assert.equal(fallback.length,3);
  assert.equal(fallback[0].link,results[2].link);
  const download=await stream.getStream({link:google,providerContext:offline,isDownload:true});
  assert.equal(download[0].type,'mp4');
});


const wiki='https://commons.wikimedia.org';
const upload='https://upload.wikimedia.org';
const wikiLink=f=>wiki+'/wiki/File:'+encodeURIComponent(f.replace(/ /g,'_'));
const sampleFile='Devdas (1935).webm';
const sampleInfo={
  title:'File:'+sampleFile,
  videoinfo:[{url:upload+'/wikipedia/commons/example/Devdas.webm',height:240,thumburl:upload+'/wikipedia/commons/thumb/Devdas.jpg',derivatives:[
    {src:upload+'/transcoded/Devdas.720p.webm',type:'video/webm',height:720},
    {src:upload+'/transcoded/Devdas.480p.webm',type:'video/webm',height:480},
    {src:upload+'/transcoded/Devdas.360p.webm',type:'video/webm',height:360},
    {src:upload+'/transcoded/Devdas.m3u8',type:'application/vnd.apple.mpegurl',height:720},
    {src:upload+'/transcoded/audio.mp4',type:'audio/mp4',height:0},
    {src:'https://example.com/untrusted.webm',type:'video/webm',height:480}
  ]}]
};
function wikiContext(){
  const cache=new Map(),calls=[];
  return {calls,kvStore:{get:async k=>cache.get(k),set:async(k,v)=>cache.set(k,v)},axios:{get:async url=>{
    calls.push(url);
    if(url.startsWith(wiki+'/w/api.php?')) return {data:{query:{pages:[sampleInfo]}}};
    throw Error('offline');
  }}};
}
test('Indian classic catalogue has 7 Hindi and 9 South titles with working search and original languages',async()=>{
  const ctx=wikiContext();
  const hindi=await posts.getPosts({filter:'hindi',providerContext:ctx});
  const south=await posts.getPosts({filter:'south',providerContext:ctx});
  assert.equal(hindi.length,7);
  assert.equal(south.length,9);
  assert.ok(hindi.every(x=>x.tag==='Hindi'));
  assert.ok(south.every(x=>['Tamil','Telugu'].includes(x.tag)));
  assert.equal(hindi[0].title,'Devdas (1935)');
  assert.equal(hindi[0].image,sampleInfo.videoinfo[0].thumburl);
  assert.equal((await posts.getSearchPosts({searchQuery:'telugu',providerContext:ctx})).filter(x=>x.tag==='Telugu').length,4);
  assert.equal((await posts.getSearchPosts({searchQuery:'devdas',providerContext:ctx}))[0].link,wikiLink(sampleFile));
  assert.equal(ctx.calls.filter(x=>x.startsWith(wiki)).length,1,'one cached Wikimedia batch request');
});
test('Indian movie metadata provides file credits and region info; actual API WebM/HLS links and fallback',async()=>{
  const ctx=wikiContext();
  const link=wikiLink(sampleFile);
  const m=await meta.getMeta({link,providerContext:ctx});
  assert.equal(m.title,'Devdas (1935)');
  assert.equal(m.poster,sampleInfo.videoinfo[0].thumburl);
  assert.match(m.synopsis,/public domain in India/);
  assert.equal(m.webUrl,link);
  assert.equal(m.linkList[0].directLinks[0].link,link);
  const res=await stream.getStream({link,providerContext:ctx});
  assert.equal(res.length,6);
  assert.equal(res[0].quality,'480');
  assert.equal(res[0].type,'webm');
  assert.ok(res.some(x=>x.type==='m3u8'));
  assert.ok(!res.some(x=>x.link.includes('example.com')||x.link.includes('audio.mp4')));
  assert.ok(res.at(-1).link.startsWith(wiki+'/wiki/Special:Redirect/file/'));
  assert.ok((await stream.getStream({link,providerContext:ctx,isDownload:true})).every(s=>s.type!=='m3u8'));
});
test('Wikimedia outage retains curated catalogue and uses the official file redirect; removed files not offered',async()=>{
  const offline={kvStore:{get:async()=>undefined},axios:{get:async()=>{throw Error('offline')}}};
  const a=await posts.getPosts({filter:'hindi',providerContext:offline});
  assert.equal(a.length,7);
  const fallback=await stream.getStream({link:a[0].link,providerContext:offline});
  assert.equal(fallback.length,1);
  assert.equal(fallback[0].type,'webm');
  assert.ok(fallback[0].link.startsWith(wiki+'/wiki/Special:Redirect/file/'));
  const removed={kvStore:{get:async()=>undefined},axios:{get:async()=>({data:{query:{pages:[{title:'File:'+sampleFile,missing:true}]}}})}};
  assert.equal((await posts.getPosts({filter:'hindi',providerContext:removed})).length,6);
  assert.deepEqual(await stream.getStream({link:wikiLink(sampleFile),providerContext:removed}),[]);
});
