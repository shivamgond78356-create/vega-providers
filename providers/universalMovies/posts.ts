import type { Post, ProviderContext } from "../types";
import { items } from "./common";
import { openFilms } from "./openFilms";
import { indianPosts } from "./indianFilms";
function pageOf(data: Post[],page:number):Post[] {
  const offset=(Math.max(1,Number(page)||1)-1)*40;
  return data.slice(offset,offset+40);
}
export const getPosts = async ({filter='all',page=1,signal,providerContext}: {filter?:string;page?:number;signal?:AbortSignal;providerContext:ProviderContext}): Promise<Post[]> => {
  if(filter==='open') return pageOf(await openFilms(providerContext,signal),page);
  if(filter==='hindi'||filter==='south') return pageOf(await indianPosts(providerContext,signal,filter),page);
  return pageOf(await items(providerContext),page);
};
export const getSearchPosts = async ({searchQuery='',page=1,signal,providerContext}: {searchQuery?:string;page?:number;signal?:AbortSignal;providerContext:ProviderContext}): Promise<Post[]> => {
  const q=String(searchQuery).trim().toLowerCase();
  const lists=await Promise.all([openFilms(providerContext,signal),indianPosts(providerContext,signal),items(providerContext)]);
  const data=lists.flat();
  const seen=new Set<string>();
  return pageOf(data.filter(x=>{
    if(seen.has(x.link)||!(x.title.toLowerCase().includes(q)||x.link.toLowerCase().includes(q)||(x.tag||'').toLowerCase().includes(q))) return false;
    seen.add(x.link);return true;
  }),page);
};
