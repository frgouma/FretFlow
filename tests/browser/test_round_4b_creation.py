"""Production native creation, navigation and explicit persistence boundaries."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_native_creation_lifecycle(browser):
    context = browser.new_context(service_workers='block', accept_downloads=True)
    context.route('http://**/*', lambda route: route.abort())
    context.route('https://**/*', lambda route: route.abort())
    page = context.new_page()
    downloads, errors = [], []
    page.on('download', downloads.append)
    page.on('pageerror', lambda error: errors.append(str(error)))
    try:
        page.goto((ROOT / 'FretFlow.html').as_uri(), wait_until='load')
        page.evaluate("createNewProject();activateDataset('native');newNative();window.first=get()")
        assert page.evaluate("projectData.nativeTabs.includes(first) && first.title && first.id && hasProjectChanges()")
        assert page.evaluate("FretFlowHistoryDiagnostics.stats().undo===0 && !!document.querySelector('.component-toolbar') && !document.querySelector('#createTab')")
        page.evaluate("addSection('text')")
        assert page.evaluate("first.sections.length===1 && FretFlowHistoryDiagnostics.stats().undo===1")
        assert page.evaluate("replayTabHistory('undo') && first.sections.length===0")
        assert page.evaluate("replayTabHistory('redo') && first.sections.length===1")
        page.evaluate("newNative();window.second=get();newNative();window.third=get()")
        assert page.evaluate("new Set([first.id,second.id,third.id]).size===3 && FretFlowHistoryDiagnostics.stats().undo===0")
        page.evaluate("select(first.id)")
        assert page.evaluate("get()===first && get().sections.length===1")
        page.evaluate("setApplicationMode('launcher');setApplicationMode('builder');select(first.id)")
        assert page.evaluate("get()===first && get().sections.length===1 && FretFlowHistoryDiagnostics.stats().undo===0")
        assert page.evaluate("window.confirm=()=>false;!confirmReplaceCurrentProject('Doorgaan?')")
        page.evaluate("window.saves=[];saveProjectDocument=async()=>saves.push('save');saveProjectAs=async()=>saves.push('as');buildApp.click();saveAsApp.click()")
        assert page.evaluate("saves.join(',')==='save,as'")
        page.evaluate("activateDataset('pdf');newPdf();window.pdf=get()")
        assert page.evaluate("projectData.pdfTabs.includes(pdf) && pdf.kind==='pdf' && FretFlowHistoryDiagnostics.stats().undo===0")
        assert not downloads
        assert not errors, errors
    finally:
        context.close()


def test_mixed_creation_order_survives_fret_roundtrip(browser):
    context = browser.new_context(service_workers='block')
    context.route('http://**/*', lambda route: route.abort())
    context.route('https://**/*', lambda route: route.abort())
    page = context.new_page()
    try:
        page.goto((ROOT / 'FretFlow.html').as_uri(), wait_until='load')
        page.evaluate("""() => {
          createNewProject();
          activateDataset('native');newNative();window.n1=get().id;
          activateDataset('pdf');newPdf();window.p1=get().id;
          activateDataset('native');newNative();window.n2=get().id;
          activateDataset('pdf');newPdf();window.p2=get().id;
        }""")
        assert page.evaluate("JSON.stringify(FretFlow.composeProjectData(projectData).appData.tabs.map(t=>t.id))===JSON.stringify([p2,n2,p1,n1])")
        assert page.evaluate("JSON.stringify(FretFlow.composeProjectData(projectData).appData.tabs.map(t=>t.title))===JSON.stringify(['Nieuwe tab 4','Nieuwe tab 3','Nieuwe tab 2','Nieuwe tab'])")
        assert page.evaluate("""() => {
          const restored=loadProject(readProjectFromFret(fretSerialization()));
          return JSON.stringify(FretFlow.composeProjectData(restored).appData.tabs.map(t=>t.id))===JSON.stringify([p2,n2,p1,n1]);
        }""")
    finally:
        context.close()
