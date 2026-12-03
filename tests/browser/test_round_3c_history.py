"""Exercise production history with the real local application and DOM events."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_production_history(browser):
    context = browser.new_context(service_workers='block')
    context.route('http://**/*', lambda route: route.abort())
    context.route('https://**/*', lambda route: route.abort())
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('dialog', lambda dialog: dialog.accept())
    try:
        page.goto((ROOT / 'FretFlow.html').as_uri(), wait_until='load')
        page.evaluate("createNewProject(); activateDataset('native'); newNative(); metaTitle.value='Song'; commitCurrentRecordMetadata();deliverLifecycle('baseline',syncEditorSession())")
        page.evaluate("addSection('text'); addSection('shapebox')")
        assert page.evaluate('FretFlowHistoryDiagnostics.stats().undo') == 2
        page.evaluate("""() => {
          const field=document.querySelector('#textContent-0');
          field.value='one';field.dispatchEvent(new Event('input',{bubbles:true}));
          field.value='one two';field.dispatchEvent(new Event('input',{bubbles:true}));
          field.dispatchEvent(new FocusEvent('focusout',{bubbles:true}));
        }""")
        page.wait_for_timeout(30)
        assert page.evaluate('FretFlowHistoryDiagnostics.stats().undo') == 3
        assert page.evaluate("replayTabHistory('undo')")
        assert page.evaluate('get().sections[0].text') == ''
        assert page.evaluate("replayTabHistory('redo')")
        assert page.evaluate('get().sections[0].text') == 'one two'
        page.evaluate("metaTitle.value='Renamed'; commitCurrentRecordMetadata()")
        assert page.evaluate('get().title') == 'Renamed'
        page.evaluate("metaArtist.value='uncommitted'; metaTitle.value=''")
        assert page.evaluate("replayTabHistory('undo')")
        assert page.evaluate('get().title') == 'Song'
        assert page.evaluate('metaArtist.value') == ''
        assert page.evaluate('metaTitle.value') == 'Song'
        assert not errors, errors
    finally:
        context.close()


def test_real_pointer_slider_gestures(browser):
    """Use browser-generated mouse input; synthetic dispatch hides callback checkpoints."""
    context = browser.new_context(service_workers='block')
    context.route('http://**/*', lambda route: route.abort())
    context.route('https://**/*', lambda route: route.abort())
    page = context.new_page()
    page.on('dialog', lambda dialog: dialog.accept())
    try:
        page.goto((ROOT / 'FretFlow.html').as_uri(), wait_until='load')
        page.evaluate("createNewProject();activateDataset('native');newNative();metaTitle.value='Song';commitCurrentRecordMetadata();deliverLifecycle('baseline',syncEditorSession());addAmpPreset();setAmpPresetValue(0,'gain',81);render();setAllEditorCollapse(true)")
        slider = page.locator('.amp-preset-block input[type=range]').first
        slider.scroll_into_view_if_needed()
        box = slider.bounding_box()
        before = page.evaluate('FretFlowHistoryDiagnostics.stats().undo')
        y = box['y'] + box['height'] / 2
        page.mouse.move(box['x'] + box['width'] * .81, y)
        page.mouse.down()
        for position in (.78, .71, .75, .53, .42):
            page.mouse.move(box['x'] + box['width'] * position, y, steps=3)
            page.wait_for_timeout(120)
        page.mouse.up()
        final = page.evaluate('get().ampPresets[0].gain')
        assert page.evaluate('FretFlowHistoryDiagnostics.stats().undo') == before + 1
        assert page.evaluate("replayTabHistory('undo')")
        assert page.evaluate('get().ampPresets[0].gain') == 81
        assert page.evaluate("replayTabHistory('redo')")
        assert page.evaluate('get().ampPresets[0].gain') == final

        slider = page.locator('.amp-preset-block input[type=range]').first
        slider.scroll_into_view_if_needed()
        box = slider.bounding_box()
        y = box['y'] + box['height'] / 2
        before = page.evaluate('FretFlowHistoryDiagnostics.stats().undo')
        page.mouse.move(box['x'] + box['width'] * final / 100, y)
        page.mouse.down()
        page.mouse.move(box['x'] + box['width'] * .65, y, steps=5)
        page.mouse.up()
        assert page.evaluate('FretFlowHistoryDiagnostics.stats().undo') == before + 1
        assert page.evaluate("replayTabHistory('undo')")
        assert page.evaluate('get().ampPresets[0].gain') == final

        page.evaluate("addSection('simpleriff');addRiffNote(0,0,0);riffNote(0,0,0,0,'position','81');setAllEditorCollapse(true);toggleRiffNoteSelection(0,0,0,0,true)")
        page.wait_for_timeout(50)
        slider = page.locator('[data-riff-position]')
        slider.scroll_into_view_if_needed()
        box = slider.bounding_box()
        before = page.evaluate('FretFlowHistoryDiagnostics.stats().undo')
        initial = page.evaluate("get().sections[0].lines[0].measures[0].notes[0].position")
        y = box['y'] + box['height'] / 2
        page.mouse.move(box['x'] + box['width'] * .81, y)
        page.mouse.down()
        for position in (.78, .71, .75, .53, .42):
            page.mouse.move(box['x'] + box['width'] * position, y, steps=3)
            page.wait_for_timeout(120)
        page.mouse.up()
        final = page.evaluate("get().sections[0].lines[0].measures[0].notes[0].position")
        assert page.evaluate('FretFlowHistoryDiagnostics.stats().undo') == before + 1
        assert page.evaluate("replayTabHistory('undo')")
        assert page.evaluate("get().sections[0].lines[0].measures[0].notes[0].position") == initial
        assert page.evaluate("replayTabHistory('redo')")
        assert page.evaluate("get().sections[0].lines[0].measures[0].notes[0].position") == final
    finally:
        context.close()
