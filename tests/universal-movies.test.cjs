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
