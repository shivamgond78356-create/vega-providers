import type { Info, ProviderContext } from "../types";
import { items, safeUrl, titleFor } from "./common";
import { seedInfo, isOfficialWatch, officialInfo } from "./openFilms";
import { indianFilm, indianInfo } from "./indianFilms";
export const getMeta = async ({link,providerContext}: {link: string;providerContext: ProviderContext}): Promise<Info> => {
  const classic=indianFilm(link);
  if(classic) return indianInfo(classic,providerContext);
  const seed=seedInfo(link);
  if(seed) return seed;
  if(isOfficialWatch(link)) return officialInfo(link,providerContext);
  const entry=(await items(providerContext)).find(x=>x.link===link);
  const url=safeUrl(link);
  const title=entry?.title || (url?titleFor(url):'Invalid link');
  return {title,image:'',imdbId:'',webUrl:url||undefined,synopsis:'Saved link. Playback requires an accessible direct MP4/HLS stream or a supported plain HTML video page. '+(url||''),type:'movie',linkList:url?[{title:'Play',quality:'Auto',directLinks:[{title,link:url,type:'movie'}]}]:[]};
};
