from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=__import__('shutil').which('chromium'))
 t=b.new_page(viewport={'width':1440,'height':1018},device_scale_factor=2)
 t.on('pageerror',lambda m:print(m))
 t.route("**/guide.html",lambda r:r.fulfill(path='model/guide.html',content_type='text/html'))
 t.route("**/guide.bin",lambda r:r.fulfill(path='build/guide.bin',content_type='application/octet-stream'))
 t.goto("http://127.0.0.1:3000/guide.html")
 t.wait_for_selector('[data-render=ready]')
 print(t.locator('footer').bounding_box())
 t.screenshot(path='build/Paint-Guide.png')
 t.pdf(path='docs/Paint-Guide.pdf',print_background=True,prefer_css_page_size=True)
