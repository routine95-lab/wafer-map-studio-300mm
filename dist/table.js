(function(root){
  const aliases={type:['type','kind','종류','구분','항목'],x:['x','xmm','xum','xμm','xµm','x좌표','좌표x','waferx'],y:['y','ymm','yum','yμm','yµm','y좌표','좌표y','wafery'],name:['name','label','id','이름','명칭','표시내용','불량명','불량','내용'],side:['side','face','면','방향']};
  const clean=s=>String(s||'').trim().toLowerCase().replace(/[\s_()\[\]\/.-]/g,'');
  const number=s=>{const t=String(s??'').trim();if(!t)return NaN;const n=Number(t);return Number.isFinite(n)?n:NaN};
  function split(line){
    const delimiter=line.includes('\t')?'\t':line.includes(',')?',':line.includes(';')?';':null;
    if(!delimiter)return line.trim().split(/\s+/);
    const result=[];let field='',quoted=false;
    for(let i=0;i<line.length;i++){const ch=line[i];if(ch==='"'){if(quoted&&line[i+1]==='"'){field+='"';i++}else quoted=!quoted}else if(ch===delimiter&&!quoted){result.push(field.trim());field=''}else field+=ch}
    result.push(field.trim());return result;
  }
  function headerMap(row){const map={};for(let i=0;i<row.length;i++){const key=Object.keys(aliases).find(k=>aliases[k].includes(clean(row[i])));if(key)map[key]=i}return ('x'in map&&'y'in map)?map:null}
  function parse(text,kind,{unit='mm',defaultSide='FS'}={}){
    const lines=String(text||'').replace(/^\uFEFF/,'').split(/\r?\n/).map((raw,i)=>({raw:raw.trim(),line:i+1})).filter(x=>x.raw&&!x.raw.startsWith('#'));
    if(!lines.length)return {items:[],errors:['붙여넣을 표가 비어 있습니다.']};
    const first=split(lines[0].raw),map=headerMap(first),start=map?1:0,items=[],errors=[];
    for(const {raw,line} of lines.slice(start)){
      const cells=split(raw),get=(key,fallback)=>cells[map?map[key]:fallback];
      let type,x,y,name,side;
      if(kind==='feature'){
        type=String(get('type',0)||'').trim().toLowerCase();x=number(get('x',1));y=number(get('y',2));name=String(map?get('name',3)||'':cells.slice(3).join(' ')||'').trim();
        if(!['tsv','bump','pad'].includes(type)){errors.push(`${line}행: 종류는 TSV, Bump, Pad 중 하나여야 합니다.`);continue}
      }else{
        x=number(get('x',0));y=number(get('y',1));
        const tail=cells.slice(2),last=String(tail.at(-1)||'').trim().toUpperCase().replace('/','');
        side=String(map?get('side',3)||defaultSide:['FS','BS'].includes(last)?tail.pop():defaultSide).trim().toUpperCase().replace('/','');
        name=String(map?get('name',2)||'':tail.join(' ')).trim();
        if(!['FS','BS'].includes(side)){errors.push(`${line}행: 면은 F/S 또는 B/S여야 합니다.`);continue}
        if(!name){errors.push(`${line}행: 표시 내용이 비어 있습니다.`);continue}
      }
      if(!Number.isFinite(x)||!Number.isFinite(y)){errors.push(`${line}행: X와 Y는 숫자여야 합니다.`);continue}
      if(unit==='um'){x/=1000;y/=1000}
      const item=kind==='feature'?{type,name:name||type.toUpperCase(),x,y}:{x,y,label:name,side};
      items.push(item);
    }
    return {items,errors};
  }
  const api={parse,split};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.TablePaste=api;
})(typeof window!=='undefined'?window:globalThis);
