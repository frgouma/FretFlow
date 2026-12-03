"""Regressions through the production editor and change coordinator."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def open_app(browser):
    context = browser.new_context(service_workers='block')
    context.route('http://**/*', lambda route: route.abort())
    context.route('https://**/*', lambda route: route.abort())
    page = context.new_page()
    page.goto((ROOT / 'FretFlow.html').as_uri(), wait_until='load')
    page.evaluate("createNewProject();activateDataset('native');newNative()")
    return context, page


def test_legacy_text_extensions_survive_edit_and_history(browser):
    context, page = open_app(browser)
    try:
        page.evaluate("""() => {
          const raw=structuredClone(projectData);
          raw.nativeTabs[0].sections=[
            {type:'text',lines:[{text:'Visible text',measures:{extension:[1,2,3]}}],measures:{notes:{extension:true}},notes:[{lines:{keep:1}}]},
            {type:'chordgrid',lines:{measures:[{notes:[1,2]}]}},
            {type:'chordsection',lines:[{measures:[{chords:[],notes:{extension:true}}]}]}
          ];
          setProject(raw,'native');select(projectData.nativeTabs[0].id);
          window.originalSections=JSON.stringify(get().sections);
        }""")
        assert page.evaluate("get().sections[0].lines[0].text==='Visible text'")
        page.evaluate("sec(0,'title','Edited')")
        assert page.evaluate("get().sections[0].title==='Edited' && FretFlowHistoryDiagnostics.stats().undo===1")
        assert page.evaluate("replayTabHistory('undo') && JSON.stringify(get().sections)===originalSections")
        assert page.evaluate("replayTabHistory('redo') && get().sections[0].title==='Edited' && get().sections[0].lines[0].measures.extension.join(',')==='1,2,3' && get().sections[1].lines.measures[0].notes.length===2 && get().sections[2].lines[0].measures[0].notes.extension")
    finally:
        context.close()


def test_independent_production_delivery_and_diagnostics(browser):
    context, page = open_app(browser)
    try:
        page.wait_for_timeout(700)
        page.evaluate("""() => {
          window.failures=[];console.error=(...args)=>failures.push(args.join(' '));
          window.renders=0;window.originalPreview=renderRecordPreview;
          renderRecordPreview=(...args)=>{renders++;return originalPreview(...args)};
          window.historyCompletion=productionHistoryCompletion;
          productionHistoryCompletion=()=>{throw Error('history injected')};
          window.centralDiagnostic=FretFlowChangeDiagnostics.central;
          FretFlowChangeDiagnostics.central=()=>{throw Error('diagnostic injected')};
          window.result=editorMutation('injected',()=>{get().description='changed';return 42});
        }""")
        page.wait_for_timeout(700)
        assert page.evaluate("result===42 && renders===1 && failures.some(x=>x.includes('history completion')) && failures.some(x=>x.includes('preview diagnostic'))")
        page.evaluate("""() => {
          productionHistoryCompletion=historyCompletion;FretFlowChangeDiagnostics.central=centralDiagnostic;
          window.previewConsume=centralPreviewScheduler.consume;
          centralPreviewScheduler.consume=()=>{throw Error('preview injected')};
          editorMutation('second',()=>{get().description='second'});
          centralPreviewScheduler.consume=previewConsume;
        }""")
        assert page.evaluate("FretFlowHistoryDiagnostics.stats().undo===1 && failures.some(x=>x.includes('preview completion'))")
        assert page.evaluate("""() => {
          const original=centralPreviewScheduler.lifecycle;
          centralPreviewScheduler.lifecycle=()=>{throw Error('lifecycle injected')};
          setApplicationMode('viewer');centralPreviewScheduler.lifecycle=original;
          return FretFlowHistoryDiagnostics.stats().session===null && failures.some(x=>x.includes('preview lifecycle'));
        }""")
        assert page.evaluate("""() => {
          setApplicationMode('builder');
          const original=productionHistoryLifecycle;let notified=0;
          const preview=centralPreviewScheduler.lifecycle;
          centralPreviewScheduler.lifecycle=(event)=>{notified++;return preview(event)};
          productionHistoryLifecycle=()=>{throw Error('history lifecycle injected')};
          deliverLifecycle('baseline',syncEditorSession());
          productionHistoryLifecycle=original;centralPreviewScheduler.lifecycle=preview;
          return notified===1 && failures.some(x=>x.includes('history lifecycle'));
        }""")
        assert page.evaluate("""() => {
          const capture=presentationIdentityTree;presentationIdentityTree=()=>{throw Error('capture injected')};
          let thrown=false;try{editorMutation('throws',()=>{throw Error('original action')})}catch(e){thrown=e.message==='original action'}
          const value=editorMutation('capture-failure',()=>{get().footer='saved';return 7});
          presentationIdentityTree=capture;
          return thrown && value===7 && get().footer==='saved' && failures.some(x=>x.includes('before presentation capture'));
        }""")
    finally:
        context.close()


def test_viewer_origin_native_and_pdf_creation(browser):
    context, page = open_app(browser)
    errors = []
    page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
    try:
        for kind in ('native', 'pdf'):
            page.evaluate("setApplicationMode('viewer')")
            page.evaluate("kind=>openBuilderNewRecord(kind,null,{view:'launcher'})", kind)
            assert page.evaluate("kind=>applicationMode==='builder' && get().kind===kind && projectData[kind==='native'?'nativeTabs':'pdfTabs'].includes(get()) && FretFlowHistoryDiagnostics.stats().session!==null && FretFlowHistoryDiagnostics.stats().undo===0", kind)
            page.evaluate("editorMutation('edit-created',()=>{get().description='edited'})")
            assert page.evaluate("FretFlowHistoryDiagnostics.stats().undo===1 && replayTabHistory('undo') && get().description==='' && replayTabHistory('redo') && get().description==='edited'")
        assert not [error for error in errors if 'change processing failed' in error]
    finally:
        context.close()
