const assert=require('node:assert/strict');
const {test}=require('node:test');
require('../app/pdf-form-data.js');

test('cada anexo tem a sua própria geometria e orientação',()=>{
  const forms=globalThis.LabPdfFormData;
  assert.equal(Object.keys(forms).length,19);
  const landscape=['concrete','conformity','gama','register'];
  for(const [kind,form] of Object.entries(forms)) {
    assert.equal(form.width>form.height,landscape.includes(kind),kind);
    assert.ok(form.paths.length>=3,kind);
    assert.ok(form.text.length>=8,kind);
    assert.ok(!form.text.some(([label])=>/mcagroup\.com|Pedreira ACA|#REF!|#DIV\/0!|#VALOR!/i.test(label)),kind);
  }
  assert.notDeepEqual(forms.gama.paths,forms.concrete.paths);
  assert.ok(forms.conformity.text.some(([label])=>label.includes('7205')));
});
