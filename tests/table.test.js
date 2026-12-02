const assert=require('node:assert/strict');
const {parse}=require('../dist/table.js');

const features=parse('종류\tX\tY\t이름\nTSV\t120\t-80\tT-1\nBump\t250\t40\tB-2','feature',{unit:'um'});
assert.deepEqual(features.errors,[]);
assert.equal(features.items.length,2);
assert.deepEqual(features.items[0],{type:'tsv',name:'T-1',x:.12,y:-.08});

const defects=parse('X,Y,표시 내용,면\n12.5,-35.2,"scratch, edge",F/S\n-40,18,불량,B/S','defect');
assert.deepEqual(defects.errors,[]);
assert.equal(defects.items[0].label,'scratch, edge');
assert.equal(defects.items[1].side,'BS');

const txt=parse('10 20 scratch FS\n-2 3 crack BS','defect');
assert.equal(txt.items.length,2);
assert.deepEqual(txt.errors,[]);

const reordered=parse('면\t표시 내용\tY\tX\nB/S\t중앙 불량\t-3\t4','defect');
assert.deepEqual(reordered.errors,[]);
assert.deepEqual(reordered.items[0],{x:4,y:-3,label:'중앙 불량',side:'BS'});

const defaultSide=parse('10\t20\t불량','defect',{defaultSide:'BS'});
assert.equal(defaultSide.items[0].side,'BS');

const invalid=parse('TSV\tnope\t2\tbad\nPAD\t1\t2\tok','feature');
assert.equal(invalid.items.length,1);
assert.equal(invalid.errors.length,1);

console.log('table paste parsing: ok');
