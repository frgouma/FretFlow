"""Production metadata events, validation, history and persistence boundaries."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_automatic_metadata(browser):
    context = browser.new_context(service_workers='block', accept_downloads=True)
    context.route('http://**/*', lambda route: route.abort())
    context.route('https://**/*', lambda route: route.abort())
    page = context.new_page()
    errors, dialogs, downloads = [], [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('dialog', lambda dialog: (dialogs.append(dialog.message), dialog.accept()))
    page.on('download', lambda download: downloads.append(download))
    try:
        page.goto((ROOT / 'FretFlow.html').as_uri(), wait_until='load')
        page.evaluate("createNewProject();activateDataset('native');newNative(); window.draftRef=get(); metaTitle.value='Draft';metaTitle.dispatchEvent(new Event('input',{bubbles:true}));finishRecordIdentityEdit()")
        assert page.evaluate("get().title==='Draft' && projectData.nativeTabs.includes(get())")
        page.evaluate("commitCurrentRecordMetadata();deliverLifecycle('baseline',syncEditorSession());window.recordRef=get();window.sessionRef=FretFlowHistoryDiagnostics.stats().session;setAllEditorCollapse(true)")
        page.wait_for_timeout(700)
        page.evaluate("FretFlowChangeDiagnostics.enable();FretFlowChangeDiagnostics.clear();window.previewRenders=0;window.originalRenderRecordPreview=renderRecordPreview;renderRecordPreview=(...args)=>{previewRenders++;return originalRenderRecordPreview(...args)}")
        title = page.locator('#metaTitle')
        title.fill('First')
        page.wait_for_timeout(450)
        title.fill('Final')
        title.blur()
        page.wait_for_timeout(700)
        assert page.evaluate("get()===recordRef && get().title==='Final' && get().id==='final' && sessionRef===FretFlowHistoryDiagnostics.stats().session")
        assert page.evaluate("FretFlowChangeDiagnostics.events().filter(e=>e.type==='central-preview-request').length") == 1
        assert page.evaluate('previewRenders') == 1
        assert page.locator('#preview').inner_text().find('Final') >= 0
        assert page.evaluate('FretFlowHistoryDiagnostics.stats().undo') == 1
        page.locator('#metaSpotifyUrl').fill('https://open.spotify.com/track/test')
        assert page.evaluate("get().spotifyUrl==='' && metaSpotifyUrl.value.includes('track')")
        page.locator('#metaTags').fill('practice')
        assert page.evaluate("get().tags.includes('practice') && metaSpotifyUrl.value.includes('track')")
        page.evaluate("addSection('text')")
        assert page.evaluate("metaSpotifyUrl.value.includes('track')")
        assert page.evaluate("replayTabHistory('undo') && metaSpotifyUrl.value.includes('track')")
        assert page.evaluate("!commitCurrentRecordMetadata()")
        page.locator('#metaSpotifyUrl').fill('')
        assert page.evaluate("replayTabHistory('undo');replayTabHistory('undo');get().title==='Draft'")
        assert page.evaluate("replayTabHistory('redo') && get().title==='Final' && get()===recordRef")
        page.evaluate("productionHistoryInteractions.close(); window.countBefore=FretFlowHistoryDiagnostics.stats().undo")
        assert page.evaluate('commitCurrentRecordMetadata()')
        assert page.evaluate('FretFlowHistoryDiagnostics.stats().undo===countBefore')
        assert page.evaluate('hasProjectChanges()')
        page.evaluate("window.saves=[];saveProjectDocument=async()=>saves.push('save');saveProjectAs=async()=>saves.push('as');buildApp.click();saveAsApp.click()")
        assert page.evaluate("saves.join(',')==='save,as' && FretFlowHistoryDiagnostics.stats().undo===countBefore")
        page.wait_for_timeout(700)
        before_preview = page.evaluate('previewRenders')
        page.locator('#metaYoutubeLabel').fill('Lesson')
        page.wait_for_timeout(700)
        assert page.evaluate('previewRenders') == before_preview
        page.evaluate("projectData.nativeTabs.push({id:'taken',title:'Taken'});metaTitle.value='Taken';metaTitle.dispatchEvent(new Event('input',{bubbles:true}))")
        assert page.evaluate("get().title==='Final' && metaTitle.value==='Taken' && !commitCurrentEditorMetadata() && metaTitle.value==='Final'")
        page.locator('#metaTitle').fill('Available')
        page.locator('#metaTitle').blur()
        assert page.evaluate("get().title==='Available' && get().id==='available'")
        page.evaluate("activateDataset('pdf');newPdf();get().data='payload';get().fileName='test.pdf';get().pageCount=3;window.pdfRef=get();setAllEditorCollapse(true)")
        page.locator('#metaTitle').fill('PDF renamed')
        page.locator('#metaTitle').blur()
        assert page.evaluate("get()===pdfRef && get().title==='PDF renamed' && get().data==='payload'")
        assert page.evaluate("replayTabHistory('undo') && get().data==='payload' && get().fileName==='test.pdf' && get().pageCount===3")
        assert not downloads
        assert not errors, errors
    finally:
        context.close()


def test_atomic_identity_and_replay(browser):
    context = browser.new_context(service_workers='block', accept_downloads=True)
    context.route('http://**/*', lambda route: route.abort())
    context.route('https://**/*', lambda route: route.abort())
    page = context.new_page()
    downloads, errors = [], []
    page.on('download', lambda download: downloads.append(download))
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('dialog', lambda dialog: dialog.accept())
    try:
        page.goto((ROOT / 'FretFlow.html').as_uri(), wait_until='load')
        page.evaluate("createNewProject();activateDataset('native');newNative();metaTitle.value='Original';commitCurrentRecordMetadata();deliverLifecycle('baseline',syncEditorSession());setAllEditorCollapse(true);window.original=get();window.session=FretFlowHistoryDiagnostics.stats().session;projectData.pdfTabs.push({id:'the-river',title:'The River'})")
        title, artist = page.locator('#metaTitle'), page.locator('#metaArtist')
        title.fill('The Rive')
        assert page.evaluate("get().title==='Original'")
        title.fill('The River')
        title.blur()
        assert page.evaluate("get().title==='Original' && get().id==='original' && metaTitle.value==='Original' && metaArtist.value===''")
        assert page.locator('#metaIdentityFeedback').is_visible()
        assert 'hersteld' in page.locator('#metaIdentityError').inner_text()
        assert page.evaluate('FretFlowHistoryDiagnostics.stats().undo') == 0
        title.fill('The River')
        artist.fill('Bruce')
        assert page.evaluate("get().title==='Original' && get().artist==='' ")
        artist.blur()
        assert page.evaluate("get()===original && get().title==='The River' && get().artist==='Bruce' && get().id==='the-river-bruce' && session===FretFlowHistoryDiagnostics.stats().session")
        assert page.evaluate('FretFlowHistoryDiagnostics.stats().undo') == 1
        title.fill('')
        title.blur()
        assert page.locator('#metaIdentityFeedback').is_visible()
        assert title.input_value() == 'The River'
        assert page.evaluate("replayTabHistory('undo') && get().title==='Original' && metaTitle.value==='Original' && metaArtist.value==='' && get().id==='original'")
        assert page.evaluate("replayTabHistory('redo') && metaTitle.value==='The River' && metaArtist.value==='Bruce' && get().id==='the-river-bruce'")
        assert not downloads
        assert not errors, errors
    finally:
        context.close()


def test_invalid_identity_aborts_save_click(browser):
    context = browser.new_context(service_workers='block')
    context.route('http://**/*', lambda route: route.abort())
    context.route('https://**/*', lambda route: route.abort())
    page = context.new_page()
    page.on('dialog', lambda dialog: dialog.accept())
    try:
        page.goto((ROOT / 'FretFlow.html').as_uri(), wait_until='load')
        page.evaluate("createNewProject();activateDataset('native');newNative();metaTitle.value='Original';commitCurrentRecordMetadata();deliverLifecycle('baseline',syncEditorSession());setAllEditorCollapse(true);projectData.pdfTabs.push({id:'the-river',title:'The River'});window.saves=[];saveProjectDocument=async()=>saves.push('save');saveProjectAs=async()=>saves.push('as')")
        title = page.locator('#metaTitle')
        title.fill('The River')
        page.locator('#buildApp').click()
        assert page.evaluate("saves.length===0 && get().title==='Original' && metaTitle.value==='Original' && FretFlowHistoryDiagnostics.stats().undo===0")
        assert 'hersteld' in page.locator('#metaIdentityError').inner_text()
        page.locator('#buildApp').click()
        assert page.evaluate("saves.join(',')==='save'")
        page.evaluate("builderOverflowMenu.hidden=false")
        title.fill('')
        page.locator('#saveAsApp').click()
        assert page.evaluate("saves.join(',')==='save' && metaTitle.value==='Original' && FretFlowHistoryDiagnostics.stats().undo===0")
        assert 'verplicht' in page.locator('#metaIdentityError').inner_text()
    finally:
        context.close()
