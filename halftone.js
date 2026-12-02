const defaults = {width:70,height:35,margin:.5,min:.15,max:.30,gap:.15,gamma:1,cutoff:5,grid:'hex',invert:false};
function sliderStops(min, max, step, focus) {
  const fine = Math.round((focus-min)/step);
  const last = Math.round((max-min)/step);
  const coarse = Math.max(1,Math.round((fine+1)/3));
  const stops = [];
  for (let tick = 0; tick <= fine; tick++) stops.push(tick);
  for (let index = 1; index <= coarse; index++) {
    const tick = fine + Math.round((last-fine) * (index/coarse)**2);
    if (tick > stops[stops.length-1]) stops.push(tick);
  }
  return stops.map(tick => Number((min + tick*step).toFixed(2)));
}
const matrix = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const scale = 1000000;
const mm = value => String(value / scale);
function raster(pixels, sw, sh, settings) {
  const {min,max,gap,gamma,cutoff,grid,invert} = settings;
  const width = Math.round(settings.width * scale);
  const height = Math.round(settings.height * scale);
  const margin = Math.ceil(settings.margin * scale);
  const minD = Math.ceil(min * scale);
  const maxD = Math.round(max * scale);
  if (maxD < minD) throw new Error('Maximum diameter must be at least the minimum diameter.');
  const pitch = 2 * Math.ceil((maxD + Math.ceil(gap * scale)) / 2);
  const rowStep = grid === 'hex' ? Math.ceil(Math.sqrt(.75) * pitch) : pitch;
  const start = margin + Math.ceil(maxD / 2);
  if (start * 2 > Math.min(width,height)) throw new Error('Reduce the margin or increase the board size.');
  if (Math.ceil(width / pitch) * Math.ceil(height / rowStep) > 400000) {
    throw new Error('Too many dot positions. Reduce the board size or increase the maximum diameter or dot gap.');
  }
  const fit = Math.min((width-2*margin)/sw,(height-2*margin)/sh);
  const imageWidth = sw * fit;
  const imageHeight = sh * fit;
  const left = (width-imageWidth)/2;
  const top = (height-imageHeight)/2;
  const xStart = Math.ceil(left + maxD/2);
  const yStart = Math.ceil(top + maxD/2);
  const xEnd = width - xStart;
  const yEnd = height - yStart;
  if (xStart > xEnd || yStart > yEnd) throw new Error('A dot at the maximum diameter will not fit in the image area.');
  const dots = [];
  const radiusRatio = minD / maxD;
  const minArea = radiusRatio * radiusRatio;
  const threshold = cutoff / 100;
  const stride = pixels.length / (sw * sh);
  for (let row = 0, y = yStart; y <= yEnd; row++, y += rowStep) {
    const shift = grid === 'hex' && row % 2 ? Math.floor(pitch / 2) : 0;
    for (let col = 0, x = xStart + shift; x <= xEnd; col++, x += pitch) {
      let luminance = 0;
      for (const dy of [-1,1]) {
        const sy = Math.floor((y - top + dy * rowStep / 4) / fit);
        for (const dx of [-1,1]) {
          const sx = Math.floor((x - left + dx * pitch / 4) / fit);
          const index = (Math.max(0,Math.min(sh-1,sy)) * sw + Math.max(0,Math.min(sw-1,sx))) * stride;
          const alpha = stride === 4 ? pixels[index+3] / 255 : 1;
          const gray = (.2126*pixels[index] + .7152*pixels[index+1] + .0722*pixels[index+2]) / 255;
          luminance += (invert ? gray : 1-gray) * alpha / 4;
        }
      }
      const tone = Math.pow(Math.max(0,(luminance-threshold)/(1-threshold)), gamma);
      if (tone === 0) continue;
      if (tone < minArea && tone / minArea <= (matrix[(row%4)*4+col%4]+.5)/16) continue;
      const diameter = Math.max(minD, Math.min(maxD, Math.round(maxD * Math.sqrt(tone))));
      if (diameter > 0) dots.push([x,y,diameter]);
    }
  }
  return {width,height,dots,pitch};
}
function svg({width,height,dots}) {
  const circles = dots.map(([x,y,d]) => '  <circle cx="'+mm(x)+'" cy="'+mm(y)+'" r="'+mm(d/2)+'"/>');
  return ['<svg xmlns="http://www.w3.org/2000/svg" width="'+mm(width)+'mm" height="'+mm(height)+'mm" viewBox="0 0 '+mm(width)+' '+mm(height)+'" fill="#000">', ...circles, '</svg>',''].join('\n');
}
