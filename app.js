const $ = id => document.getElementById(id);
let source, result, timer, loadVersion = 0;
const masks = {
  green:'#12643c', red:'#a32331', yellow:'#c49213', blue:'#194b9e',
  white:'#f2f1e9', black:'#222629', purple:'#613580'
};
const numberFields = ['width','height','margin','min','max','gap','gamma','cutoff'];
function draw() {
  const mask = $('mask').value;
  const clearance = $('copper').value === '2' ? '0.20' : ['white','black'].includes(mask) ? '0.13' : '0.10';
  $('maskSpec').textContent = 'JLCPCB · minimum solder mask dam (pad spacing) '+clearance+' mm. Silkscreen: '+(mask === 'white' ? 'black' : 'white')+'. Preview colors are approximate.';
  if (!result) return;
  const canvas = $('preview');
  const ratio = result.height / result.width;
  const viewport = $('viewport');
  const displayWidth = Math.max(1, Math.min(viewport.clientWidth - 12, (viewport.clientHeight - 12) / ratio));
  canvas.style.width = displayWidth + 'px';
  canvas.width = Math.ceil(displayWidth * devicePixelRatio);
  canvas.height = Math.max(1,Math.round(canvas.width * ratio));
  paint(canvas,mask);
}
function paint(canvas,mask) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = masks[mask];
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(canvas.width/result.width,0,0,canvas.height/result.height,0,0);
  ctx.fillStyle = mask === 'white' ? '#171a1c' : '#fff';
  ctx.beginPath();
  for (const [x,y,d] of result.dots) {
    ctx.moveTo(x+d/2,y);
    ctx.arc(x,y,d/2,0,2*Math.PI);
  }
  ctx.fill();
}
function update() {
  if (!source) return;
  try {
    const settings = {grid:$('grid').value,invert:$('invert').checked};
    for (const key of numberFields) {
      const field = $(sliderOptions[key] ? key+'Value' : key);
      if (field.value === '' || !Number.isFinite(field.valueAsNumber) || field.validity.rangeUnderflow || field.validity.rangeOverflow) {
        throw new Error('Check the field “'+(field.getAttribute('aria-label') || field.parentElement.firstChild.textContent.trim())+'”.');
      }
      settings[key] = field.valueAsNumber;
    }
    result = raster(source.data,source.width,source.height,settings);
    $('status').textContent = result.dots.length ? '' : 'These settings produce no dots to export.';
    setExportDisabled(!result.dots.length);
    const fmt = number => number.toLocaleString('en-US',{maximumFractionDigits:3});
    $('stats').textContent = fmt(result.width/scale)+' × '+fmt(result.height/scale)+' mm · '+fmt(result.dots.length)+' dots · pitch '+fmt(result.pitch/scale)+' mm';
    draw();
  } catch (error) {
    result = null;
    setExportDisabled(true);
    $('stats').textContent = '';
    $('status').textContent = error.message;
    $('preview').width = $('preview').height = 1;
  }
}
function load(url, revoke = false) {
  const version = ++loadVersion;
  const img = new Image();
  img.onload = () => {
    if (revoke) URL.revokeObjectURL(url);
    if (version !== loadVersion) return;
    const canvas = document.createElement('canvas');
    const ratio = Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight));
    canvas.width = Math.max(1,Math.round(img.naturalWidth*ratio));
    canvas.height = Math.max(1,Math.round(img.naturalHeight*ratio));
    const ctx = canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    source = ctx.getImageData(0,0,canvas.width,canvas.height);
    update();
  };
  img.onerror = () => {
    if (revoke) URL.revokeObjectURL(url);
    if (version === loadVersion) $('status').textContent = 'Could not open the selected image.';
  };
  img.src = url;
}
const sliderOptions = {
  margin:[2,' mm'], min:[.6,' mm'], max:[.8,' mm'],
  gap:[.6,' mm'], gamma:[1.6,''], cutoff:[20,' %']
};
function setExportDisabled(disabled) {
  $('download').disabled = disabled;
  $('downloadPng').disabled = disabled;
}
function scheduleUpdate() {
  setExportDisabled(true);
  clearTimeout(timer);
  timer = setTimeout(update,100);
}
const sliderControls = {};
for (const [key,[focus,unit]] of Object.entries(sliderOptions)) {
  const exact = $(key+'Value');
  const range = $(key);
  const stops = sliderStops(+exact.min,+exact.max,+exact.step,focus);
  range.max = stops.length-1;
  let accepted = exact.valueAsNumber;
  function show(value) {
    range.value = stops.reduce((nearest,stop,index) =>
      Math.abs(stop-value) < Math.abs(stops[nearest]-value) ? index : nearest,0);
    range.setAttribute('aria-valuetext',value.toLocaleString('en-US',{maximumFractionDigits:2})+unit);
  }
  function accept(value, preserveInput = false) {
    accepted = value;
    if (!preserveInput) exact.value = value;
    show(value);
  }
  sliderControls[key] = {accept};
  function reconcile(value, preserveInput) {
    accept(value,preserveInput);
    if (key === 'min' && value > $('maxValue').valueAsNumber) sliderControls.max.accept(value);
    if (key === 'max' && value < $('minValue').valueAsNumber) sliderControls.min.accept(value);
    scheduleUpdate();
  }
  show(accepted);
  range.addEventListener('input',() => reconcile(stops[range.valueAsNumber],false));
  exact.addEventListener('input',() => {
    if (exact.value === '' || !exact.validity.valid) {
      setExportDisabled(true);
      clearTimeout(timer);
      return;
    }
    reconcile(exact.valueAsNumber,true);
  });
  exact.addEventListener('blur',() => {
    if (exact.value === '' || !exact.validity.valid) {
      accept(accepted);
      scheduleUpdate();
    }
  });
}
for (const key of ['width','height','grid','invert']) $(key).addEventListener('input',scheduleUpdate);
for (const key of ['mask','copper']) $(key).addEventListener('change',draw);
new ResizeObserver(draw).observe($('viewport'));
function openImage(file) {
  if (file) load(URL.createObjectURL(file),true);
}
$('file').addEventListener('change',event => openImage(event.target.files[0]));
const dropZones = [$('upload'),$('viewport')];
function hasFiles(event) {
  return event.dataTransfer?.types.includes('Files');
}
window.addEventListener('dragover',event => {
  if (hasFiles(event)) event.preventDefault();
});
window.addEventListener('drop',event => {
  if (hasFiles(event)) event.preventDefault();
  for (const zone of dropZones) zone.classList.remove('is-dragging');
});
for (const zone of dropZones) {
  zone.addEventListener('dragover',event => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    zone.classList.add('is-dragging');
  });
  zone.addEventListener('dragleave',event => {
    if (!zone.contains(event.relatedTarget)) zone.classList.remove('is-dragging');
  });
  zone.addEventListener('drop',event => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    openImage(event.dataTransfer.files[0]);
  });
}
function downloadFile(blob,extension) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'pcb-art.'+extension;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),2000);
}
$('download').addEventListener('click',() => {
  if (result) downloadFile(new Blob([svg(result)],{type:'image/svg+xml'}),'svg');
});
$('downloadPng').addEventListener('click',() => {
  if (!result) return;
  const canvas = document.createElement('canvas');
  const resolution = Math.min(40/scale,4096/Math.max(result.width,result.height));
  canvas.width = Math.max(1,Math.round(result.width*resolution));
  canvas.height = Math.max(1,Math.round(result.height*resolution));
  paint(canvas,$('mask').value);
  canvas.toBlob(blob => {
    if (blob) downloadFile(blob,'png');
    else $('status').textContent = 'Could not create the PNG.';
  },'image/png');
});
load('./assets/sample.png');
