import sys
import os
import json
import time

import pygetwindow as gw
import requests
from dotenv import load_dotenv
import keyboard

sys.stdout.reconfigure(encoding='utf-8')
load_dotenv()

GITHUB_TOKEN = os.getenv("GITHUB_TOKEN")
GIST_ID = os.getenv("GIST_ID")


def update_gist(status_text):
    headers = {
        "Authorization": f"token {GITHUB_TOKEN}",
        "Accept": "application/vnd.github.v3+json",
    }
    payload = {
        "status": status_text
    }

    data = {
        "files": {
            "status.json": {
                "content": json.dumps(payload, indent=2)
            }
        }
    }
    try:
        requests.patch(f"https://api.github.com/gists/{GIST_ID}", headers=headers, json=data, timeout=5)
    except Exception as e:
        print(f"Error updating gist: {e}")


def monitor_active_window():
    print("Monitoring active windows... (Press Ctrl+Shift+Q to stop silently from anywhere)")

    try:
        while True:
            if keyboard.is_pressed('ctrl+shift+q'):
                update_gist("Offline")
                print("\nMonitoring stopped via hotkey.")
                break

            current_window = gw.getActiveWindowTitle()
            status_text = "Online"

            if current_window:
                if "Autodesk Fusion" in current_window:
                    status_text = "Fusion-360"
                elif "YouTube" in current_window:
                    status_text = "YouTube"
                elif "Code" in current_window or "Cursor" in current_window:
                    status_text = "Code"
                elif "KiCad 9.0" in current_window:
                    status_text = "KiCad"
                elif "Physics Wallah" in current_window or "PW Video Player" in current_window:
                    status_text = "Study"
                elif "Chrome" in current_window:
                    status_text = "Chrome"

            print(f"Updating Gist -> Status: {status_text}")
            update_gist(status_text)

            time.sleep(15)

    except KeyboardInterrupt:
        update_gist("Offline")
        print("\nMonitoring stopped.")


if __name__ == "__main__":
    monitor_active_window()
