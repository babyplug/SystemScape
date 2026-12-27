"""Optional browser checks. Run with python tests/ui.py and Playwright Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = (Path(__file__).resolve().parents[1] / "index.html").as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    for width, height in [(1366, 900), (390, 844), (320, 680)]:
        mobile = width < 600
        page = browser.new_page(viewport={"width": width, "height": height},
                                is_mobile=mobile, has_touch=mobile)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.goto(url)
        loc = page.locator
        def check_layout():
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert "NaN" not in loc("body").inner_text()
        check_layout()
        if os.getenv("SCREENSHOTS"):
            page.screenshot(path=f"/tmp/scape-{width}.png", full_page=True)
        assert loc("#moved").inner_text() == "27"
        assert loc("#stayed").inner_text() == "93"
        assert "66.7%" in loc("#metrics").inner_text()
        assert loc("#keys tr").count() == 120
        def selected(key, owners):
            assert loc('#keys button[aria-pressed="true"]').all_inner_texts() == [key]
            assert loc('#ring [aria-checked="true"]').get_attribute('data-id') == key
            assert loc('#overlay [data-owner]').evaluate_all(
                '(els) => els.map(el=>el.dataset.owner).join("")') == owners
            assert loc('#overlay circle[stroke="white"]').count() == 1
            assert key in loc('#trace').inner_text()

        loc('#keys [data-id="key-003"] td').last.click()
        assert loc('#keys .selected button').inner_text() == "key-003"
        page.keyboard.press("ArrowUp")
        selected("key-002", "CD")
        assert "e549da16" in loc('#trace').inner_text()
        def inputs():
            return loc('#keys tr').evaluate_all(
                'rows=>rows.map(r=>[r.dataset.id,r.cells[1].textContent])')

        def loads(before_ratio, after_ratio):
            assert [v.split()[-1] for v in loc('#load b').all_inner_texts()] == [before_ratio, after_ratio]
            check_layout()

        loads("1.40×", "1.30×")
        original = inputs()
        for copies, owners, previous, current in [
            ("2", "DA", "1.30×", "1.37×"),
            ("4", "AA", "1.37×", "1.93×"),
            ("1", "AD", "1.93×", "1.30×"),
        ]:
            loc("#copies").select_option(copies)
            selected("key-002", owners)
            assert inputs() == original and loc("#seed").input_value() == "480"
            loads(previous, current)
            counts = [list(map(int, row.split(" → "))) for row in loc("#nodes .num").all_inner_texts()]
            assert list(map(sum, zip(*counts))) == [120, 120]
        loc("#reset").click()
        selected("key-002", "CD")
        before = [loc(s).inner_text() for s in ["#order", "#change", "#metrics", "#trace"]]
        loc('#example').click()
        selected("key-25", "BD")
        loads("1.80×", "1.60×")
        assert loc("#keys tr").count() == 5
        assert 'ตามเข็มนาฬิกาเจอ B ที่ 60' in loc('#trace').inner_text()
        assert 'เจอ D ที่ 40' in loc('#trace').inner_text()
        assert 'ย้ายจาก B ไป D' in loc('#trace').inner_text()
        marker = loc('#ring [data-id="key-40"]')
        if mobile:
            marker.tap()
        else:
            marker.click()
        selected("key-40", "BD")
        assert 'ตรงกับ D ที่ 40 พอดี' in loc('#trace').inner_text()
        assert loc('#overlay [data-owner="D"] path').count() == 0
        page.keyboard.press("End")
        selected("key-95", "AA")
        assert loc('#trace').inner_text().count('วนกลับไป A ที่ 20') == 2
        assert 'อยู่ที่เดิม' in loc('#trace').inner_text()
        button = loc('#keys [data-id="key-25"] button')
        if mobile:
            button.tap()
        else:
            button.click()
        selected("key-25", "BD")
        page.keyboard.press("ArrowDown")
        page.keyboard.press("Space")
        selected("key-40", "BD")
        loc('#jump').click()
        assert loc('#ring [aria-checked="true"]').evaluate('el=>el===document.activeElement')
        page.keyboard.press("ArrowLeft")
        selected("key-25", "BD")
        loc("#filter").select_option("same")
        selected("key-10", "AA")
        check_layout()
        loc('#example').click()
        selected("key-002", "CD")
        assert before == [loc(s).inner_text() for s in ["#order", "#change", "#metrics", "#trace"]]
        assert loc('#seed').input_value() == '480'
        loc('[data-node="D"]').click()
        selected("key-002", "DC")
        assert 'ถูกนำออก' in loc('#trace').inner_text()
        loc('#add').click()
        selected("key-002", "CD")
        loc('#example').click()
        loc('#reset').click()
        assert loc('#seed').is_enabled()
        selected("key-002", "CD")
        loc("#filter").select_option("moved")
        assert loc("#keys tr").count() == 27
        loc("#example").click()
        loc("#example").click()
        assert loc("#filter").input_value() == "moved"
        selected("key-002", "CD")
        loc("#filter").select_option("same")
        assert loc("#keys tr").count() == 93
        loc('[data-node="D"]').click()
        assert loc("#moved").inner_text() == "27"
        loc("#add").click()
        assert loc("#moved").inner_text() == "27"
        loc("#copies").select_option("16")
        assert "0.0%" in loc("#metrics .metric").last.inner_text()
        assert loc("#ring title").count() == 64
        loc("#seed").fill("123")
        loc("#count").fill("0")
        loc("#inputs button").click()
        assert loc("#moved").inner_text() == "0"
        check_layout()
        assert loc("#overlay [data-owner]").count() == 0
        assert loc("#jump").is_hidden()
        assert "ไม่มีคีย์" in loc("#trace").inner_text()
        loads("ไม่มีคีย์", "ไม่มีคีย์")
        for node in "CBA":
            loc(f'[data-node="{node}"]').click()
        assert loc('[data-node="D"]').is_disabled()
        loc("#count").fill("11")
        loc("#inputs button").click()
        loads("1.00×", "1.00×")
        assert loc("#nodes .num").inner_text() == "11 → 11"
        for _ in range(7):
            loc("#add").click()
        assert loc("#add").is_disabled()
        loc("#count").fill("1000")
        loc("#inputs button").click()
        loc("#filter").select_option("all")
        assert loc("#keys tr").count() == 1000
        loc("#example").click()
        loc("#example").click()
        assert loc("#seed").input_value() == "123"
        assert loc("#copies").input_value() == "16"
        assert loc("#keys tr").count() == 1000
        loc("#filter").select_option("moved")
        assert loc("#overlay [data-owner]").count() == 0
        assert "ตัวกรอง" in loc("#trace").inner_text()
        loc("#filter").select_option("all")
        assert loc("#ring [aria-checked=true]").count() == 1
        check_layout()
        loc("#reset").click()
        assert loc("#moved").inner_text() == "27"
        assert loc("#seed").input_value() == "480"
        # Exercise the four transitions using real hash coordinates and UI controls.
        assert loc("#transfers li").all_inner_texts() == ["C → D · 27 คีย์ (100.0%)"]
        loc('[data-node="D"]').click()
        assert loc("#transfers li").all_inner_texts() == ["D → C · 27 คีย์ (100.0%)"]
        loc("#seed").fill("808")
        loc("#count").fill("4")
        loc("#inputs button").click()
        assert "0/4 คีย์ (0.0%)" in loc("#movement-total").inner_text()
        assert loc("#transfers li").count() == 0
        loc("#filter").select_option("moved")
        assert loc("#keys tr[data-id]").count() == loc("#overlay [data-owner]").count() == 0
        loc("#filter").select_option("all")
        coords = inputs()
        loc("#copies").select_option("8")
        assert inputs() == coords
        assert "2/4 คีย์ (50.0%)" in loc("#movement-total").inner_text()
        assert "50.0%" in loc("#metrics .metric").first.inner_text()
        pairs = ["A → B · 1 คีย์ (50.0%)", "B → C · 1 คีย์ (50.0%)"]
        assert loc("#transfers li").all_inner_texts() == pairs
        check_layout()

        def routes():
            return loc("#keys tr[data-id]").evaluate_all(
                'rows => rows.map(r => [r.dataset.id, r.cells[2].textContent])')

        all_rows = [["key-001", "A → A"], ["key-002", "A → B"],
                    ["key-003", "B → B"], ["key-004", "B → C"]]
        assert routes() == all_rows
        for mode, rows in [("moved", all_rows[1::2]), ("same", all_rows[::2])]:
            loc("#filter").select_option(mode)
            assert routes() == rows and loc("#total").inner_text() == "(2)"
            assert loc("#transfers li").all_inner_texts() == pairs
            for key, path in rows:
                button = loc(f'#keys [data-id="{key}"] button')
                button.tap() if mobile else button.click()
                selected(key, path.replace(" → ", ""))
                assert path in loc("#trace strong").inner_text()
                check_layout()
        loc("#filter").select_option("all")
        selected("key-003", "BB")
        loc("#count").fill("0")
        loc("#inputs button").click()
        assert "ไม่มีข้อมูล" in loc("#movement-total").inner_text()
        assert not routes() and loc("#transfers li").count() == 0
        assert loc("#overlay [data-owner]").count() == 0
        check_layout()
        # Same ring, two workloads. Check displayed per-node totals and bar scales.
        loc("#reset").click()
        loc("#count").fill("5")
        loc("#inputs button").click()
        loc('#keys [data-id="key-004"] button').click()
        selected("key-004", "DD")
        sample = inputs()
        def chart(keys, rates, owner=None):
            rows = loc("#traffic-rows .traffic-row")
            assert rows.count() == len(keys)
            for idx, (n, rate) in enumerate(zip(keys, rates)):
                row = rows.nth(idx)
                assert row.locator("small").count() == int(idx == owner)
                for col, value, total in [(2, n, sum(keys)), (3, rate, sum(rates))]:
                    cell = row.locator(f":scope > div:nth-child({col})")
                    assert float(cell.inner_text().replace(",", "")) == value
                    width = cell.locator(".bar div").evaluate("el => parseFloat(el.style.width)")
                    assert abs(width - (100 * value / total if total else 0)) < 0.001
                assert row.evaluate("r=>r.children[1].getBoundingClientRect().right <= r.children[2].getBoundingClientRect().left")
            check_layout()

        chart([0, 2, 1, 2], [0, 400, 200, 400])
        loc("#mode").select_option("hot")
        loc("#hot-key").select_option("key-002")
        assert "600 RPS" in loc("#rates").inner_text()
        assert "4 คีย์รับคีย์ละ 100 RPS" in loc("#rates").inner_text()
        chart([0, 2, 1, 2], [0, 200, 100, 700], 3)
        selected("key-004", "DD")
        assert inputs() == sample
        loc("#copies").select_option("2")
        assert inputs() == sample and loc("#seed").input_value() == "480"
        selected("key-004", "DA")
        chart([2, 2, 0, 1], [700, 200, 0, 100], 0)
        loc("#filter").select_option("moved")
        loc("#mode").select_option("equal")
        chart([2, 2, 0, 1], [400, 400, 0, 200])
        selected("key-004", "DA")
        loc("#mode").select_option("hot")
        loc("#rps").fill("500")
        loc("#example").click()
        loc("#mode").select_option("equal")
        loc("#example").click()
        assert loc("#hot-key").input_value() == "key-002"
        assert loc("#filter").input_value() == "moved"
        chart([2, 2, 0, 1], [350, 100, 0, 50], 0)
        for value in ["", "-1", "0.5", "1000000001"]:
            loc("#rps").fill(value)
            assert "กรอก RPS" in loc("#rates").inner_text()
            assert not loc("#traffic-rows .traffic-row").count()
            check_layout()
        loc("#rps").fill("0")
        chart([2, 2, 0, 1], [0, 0, 0, 0], 0)
        loc("#rps").fill("1000")
        loc("#count").fill("1")
        loc("#inputs button").click()
        chart([0, 1, 0, 0], [0, 1000, 0, 0], 1)
        assert "รับทั้งหมด" in loc("#rates").inner_text()
        loc("#count").fill("0")
        loc("#inputs button").click()
        chart([0]*4, [0]*4)
        assert loc("#hot-key").is_disabled() and "ไม่มีคีย์" in loc("#rates").inner_text()
        # RF changes only the selected key's placement on the current ring.
        assert loc("#owners li").count() == 0 and loc("#walk").is_hidden()
        assert "ไม่มีคีย์" in loc("#replica-status").inner_text()
        loc("#reset").click()
        loc('[data-node="D"]').click()
        loc("#seed").fill("119")
        loc("#count").fill("1")
        loc("#inputs button").click()
        loc("#copies").select_option("4")
        loc("#mode").select_option("hot")
        loc("#walk summary").click()

        def placement(expected, steps):
            assert loc("#owners li").all_inner_texts() == [
                ("Primary" if i == 0 else f"Replica {i}") + " · " + node
                for i, node in enumerate(expected)]
            assert loc("#steps li").count() == steps
            assert loc("#steps .skipped").count() == steps - len(expected)
            check_layout()

        placement("ABC", 5)
        assert [s[0] for s in loc("#steps li").all_inner_texts()] == list("AABAC")
        assert "ครบตาม RF" in loc("#replica-status").inner_text()
        if os.getenv("SCREENSHOTS"):
            loc(".placement").screenshot(path=f"/tmp/placement-{width}.png")
        def state():
            return (inputs(), loc("#seed").input_value(), loc("#trace").inner_text(),
                    loc("#traffic-rows").inner_text(), loc("#movement").inner_text())
        prior = state()
        loc("#rf").select_option("1")
        placement("A", 1)
        loc("#rf").select_option("8")
        placement("ABC", 12)
        assert "ขาด 5 สำเนา" in loc("#replica-status").inner_text()
        assert state() == prior
        loc("#rf").select_option("3")
        loc('[data-node="C"]').click()
        selected("key-001", "AA")
        placement("AB", 8)
        assert "ขาด 1 สำเนา" in loc("#replica-status").inner_text()
        loc("#filter").select_option("moved")
        assert not loc("#owners li").count() and loc("#walk").is_hidden()
        loc("#filter").select_option("all")
        loc("#example").click()
        loc("#rf").select_option("2")
        loc('#keys [data-id="key-40"] button').click()
        placement("DB", 2)
        loc('#keys [data-id="key-95"] button').click()
        placement("AD", 2)
        loc("#example").click()
        assert loc("#rf").input_value() == "3"
        placement("AB", 8)
        # Liveness changes preserve physical membership and the selected route.
        def toggle(node):
            button = loc(f'[data-machine="{node}"]')
            button.tap() if mobile else button.click()

        def counts(full, degraded, unavailable):
            assert [int(loc("#"+name).inner_text()) for name in
                    ["full", "degraded", "unavailable"]] == [full, degraded, unavailable]
            check_layout()

        loc("#reset").click()
        counts(120, 0, 0)
        selected("key-002", "CD")
        toggle("A")
        counts(27, 93, 0)
        toggle("B")
        counts(0, 52, 68)
        loc("#filter").select_option("unavailable")
        assert len(routes()) == 68
        assert "อ่านไม่ได้" in loc("#read-key").inner_text()
        loc("#filter").select_option("degraded")
        assert len(routes()) == 52
        loc("#reset").click()
        loc('[data-node="D"]').click()
        loc("#seed").fill("119")
        loc("#count").fill("5")
        loc("#inputs button").click()
        loc("#copies").select_option("4")
        counts(5, 0, 0)
        assert loc("#required").input_value() == "2"
        initial = state(), loc(".reads").inner_text(), loc("#owners").inner_text()
        toggle("A")
        counts(0, 5, 0)
        assert "ตอบ 2/3 เครื่อง (B, C)" in loc("#read-key").inner_text()
        toggle("B")
        counts(0, 0, 5)
        assert state() == initial[0] and loc("#owners").inner_text() == initial[2]
        assert "ตอบ 1/3 เครื่อง (C)" in loc("#read-key").inner_text()
        if os.getenv("SCREENSHOTS"):
            loc(".reads").screenshot(path=f"/tmp/reads-{width}.png")
        toggle("B")
        toggle("A")
        assert (state(), loc(".reads").inner_text(), loc("#owners").inner_text()) == initial
        loc("#filter").select_option("full")
        toggle("C")
        counts(0, 5, 0)
        assert not routes() and not loc("#owners li").count()
        assert "ตัวกรอง" in loc("#read-key").inner_text()
        loc("#required").select_option("3")
        counts(0, 0, 5)
        loc("#example").click()
        loc("#required").select_option("1")
        loc("#example").click()
        assert loc("#required").input_value() == "3"
        assert loc('[data-machine="C"]').get_attribute("aria-pressed") == "false"
        toggle("C")
        assert len(routes()) == 5 and "key-001" in loc("#read-key").inner_text()
        loc("#filter").select_option("all")
        loc('[data-node="C"]').click()
        counts(0, 0, 5)
        loc("#required").select_option("2")
        counts(0, 5, 0)
        loc('[data-node="B"]').click()
        counts(0, 0, 5)
        loc("#rf").select_option("1")
        assert loc("#required option").all_inner_texts() == ["1"]
        counts(5, 0, 0)
        toggle("A")
        counts(0, 0, 5)
        loc("#count").fill("0")
        loc("#inputs button").click()
        counts(0, 0, 0)
        assert "ไม่มีคีย์" in loc("#read-total").inner_text()
        assert not loc("#read-key").inner_text()
        loc("#reset").click()
        counts(120, 0, 0)
        assert loc("#filter").input_value() == "all"
        assert loc('#machines [aria-pressed="true"]').count() == 4
        # The budget follows the full comparison, independent of the visible rows.
        def costs():
            return loc("#budget-table tr").evaluate_all(
                "rows => rows.slice(1).map(r => Array.from(r.cells, c => c.textContent))")

        assert costs() == [["C → D", "27", "108", "1.08"], ["รวม", "27", "108", "1.08"]]
        loc("#seed").fill("204")
        loc("#count").fill("500")
        loc("#inputs button").click()
        assert "ไม่มีคีย์ย้าย" in loc("#budget-result").inner_text()
        assert "0 MiB · ขั้นต่ำ 0 วินาที" in loc("#budget-result").inner_text()
        assert loc("#budget-table").is_hidden()
        loc("#copies").select_option("2")
        expected = [["B → D", "75", "300", "3"], ["A → C", "135", "540", "5.4"],
                    ["C → B", "40", "160", "1.6"], ["รวม", "250", "1,000", "10"]]
        assert costs() == expected
        assert "250 คีย์ · 1,000 MiB · ขั้นต่ำ 10 วินาที" in loc("#budget-result").inner_text()
        check_layout()
        if os.getenv("SCREENSHOTS"):
            loc(".budget").screenshot(path=f"/tmp/budget-{width}.png")
        loc("#filter").select_option("same")
        loc("#rf").select_option("4")
        toggle("A")
        prior = state(), loc("#owners").inner_text(), loc("#read-total").inner_text()
        assert costs() == expected
        loc("#size-mib").fill("0.5")
        loc("#bandwidth").fill("2.5")
        assert costs()[-1] == ["รวม", "250", "125", "50"]
        for field, valid in [("#size-mib", "0.5"), ("#bandwidth", "2.5")]:
            for value in ["", "0", "-1", "1e25"]:
                loc(field).fill(value)
                assert loc(field).get_attribute("aria-invalid") == "true"
                assert loc("#budget-table").is_hidden() and not costs()
                assert "ต้องมากกว่า 0" in loc("#budget-result").inner_text()
                check_layout()
            loc(field).fill(valid)
        loc("#bandwidth").fill("1e-20")
        assert "นอกช่วง" in loc("#budget-result").inner_text() and not costs()
        loc("#bandwidth").fill("2.5")
        assert prior == (state(), loc("#owners").inner_text(), loc("#read-total").inner_text())
        loc("#example").click()
        loc("#bandwidth").fill("25")
        loc("#example").click()
        assert costs()[-1] == ["รวม", "250", "125", "50"]
        loc("#count").fill("0")
        loc("#inputs button").click()
        assert "ไม่มีคีย์ในชุดนี้ · 0 MiB · ขั้นต่ำ 0 วินาที" in loc("#budget-result").inner_text()
        assert not costs()
        loc("#reset").click()
        assert loc("#size-mib").input_value() == "4"
        assert loc("#bandwidth").input_value() == "100"
        assert costs()[-1] == ["รวม", "27", "108", "1.08"]
        # S09 is a separate scenario. Preserve a non-default selected key.
        loc('#keys [data-id="key-003"] td').last.click()
        before = state(), loc("#owners").inner_text(), loc("#read-total").inner_text(), costs()
        def timeline():
            return (loc("#timeline-result").inner_text(), loc("#lanes strong").all_inner_texts(),
                    loc("#timeline-events").inner_text())
        initial_timeline = timeline()
        assert initial_timeline[1] == ["A · v2", "B · v2", "C · v1"]
        assert "ข้อมูลเก่า" in initial_timeline[0]
        for role, name in [("spinbutton", "หน่วง B (ms)"), ("spinbutton", "หน่วง C (ms)"),
                           ("combobox", "อ่านจากเครื่อง"), ("spinbutton", "เวลาอ่าน (ms)"),
                           ("slider", "เลื่อนเวลาอ่าน"), ("button", "คืนค่าไทม์ไลน์")]:
            assert page.get_by_role(role, name=name).count() == 1, name
        def check_timeline():
            check_layout()
            assert loc(".timeline").evaluate("""el => [el, ...el.querySelectorAll('table,.lane,.timeline-controls')]
                .every(x => x.scrollWidth <= x.clientWidth + 1)""")
        check_timeline()
        if os.getenv("SCREENSHOTS"):
            loc(".timeline").screenshot(path=f"/tmp/timeline-{width}.png")
        for node, at in [("A", 100), ("B", 180), ("C", 300)]:
            loc("#read-from").select_option(node)
            loc("#read-ms").fill(str(at - 1))
            slider = loc("#read-time")
            assert slider.input_value() == str(at - 1)
            assert f"อ่าน {node} สำเร็จ · v1" in timeline()[0]
            slider.press("ArrowRight")
            assert loc("#read-ms").input_value() == str(at)
            assert f"อ่าน {node} สำเร็จ · v2" in timeline()[0]
            slider.press("ArrowRight")
            assert loc("#read-ms").input_value() == str(at + 1)
            slider.press("Home")
            assert "v1 · ข้อมูลล่าสุด" in timeline()[0]
            slider.press("End")
            assert loc("#read-ms").input_value() == "600"
            check_timeline()
        if mobile:
            slider.tap()
            assert 0 < int(loc("#read-ms").input_value()) < 600
        loc("#read-ms").fill("100")
        loc("#lag-b").fill("0")
        loc("#lag-c").fill("0")
        assert timeline()[1] == ["A · v2", "B · v2", "C · v2"]
        assert loc("#timeline-events tr").last.inner_text().endswith("อ่าน C ได้ v2 · ข้อมูลล่าสุด")
        loc("#lag-b").fill("500")
        assert timeline()[1] == ["A · v2", "B · v1", "C · v2"]
        for target, limit in [("#lag-b", 500), ("#lag-c", 500), ("#read-ms", 600)]:
            for bad in ["", "-1", "1.5", str(limit + 1)]:
                loc(target).fill(bad)
                assert loc(target).get_attribute("aria-invalid") == "true"
                assert loc("#timeline-data").is_hidden() and not loc("#timeline-events tr").count()
                check_timeline()
            loc(target).fill("100")
            assert loc("#timeline-data").is_visible()
        if mobile:
            loc("#timeline-reset").tap()
        else:
            loc("#timeline-reset").press("Enter")
        assert timeline() == initial_timeline
        assert before == (state(), loc("#owners").inner_text(), loc("#read-total").inner_text(), costs())
        loc("#count").fill("0")
        loc("#inputs button").click()
        assert timeline() == initial_timeline
        loc("#read-ms").fill("300")
        assert "v2 · ข้อมูลล่าสุด" in timeline()[0]
        loc("#reset").click()
        assert timeline() == initial_timeline
        check_timeline()
        # S10: change only the isolated quorum. Keep S09 non-default.
        loc('#keys [data-id="key-003"] td').last.click()
        loc("#read-ms").fill("299")
        prior = state(), timeline(), costs(), loc("#owners").inner_text(), loc("#read-total").inner_text()
        def q(name):
            return loc("#q-" + name)
        def pick(name):
            q(name).tap() if mobile else q(name).click()
        def box(action, node):
            return page.get_by_role("checkbox", name=f"{action} {node}", exact=True)
        def quorum_layout():
            check_layout()
            assert loc(".quorum").evaluate("""el => [el, ...el.querySelectorAll('table,.q-results,.q-controls')]
                .every(x => x.scrollWidth <= x.clientWidth + 1)""")
        def quorum_state():
            return (tuple(q(k).input_value() for k in ["n", "r", "w"]),
                    q("members").inner_text(), loc(".q-results").inner_text())
        initial_q = quorum_state()
        assert initial_q[0] == ("4", "2", "2")
        assert "R + W = N" in q("bound").inner_text() and "ข้อมูลเก่า" in q("read").inner_text()
        assert "0 เครื่อง" in q("actual").inner_text()
        quorum_layout()
        for name in ["จำนวนเครื่อง N", "ขั้นต่ำอ่าน R", "ขั้นต่ำเขียน W"]:
            assert page.get_by_role("spinbutton", name=name, exact=True).count() == 1
        pick("overlap")
        assert "ไม่รับประกัน" in q("bound").inner_text()
        assert "v2" in q("read").inner_text() and "ข้อมูลล่าสุด" in q("read").inner_text()
        assert loc('#q-members [data-set="both"] th').all_inner_texts() == ["B"]
        pick("guarantee")
        assert "อย่างน้อย 1 เครื่อง" in q("bound").inner_text()
        assert "1 เครื่อง · C" in q("actual").inner_text()
        assert loc('#q-members [data-set="both"] td').all_inner_texts()[-2:] == ["W∩R", "v2"]
        if os.getenv("SCREENSHOTS"):
            loc(".quorum").screenshot(path=f"/tmp/quorum-{width}.png")
        ack = box("ตอบรับเขียน", "A")
        ack.press("Space")
        assert ack.evaluate("el => el === document.activeElement")
        assert "เขียนไม่สำเร็จ" in q("write").inner_text()
        assert "v2" in q("read").inner_text() and "สรุปความสดไม่ได้" in q("read").inner_text()
        ack.press("Space")
        read = box("ตอบอ่าน", "C")
        read.tap() if mobile else read.click()
        assert "อ่านไม่สำเร็จ" in q("read").inner_text() and "v" not in q("read").inner_text()
        q("n").fill("1")
        assert quorum_state()[0] == ("1", "1", "1")
        assert loc("#q-members tr").count() == 1 and "0/1" in q("read").inner_text()
        box("ตอบอ่าน", "A").press("Space")
        assert "ข้อมูลล่าสุด" in q("read").inner_text()
        q("n").fill("8")
        assert loc("#q-members tr").count() == 8
        assert loc("#q-members :checked").count() == 2
        assert "R + W < N" in q("bound").inner_text()
        assert not box("ตอบอ่าน", "D").is_checked()
        quorum_layout()
        for node in "ABCDEFGH":
            for action in ["ตอบรับเขียน", "ตอบอ่าน"]:
                assert box(action, node).count() == 1
        pick("disjoint")
        assert quorum_state() == initial_q
        for key, maximum in [("n", 8), ("r", 4), ("w", 4)]:
            for bad in ["", "0", "-1", "1.5", str(maximum + 1)]:
                q(key).fill(bad)
                assert q(key).get_attribute("aria-invalid") == "true"
                assert q("data").is_hidden() and q("error").is_visible()
                quorum_layout()
            q(key).fill("4" if key == "n" else "2")
            assert q("data").is_visible() and q("error").is_hidden()
        pick("guarantee")
        pick("reset")
        assert quorum_state() == initial_q
        assert prior == (state(), timeline(), costs(), loc("#owners").inner_text(), loc("#read-total").inner_text())
        pick("overlap")
        loc("#reset").click()
        assert quorum_state() == initial_q
        assert timeline() == initial_timeline
        quorum_layout()
        def ry(key):
            return loc("#ry-" + key)

        def address_layout():
            check_layout()
            assert loc(".address, .address table, .address td, .address th, .ry-summary div").evaluate_all(
                "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)")

        def address_state():
            return (tuple(ry(k).input_value() for k in ["seed", "delay", "timeout"]),
                    ry("stalled").is_checked(), ry("data").inner_text())

        loc('#keys [data-id="key-003"] td').last.click()
        before_address = (state(), timeline(), quorum_state())
        defaults = address_state()
        for label in ["Seed ที่อยู่", "หน่วง B และ C (ms)", "รอได้สูงสุด (ms)"]:
            assert page.get_by_role("spinbutton", name=label, exact=True).count() == 1
        assert page.get_by_role("checkbox", name="C ไม่ได้รับ v2 เลย").count() == 1
        assert "เก่า 3 · ใหม่ 5" in ry("ordinary").inner_text()
        assert "ใหม่ 8 · หมดเวลา 0 · รอรวม 210 ms" in ry("session").inner_text()
        assert loc("#ry-rows tr").first.locator("td").all_inner_texts() == ["0", "B", "v1", "v2", "120"]
        address_layout()
        ry("timeout").press("ArrowDown")
        assert ry("timeout").input_value() == "119"
        assert "หมดเวลา 1" in ry("session").inner_text()
        assert loc("#ry-rows .ry-expired").count() == 1
        trace = ry("trace").inner_text()
        assert trace.index("หมดเวลา") < trace.index("v2 ถึง B")
        ry("stalled").press("Space")
        assert ry("stalled").is_checked()
        assert "หมดเวลา 4" in ry("session").inner_text()
        ry("seed").fill("8")
        assert "C ไม่ได้รับ v2" in ry("trace").inner_text()
        address_layout()
        if os.getenv("ADDRESS_SCREEN"):
            loc(".address").screenshot(path=f"/tmp/address-{width}.png")
        ry("stalled").tap() if mobile else ry("stalled").click()
        ry("delay").fill("0")
        ry("timeout").fill("0")
        assert loc("#ry-rows .ry-fresh").count() == 16
        trace = ry("trace").inner_text()
        assert trace.index("v2 ถึง C") < trace.index("อ่าน C")
        for k in ["seed", "delay", "timeout"]:
            for bad in ["", "-1", "0.5", "1001"]:
                ry(k).fill(bad)
                assert ry(k).get_attribute("aria-invalid") == "true"
                assert ry("error").is_visible() and ry("data").is_hidden()
                check_layout()
            ry(k).fill("1000")
            assert ry("data").is_visible()
        address_layout()
        ry("reset").tap() if mobile else ry("reset").press("Enter")
        assert address_state() == defaults
        assert before_address == (state(), timeline(), quorum_state())
        ry("seed").fill("0")
        loc("#reset").click()
        assert address_state() == defaults
        address_layout()
        def rr(key):
            return loc("#rr-" + key)

        def repair_layout():
            check_layout()
            assert loc(".repair, .rr-pair > div, .rr-pair li, .rr-controls label").evaluate_all(
                "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)")

        def repair_pick(key):
            rr(key).tap() if mobile else rr(key).click()

        loc('#keys [data-id="key-003"] td').last.click()
        before_repair = (state(), timeline(), quorum_state(), address_state())
        initial_repair = rr("data").inner_text()
        assert "ตรงกันที่ 40 ms" in initial_repair and "ตรงกันที่ 120 ms" in initial_repair
        assert "ตอบใน 10 ms" in initial_repair
        for label in ["เวลาซ่อม (ms)", "หน่วงงาน async (ms)", "ถึงหลังอ่าน (ms)"]:
            assert page.get_by_role("spinbutton", name=label, exact=True).count() == 1
        for label in ["A · v2", "B · v1", "C · v1", "ส่งเพิ่มให้ B"]:
            assert page.get_by_role("combobox", name=label, exact=True).count() == 1
        assert page.get_by_role("checkbox", name="ให้ C ปฏิเสธการซ่อม").count() == 1
        repair_layout()
        repair_pick("hidden")
        assert "อ่านได้ v1" in rr("read").inner_text() and "A ไม่ได้ติดต่อ" in rr("read").inner_text()
        rr("B").select_option("down")
        rr("C").select_option("skip")
        assert "อ่านไม่สำเร็จ" in rr("read").inner_text() and "B ติดต่อไม่ได้" in rr("read").inner_text()
        assert rr("metrics").inner_text().count("ลองเขียน 0") == 2
        rr("newer").press("Enter")
        assert "B มีรุ่นใหม่กว่า ข้าม" in rr("events").inner_text()
        assert rr("metrics").inner_text().count("ยังไม่ตรงกัน") == 2
        assert "ลองเขียน 2 · เปลี่ยนจริง 1" in rr("metrics").inner_text()
        repair_layout()
        if os.getenv("REPAIR_SCREEN"):
            loc(".repair").screenshot(path=f"/tmp/repair-{width}.png")
        repair_pick("tie")
        assert "B รุ่นเท่ากัน ข้าม" in rr("events").inner_text()
        repair_pick("expire")
        assert rr("events").inner_text().count("หมดเวลา") == 4
        rr("cost").press("ArrowDown")
        assert rr("cost").input_value() == "100"
        assert rr("metrics").inner_text().count("เปลี่ยนจริง 2") == 2
        rr("fail").press("Space")
        assert rr("events").inner_text().count("C ปฏิเสธ") == 2
        for key in ["cost", "delay", "after"]:
            for bad in ["", "-1", "0.5", "501"]:
                rr(key).fill(bad)
                assert rr(key).get_attribute("aria-invalid") == "true"
                assert rr("error").is_visible() and rr("data").is_hidden()
                check_layout()
            rr(key).fill("500")
            assert rr("data").is_visible()
        repair_layout()
        repair_pick("reset")
        assert rr("data").inner_text() == initial_repair
        assert before_repair == (state(), timeline(), quorum_state(), address_state())
        repair_pick("expire")
        loc("#reset").click()
        assert rr("data").inner_text() == initial_repair
        repair_layout()
        def z(key):
            return loc("#z-" + key)

        def zone_layout():
            check_layout()
            assert loc(".zones, #z-cards > div, .zones label, .zones th").evaluate_all(
                "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)")

        loc('#keys [data-id="key-003"] td').last.click()
        before_zones = (state(), timeline(), quorum_state(), address_state(), rr("data").inner_text())
        initial_zones = z("data").inner_text()
        assert "ตามวงแหวน 101 · กระจายโซน 120" in initial_zones
        assert loc("#z-cards [data-down=true]").count() == 3
        assert "หาย 2 · เหลือ 1 · ไม่ผ่าน R" in initial_zones
        assert "หาย 1 · เหลือ 2 · ผ่าน R" in initial_zones
        for label in ["Seed โซน", "จำนวนคีย์โซน", "สำเนา RF", "ขั้นต่ำ R"]:
            assert page.get_by_role("spinbutton", name=label, exact=True).count() == 1
        for label in ["ปิดโซน", "ดูตำแหน่งคีย์"]:
            assert page.get_by_role("combobox", name=label, exact=True).count() == 1
        zone_layout()
        if os.getenv("ZONE_SCREEN"):
            loc(".zones").screenshot(path=f"/tmp/zones-{width}.png")
        z("key").press("ArrowDown")
        assert z("key").input_value() == "key-002"
        for outage, passed in enumerate([120, 101, 90, 85]):
            z("outage").select_option(str(outage))
            assert f"ตามวงแหวน {passed} · กระจายโซน 120" in z("summary").inner_text()
            assert z("key").input_value() == "key-002"
        z("seed").fill("4294967295")
        z("rf").fill("8")
        z("required").fill("8")
        assert z("cards").inner_text().count("ขาด 2 สำเนา · ขาด 5 โซน") == 2
        assert loc("#z-hist tr").count() == 7
        zone_layout()
        z("rf").fill("3")
        assert z("required").get_attribute("aria-invalid") == "true"
        z("required").fill("2")
        for key, maximum in [("seed", 4294967295), ("count", 1000), ("rf", 8), ("required", 3)]:
            for bad in ["", "-1", "0.5", str(maximum + 1)]:
                z(key).fill(bad)
                assert z(key).get_attribute("aria-invalid") == "true"
                assert z("error").is_visible() and z("data").is_hidden()
                check_layout()
            z(key).fill("3")
            assert z("data").is_visible()
        z("count").fill("1000")
        z("key").select_option("key-1000")
        z("count").fill("1")
        assert z("key").input_value() == "key-001"
        z("count").fill("0")
        assert z("detail").is_hidden() and "ไม่มีคีย์" in z("summary").inner_text()
        z("reset").tap() if mobile else z("reset").press("Enter")
        assert z("data").inner_text() == initial_zones
        assert before_zones == (state(), timeline(), quorum_state(), address_state(), rr("data").inner_text())
        z("seed").fill("42")
        loc("#reset").click()
        assert z("data").inner_text() == initial_zones
        zone_layout()
        def np(key):
            return loc("#np-" + key)

        def net_layout():
            check_layout()
            assert loc(".partition, #np-route, #np-groups-view > div, .partition label, .partition td").evaluate_all(
                "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)")

        def net_pick(key):
            np(key).tap() if mobile else np(key).click()

        loc('#keys [data-id="key-003"] td').last.click()
        z("key").select_option("key-003")
        before_net = (state(), timeline(), quorum_state(), address_state(), rr("data").inner_text(), z("data").inner_text())
        initial_net = np("data").inner_text()
        assert "เข้า C · ไม่มีสำเนา" in initial_net and "เข้าถึง 2 สำเนา" in initial_net
        assert loc("#np-paths tr").count() == 6
        for role, labels in [("textbox", ["กลุ่มเครือข่าย", "เครื่องเก็บสำเนา"]),
                             ("combobox", ["จุดเข้า"]),
                             ("spinbutton", ["เป้าหมาย RF", "เกณฑ์อ่าน R", "เกณฑ์เขียน W"])]:
            for label in labels:
                assert page.get_by_role(role, name=label, exact=True).count() == 1
        net_layout()
        net_pick("uneven")
        assert "อ่าน R 2 ไม่ผ่าน" in np("route").inner_text()
        assert "กลุ่ม BE · 2 เครื่อง" in np("groups-view").inner_text()
        if os.getenv("NET_SCREEN"):
            loc(".partition").screenshot(path=f"/tmp/net-{width}.png")
        np("ingress").press("ArrowUp")
        assert "เข้า B · มีสำเนา" in np("route").inner_text()
        assert loc("#np-paths [aria-current] th").inner_text() == "▶ B"
        np("w").press("ArrowUp")
        assert "อ่าน R 2 ผ่าน · เขียน W 3 ไม่ผ่าน" in np("route").inner_text()
        np("ingress").select_option("C")
        net_pick("isolate")
        assert "เข้าถึง 0 สำเนา" in np("route").inner_text()
        net_pick("heal")
        assert np("owners").input_value() == "ABE" and "เขียน W 3 ผ่าน" in np("route").inner_text()
        net_pick("even")
        np("groups").fill("A/B/C/D/E/F")
        assert loc("#np-groups-view > div").count() == 6
        np("rf").fill("8")
        np("owners").fill("abcdef")
        net_pick("heal")
        assert "ขาด 2 จาก RF 8" in np("route").inner_text()
        net_layout()
        net_pick("reset")
        for key, bad_values in [("groups", ["", "ABC//DEF", "ABC/DE", "ABA/CDEF", "ABC/DEG"]),
                                ("owners", ["", "AA", "AX", "ABCD"]),
                                ("rf", ["", "0", "9", "2.5"]), ("r", ["", "0", "4", "1.5"]),
                                ("w", ["", "0", "4", "1.5"])]:
            for bad in bad_values:
                np(key).fill(bad)
                assert np(key).get_attribute("aria-invalid") == "true"
                assert np("data").is_hidden() and np("error").is_visible()
                check_layout()
            np("reset").press("Enter")
            assert np("data").inner_text() == initial_net
        assert before_net == (state(), timeline(), quorum_state(), address_state(), rr("data").inner_text(), z("data").inner_text())
        net_pick("heal")
        loc("#reset").click()
        assert np("data").inner_text() == initial_net
        net_layout()
        def cf(key):
            return loc("#cf-" + key)

        def conflict_layout():
            check_layout()
            assert loc(".conflict, .cf-pair > div, .conflict label, .conflict td, .conflict th").evaluate_all(
                "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)")

        def cf_pick(key):
            cf(key).tap() if mobile else cf(key).click()

        loc('#keys [data-id="key-003"] td').last.click()
        z("key").select_option("key-003")
        net_pick("uneven")
        def prior_conflict():
            return (state(), timeline(), quorum_state(), address_state(), rr("data").inner_text(),
                    z("data").inner_text(), np("data").inner_text())
        before_cf = prior_conflict()
        initial_cf = cf("data").inner_text()
        for label in ["ยอดเริ่มต้น", "ปรับยอด A", "ปรับยอด B", "เวลา A", "เวลา B"]:
            assert page.get_by_role("spinbutton", name=label, exact=True).count() == 1
        for label in ["ลำดับรับ", "ส่งรายการแรกซ้ำ"]:
            assert page.get_by_role("combobox", name=label, exact=True).count() == 1
        assert "LWW · 6 ชิ้น" in initial_cf and "รวมรายการ · 3 ชิ้น" in initial_cf
        assert "ทิ้งยอดจาก A-1" in initial_cf and cf("warning").is_hidden()
        assert loc("#cf-trace tr").last.locator("td").all_inner_texts() == ["A-1", "ข้ามซ้ำ", "6 (B-1)", "3"]
        conflict_layout()
        cf("order").press("ArrowDown")
        assert loc("#cf-trace tr").last.locator("td").first.inner_text() == "B-1"
        cf("replay").select_option("conflict")
        assert cf("data").is_hidden() and "ID B-1 ซ้ำ" in cf("error").inner_text()
        cf("replay").select_option("none")
        assert loc("#cf-trace tr").count() == 2
        cf_pick("negative")
        assert cf("warning").is_visible() and "รวมรายการ · -1 ชิ้น" in cf("results").inner_text()
        assert "LWW · 0 ชิ้น" in cf("results").inner_text()
        conflict_layout()
        if os.getenv("STOCK_SCREEN"):
            loc(".conflict").screenshot(path=f"/tmp/stock-{width}.png")
        cf("tie").press("Enter")
        assert "เลือก B-1" in cf("results").inner_text() and "รวมรายการ · 13" in cf("results").inner_text()
        cf("ta").press("ArrowUp")
        assert "เลือก A-1" in cf("results").inner_text()
        for key in ["base", "a", "b", "ta", "tb"]:
            for bad in ["", "0.5", "1000", "-1000" if key in ["a", "b"] else "-1"]:
                cf(key).fill(bad)
                assert cf(key).get_attribute("aria-invalid") == "true"
                assert cf("data").is_hidden() and cf("error").is_visible()
                check_layout()
            cf(key).fill("0")
        assert "รวมรายการ · 0" in cf("results").inner_text()
        for key in ["base", "a", "b"]:
            cf(key).fill("999")
        assert "2997" in cf("results").inner_text()
        conflict_layout()
        cf_pick("reset")
        assert cf("data").inner_text() == initial_cf
        assert before_cf == prior_conflict()
        cf_pick("negative")
        loc("#reset").click()
        assert cf("data").inner_text() == initial_cf
        conflict_layout()
        def wn(key):
            return loc("#wn-" + key)

        def weighted_layout():
            check_layout()
            assert loc(".weighted, #wn-cards > div, .weighted label, #wn-summary").evaluate_all(
                "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)")

        loc('#keys [data-id="key-003"] td').last.click()
        z("key").select_option("key-003")
        cf_pick("negative")
        previous = (prior_conflict(), cf("data").inner_text())
        initial_weights = wn("data").inner_text()
        for label in ["น้ำหนัก A", "น้ำหนัก B", "น้ำหนัก C", "ตัวคูณ vnode", "Seed น้ำหนัก", "จำนวนคีย์ถ่วงน้ำหนัก"]:
            assert page.get_by_role("spinbutton", name=label, exact=True).count() == 1
        assert "529 จาก 1000 คีย์ (52.9%)" in initial_weights and "3.18 → 1.33" in initial_weights
        assert "A → C จำนวน 251" in initial_weights and "เป้า 57.1%" in initial_weights
        assert loc(".wn-track").count() == 6
        weighted_layout()
        if os.getenv("WEIGHT_SCREEN"):
            loc(".weighted").screenshot(path=f"/tmp/weights-{width}.png")
        wn("uniform").tap() if mobile else wn("uniform").press("Enter")
        assert "48 → 48" in wn("summary").inner_text() and "ไม่มีคีย์ย้าย" in wn("pairs").inner_text()
        wn("c").press("ArrowUp")
        assert "48 → 56" in wn("summary").inner_text()
        wn("count").fill("0")
        assert "ไม่มีคีย์" in wn("summary").inner_text() and loc(".wn-track").count() == 0
        assert wn("pairs").inner_text() == ""
        for key, minimum, maximum in [("a", 1, 8), ("b", 1, 8), ("c", 1, 8), ("multiplier", 1, 8),
                                      ("seed", 0, 4294967295), ("count", 0, 1000)]:
            for bad in ["", str(minimum - 1), "1.5", str(maximum + 1)]:
                wn(key).fill(bad)
                assert wn(key).get_attribute("aria-invalid") == "true"
                assert wn("error").is_visible() and wn("data").is_hidden()
                check_layout()
            wn(key).fill(str(maximum))
            assert wn("data").is_visible()
        assert "192 → 192" in wn("summary").inner_text()
        weighted_layout()
        wn("reset").tap() if mobile else wn("reset").click()
        assert wn("data").inner_text() == initial_weights
        assert previous == (prior_conflict(), cf("data").inner_text())
        wn("seed").fill("17")
        loc("#reset").click()
        assert wn("data").inner_text() == initial_weights
        weighted_layout()
        def hs(key):
            return loc("#hs-" + key)

        def splitting_layout():
            check_layout()
            assert loc(".splitting, #hs-results > div, .splitting label, .splitting td, .splitting th").evaluate_all(
                "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)")

        loc('#keys [data-id="key-003"] td').last.click()
        z("key").select_option("key-003")
        wn("seed").fill("177")
        previous = (prior_conflict(), cf("data").inner_text(), wn("data").inner_text())
        initial_split = hs("data").inner_text()
        for label in ["จำนวนชาร์ด K", "จำนวนครั้งที่เพิ่ม", "Seed ตัวนับ", "vnode ต่อเครื่อง"]:
            assert page.get_by_role("spinbutton", name=label, exact=True).count() == 1
        assert page.get_by_role("combobox", name="คีย์ตัวนับ", exact=True).count() == 1
        assert initial_split.count("ยอดรวม 1000") == 2
        assert "เขียนสูงสุด 250" in initial_split and "อ่าน 4 ชาร์ด จาก 4 เครื่อง" in initial_split
        assert loc("#hs-shards td:first-of-type").all_text_contents() == list("BDCA")
        splitting_layout()
        hs("together").tap() if mobile else hs("together").press("Enter")
        assert hs("key").input_value() == "key-005"
        assert "C ถือ 4 ชาร์ด" in hs("note").inner_text()
        assert hs("results").inner_text().count("เขียนสูงสุด 1000") == 2
        assert "อ่าน 4 ชาร์ด จาก 1 เครื่อง" in hs("results").inner_text()
        if os.getenv("SPLIT_SCREEN"):
            loc(".splitting").screenshot(path=f"/tmp/split-{width}.png")
        loc(".splitting summary").press("Enter")
        assert hs("shards").is_hidden()
        hs("reset").click()
        assert hs("shards").is_visible()
        hs("parts").press("ArrowUp")
        assert loc("#hs-shards tr").count() == 5
        hs("parts").fill("1")
        assert "K = 1" in hs("note").inner_text()
        hs("key").select_option("key-010")
        assert loc("#hs-shards th").inner_text() == "key-010"
        hs("writes").fill("0")
        assert hs("results").inner_text().count("ส่งงานเขียนไป 0 เครื่อง") == 2
        for key, minimum, maximum in [("parts", 1, 32), ("writes", 0, 100000),
                                      ("seed", 0, 4294967295), ("copies", 1, 64)]:
            for bad in ["", str(minimum - 1), "1.5", str(maximum + 1)]:
                hs(key).fill(bad)
                assert hs(key).get_attribute("aria-invalid") == "true"
                assert hs("error").is_visible() and hs("data").is_hidden()
                check_layout()
            hs(key).fill(str(maximum))
            assert hs("data").is_visible()
        assert loc("#hs-shards tr").count() == 32
        assert hs("results").inner_text().count("ยอดรวม 100000") == 2
        splitting_layout()
        hs("reset").tap() if mobile else hs("reset").click()
        assert hs("data").inner_text() == initial_split
        assert previous == (prior_conflict(), cf("data").inner_text(), wn("data").inner_text())
        hs("writes").fill("1")
        loc("#reset").click()
        assert hs("data").inner_text() == initial_split
        splitting_layout()
        def rm(key):
            return loc("#rm-" + key)

        def migration_layout():
            check_layout()
            assert loc(".rolling, .rm-scroll, .rolling label, .rolling td, .rolling th").evaluate_all(
                "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)")

        def rm_pick(key):
            rm(key).tap() if mobile else rm(key).click()

        loc('#keys [data-id="key-003"] td').last.click()
        z("key").select_option("key-003")
        hs("together").click()
        def before_rolling():
            return (prior_conflict(), cf("data").inner_text(), wn("data").inner_text(),
                    hs("data").inner_text(), costs())
        previous = before_rolling()
        initial_rolling = rm("data").inner_text()
        for label in ["ค้างเริ่มต้น (MiB)", "แบนด์วิดท์ (MiB/s)", "กันให้ทราฟฟิกปกติ (%)",
                      "เพดานต่อชุด (MiB)", "ข้อมูลเพิ่ม (MiB/s)", "เพิ่มนาน (วินาที)", "จำลองถึง (วินาที)"]:
            assert page.get_by_role("spinbutton", name=label, exact=True).count() == 1
        assert page.get_by_role("checkbox", name="เพิ่มต่อเนื่องไม่หยุด").count() == 1
        assert "ย้ายเสร็จใน 6 วินาที" in initial_rolling
        assert loc("#rm-rows tr").last.locator("td").all_text_contents() == ["5", "0", "5", "5", "0"]
        migration_layout()
        if os.getenv("ROLLING_SCREEN"):
            loc(".rolling").screenshot(path=f"/tmp/rolling-{width}.png")
        rm("reserve").press("ArrowUp")
        assert "กันไว้ 6 MiB/s" in rm("budget").inner_text()
        rm_pick("equal")
        assert "ค้าง 60 MiB" in rm("result").inner_text() and rm("duration").is_disabled()
        assert "ระบายยอดค้างเดิมไม่ได้" in rm("warning").inner_text()
        rm_pick("growing")
        assert "ค้าง 110 MiB" in rm("result").inner_text()
        rm_pick("stop")
        assert "ค้าง 80 MiB" in rm("result").inner_text()
        assert "ไม่มีงบโอน" in rm("warning").inner_text()
        rm_pick("reset")
        rm("backlog").fill("0")
        rm("continuous").press("Space")
        assert "ยังไม่เสร็จ" in rm("result").inner_text() and "ค้าง 0 MiB" in rm("result").inner_text()
        rm("dirty").fill("0")
        assert "เสร็จใน 0 วินาที" in rm("result").inner_text() and loc(".rm-scroll").is_hidden()
        rm_pick("reset")
        for key, maximum in [("backlog", 9999), ("bandwidth", 999), ("reserve", 100), ("batch", 999),
                             ("dirty", 999), ("duration", 120), ("horizon", 120)]:
            for bad in ["", "-1", "0.5", str(maximum + 1)]:
                rm(key).fill(bad)
                assert rm(key).get_attribute("aria-invalid") == "true"
                assert rm("error").is_visible() and rm("data").is_hidden()
                check_layout()
            rm(key).fill(str(maximum))
            assert rm("data").is_visible()
        assert loc("#rm-rows tr").count() == 120 and "129879" in rm("result").inner_text()
        migration_layout()
        loc(".rm-scroll").press("End")
        rm_pick("reset")
        assert rm("data").inner_text() == initial_rolling
        assert previous == before_rolling()
        rm_pick("stop")
        loc("#reset").click()
        assert rm("data").inner_text() == initial_rolling
        migration_layout()
        def lr(key):
            return loc("#lr-" + key)

        def live_layout():
            check_layout()
            assert loc(".reshard, #lr-status, .reshard label, .reshard td, .reshard th").evaluate_all(
                "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)")

        def live_pick(key):
            lr(key).tap() if mobile else lr(key).click()

        loc('#keys [data-id="key-003"] td').last.click()
        z("key").select_option("key-003")
        rm_pick("growing")
        previous = (before_rolling(), rm("data").inner_text())
        initial_live = loc(".reshard").inner_text()
        assert page.get_by_role("spinbutton", name="ราคาใหม่ (บาท)", exact=True).count() == 1
        assert page.get_by_role("combobox", name="เลือก SKU", exact=True).count() == 1
        live_layout()
        live_pick("switch")
        assert "ปฏิเสธ" in lr("message").inner_text()
        for bad in ["", "-1", "1.5", "10000"]:
            lr("price").fill(bad)
            lr("write").click()
            assert lr("error").is_visible() and lr("price").get_attribute("aria-invalid") == "true"
            assert "แก้ราคา 0/30" in lr("counts").inner_text()
            live_layout()
        lr("price").fill("110")
        live_pick("write")
        lr("step").press("Enter")
        lr("key").press("ArrowDown")
        assert lr("price").input_value() == "200"
        lr("price").fill("220")
        live_pick("write")
        for _ in range(3):
            live_pick("step")
        sku = loc("#lr-items tr").nth(1)
        assert sku.locator("td").all_text_contents() == ["220 · v2", "200 · v1", "200 · v1", "B ตามไม่ทัน"]
        lr("price").fill("225")
        live_pick("write")
        live_pick("step")
        assert "รอ 1" in lr("counts").inner_text()
        live_pick("switch")
        assert "ปฏิเสธ" in lr("message").inner_text()
        assert "#2 SKU-2" in lr("pending").inner_text()
        live_layout()
        if os.getenv("LIVE_SCREEN"):
            loc(".reshard").screenshot(path=f"/tmp/live-{width}.png")
        live_pick("step")
        assert "พร้อมสลับ" in lr("phase").inner_text()
        lr("price").press("ArrowUp")
        lr("write").press("Enter")
        assert "พร้อมสลับ" not in lr("phase").inner_text()
        live_pick("step")
        live_pick("switch")
        assert "อ่านและเขียนที่ B" in lr("phase").inner_text()
        assert lr("step").is_disabled() and lr("switch").is_disabled()
        lr("price").fill("9999")
        live_pick("write")
        assert sku.locator("td").all_text_contents() == ["226 · v4", "200 · v1", "9999 · v5", "A เก่า"]
        assert loc("#lr-trace li").count() == 10
        live_layout()
        live_pick("reset")
        assert loc(".reshard").inner_text() == initial_live
        assert previous == (before_rolling(), rm("data").inner_text())
        live_pick("step")
        loc("#reset").click()
        assert loc(".reshard").inner_text() == initial_live
        live_layout()
        def cd(key):
            return loc("#cd-" + key)

        def cooldown_layout():
            check_layout()
            assert loc(".cooldown, #cd-results > div, .cooldown label, .cooldown td, .cooldown th").evaluate_all(
                "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)")

        def cd_pick(key):
            cd(key).tap() if mobile else cd(key).click()

        loc('#keys [data-id="key-003"] td').last.click()
        z("key").select_option("key-003")
        live_pick("step")
        previous = (before_rolling(), rm("data").inner_text(), loc(".reshard").inner_text())
        initial_cd = cd("data").inner_text()
        for role, label in [("spinbutton", "รอเพิ่ม (รอบ)"), ("spinbutton", "Seed โหลด"),
                            ("combobox", "ติดตามคีย์"), ("textbox", "โหลดแต่ละรอบ")]:
            assert page.get_by_role(role, name=label, exact=True).count() == 1
        assert "ย้าย 350 ครั้ง" in initial_cd and "ย้ายกลับ 35 คีย์" in initial_cd
        assert "โหลดเกิน 5/10 รอบ" in initial_cd and "key-004 เริ่มที่ B" in initial_cd
        cooldown_layout()
        if os.getenv("COOLDOWN_SCREEN"):
            loc(".cooldown").screenshot(path=f"/tmp/cooldown-{width}.png")
        cd("key").press("ArrowDown")
        cd_pick("spike")
        assert "key-005" in cd("caption").inner_text()
        assert cd("results").inner_text().count("ย้าย 110 ครั้ง") == 2
        assert "โหลดเกิน 1/12" in cd("results").inner_text()
        cd("wait").fill("0")
        assert loc("#cd-rows tr").evaluate_all(
            "rows => rows.every(row => row.cells[2].innerText === row.cells[3].innerText)")
        cd("wait").press("ArrowUp")
        cd_pick("wave")
        assert "key-005" in cd("caption").inner_text()
        for name, bads, good in [("wait", ["", "6", "0.5", "-1"], "5"),
                                 ("seed", ["", "-1", "4294967296", "1.5"], "4294967295"),
                                 ("loads", ["", "1,", "2,,3", "1.5", "1000", "-1", "x", "1,"*20+"2"], "999,"*19+"999")]:
            for bad in bads:
                cd(name).fill(bad)
                assert cd(name).get_attribute("aria-invalid") == "true"
                assert cd("error").is_visible() and cd("data").is_hidden()
                check_layout()
            cd(name).fill(good)
            assert cd("data").is_visible()
        assert loc("#cd-rows tr").count() == 20
        cooldown_layout()
        cd_pick("reset")
        assert cd("data").inner_text() == initial_cd
        assert previous == (before_rolling(), rm("data").inner_text(), loc(".reshard").inner_text())
        cd_pick("spike")
        loc("#reset").click()
        assert cd("data").inner_text() == initial_cd
        cooldown_layout()
        def cc(key):
            return loc("#cc-" + key)

        def cache_layout():
            check_layout()
            assert loc(".cold-cache, #cc-results > div, .cold-cache label, .cold-cache td, .cold-cache th").evaluate_all(
                "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)")

        def cc_pick(key):
            cc(key).tap() if mobile else cc(key).click()

        loc('#keys [data-id="key-003"] td').last.click()
        z("key").select_option("key-003")
        cd_pick("spike")
        previous = (before_rolling(), rm("data").inner_text(), loc(".reshard").inner_text(), cd("data").inner_text())
        initial_cache = cc("data").inner_text()
        for label in ["Seed แคช", "จำนวนคีย์แคช", "ช่องต่อเครื่อง", "งบอุ่น C (คีย์)"]:
            assert page.get_by_role("spinbutton", name=label, exact=True).count() == 1
        assert "ย้ายมา C 36/120" in initial_cache and "อุ่น 8 · รับงาน 19" in initial_cache
        assert "ฟื้นรอบ 3" in initial_cache and "ฟื้นรอบ 2" in initial_cache
        assert loc("#cc-rows tr").count() == 13
        assert loc("#cc-rows tr").first.locator("td").all_inner_texts() == ["0 ครั้ง · —", "8 ครั้ง · —"]
        assert loc("#cc-rows tr").nth(1).locator("td").all_inner_texts() == ["9 ครั้ง · 82%", "4 ครั้ง · 92%"]
        cache_layout()
        if os.getenv("CACHE_SCREEN"):
            loc(".cold-cache").screenshot(path=f"/tmp/cache-{width}.png")
        cc("budget").press("ArrowDown")
        assert "อุ่น 7" in cc("results").inner_text()
        cc_pick("small")
        assert cc("results").inner_text().count("ยังไม่ฟื้น") == 2
        cc_pick("all")
        assert "อุ่น 36 · รับงาน 0" in cc("results").inner_text()
        loc(".cold-cache summary").press("Enter")
        assert len(cc("list").inner_text().split(", ")) == 36
        cache_layout()
        loc(".cold-cache summary").press("Enter")
        cc("seed").fill("0")
        cc("count").fill("1")
        assert "ย้ายมา C 0/1" in cc("work").inner_text()
        cc("count").fill("0")
        assert "ไม่มีคีย์" in cc("work").inner_text()
        assert cc("results").inner_text().count("ไม่มีข้อมูล") == 2
        for name, maximum in [("count", 200), ("seed", 4294967295), ("budget", 200), ("capacity", 200)]:
            for bad in ["", "-1", "1.5", str(maximum + 1)]:
                cc(name).fill(bad)
                assert cc(name).get_attribute("aria-invalid") == "true"
                assert cc("error").is_visible() and cc("data").is_hidden()
                check_layout()
            cc(name).fill(str(maximum))
            assert cc("data").is_visible()
        cc("capacity").fill("0")
        assert cc("results").inner_text().count("รับงาน 600") == 2
        cc_pick("reset")
        assert cc("data").inner_text() == initial_cache
        assert previous == (before_rolling(), rm("data").inner_text(), loc(".reshard").inner_text(), cd("data").inner_text())
        cc_pick("small")
        loc("#reset").click()
        assert cc("data").inner_text() == initial_cache
        cache_layout()
        def rt(key):
            return loc("#rt-" + key)

        def routing_layout():
            check_layout()
            assert loc(".routing, #rt-cards > div, .routing label, .routing td, .routing th").evaluate_all(
                "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)")

        def rt_pick(key):
            rt(key).tap() if mobile else rt(key).click()

        loc('#keys [data-id="key-003"] td').last.click()
        z("key").select_option("key-003")
        cc_pick("small")
        previous = (before_rolling(), rm("data").inner_text(), loc(".reshard").inner_text(),
                    cd("data").inner_text(), cc("data").inner_text())
        def routing_state():
            return (rt("summary").inner_text(), rt("results").inner_text(), rt("id").input_value(), rt("cards").inner_text())
        initial_rt = routing_state()
        for label in ["Seed คำขอ", "จำนวนคำขอ", "ระยะห่างเฉลี่ยจำลอง"] + [
                f"{field} {node} (ms)" for field in ["ทำงาน", "เครือข่าย"] for node in "ABC"]:
            assert page.get_by_role("spinbutton", name=label, exact=True).count() == 1
        assert page.get_by_role("combobox", name="ติดตามคำขอ", exact=True).count() == 1
        assert loc("#rt-results tr td:last-child").all_text_contents() == ["935", "4476", "37"]
        assert "28 + 18 + 1 = 47" in rt("cards").inner_text()
        routing_layout()
        if os.getenv("ROUTE_SCREEN"):
            loc(".routing").screenshot(path=f"/tmp/route-{width}.png")
        rt("id").press("ArrowDown")
        assert rt("id").input_value() == "4"
        rt_pick("burst")
        assert loc("#rt-results tr td:last-child").all_text_contents() == ["108", "25", "108"]
        assert "คิวสั้นสุด → C" in rt("cards").inner_text()
        rt("count").fill("0")
        assert "ไม่มีคำขอ" in rt("summary").inner_text() and rt("detail").is_hidden()
        assert loc("#rt-results tr td:last-child").all_text_contents() == ["—"] * 3
        for name, low, high in [("count", 0, 1000), ("gap", 0, 20), ("seed", 0, 4294967295)] + [
                (k, 1, 100) for k in "abc"] + [("n"+k, 0, 100) for k in "abc"]:
            for bad in ["", str(low - 1), "1.5", str(high + 1)]:
                rt(name).fill(bad)
                assert rt(name).get_attribute("aria-invalid") == "true"
                assert rt("error").is_visible() and rt("data").is_hidden()
                check_layout()
            rt(name).fill(str(high))
            assert rt("data").is_visible()
        rt("gap").fill("0")
        rt("id").select_option("1000")
        assert "99900 + 100 + 100 = 100100" in rt("cards").inner_text()
        routing_layout()
        rt("count").fill("5")
        assert rt("id").input_value() == "5"
        rt_pick("reset")
        assert routing_state() == initial_rt
        assert previous == (before_rolling(), rm("data").inner_text(), loc(".reshard").inner_text(),
                            cd("data").inner_text(), cc("data").inner_text())
        rt_pick("burst")
        loc("#reset").click()
        assert routing_state() == initial_rt
        routing_layout()
        def rc(key):
            return loc("#rc-" + key)

        def challenge_layout():
            check_layout()
            assert loc(".challenge, .challenge label, #rc-choices, #rc-order, #rc-feedback").evaluate_all(
                "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)")

        def rc_pick(key):
            rc(key).tap() if mobile else rc(key).click()

        def concealed():
            assert rc("feedback").text_content() == ""
            assert loc("#rc-ring path").count() == 0
            assert "✓" not in rc("ring").text_content() and "×" not in rc("ring").text_content()
            assert rc("reveal").is_disabled() and rc("next").is_disabled()

        loc('#keys [data-id="key-003"] td').last.click()
        z("key").select_option("key-003")
        rt_pick("burst")
        previous = (before_rolling(), rm("data").inner_text(), loc(".reshard").inner_text(),
                    cd("data").inner_text(), cc("data").inner_text(), routing_state())
        for role, labels in [("spinbutton", ["Seed แบบฝึก"]), ("combobox", ["จำนวนเครื่องแบบฝึก", "ถอดเครื่อง", "ทายปลายทาง"]),
                             ("radio", ["อยู่เครื่องเดิม", "ย้ายเครื่อง"])]:
            for label in labels:
                assert page.get_by_role(role, name=label, exact=True).count() == 1
        original = rc("order").inner_text()
        concealed()
        challenge_layout()
        rc("move").press("Space")
        rc("dest").select_option("D")
        rc("reveal").press("Enter")
        assert "ก่อนถอด B → หลังถอด D" in rc("feedback").inner_text()
        assert "ข้าม B1 → ถึง D0" in rc("feedback").inner_text()
        assert rc("reveal").is_disabled() and rc("move").is_disabled()
        assert "คะแนน 1/6" in rc("progress").inner_text()
        challenge_layout()
        if os.getenv("RING_SCREEN"):
            loc(".challenge").screenshot(path=f"/tmp/challenge-{width}.png")
        for i in range(2, 7):
            rc_pick("next")
            concealed()
            assert f"key-00{i}" in rc("question").inner_text()
            rc_pick("move" if i == 4 else "stay")
            rc_pick("reveal")
            assert f"คะแนน {i}/6" in rc("progress").inner_text()
        assert rc("next").is_disabled() and "จบรอบ" in rc("progress").inner_text()
        assert "วนผ่านศูนย์" in rc("feedback").inner_text()
        rc_pick("replay")
        concealed()
        assert original == rc("order").inner_text() and "คะแนน 0/6" in rc("progress").inner_text()
        rc_pick("new")
        assert rc("seed").input_value() == "5"
        rc("remove").select_option("D")
        rc("size").select_option("2")
        assert rc("remove").input_value() == "B" and loc("#rc-dest option").count() == 2
        rc_pick("move")
        rc_pick("reveal")
        assert "หลังถอด A" in rc("feedback").inner_text()
        for bad in ["", "-1", "1.5", "4294967296"]:
            rc("seed").fill(bad)
            assert rc("seed").get_attribute("aria-invalid") == "true"
            assert rc("error").is_visible() and rc("data").is_hidden()
            check_layout()
        rc("seed").fill("4294967295")
        rc_pick("new")
        assert rc("seed").input_value() == "0"
        rc_pick("reset")
        assert original == rc("order").inner_text()
        assert previous == (before_rolling(), rm("data").inner_text(), loc(".reshard").inner_text(),
                            cd("data").inner_text(), cc("data").inner_text(), routing_state())
        rc_pick("new")
        loc("#reset").click()
        assert original == rc("order").inner_text()
        concealed()
        challenge_layout()
        assert not errors, errors
        page.close()
        print(f"Chromium {browser.version} {width}x{height} passed")
    browser.close()
