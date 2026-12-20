import type { Post, ProviderContext } from "../types";
import { items } from "./common";
export const getPosts = async ({page=1,providerContext}: {page?: number;providerContext: ProviderContext}): Promise<Post[]> => {
  const data=await items(providerContext);
  const offset=(Math.max(1,Number(page)||1)-1)*40;
  return data.slice(offset,offset+40);
};
export const getSearchPosts = async ({searchQuery='',page=1,providerContext}: {searchQuery?: string;page?: number;providerContext: ProviderContext}): Promise<Post[]> => {
  const q=String(searchQuery).trim().toLowerCase();
  const data=(await items(providerContext)).filter(x=>x.title.toLowerCase().includes(q)||x.link.toLowerCase().includes(q));
  const offset=(Math.max(1,Number(page)||1)-1)*40;
  return data.slice(offset,offset+40);
};
