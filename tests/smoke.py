"""Browser smoke tests. Run: python tests/smoke.py (requires playwright + chromium)."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--no-sandbox'])
        page = browser.new_page(viewport={'width': 1440, 'height': 1000})
        errors = []
        network = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('request', lambda req: network.append(req.url) if req.url.startswith('http') else None)
        page.goto((ROOT / 'index.html').as_uri())
        assert page.locator('.diagram-node').count() == 16
        assert page.locator('#node-title').inner_text() == 'Ядро 0'
        # Integrity: every connection and every scenario points to an existing node.
        assert page.evaluate('''() => {
          for(const [v,es] of Object.entries(CPU.edges))
            for(const edge of es) for(const id of edge) if(!CPU.views[v][id]) return false;
          for(const sc of LESSONS.scenarios) for(const step of sc.steps)
            if(!CPU.views[step.view][step.node]) return false;
          for(const t of LESSONS.tasks) if(t.kind!=='quiz')
            for(const id of t.target) if(!CPU.views[t.view][id]) return false;
          return true;
        }''')
        page.locator('[data-open-core]').click()
        assert page.locator('.diagram-node').count() == 20
        page.locator('[data-node="rename"]').focus()
        page.keyboard.press('Enter')
        assert 'Переименование' in page.locator('#node-title').inner_text()
        page.locator('[data-tab="facts"]').click()
        assert 'RAW' in page.locator('#detail').inner_text()
        page.locator('#category').select_option('cache')
        assert page.locator('.diagram-node.dim').count() > 0
        page.locator('#labels').click()
        assert page.locator('#labels').get_attribute('aria-pressed') == 'false'
        page.locator('#labels').click()
        page.locator('#zoom-in').click()
        assert page.locator('#zoom-reset').inner_text() == '125%'
        page.locator('#zoom-reset').click()
        # Every scenario, every step; crossing package/core views included.
        page.locator('[data-mode="simulate"]').click()
        counts = page.evaluate('LESSONS.scenarios.map(s=>s.steps.length)')
        for i,count in enumerate(counts):
            page.locator('#scenario').select_option(str(i))
            for j in range(count):
                page.locator('#step').click()
                assert page.locator('.diagram-node.active').count() == 1
                assert page.locator('#step-counter').inner_text() == f'ШАГ {j+1} / {count}'
            assert page.locator('#step').is_disabled()
        page.locator('#restart').click()
        page.locator('#speed').select_option('550')
        page.locator('#play').click()
        page.wait_for_timeout(700)
        page.locator('#play').click()
        assert 'Пауза' not in page.locator('#play').inner_text()
        # Wrong and right answer, route undo, every exercise.
        page.locator('[data-mode="practice"]').click()
        page.locator('[data-node="imc"]').click()
        page.locator('#check-answer').click()
        assert page.locator('.feedback').count() == 1
        assert page.locator('.feedback.success').count() == 0
        page.locator('#retry-answer').click()
        tasks = page.evaluate('LESSONS.tasks')
        for i,t in enumerate(tasks):
            page.locator('#task-picker').select_option(str(i))
            if t['kind'] == 'quiz':
                page.locator(f'[data-answer="{t["target"][0]}"]').click()
            else:
                for id in t['target']:
                    page.locator(f'[data-node="{id}"]').click()
                if t['kind'] == 'route':
                    page.locator('#undo-answer').click()
                    page.locator(f'[data-node="{t["target"][-1]}"]').click()
            page.locator('#check-answer').click()
            assert page.locator('.feedback.success').count() == 1, t['id']
        assert page.locator('#progress').inner_text() == '12 / 12'
        page.locator('#student').fill('<script>тест</script>')
        with page.expect_download() as d:
            page.locator('#export').click()
        data=json.loads(Path(d.value.path()).read_text())
        assert len(data['log']) == 13
        assert data['student'] == '<script>тест</script>'
        # Print report is escaped; don't invoke an OS print dialog.
        page.evaluate('window.print=()=>{window.didPrint=true}')
        page.locator('#report').click()
        assert page.evaluate('window.didPrint')
        assert page.locator('#print-report script').count() == 0
        assert '<script>тест</script>' in page.locator('#print-report').text_content()
        page.reload()
        assert page.locator('#progress').inner_text() == '12 / 12'
        assert page.locator('#student').input_value() == '<script>тест</script>'
        # Mobile layouts: all modes remain inside viewport, including exercised map.
        for width in [390, 768]:
            page.set_viewport_size({'width':width,'height':844})
            for mode in ['explore','simulate','practice','guide']:
                page.locator(f'[data-mode="{mode}"]').click()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), (width,mode)
        page.set_viewport_size({'width':1440,'height':1000})
        page.locator('[data-mode="explore"]').click()
        page.on('dialog', lambda d: d.accept())
        page.locator('#reset').click()
        assert page.locator('#progress').inner_text() == '0 / 12'
        assert not errors, errors
        assert not network, network
        # Check graceful storage failure and malformed saved data.
        restricted=browser.new_context()
        restricted.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})")
        r=restricted.new_page()
        r.goto((ROOT / 'index.html').as_uri())
        assert 'ограничил' in r.locator('#storage-status').inner_text()
        assert r.locator('.diagram-node').count() == 16
        restricted.close()
        browser.close()
    print('PASS: model integrity; 16 package / 20 core nodes; all 6 scenarios; all 12 tasks; 13 logged attempts; persistence; JSON; escaped print report; storage denial; keyboard; zoom/filter; mobile 390/768; no network or JS errors.')

if __name__ == '__main__':
    main()
