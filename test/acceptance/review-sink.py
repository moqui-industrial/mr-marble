"""The mail and text sink of a Marble review (plan/ui-review-guide.md section 2; AccountFactorFixtures.spec.js points every mail
server and the SMS bridge here). It listens on 127.0.0.1 only: SMTP on 8192, and the messages call of the texts' provider
on 8191. Each message is appended to the file given as one line of JSON, {kind, to, text}. Nothing is sent on.

    python3 runtime/components/addon/mr-marble/test/acceptance/review-sink.py target/ui-review/<run>/sink.jsonl
"""

import email
import email.policy
import http.server
import json
import socketserver
import sys
import threading

lock = threading.Lock()


def keep(kind, to, text):
    with lock, open(sys.argv[1], "a", encoding="utf-8") as out:
        out.write(json.dumps({"kind": kind, "to": to, "text": text}) + "\n")


class Mail(socketserver.StreamRequestHandler):
    def say(self, line):
        self.wfile.write(line.encode() + b"\r\n")

    def handle(self):
        to = []
        self.say("220 review sink")
        for raw in self.rfile:
            line = raw.decode(errors="replace").strip()
            verb = line[:4].upper()
            if verb == "RCPT":
                to.append(line.split(":", 1)[1].split()[0].strip("<>"))
            elif verb == "DATA":
                self.say("354 go on")
                body = b""
                for part in self.rfile:
                    if part == b".\r\n":
                        break
                    body += part[1:] if part.startswith(b"..") else part
                message = email.message_from_bytes(body, policy=email.policy.default)
                text = message.get_body(("plain", "html"))
                keep("mail", to, f"{message['subject']}\n{text.get_content() if text else ''}")
                to = []
            elif verb == "QUIT":
                self.say("221 bye")
                return
            self.say("250 ok")


class Texts(http.server.BaseHTTPRequestHandler):
    # AccountFactorFixtures asks whether the sink is here
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_POST(self):
        sent = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        keep("text", sent.get("to"), sent.get("text"))
        answer = json.dumps({"data": {"id": "review-text", "to": [{"status": "queued"}]}}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(answer)))
        self.end_headers()
        self.wfile.write(answer)

    def log_message(self, *args):
        pass


class Threads(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


texts = http.server.ThreadingHTTPServer(("127.0.0.1", 8191), Texts)
threading.Thread(target=texts.serve_forever, daemon=True).start()
with Threads(("127.0.0.1", 8192), Mail) as mail:
    mail.serve_forever()
