"""Text body changes must reach both production Viewer surfaces and history."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_text_body_edit_rendering_and_replay(browser):
    context = browser.new_context(service_workers='block')
    context.route('http://**/*', lambda route: route.abort())
    context.route('https://**/*', lambda route: route.abort())
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('dialog', lambda dialog: dialog.accept())
    try:
        page.goto((ROOT / 'FretFlow.html').as_uri(), wait_until='load')
        page.evaluate("""() => {
          createNewProject();activateDataset('native');newNative();
          get().sections.push({type:'text',title:'Verse',width:'full',lines:[{text:'old text'}]});
          deliverLifecycle('baseline',syncEditorSession());render();setAllEditorCollapse(true);
        }""")
        field = page.locator('#textContent-0')
        assert field.input_value() == 'old text'
        field.fill('new <b>bold</b> <i>italic</i> [[m:black|A]]')
        page.wait_for_function("document.querySelector('#preview .text-component-content')?.textContent.includes('new bold italic A')")
        assert page.locator('#preview .text-component-content b').inner_text() == 'bold'
        assert page.locator('#preview .text-component-content i').inner_text() == 'italic'
        assert page.locator('#preview .text-component-content .inline-shape-marker.black').inner_text() == 'A'
        field.blur()
        assert page.evaluate("replayTabHistory('undo')")
        page.wait_for_function("document.querySelector('#preview .text-component-content')?.textContent.includes('old text')")
        assert page.evaluate("replayTabHistory('redo')")
        page.wait_for_function("document.querySelector('#preview .text-component-content')?.textContent.includes('new bold italic A')")
        page.evaluate("window.testTabId=get().id;showProjectInViewer();viewerApplication.openTab(testTabId)")
        assert page.locator('#viewer .text-component-content').first.inner_text().strip() == 'new bold italic A'
        assert not errors, errors
    finally:
        context.close()
