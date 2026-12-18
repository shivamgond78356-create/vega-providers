import { Info, ProviderContext } from "../types";

export const getMeta = async function ({
  link,
  providerContext,
}: {
  link: string;
  providerContext: ProviderContext;
}): Promise<Info> {
  const { axios, cheerio, commonHeaders } = providerContext;

  const url = new URL(link, "https://m1.multimovies.bar").href;

  const response = await axios.get(url, {
    headers: commonHeaders,
  });

  const $ = cheerio.load(response.data);

  const title =
    $('meta[property="og:title"]').attr("content") ||
    $("h1").first().text().trim() ||
    $("title").text().trim();

  const image =
    $('meta[property="og:image"]').attr("content") ||
    $('meta[name="twitter:image"]').attr("content") ||
    "";

  const synopsis =
    $('meta[property="og:description"]').attr("content") ||
    $('meta[name="description"]').attr("content") ||
    "";

  const imdbId =
    $('a[href*="imdb.com/title/"]')
      .attr("href")
      ?.match(/tt\d+/)?.[0] || "";

  const type = /series|tv-show/i.test($("body").text())
    ? "series"
    : "movie";

  return {
    title: title.trim(),
    image,
    synopsis: synopsis.trim(),
    imdbId,
    type,
    linkList: [],
    webUrl: url,
  };
};
