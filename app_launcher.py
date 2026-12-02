import functools
import sys
import threading
import urllib.request
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import tkinter as tk
from tkinter import messagebox


def web_directory():
    if getattr(sys, "frozen", False):
        return Path(sys._MEIPASS) / "web"
    return Path(__file__).resolve().parent / "web"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, _format, *_args):
        pass


def create_server():
    handler = functools.partial(QuietHandler, directory=str(web_directory()))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    server.daemon_threads = True
    return server


def smoke_test():
    server = create_server()
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        base_url = "http://127.0.0.1:{}/".format(server.server_port)
        with urllib.request.urlopen(base_url, timeout=5) as response:
            page = response.read().decode("utf-8")
            if (
                response.status != 200
                or "เครื่องมือคำนวณภาษีไทย" not in page
                or 'id="language-select"' not in page
                or 'id="annuity-form"' not in page
                or 'name="treatment"' not in page
                or 'id="guide-income-types"' not in page
                or any(
                    'value="{}"'.format(language) not in page
                    for language in ("th", "en", "zh", "ja")
                )
            ):
                raise RuntimeError("The bundled website did not load correctly")
        for resource, marker in (
            ("tax-engine.js", b"withholdingCalculation"),
            ("app.js", b"withholdingCalculation"),
            ("i18n.js", b"guideIncomes"),
            ("styles.css", b"calculator-card"),
            ("assets/tax-hero.svg", b"<svg"),
        ):
            with urllib.request.urlopen(base_url + resource, timeout=5) as response:
                if response.status != 200 or marker not in response.read():
                    raise RuntimeError("The bundled resource did not load: " + resource)
        print("Desktop package smoke test passed")
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=3)


def run_desktop():
    server = create_server()
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    url = "http://127.0.0.1:{}/".format(server.server_port)

    root = tk.Tk()
    root.title("ภาษีชัด — เครื่องมือคำนวณภาษีไทย")
    root.geometry("430x245")
    root.resizable(False, False)
    root.configure(background="#f3f7f2")

    tk.Label(
        root,
        text="ภาษีชัด",
        font=("Tahoma", 22, "bold"),
        fg="#143139",
        bg="#f3f7f2",
    ).pack(pady=(26, 4))
    tk.Label(
        root,
        text="เว็บคำนวณทำงานบนเครื่องนี้เท่านั้น",
        font=("Tahoma", 10),
        fg="#60787a",
        bg="#f3f7f2",
    ).pack(pady=(0, 15))

    def open_calculator():
        try:
            opened = webbrowser.open_new_tab(url)
            if not opened:
                messagebox.showwarning(
                    "เปิดเบราว์เซอร์ไม่ได้",
                    "เปิดลิงก์นี้ด้วยเบราว์เซอร์: {}".format(url),
                    parent=root,
                )
        except Exception as error:
            messagebox.showerror("เกิดข้อผิดพลาด", str(error), parent=root)

    tk.Button(
        root,
        text="เปิดเครื่องคำนวณ",
        command=open_calculator,
        font=("Tahoma", 10, "bold"),
        fg="white",
        bg="#0e7c70",
        activebackground="#095e55",
        activeforeground="white",
        relief="flat",
        padx=18,
        pady=9,
    ).pack()
    tk.Label(
        root,
        text="ปิดหน้าต่างนี้เพื่อหยุดแอป",
        font=("Tahoma", 9),
        fg="#84918d",
        bg="#f3f7f2",
    ).pack(pady=(14, 0))

    root.protocol("WM_DELETE_WINDOW", root.destroy)
    try:
        root.mainloop()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=3)


if __name__ == "__main__":
    if "--smoke-test" in sys.argv:
        smoke_test()
    else:
        run_desktop()
