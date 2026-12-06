(() => {
  'use strict';
  let library;
  async function render(bytes,visible,printing,open) {
    const pdfjs=await (library ||= import('./vendor/pdf-renderer.js'));
    pdfjs.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf-renderer.worker.js',document.baseURI).href;
    const task=pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false,
      standardFontDataUrl:new URL('vendor/',document.baseURI).href});
    const preview=document.createElement('div'), print=document.createElement('div');
    preview.className='pdf-pages';
    print.className='pdf-print-pages';
    try {
      const pdf=await task.promise;
      for(let i=1;i<=pdf.numPages;i++){
        if(!open())return false;
        const p=await pdf.getPage(i);
        const viewport=p.getViewport({scale:1.65});
        const canvas=document.createElement('canvas');
        canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
        await p.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport}).promise;
        if(!open())return false;
        const image=document.createElement('img');
        image.className='pdf-page '+(viewport.width>viewport.height?'pdf-landscape':'pdf-portrait');
        image.alt='Página '+i+' do documento';
        image.width=canvas.width;image.height=canvas.height;
        image.src=canvas.toDataURL('image/png');
        canvas.width=0;canvas.height=0;
        print.append(image.cloneNode());
        preview.append(image);
        if(i===1) {
          visible.querySelector('.paper')?.setAttribute('hidden','');
          visible.append(preview);
        }
        p.cleanup();
      }
      printing.querySelector('.paper')?.setAttribute('hidden','');
      printing.append(print);
      return true;
    } catch(error) {
      visible.querySelector('.paper')?.removeAttribute('hidden');
      preview.remove();
      return false;
    } finally { await task.destroy(); }
  }
  globalThis.LabPdfPreview={render};
})();
