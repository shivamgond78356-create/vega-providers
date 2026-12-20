// @vega-provider universalMovies
// @vega-version 1.2

                                              
const getSettingsSchema = async ()                           => [{
  key:'movieLinks',
  type:'text',
  label:'My movie / website links',
  description:'Add one permitted video or webpage URL per line, or separate entries with semicolon + space. Optional format: Name | URL.',
  placeholder:'Movie name | https://example.com/movie.mp4',
  defaultValue:'Big Buck Bunny (open movie) | https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
}, {
  key:'addedWebsite',
  type:'text',
  label:'Added website',
  description:'A saved website link. Clear this field to remove it, or replace it with another URL. Direct playback only where supported.',
  defaultValue:'MultiMovies | https://m1.multimovies.bar/'
}];

exports.getSettingsSchema=getSettingsSchema;
