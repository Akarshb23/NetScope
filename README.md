# NetScope

NetScope is a single-page system and network monitor for one computer. Its Windows desktop window uses pywebview with Microsoft Edge WebView2. The React dashboard, Python runtime, local monitoring service and dependencies are bundled in the executable.

## Windows quick start

1. Extract NetScope.zip and open the NetScope folder.
2. Double-click **NetScope.exe**. The build targets 64-bit Windows 10 and 11 on Intel or AMD processors. You do not need to install Python or Node.js to run it.
3. Close the window to stop the local service. There is no separate terminal to manage in this mode.

The native window needs Microsoft Edge WebView2 Runtime and .NET Framework 4.8 on the machine. The EXE is unsigned. It was assembled on Linux with PyInstaller’s Windows x64 bootloader, Windows CPython 3.12.10, and the Windows dependency wheels. Its application archive and local service were verified here. The native window still needs a Windows launch test.

The application stores WebView2 data under `%LOCALAPPDATA%\NetScope\WebView2`. For startup problems look for `%LOCALAPPDATA%\NetScope\startup-error.txt`. You can check the GUI dependencies and bundled service without opening the dashboard by running the following from Command Prompt in the extracted folder.

```bat
start "" /wait "NetScope.exe" --self-test
echo %ERRORLEVEL%
```

A zero exit code means the WebView2 backend loaded and the app served both the dashboard and a live snapshot. This check does not render the window.

## Rebuild the EXE on Windows

The desktop build script uses 64-bit Python 3.12 and pip. Run **Build-Windows.cmd** to create a separate build environment, install dependencies from desktop/requirements-windows.txt, and run PyInstaller in one-file windowed mode. The script tests the new executable and places it in `release\NetScope.exe`. It leaves the supplied build intact. Internet access is required for downloading build dependencies. The script uses the included client/dist. After changing any React or CSS source, run the frontend build described below first.

## Other ways to launch

**Windows browser fallback** — if you prefer the original browser launcher, use the following steps.

1. Extract the whole archive. Keep the client and backend folders together.
2. Install standard Python 3.10 or newer with pip and venv if needed. Python 3.12 is a good choice.
3. Double-click **Start-NetScope.cmd**. It creates a private Python environment in backend/.venv, installs psutil from PyPI on the first run and opens NetScope. Internet access is needed for that install.
4. Keep the terminal open during use. If the window does not open, visit http://127.0.0.1:8765/ in your browser. Press Ctrl+C in the terminal to stop collecting data.

On macOS or Linux with Python 3.10+ and venv installed, run `sh start-netscope.sh` in the extracted directory. On Linux the system packages for venv, ping and traceroute may be separate.

**Preview without installation** — open NetScope-Demo.html directly in a modern browser. It runs locally with simulated data and no Python service. Device diagnostics are unavailable in that file. The full app also includes a Demo option in Settings.

## Using the Overview

- Select CPU, Memory, Disk or Network to change the chart. The network card displays download speed. Select the Mbps arrow in the chart title to inspect upload speed. Change the range to 60 seconds, 5 minutes or 15 minutes.
- Move over the chart or focus it and press the arrow keys to inspect samples. Live charts fill from startup. The first speed and process CPU readings require a second sample.
- Click the device description to see hardware and local address details. Use **/** to search processes by name or PID. Click a column to sort, then click it again to reverse. Scroll inside the process or event list for additional entries.
- Pause freezes the displayed data. The service continues sampling while running. Settings controls the refresh interval, animation, brightness and data source. The tree respects reduced motion and stops when the tab is hidden.
- Under Quick actions, export the buffered resource history as CSV with UTC timestamps. The dashboard shows local time.
- System check evaluates CPU, RAM, disk capacity and the active IPv4 interface. Local ports lists this computer’s visible listening TCP sockets. DNS lookup resolves a hostname with the system resolver. Trace route calls tracert or traceroute for the fixed destination 1.1.1.1 with a 12-hop limit. It may time out on restricted networks.

## Measurements and privacy

The Python service binds to 127.0.0.1. It keeps up to 901 recent samples and 100 events in memory. In browser mode, closing the browser alone leaves the service running. In desktop mode, closing the app ends the service. If port 8765 is occupied, desktop mode uses another available local port. Data is discarded when the Python process stops. The browser keeps display preferences locally. Treat this as a personal, single-user tool. Other local processes can access the local service. Do not expose the server or its development proxy on a network.

- System samples run approximately once per second and processes refresh about every two seconds. System and process CPU use the whole machine as 100%. Process memory is resident memory. Disk shows used space on the system volume. GB labels for storage and memory use powers of 1024.
- Network rates come from byte deltas on the active IPv4 adapter in decimal Mbps. The monitor prefers the default route and otherwise uses an active non-loopback interface. Connected describes the interface. It does not guarantee internet access.
- Gateway latency and loss use up to 20 local gateway ping attempts, about five seconds apart. An unavailable metric appears as a dash. Firewalls can block these probes. The app only makes a public route trace or resolves a user-entered hostname when you invoke those checks.
- The live table shows the number of established TCP connections visible to the current account for each process. Portable system counters do not provide per-process Mbps. Access to protected processes, socket owners and some counters varies by OS. The demo includes illustrative per-process Mbps.
- Event thresholds are CPU 85%, memory 90% and disk 90%. Recovery events use an eight-point margin to avoid repeated alerts.

## Development

Use Python 3.10+ and Node.js 22.12+ with npm. Keep all frontend commands in client. The included client/dist is the production build. Editing source files requires rebuilding it.

From the project directory in the first terminal, set up the backend manually if you did not use the launcher.

```sh
cd backend
python -m venv .venv
```

On Windows run `.venv\Scripts\python.exe -m pip install -r requirements.txt` and then `.venv\Scripts\python.exe -m app.main`. On macOS or Linux use `.venv/bin/python` for both commands. The backend listens on port 8765.

In a second terminal, run the development frontend.

```sh
cd client
npm ci
npm run dev
```

Open http://127.0.0.1:5173/. Vite proxies local API requests to the Python service. Use the default development port. If the service is down you can select Open demo. For the production UI run `npm run build` inside client and refresh the local Python app.

## Code map

| File or folder | Responsibility |
| --- | --- |
| client/src/App.jsx | Combines the background, toolbar, single Overview, dialogs and display settings. |
| client/src/components/background/TreeBackground.jsx | Draws the seeded ASCII tree, cached canopy, animated characters and leaves on Canvas. |
| client/src/pages/Overview.jsx | Owns the selected resource and dashboard grid. |
| client/src/components/dashboard | Contains the resource cards, chart, network readings, processes, events and quick actions. |
| client/src/hooks/useTelemetry.js | Fetches snapshots, handles pausing and cancels requests while hidden. |
| client/src/services | Handles API requests, measurement formatting and process filtering. |
| client/src/index.css and dashboard.css | Define Tailwind tokens, base rules, glass surfaces and responsive layout. |
| backend/desktop.py | Owns the Windows window, WebView2 profile, service lifetime and startup check. |
| desktop/ | Contains the application icon, Windows build requirements and licenses. |
| backend/app/main.py | Serves the built app and local JSON endpoints. |
| backend/app/monitor.py | Samples system resources, processes and events once for all windows. |
| backend/app/network.py | Detects the interface, computes rates and records gateway responses. |
| backend/app/actions.py | Runs the four on-demand checks. |

## Tests

Run `npm test` in client and `python -m unittest discover -s tests -v` from backend with psutil installed. Rebuild with `npm run build` before testing the production window. Rebuild the EXE after changing the packaged assets. The standalone demo is a snapshot of the included release.
