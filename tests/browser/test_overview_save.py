"""Project overview Save uses the working document's existing state and storage."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_overview_save_states(browser):
    context = browser.new_context(service_workers='block', accept_downloads=True)
    context.route('http://**/*', lambda route: route.abort())
    context.route('https://**/*', lambda route: route.abort())
    page = context.new_page()
    page.on('dialog', lambda dialog: dialog.accept())
    try:
        page.goto((ROOT / 'FretFlow.html').as_uri(), wait_until='load')
        page.evaluate("window.showSaveFilePicker=undefined;setProject(FretFlow.createEmptyProject());showProjectInViewer()")
        save = page.locator('#homeSave')
        assert save.is_disabled()
        assert save.get_attribute('title') == 'Gitaarmap opslaan'
        assert save.get_attribute('aria-label') == 'Gitaarmap opslaan'
        assert save.bounding_box()['width'] == page.locator('#homeFullscreen').bounding_box()['width']

        # A normal editor mutation is reflected on returning to the overview.
        page.evaluate("openBuilderNewRecord('native',null,{view:'home'});showProjectInViewer()")
        assert save.is_enabled()
        with page.expect_download() as download:
            save.click()
        assert download.value.suggested_filename.endswith('.fret')
        page.wait_for_function("!hasProjectChanges() && document.querySelector('#homeSave').disabled")

        page.evaluate("openBuilderNewRecord('native',null,{view:'home'});showProjectInViewer();window.showSaveFilePicker=async()=>{throw new DOMException('cancelled','AbortError')}")
        save.click()
        page.wait_for_timeout(100)
        assert save.is_enabled() and page.evaluate('hasProjectChanges()')

        page.evaluate("projectDocument.fileHandle={name:'test.fret',createWritable:async()=>{throw Error('write failed')}}")
        with page.expect_download():
            save.click()
        page.wait_for_function("!projectDocument.fileHandle")
        assert save.is_enabled() and page.evaluate('hasProjectChanges()')

        page.evaluate("projectDocument.fileHandle={name:'test.fret',createWritable:async()=>({write:async data=>window.savedData=data,close:async()=>{}})}")
        save.click()
        page.wait_for_function("document.querySelector('#homeSave').disabled")
        assert page.evaluate("!hasProjectChanges() && JSON.parse(savedData).nativeTabs.length===2")
    finally:
        context.close()
