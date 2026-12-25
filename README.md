# SystemScape

ห้องทดลอง Consistent Hashing ภาษาไทย ลองเปลี่ยนจำนวนโหนดและดูว่าคีย์ไหนย้ายเจ้าของ เปรียบเทียบกับ modulo โดยใช้ค่าแฮชเดียวกันทุกคีย์

## เปิดใช้งาน

เปิด `index.html` ในเบราว์เซอร์ได้โดยตรง ไม่มีขั้นตอน build และไม่ต้องติดตั้ง dependency เพื่อใช้งาน หากต้องการเสิร์ฟผ่าน localhost ให้รันจากโฟลเดอร์ที่มีไฟล์นี้

    python3 -m http.server 8000 --bind 127.0.0.1

แล้วเปิด [localhost:8000](http://localhost:8000)

## ลองในหนึ่งนาที

1. เริ่มจากตัวอย่างที่เพิ่ม D ต่อท้าย A, B, C ด้วย seed 480 จำนวน 120 คีย์ และหนึ่งตำแหน่งต่อโหนด วงแหวนย้าย 27 คีย์ (22.5%) จาก C ไป D อีก 93 คีย์อยู่ที่เดิม ส่วน modulo ย้าย 80 คีย์ (66.7%)
2. เลือก “เฉพาะที่ย้าย” ในตารางเพื่อดูค่าแฮชและเจ้าของก่อนและหลัง ลบ D แล้วสังเกตว่า 27 คีย์เดิมกลับไป C
3. เปลี่ยน Virtual nodes เป็น 16 ตำแหน่งต่อโหนด สังเกตการกระจายใหม่ จากนั้นเพิ่ม D อีกครั้งเพื่อวัดผลของการเพิ่มโหนดเพียงอย่างเดียว
4. ลองเปลี่ยน seed หรือจำนวนคีย์ แล้วกด “ใช้ชุดคีย์นี้” ระบบใช้โหนดปัจจุบันเป็นฐานใหม่ จึงเริ่มที่ 0 คีย์ย้าย การกด “คืนค่าตัวอย่าง” จะกลับไปยังตัวอย่างเริ่มต้น

## ตรวจเส้นทางย้ายคีย์ด้วย 4 คีย์

1. กด “คืนค่าตัวอย่าง” แล้วลบ D ให้เหลือ A, B, C ตั้ง Seed เป็น 808 และจำนวนคีย์เป็น 4 กด “ใช้ชุดคีย์นี้” จะเห็น 0/4 เพราะวงแหวนก่อนและหลังเหมือนกัน
2. เปลี่ยน Virtual nodes ต่อโหนดจาก 1 เป็น 8 โดยคงชุดคีย์เดิม อ่านคอลัมน์ Consistent hashing ตามลำดับ key-001 ถึง key-004 จะได้ A → A, A → B, B → B, B → C
3. เลือก “เฉพาะที่ย้าย” จะเหลือ key-002 กับ key-004 กดทีละแถวเพื่อเทียบเจ้าของก่อนและหลังบนวงแหวน เลือก “เฉพาะที่อยู่เดิม” เพื่อตรวจ key-001 กับ key-003
4. ตั้งจำนวนคีย์เป็น 0 แล้วกด “ใช้ชุดคีย์นี้” สรุปเส้นทางจะแสดงว่าไม่มีข้อมูล

**อ่านเปอร์เซ็นต์สองแบบ** ย้าย 2 จาก 4 คีย์คิดเป็น 50% ของทั้งชุด ส่วน A → B และ B → C เส้นทางละ 1 จาก 2 คีย์คิดเป็น 50% ของคีย์ที่ย้าย ตัวกรองเปลี่ยนเฉพาะรายการที่เลือกดู สรุปยังนับจากทั้งชุด ลองคืนค่าตัวอย่างเพื่อเทียบกรณีที่ย้าย 27/120 (22.5%) และทุกคีย์ที่ย้ายไปทาง C → D (100%)

## ทดลองโหลดต่อเครื่องจริง

หลังคืนค่าตัวอย่าง ให้เปลี่ยน Virtual nodes จาก 1 เป็น 2 แล้วเป็น 4 โดยคงเครื่อง A–D ไว้ ระบบใช้ seed 480 และค่าแฮชของ 120 คีย์เดิม คีย์ที่เลือกยังอยู่ถ้าตรงกับตัวกรอง ตารางโหลดนับทุกคีย์เสมอ

| ตำแหน่งต่อเครื่อง | A | B | C | D | สูงสุด ÷ เฉลี่ย |
|---|---:|---:|---:|---:|---:|
| 1 | 25 | 39 | 29 | 27 | 1.30× |
| 2 | 24 | 41 | 24 | 31 | 1.37× |
| 4 | 28 | 20 | 14 | 58 | 1.93× |

ค่าเฉลี่ยรอบนี้คือ 120 ÷ 4 = 30 คีย์ต่อเครื่อง แต่ละฝั่งนับเฉพาะเครื่องที่มีอยู่ในฝั่งนั้น รวมเครื่องที่รับศูนย์คีย์ ถ้าไม่มีคีย์เลยจะแสดงขีดแทนอัตราส่วน คำนวณก่อนปัดเศษ ตัวเลขวัดจำนวนคีย์โดยให้ทุกคีย์มีน้ำหนักเท่ากัน ไม่ได้วัดปริมาณคำขอจริง ผลขึ้นกับ seed และชุดคีย์ การเพิ่มตำแหน่งจึงอาจทำให้โหลดสูงสุดเพิ่มขึ้นได้

## เลือกคีย์และดูเส้นทาง

คลิกหรือแตะจุดบนวงแหวนหรือแถวในตาราง ใช้ Tab เพื่อไปยังคีย์ที่เลือก แล้วใช้ลูกศรเลื่อนไปตามลำดับคีย์ที่ผ่านตัวกรอง กด Home หรือ End เพื่อไปที่คีย์แรกหรือสุดท้าย กด Enter หรือ Space เพื่อยืนยัน เลือก “ดูบนวงแหวน” จากตารางเพื่อย้ายโฟกัสกลับไปยังจุดนั้น

วงสีขาวระบุตำแหน่งคีย์ เส้นประด้านในไปยังเจ้าของเดิม เส้นทึบด้านนอกไปยังเจ้าของใหม่ ถ้าคีย์ตรงตำแหน่งโหนดพอดี จะแสดงจุดปลายทันทีโดยไม่มีเส้นโค้ง ตัวเลขบนวงแหวนปกติเป็นเลขฐานสิบหก เมื่อใช้ virtual nodes จุดปลายอาจเปลี่ยนแต่เจ้าของจริงยังเป็นโหนดเดิมได้

กด **ลองวงแหวน 0–99** เพื่อใช้ตำแหน่งฐานสิบตามตัวอย่างด้านล่าง ลองเลือก 25, 40 และ 95 แล้วเปรียบเทียบคำอธิบายก่อนและหลังเพิ่ม D โหมดนี้ล็อกจำนวนโหนดและตำแหน่งไว้ กด “กลับไปชุดคีย์เดิม” เพื่อคืนคู่ข้อมูลเดิมพร้อม seed ตัวกรองและคีย์ที่เลือก

การเลือกคีย์ไม่เปลี่ยนสถิติ หากเปลี่ยนโหนดหรือตัวกรองแล้วคีย์เดิมยังอยู่ในรายการ ระบบจะเลือกคีย์นั้นต่อไป หากไม่อยู่จะเลือกคีย์แรกที่เหลือ ถ้าไม่มีคีย์ ระบบจะล้างเส้นทาง จุดที่อยู่ใกล้กันอาจแตะยาก ให้เลือกจากตารางแทน

## วิธีอ่านผล

มุมของจุดวัดตามเข็มนาฬิกาจากด้านบน ระยะจากศูนย์กลางช่วยแยกจุดเท่านั้น จุดสีส้มย้ายเจ้าของ จุดสีเทาอยู่ที่เดิม ขีดบนวงแหวนระบุตำแหน่งโหนด สีแต่ละช่วงแสดงเจ้าของหลังการเปลี่ยนครั้งล่าสุด จุดจำนวนมากอาจทับกัน ให้อ้างอิงค่าจริงจากตาราง

คีย์อยู่กับโหนดแรกที่มีตำแหน่งมากกว่าหรือเท่ากับค่าแฮชของคีย์ หากเลยตำแหน่งสุดท้ายให้วนกลับไปโหนดแรก เมื่อเพิ่มตำแหน่งใหม่ จะรับช่วงตั้งแต่หลังตำแหน่งก่อนหน้าจนถึงตำแหน่งใหม่ รวมจุดปลายด้วย

ตัวอย่างแบบย่อบนวงแหวน 0–99 มี A ที่ 20, B ที่ 60, C ที่ 90 แล้วเพิ่ม D ที่ 40

| ตำแหน่ง | ก่อน | หลัง |
| ---: | :---: | :---: |
| 10 | A | A |
| 25 | B | D |
| 40 | B | D |
| 55 | B | B |
| 95 | A | A |

เฉพาะ 25 และ 40 อยู่ในช่วง (20, 40] จึงย้ายจาก B ไป D ส่วน 95 วนกลับไป A

## Reproducibility

- The UI supports 1–8 nodes, 0–1,000 keys, 1–32 virtual positions per node in powers of two and an unsigned 32-bit seed. Keep the seed fixed when comparing membership changes.
- Hash UTF-8 JSON arrays `[seed,"key",id]` and `[seed,"node",node,index]` with FNV-1a and the MurmurHash3 32-bit final mixer. IDs start at key-001. Replica indices start at zero. Point ties use node ID then index. Placement uses lower-bound binary search with wraparound.
- Physical owners determine moves. Modulo uses the same unsigned key hash modulo list length. Removal preserves survivor order. Adding appends the first unused letter, so re-adding a middle node can change modulo order. The current and previous lists are shown below the bars.
- Aggregate movement uses all keys. Each directed pair in `result.transfers` counts only changed physical owners, in first-seen order. Pair percentages use moved keys only. Percentages round to one decimal place. Empty samples show no data in the inspector and zero in the aggregate bars. Counts model equal-sized keys, not traffic, replication or transfer cost. Neither lower movement nor better balance is guaranteed for every sample. State lasts only for the current page.

## Tests

Run from the directory containing index.html with Node 22+.

    node --test tests/ring.test.js
    node --experimental-test-coverage --test tests/ring.test.js

Optional UI smoke checks require Python and Playwright with Chromium.

    python3 -m pip install playwright
    python3 -m playwright install chromium
    python3 tests/ui.py

Set CHROMIUM to an existing Chromium executable to use that instead. No package installation is required by the app itself.
