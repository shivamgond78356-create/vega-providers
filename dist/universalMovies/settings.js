// @vega-provider universalMovies
// @vega-version 1.0
exports.getSettingsSchema = async () => [{
  key:'movieLinks',
  type:'text',
  label:'My movie / website links',
  description:'Add one permitted video or webpage URL per line, or separate entries with semicolon + space. Optional format: Name | URL.',
  placeholder:'Movie name | https://example.com/movie.mp4',
  defaultValue:'Big Buck Bunny (open movie) | https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
}];
