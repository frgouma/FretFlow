"""Voltas through the real editor, history, preview and record reopening."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_volta_editor_and_row_alignment(browser):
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
          metaTitle.value='Song';commitCurrentRecordMetadata();
          addSection('chordsection');addChordMeasure(0,0);addChordMeasure(0,0);
          addSection('simpleriff');addRiffMeasureAfter(1,0,0);
          addChordMarker(0,0,0);addChordMarker(0,0,1);
          addRiffMarker(1,0,0);addRiffMarker(1,0,1);
          setAllEditorCollapse(true);
        }""")
        # Exercise the actual onchange handlers, including the render they trigger.
        for selector in ('#chord-marker-type-0-0-0-0', '#chord-marker-type-0-0-1-0',
                         '[data-si="1"][data-mi="0"] [data-riff-annotations="markers"] select',
                         '[data-si="1"][data-mi="1"] [data-riff-annotations="markers"] select'):
            page.locator(selector).select_option('volta')
        assert page.locator('#editor [data-volta-number]').count() == 4
        assert page.locator('#editor [data-chord-marker-position]').count() == 2
        assert page.locator('#editor [data-riff-annotations="markers"]').count() == 2
        for index, value in enumerate(('2', '3', '4', '5')):
            field = page.locator('#editor [data-volta-number]').nth(index)
            field.fill(value)
            field.dispatch_event('change')
        assert page.evaluate('get().sections.slice(0,2).flatMap(s=>s.lines[0].measures.map(m=>m.markers[0].number))') == [2, 3, 4, 5]
        assert page.evaluate("replayTabHistory('undo')")
        assert page.evaluate('get().sections[1].lines[0].measures[1].markers[0].number') == 1
        assert page.evaluate("replayTabHistory('redo')")
        page.evaluate("chordMarker(0,0,0,0,'position','37');riffAnnotation(1,0,0,'markers',0,'position','63');addSection('text');render();setAllEditorCollapse(true)")
        assert page.locator('#textContent-2').count() == 1
        assert page.locator('#editor [data-volta-number]').count() == 4
        # Reopen the record so the complete native editor is constructed again.
        page.evaluate("window.songId=get().id;goHome();select(songId);setAllEditorCollapse(true)")
        assert page.locator('#editor [data-volta-number]').count() == 4
        assert page.locator('#textContent-2').count() == 1
        assert page.evaluate("normalizeFlexibleTabSection(structuredClone(get().sections[1])).lines[0].measures[1].markers[0].number") == 5
        layout = page.evaluate("""() => {
          const mount=FretFlow.renderNativeRecord(get(),projectData.chords);document.body.appendChild(mount);
          const row=mount.querySelector('.song-measure-row.has-volta');
          const measures=[...row.querySelectorAll(':scope > .measure-box')];
          const start=row.querySelector(':scope > .tab-boundary');
          const end=measures.map(m=>m.querySelector('.tab-boundary'));
          const riffs=mount.querySelectorAll('.simple-riff-canvas.has-volta .volta-marker');
          const result={measureTops:measures.map(m=>m.getBoundingClientRect().top),
            chordTops:measures.map(m=>m.querySelector('.measure-chords').getBoundingClientRect().top),
            barTops:[start,...end].map(b=>b.getBoundingClientRect().top),
            chordMarkers:[...row.querySelectorAll('.volta-marker')].map(m=>m.textContent),
            riffMarkers:[...riffs].map(m=>m.textContent),
            chordPosition:row.querySelector('.volta-marker').style.left,
            riffPosition:riffs[0].style.left,
            markerSize:[row.querySelector('.volta-marker').offsetWidth,row.querySelector('.volta-marker').offsetHeight]};
          mount.remove();return result;
        }""")
        for key in ('measureTops', 'chordTops', 'barTops'):
            assert max(layout[key]) - min(layout[key]) < 0.1, layout
        assert layout['chordMarkers'] == ['2.', '3.']
        assert layout['riffMarkers'] == ['4.', '5.']
        assert layout['chordPosition'] == '37%'
        assert float(layout['riffPosition'].removesuffix('px')) > 0
        assert layout['markerSize'] == [24, 20]
        assert not errors, errors
    finally:
        context.close()
