"""CodeSphere: Multi-User Live Collaborative Coding Environment.

Usage:
    python main.py
    python main.py --port 8000 --no-browser
"""

import sys
import argparse
import webbrowser
import threading
import time
import uvicorn

BANNER = r"""
   _____          _        _____       _                     
  / ____|        | |      / ____|     | |                    
 | |     ___   __| | ___ | (___  _ __ | |__   ___ _ __ ___   
 | |    / _ \ / _` |/ _ \ \___ \| '_ \| '_ \ / _ \ '__/ _ \  
 | |___| (_) | (_| |  __/ ____) | |_) | | | |  __/ | |  __/  
  \_____\___/ \__,_|\___||_____/| .__/|_| |_|\___|_|  \___|  
                                | |                          
                                |_|                          
  ⚡ Multi-User Live Collaborative IDE & Execution Engine
"""

def open_browser_delayed(url: str, delay: float = 1.2):
    def _open():
        time.sleep(delay)
        print(f"✨ Opening CodeSphere in your browser: {url}")
        webbrowser.open(url)
    threading.Thread(target=_open, daemon=True).start()

def main():
    parser = argparse.ArgumentParser(description="CodeSphere Live Collaborative IDE")
    parser.add_argument("--host", type=str, default="127.0.0.1", help="Host address to bind (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="Port to run server on (default: 8000)")
    parser.add_argument("--reload", action="store_true", help="Enable auto-reload for development")
    parser.add_argument("--no-browser", action="store_true", help="Do not automatically open web browser")
    args = parser.parse_args()

    print(BANNER)
    server_url = f"http://{args.host}:{args.port}"
    print(f"🚀 Server starting on: \033[1;36m{server_url}\033[0m")
    print(f"👥 Real-Time WebSockets: ws://{args.host}:{args.port}/ws/<room_id>/<user_id>")
    print(f"📁 Static Directory: ./static")
    print("Press Ctrl+C to stop the server\n" + "-" * 55)

    if not args.no_browser:
        open_browser_delayed(server_url)

    try:
        uvicorn.run(
            "server:app",
            host=args.host,
            port=args.port,
            reload=args.reload,
            log_level="info"
        )
    except KeyboardInterrupt:
        print("\n👋 CodeSphere server stopped. Goodbye!")

if __name__ == "__main__":
    main()
