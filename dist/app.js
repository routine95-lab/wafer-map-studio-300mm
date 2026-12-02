const $ = id => document.getElementById(id);
const defaults = {shotW:26,shotH:33,chipCols:2,chipRows:2,goodCount:220,edge:3,side:'FS',features:[{id:'sample-tsv',type:'tsv',name:'TSV sample',x:0,y:0}],defects:[]};
let state;
try { state = {...defaults,...JSON.parse(localStorage.getItem('wafer-map-v1')||'{}')}; } catch { state = {...defaults}; }
if(!Array.isArray(state.features)) state.features=[];
if(!Array.isArray(state.defects)) state.defects=[];
delete state.rotation;
let layout={chips:[],good:[],shots:[],capacity:0,chipW:0,chipH:0};
let view={scale:1,panX:0,panY:0}, selected=null, canvas=$('waferCanvas'), ctx=canvas.getContext('2d'), detail=$('chipCanvas'), dctx=detail.getContext('2d'), dragging=false,dragStart=null, moved=false;
const colors={tsv:'#67d7f3',bump:'#ffca75',pad:'#b997fb'};
function num(v,d){const n=Number(v);return Number.isFinite(n)?n:d}
function notify(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>el.classList.remove('show'),3000)}
function save(){localStorage.setItem('wafer-map-v1',JSON.stringify(state));$('saveState').textContent='저장됨 · 브라우저 로컬'}
function validConfig(){return [state.shotW,state.shotH,state.chipCols,state.chipRows,state.edge].every(Number.isFinite)&&state.shotW>0&&state.shotH>0&&state.chipCols>=1&&state.chipRows>=1&&state.edge>=0&&state.edge<150}
function calculate(){
 if(!validConfig()){layout={chips:[],good:[],shots:[],capacity:0,chipW:0,chipH:0};updateStats();draw();return}
 if((Math.ceil(300/state.shotW)+1)*(Math.ceil(300/state.shotH)+1)*state.chipCols*state.chipRows>50000){layout={chips:[],good:[],shots:[],capacity:0,chipW:0,chipH:0};updateStats();$('capacityNote').hidden=false;$('capacityNote').textContent='칩 후보가 50,000개를 넘습니다. Shot 크기 또는 칩 행·열 수를 조정하세요.';draw();return}
 const chipW=state.shotW/state.chipCols,chipH=state.shotH/state.chipRows, radius=150-state.edge;
 const shots=[],chips=[], nx=Math.ceil(300/state.shotW)+1,ny=Math.ceil(300/state.shotH)+1;
 for(let sy=-ny;sy<=ny;sy++)for(let sx=-nx;sx<=nx;sx++){
  const left=sx*state.shotW-state.shotW/2,bottom=sy*state.shotH-state.shotH/2;
  if(left>150||left+state.shotW<-150||bottom>150||bottom+state.shotH<-150)continue;
  let has=false;
  for(let row=0;row<state.chipRows;row++)for(let col=0;col<state.chipCols;col++){
   const x=left+(col+.5)*chipW,y=bottom+(row+.5)*chipH;
   const corners=[[x-chipW/2,y-chipH/2],[x+chipW/2,y-chipH/2],[x-chipW/2,y+chipH/2],[x+chipW/2,y+chipH/2]];
   if(corners.every(([a,b])=>a*a+b*b<=radius*radius+1e-6)){
    chips.push({x,y,sx,sy,row,col,id:`S(${sx},${sy}) C(${col+1},${row+1})`,distance:x*x+y*y});has=true;
   }
  }
  if(has)shots.push({left,bottom,sx,sy});
 }
 const ranked=[...chips].sort((a,b)=>a.distance-b.distance||a.sy-b.sy||a.sx-b.sx||a.row-b.row||a.col-b.col);
 const good=ranked.slice(0,Math.min(Math.max(0,Math.floor(state.goodCount)),ranked.length));
 const goodIds=new Set(good.map(c=>c.id));chips.forEach(c=>c.good=goodIds.has(c.id));
 layout={chips,good,shots,capacity:chips.length,chipW,chipH};
 if(selected)selected=chips.find(c=>c.id===selected.id&&c.good)||null;
 updateStats();draw();drawDetail();
}
 function updateStats(){ $('goodStat').textContent=layout.good.length.toLocaleString();$('capacityStat').textContent=layout.capacity.toLocaleString();$('shotStat').textContent=layout.shots.length.toLocaleString();const warn=state.goodCount>layout.capacity;$('capacityNote').hidden=!warn;$('capacityNote').textContent=warn?`목표 ${state.goodCount.toLocaleString()}개 중 ${layout.capacity.toLocaleString()}개만 배치 가능합니다.`:'';updateMeta() }
function measure(c){const rect=c.getBoundingClientRect(),dpr=window.devicePixelRatio||1,w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));if(c.width!==w||c.height!==h){c.width=w;c.height=h}return {w:rect.width,h:rect.height,dpr}}
function baseScale(){const {w,h}=measure(canvas);return Math.min(w,h)*.445/150}
function transform(x,y){return {x:x*(state.side==='BS'?-1:1),y}}
function inverse(x,y){return {x:x*(state.side==='BS'?-1:1),y}}
function point(x,y){const p=transform(x,y),{w,h}=measure(canvas),s=baseScale()*view.scale;return {x:w/2+view.panX+p.x*s,y:h/2+view.panY-p.y*s}}
function screenToWafer(px,py){const {w,h}=measure(canvas),s=baseScale()*view.scale;return inverse((px-w/2-view.panX)/s,-(py-h/2-view.panY)/s)}
function draw(){
 const {w,h,dpr}=measure(canvas),s=baseScale()*view.scale,cx=w/2+view.panX,cy=h/2+view.panY;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 ctx.save();ctx.translate(cx,cy);ctx.scale(s,-s);
 ctx.beginPath();ctx.arc(0,0,150,0,Math.PI*2);ctx.fillStyle='#102d43';ctx.fill();ctx.strokeStyle='#5bc9e0';ctx.lineWidth=2/s;ctx.stroke();
 ctx.beginPath();ctx.arc(0,0,150-state.edge,0,Math.PI*2);ctx.strokeStyle='#47788b';ctx.lineWidth=.7/s;ctx.setLineDash([3/s,4/s]);ctx.stroke();ctx.setLineDash([]);
 ctx.save();ctx.beginPath();ctx.arc(0,0,150,0,Math.PI*2);ctx.clip();
 ctx.scale(state.side==='BS'?-1:1,1);
 for(const shot of layout.shots){ctx.strokeStyle='rgba(100,191,214,.22)';ctx.lineWidth=.8/s;ctx.strokeRect(shot.left,-shot.bottom-state.shotH,state.shotW,state.shotH)}
 for(const c of layout.chips){const x=c.x-layout.chipW/2,y=-c.y-layout.chipH/2;ctx.fillStyle=c.good?'#2c839d':'#183a4e';ctx.fillRect(x+.15,y+.15,layout.chipW-.3,layout.chipH-.3);ctx.strokeStyle=c.good?'#64bcd1':'#315e72';ctx.lineWidth=.5/s;ctx.strokeRect(x+.15,y+.15,layout.chipW-.3,layout.chipH-.3)}
 if(selected){ctx.strokeStyle='#fff3a7';ctx.lineWidth=2.4/s;ctx.strokeRect(selected.x-layout.chipW/2,-selected.y-layout.chipH/2,layout.chipW,layout.chipH)}
 for(const c of layout.good)for(const f of state.features){ctx.beginPath();ctx.arc(c.x+f.x,-c.y-f.y,Math.max(1.8/s,Math.min(layout.chipW,layout.chipH)*.035),0,Math.PI*2);ctx.fillStyle=colors[f.type]||colors.tsv;ctx.fill()}
 ctx.restore();
 ctx.beginPath();ctx.moveTo(-7,-149.3);ctx.lineTo(0,-143.5);ctx.lineTo(7,-149.3);ctx.strokeStyle='#72def0';ctx.lineWidth=2/s;ctx.stroke();
 ctx.restore();
 for(const mark of state.defects.filter(d=>d.side===state.side)){const p=point(mark.x,mark.y);if(p.x<0||p.x>w||p.y<0||p.y>h)continue;ctx.beginPath();ctx.arc(p.x,p.y,8,0,Math.PI*2);ctx.fillStyle='#ff667944';ctx.fill();ctx.beginPath();ctx.arc(p.x,p.y,3.5,0,Math.PI*2);ctx.fillStyle='#ff6679';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#ffe2e5';ctx.font='600 11px sans-serif';ctx.fillText(mark.label,p.x+10,p.y-7)}
 $('mapStatus').textContent=state.side==='FS'?'F/S':'B/S';
}
function updateMeta(){ $('selectedChipId').textContent=selected?selected.id:'미선택';$('chipSize').textContent=layout.chipW?`${layout.chipW.toFixed(2)} × ${layout.chipH.toFixed(2)} mm`:'—';$('chipIndex').textContent=selected?`${selected.sx}, ${selected.sy} / ${selected.col+1}, ${selected.row+1}`:'—';$('chipCenter').textContent=selected?`(${selected.x.toFixed(2)}, ${selected.y.toFixed(2)}) mm`:'—';$('detailEmpty').hidden=!!selected }
function drawDetail(){const {w,h,dpr}=measure(detail);dctx.setTransform(dpr,0,0,dpr,0,0);dctx.clearRect(0,0,w,h);updateMeta();if(!selected)return;const pad=32,scale=Math.min((w-pad*2)/layout.chipW,(h-pad*2)/layout.chipH),cw=layout.chipW*scale,ch=layout.chipH*scale,cx=w/2,cy=h/2;dctx.fillStyle='#247b95';dctx.fillRect(cx-cw/2,cy-ch/2,cw,ch);dctx.strokeStyle='#80d8e9';dctx.lineWidth=1.5;dctx.strokeRect(cx-cw/2,cy-ch/2,cw,ch);dctx.strokeStyle='#78bbcd88';dctx.setLineDash([4,4]);dctx.beginPath();dctx.moveTo(cx-cw/2,cy);dctx.lineTo(cx+cw/2,cy);dctx.moveTo(cx,cy-ch/2);dctx.lineTo(cx,cy+ch/2);dctx.stroke();dctx.setLineDash([]);for(const f of state.features){const xx=state.side==='BS'?-f.x:f.x,px=cx+xx*scale,py=cy-f.y*scale;dctx.beginPath();dctx.arc(px,py,Math.max(4,Math.min(7,scale*.12)),0,Math.PI*2);dctx.fillStyle=colors[f.type]||colors.tsv;dctx.fill();dctx.strokeStyle='#0a2332';dctx.lineWidth=1.5;dctx.stroke();dctx.fillStyle='#effaff';dctx.font='11px sans-serif';dctx.fillText(f.name||f.type.toUpperCase(),px+8,py-7)}for(const mark of state.defects.filter(d=>d.side===state.side&&Math.abs(d.x-selected.x)<=layout.chipW/2&&Math.abs(d.y-selected.y)<=layout.chipH/2)){const xx=state.side==='BS'?-(mark.x-selected.x):mark.x-selected.x,px=cx+xx*scale,py=cy-(mark.y-selected.y)*scale;dctx.beginPath();dctx.arc(px,py,6,0,Math.PI*2);dctx.fillStyle='#ff6679';dctx.fill();dctx.fillStyle='#fff';dctx.font='11px sans-serif';dctx.fillText(mark.label,px+8,py-7)}}
function renderLists(){const fl=$('featureList'),dl=$('defectList');fl.replaceChildren();dl.replaceChildren();for(const f of state.features){const row=document.createElement('div');row.className='item';row.innerHTML=`<i class="swatch" style="background:${colors[f.type]||colors.tsv}"></i><div class="item-main"><strong></strong><small></small></div><button aria-label="삭제">×</button>`;row.querySelector('strong').textContent=f.name||f.type.toUpperCase();row.querySelector('small').textContent=`${f.type.toUpperCase()} · (${f.x}, ${f.y}) mm`;row.querySelector('button').onclick=()=>{state.features=state.features.filter(x=>x.id!==f.id);save();renderLists();draw();drawDetail()};fl.append(row)}for(const d of state.defects){const row=document.createElement('div');row.className='item';row.innerHTML='<i class="swatch" style="background:#ff6679"></i><div class="item-main"><strong></strong><small></small></div><button aria-label="삭제">×</button>';row.querySelector('strong').textContent=d.label;row.querySelector('small').textContent=`${d.side} · (${d.x}, ${d.y}) mm`;row.querySelector('.item-main').onclick=()=>focusDefect(d);row.querySelector('button').onclick=()=>{state.defects=state.defects.filter(x=>x.id!==d.id);save();renderLists();draw();drawDetail()};dl.append(row)}}
function focusDefect(d){state.side=d.side;syncSide();view.scale=Math.max(view.scale,4);const p=transform(d.x,d.y),s=baseScale()*view.scale;view.panX=-p.x*s;view.panY=p.y*s;selected=layout.good.find(c=>Math.abs(d.x-c.x)<=layout.chipW/2&&Math.abs(d.y-c.y)<=layout.chipH/2)||null;draw();drawDetail();notify(`${d.label} 위치로 이동했습니다`)}
function syncSide(){$('fsBtn').classList.toggle('active',state.side==='FS');$('bsBtn').classList.toggle('active',state.side==='BS');draw();drawDetail()}
function bindConfig(){for(const key of ['shotW','shotH','chipCols','chipRows','goodCount','edge']){$(key).value=state[key];$(key).addEventListener('change',()=>{let v=num($(key).value,defaults[key]);if(['chipCols','chipRows','goodCount'].includes(key))v=Math.max(key==='goodCount'?0:1,Math.floor(v));if(key==='edge')v=Math.min(149,Math.max(0,v));if(key==='shotW'||key==='shotH')v=Math.min(300,Math.max(.1,v));state[key]=v;$(key).value=v;save();calculate()})}}
bindConfig();renderLists();calculate();syncSide();
function parsePaste(kind){const prefix=kind==='feature'?'feature':'defect';const result=TablePaste.parse($(prefix+'Paste').value,kind,{unit:$(prefix+'Unit').value,defaultSide:state.side});const errors=[...result.errors];const max=kind==='feature'?500:3000;if(result.items.length>max)errors.push(`한 번에 최대 ${max.toLocaleString()}행까지 적용할 수 있습니다.`);for(const [i,item] of result.items.entries()){if(kind==='feature'&&(Math.abs(item.x)>layout.chipW/2||Math.abs(item.y)>layout.chipH/2))errors.push(`${i+1}번째 데이터: 칩 범위 밖 좌표입니다.`);if(kind==='defect'&&item.x*item.x+item.y*item.y>150*150)errors.push(`${i+1}번째 데이터: 웨이퍼 범위 밖 좌표입니다.`)}return {items:result.items,errors}}
function previewPaste(kind){const prefix=kind==='feature'?'feature':'defect',box=$(prefix+'Paste'),status=$(prefix+'Preview');if(!box.value.trim()){status.textContent=kind==='feature'?'종류, X, Y, 이름 순서 · 첫 줄 제목 가능':'X, Y, 표시 내용, 면 순서 · 첫 줄 제목 가능';status.classList.remove('error');return}const result=parsePaste(kind);status.textContent=result.errors.length?result.errors.slice(0,2).join(' ')+(result.errors.length>2?` 외 ${result.errors.length-2}건`:''):`${result.items.length.toLocaleString()}행 인식됨 · ${$(prefix+'Mode').value==='replace'?'기존 목록 교체':'기존 목록에 추가'}`;status.classList.toggle('error',!!result.errors.length)}
function applyPaste(kind){const prefix=kind==='feature'?'feature':'defect',result=parsePaste(kind);previewPaste(kind);if(result.errors.length){notify(`표 오류 ${result.errors.length}건을 확인하세요`);return}const items=result.items.map(item=>({id:crypto.randomUUID(),...item})),mode=$(prefix+'Mode').value;state[kind==='feature'?'features':'defects']=mode==='replace'?items:[...state[kind==='feature'?'features':'defects'],...items];save();renderLists();draw();drawDetail();notify(`${items.length.toLocaleString()}행을 웨이퍼에 적용했습니다`)}
for(const kind of ['feature','defect']){const prefix=kind==='feature'?'feature':'defect';$(prefix+'Paste').addEventListener('input',()=>previewPaste(kind));$(prefix+'Unit').addEventListener('change',()=>previewPaste(kind));$(prefix+'Mode').addEventListener('change',()=>previewPaste(kind));$('apply'+(kind==='feature'?'Features':'Defects')).onclick=()=>applyPaste(kind)}
for(const [id,side] of [['fsBtn','FS'],['bsBtn','BS']])$(id).onclick=()=>{state.side=side;save();syncSide()};
$('zoomIn').onclick=()=>{view.scale=Math.min(20,view.scale*1.4);draw()};$('zoomOut').onclick=()=>{view.scale=Math.max(.55,view.scale/1.4);draw()};$('fitBtn').onclick=()=>{view.scale=1;view.panX=0;view.panY=0;draw()};$('resetView').onclick=()=>{view={scale:1,panX:0,panY:0};draw()};
canvas.addEventListener('wheel',e=>{e.preventDefault();const r=canvas.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top,before=screenToWafer(px,py);view.scale=Math.max(.55,Math.min(20,view.scale*(e.deltaY<0?1.13:1/1.13)));const after=point(before.x,before.y);view.panX+=px-after.x;view.panY+=py-after.y;draw()},{passive:false});
canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;dragging=true;moved=false;dragStart={x:e.clientX,y:e.clientY,panX:view.panX,panY:view.panY};canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging')});canvas.addEventListener('pointermove',e=>{if(!dragging)return;const dx=e.clientX-dragStart.x,dy=e.clientY-dragStart.y;if(Math.abs(dx)+Math.abs(dy)>4)moved=true;view.panX=dragStart.panX+dx;view.panY=dragStart.panY+dy;draw()});canvas.addEventListener('pointerup',e=>{if(!dragging)return;dragging=false;canvas.classList.remove('dragging');if(moved)return;const r=canvas.getBoundingClientRect(),p=screenToWafer(e.clientX-r.left,e.clientY-r.top);if(p.x*p.x+p.y*p.y>150*150)return;selected=layout.good.find(c=>Math.abs(p.x-c.x)<=layout.chipW/2&&Math.abs(p.y-c.y)<=layout.chipH/2)||null;const target=transform(p.x,p.y),s=baseScale()*view.scale;view.panX=-target.x*s;view.panY=target.y*s;draw();drawDetail()});canvas.addEventListener('pointercancel',()=>{dragging=false;canvas.classList.remove('dragging')});
$('exportBtn').onclick=()=>{const blob=new Blob([JSON.stringify({...state,version:1},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='wafer-map.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};$('importBtn').onclick=()=>$('importFile').click();$('importFile').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!data||!Array.isArray(data.features)||!Array.isArray(data.defects))throw Error();state={...defaults,...data};delete state.rotation;state.side=state.side==='BS'?'BS':'FS';for(const key of ['shotW','shotH','chipCols','chipRows','goodCount','edge'])$(key).value=state[key];selected=null;save();renderLists();calculate();syncSide();notify('JSON을 가져왔습니다')}catch{notify('올바른 웨이퍼 JSON 파일이 아닙니다')}e.target.value=''};
new ResizeObserver(()=>{draw();drawDetail()}).observe($('canvasWrap'));new ResizeObserver(drawDetail).observe(detail);
