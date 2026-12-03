"""Slide-in notation through the production editor, history, file model and renderer."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_first_note_slide_ins(browser):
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
          metaTitle.value='Slides';commitCurrentRecordMetadata();
          addSection('simpleriff');addRiffNote(0,0,0);riffNote(0,0,0,0,'position','35');
          setAllEditorCollapse(true);
        }""")
        select = page.locator('.riff-note-row select').nth(1)
        for kind in ('slideInUp', 'slideInDown'):
            select.select_option(kind)
            assert page.evaluate('get().sections[0].lines[0].measures[0].notes[0].type') == kind
            assert page.evaluate("replayTabHistory('undo')")
            previous = 'standard' if kind == 'slideInUp' else 'slideInUp'
            assert page.evaluate('get().sections[0].lines[0].measures[0].notes[0].type') == previous
            assert page.evaluate("replayTabHistory('redo')")
            assert page.evaluate('get().sections[0].lines[0].measures[0].notes[0].type') == kind
            assert page.evaluate('readProjectFromFret(fretSerialization()).nativeTabs[0].sections[0].lines[0].measures[0].notes[0].type') == kind
            rendered = page.evaluate("""kind => {
              const mount=FretFlow.renderNativeRecord(get(),projectData.chords);document.body.appendChild(mount);
              const marker=mount.querySelector('.technique-path.'+kind);
              const note=mount.querySelector('.simple-riff-note');
              const result={path:marker.querySelector('path').getAttribute('d'),
                stroke:marker.querySelector('path').getAttribute('stroke-width'),
                background:getComputedStyle(marker).backgroundColor,
                noteBackground:getComputedStyle(note).backgroundColor,
                markerRight:marker.getBoundingClientRect().right,noteLeft:note.getBoundingClientRect().left};
              mount.remove();return result;
            }""", kind)
            assert rendered['path'] == ('M0 8 L16 0' if kind == 'slideInUp' else 'M0 0 L16 8')
            assert rendered['stroke'] == '1.6'
            assert rendered['background'] == 'rgba(0, 0, 0, 0)'
            assert rendered['noteBackground'] == 'rgb(255, 255, 255)'
            assert rendered['markerRight'] <= rendered['noteLeft'] + 1
        page.evaluate("""() => {
          const saved=fretSerialization(),id=get().id;
          setProject(readProjectFromFret(saved),'native');select(id);setAllEditorCollapse(true);
        }""")
        assert page.evaluate('get().sections[0].lines[0].measures[0].notes[0].type') == 'slideInDown'
        assert page.locator('.riff-note-row select').nth(1).input_value() == 'slideInDown'
        assert not errors, errors
    finally:
        context.close()
